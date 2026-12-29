// Consecutive, uncompressed pictures from a renderer-fixture.mjs build.
// This test deliberately reads pixels. Never use it to time a GPU.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {readCanvas,rendererDevice,watchRenderer} from './renderer-webgpu.mjs'
import {destinations,placeShip} from '../src/sandbox/simulation/destinations.ts'
import {flightAddress} from '../src/sandbox/simulation/launch.ts'

const str={type:'string'}
const {values:o}=parseArgs({options:{dist:str,out:str,width:str,city:str,stand:str,weather:str,minutes:str,inspect:{type:'boolean'}}})
const out=resolve(o.out??'artifacts/parked-motion')
assert(o.dist,'Use --dist pointing to a separate renderer-fixture.mjs build')
const width=Number(o.width??640),height=Math.round(width*9/16)
const site=destinations.find(d=>d.mission===(o.city??'dustport'))
const setup=placeShip({place:site.place,stand:o.stand??'P1',start:'landed',height:0,heading:90,
  minutes:Number(o.minutes??540),weather:o.weather===undefined?undefined:Number(o.weather)})
assert(setup?.stand)
assert(Number.isSafeInteger(width)&&width>=320&&width<=3840)
mkdirSync(out,{recursive:true})

function record(capture){
 let saved=Promise.resolve()
 let ready=0,departed=0,hidden=0,parked=0,last=0,frames=0,requested=false
 const stage=(...args)=>console.info('Load',Math.round(performance.now()),...args)
 window.__buildStep=p=>{if(p.event==='show')stage('assembled',p.id+1,'of',p.total,'meshes',p.meshes)}
 window.__beforeFlightFrame=()=>{
   frames++
   if(performance.now()-last<15000)return
   last=performance.now()
   const state=document.getElementById('space')?.dataset
   stage('updates',frames,'draws',hidden,'geometry',state?.scenery,'cockpit',state?.cockpit,'terrain',state?.terrain,'shadows',state?.shadows)
 }
 window.__afterFlightFrame=f=>{
  if(f.canvas.dataset.state!=='ready'){
    const terrain=f.planetScene?.terrain
    hidden++
    if(hidden<7||hidden%4===0||f.planetScene?.whole)
      stage('draw',hidden,'whole',f.planetScene?.whole,'visible corridor',terrain?.lensReady,'missing',terrain?.departureMissing,'light',f.lumen.web.complete,'shadows',f.canvas.dataset.shadows)
    return
  }
  const {time,t,sun,radiance,weather,air,shown,eye,render,view,fov,place,stand,output,sunMapped,shadowTiles,jitter,sky,triangles}=f.describe()
  const a=f.sample.air,landed=!!a?.landed
  ready++
  if(landed)parked++
  else departed++
  const row={ready,landed,t,time,dt:f.dt,hidden,frames,sun,radiance,air,shown,place,stand,eye,fov,view,render,output,
    sunMapped,shadowTiles,jitter,sky,triangles,moving:f.lumen.moving,exposure:f.lumen.exposure,
    wind:weather.wind,rain:weather.rain,wet:weather.wet,snow:weather.snowDepth,
    aboveGround:f.elev-a.ground_m,clearance:f.elev-a.ground_m-(a.support_m??0),cloud:f.planetScene?.weather?.cloud,transport:f.planetScene?.weather?.transport_m,temperature:a.environment?.temperature_k,
    portShare:f.portShare,share:f.share,clock:weather.time,whole:f.planetScene?.whole,
    visibility:a.environment?.visibility_m}
  if(parked>80||departed>4)throw Error('Departure exceeded the capture window')
  // Start each copy against this frame's encoder. Drain the completed
  // readbacks in pose order before checking the recorded sequence.
  const image=capture(f.scene.getEngine())
  saved=Promise.all([saved,image]).then(([,picture])=>window.saveDeparture(row,picture.png))
  saved.catch(e=>{window.captureError=String(e)})
  if(ready>=3&&!requested){
    const lift=Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Lift off')
    if(!lift||lift.disabled)return
    requested=true
    lift.click()
  }
  if(departed===4){
    window.__holdFlight=true
    void saved.then(()=>{window.captured=true},()=>{})
  }
 }
}
const rows=[],faults=[]
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(o.dist)},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chromium',args:process.env.GRAVITY_SOFTWARE?['--enable-unsafe-webgpu','--use-vulkan=swiftshader','--enable-unsafe-swiftshader']:['--enable-gpu']})
try{
 const page=await browser.newPage({viewport:{width,height}})
 await watchRenderer(page,e=>{if(faults.length<20)faults.push(String(e).slice(0,1000))})
 page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('Load '))console.log(m.text().slice(0,215))})
 page.on('crash',()=>console.error('The renderer tab crashed'))
 await page.exposeFunction('saveDeparture',(row,png)=>{
   rows.push(row)
   writeFileSync(join(out,'view-'+row.ready+'.png'),Buffer.from(png,'base64'))
   writeFileSync(join(out,'frames.json'),JSON.stringify(rows,null,2))
   console.log(row.ready,row.landed?'on pads':'airborne','physics',row.t,'scene',row.time,'sun',row.sun,'air',row.air.sunshine,'clearance',row.clearance)
 })
 await page.addInitScript({content:'('+record.toString()+')('+readCanvas.toString()+')'})
 const link=flightAddress(server.resolvedUrls.local[0]+'sandbox.html',setup)
 console.log('Starting',link.search)
 await page.goto(link.href,{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.captured||window.captureError||!!document.querySelector('.fault'),null,{timeout:1700000})
 const failed=await page.evaluate(()=>window.captureError)
 if(failed)throw Error(failed)
 writeFileSync(join(out,'gpu.json'),JSON.stringify(await rendererDevice(page,faults),null,2))
 assert.deepEqual(faults,[])
 assert(rows.length>=7)
 assert.equal(rows[0].landed,true)
 assert.equal(rows.at(-1).landed,false)
 assert(rows.at(-1).t>0)
 for(const [i,r] of rows.entries()){
   assert.equal(r.ready,i+1)
   assert(r.whole&&r.stand===setup.stand)
   if(o.inspect)continue
   if(!i)assert.equal(r.time,r.t,'Loading behind the launch panel advanced the world')
   else {
     const p=rows[i-1]
     const step=r.t-p.t
     const allowed=r.landed&&step===0?r.dt:step
     assert(Math.abs(r.time-p.time-allowed)<1e-6,'Visual time jumped at frame '+i)
   }
   assert.equal(r.clock,r.time)
   assert(r.transport.every(Number.isFinite))
 }
}finally{
 await browser.close()
 await server.close()
}
