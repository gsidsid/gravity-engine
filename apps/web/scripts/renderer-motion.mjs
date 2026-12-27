// Trace consecutive rendered frames, including the incomplete ones. Run
// against renderer-fixture.mjs output, never a build shipped to players.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve,join } from 'node:path'
import { mkdirSync,writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { course, analyse } from './flight-paths.mjs'
import { equipment } from '../src/sandbox/avionics/vehicle.ts'

const str={type:'string'}
const {values:o,positionals}=parseArgs({allowPositionals:true,options:{
  seed:str,profile:str,steps:str,dist:str,out:str,speed:str,rate:str,width:str,warm:str,repeat:str
}})
const width=+(o.width??1280),height=Math.round(width*9/16)
const root=resolve(o.out||'artifacts/motion')
const speed=+(o.speed||equipment('kestrel').airControl.disengageAboveMps)
const rate=+(o.rate||30),steps=+(o.steps||300)
const profile=o.profile||'sweep'
const settings={seed:+(o.seed||68341),speed,rate,steps,profile}
assert(Number.isInteger(steps)&&steps>=3&&steps<=12000&&speed>0&&rate>0)
assert(['sweep','climb','entry','orbit','hold','cloud'].includes(profile))
assert(o.dist)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(o.dist)},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
const W=256,H=144

function record({path,warm,W,H,score}){
  const frames=[],stills=[],faults=[]
  let prev,prev2,last,origin,at=-1,quiet=0,started=false
  const image=document.createElement('canvas')
  image.width=W;image.height=H
  const screen=image.getContext('2d',{willReadFrequently:true,alpha:false})
  const telemetry=window.__telemetry={frames,stills,faults}
  window.__beforeFlightFrame=(sample,{ctrl,radius,spin,directionOn,vectorOn,offsetOn})=>{
    if(!started||at>=path.length-1)return
    if(!origin){
      const place=sample.setup.place
      origin={sample,time:sample.craft.state.time_s,place,offset:offsetOn(place,sample.craft.state),altitude:sample.craft.altitude_m}
      telemetry.origin={place,offset:origin.offset,altitude:origin.altitude}
    }
    at++
    const p=path[at],q=path[at-1]||path[1]
    const dt=p.seconds-q.seconds
    const base=origin.sample
    const east=p.east+origin.offset[0],south=p.south+origin.offset[1]
    const altitude=origin.altitude+p.up,time_s=origin.time+p.seconds
    const direction=directionOn(origin.place,east,south)
    const c=Math.cos(time_s*spin),s=Math.sin(time_s*spin)
    const rotate=([x,y,z])=>[x*c-y*s,x*s+y*c,z]
    const position_m=rotate(direction.map(v=>v*(radius+altitude)))
    const airspeed=rotate(vectorOn(origin.place,[(p.east-q.east)/dt,(p.up-q.up)/dt,(p.south-q.south)/dt]))
    const velocity_m_s=[airspeed[0]-spin*position_m[1],airspeed[1]+spin*position_m[0],airspeed[2]]
    const state={...base.craft.state,time_s,position_m,velocity_m_s}
    const craft={...base.craft,state,altitude_m:altitude}
    // Hold meteorology and vehicle attitude fixed, independently of the
    // diagnostic path. No simulated thrust, collision or flight data is saved.
    const air=base.air&&{...base.air,environment:{...base.air.environment,offset_m:[east,south],relative_air_m_s:airspeed,speed_m_s:Math.hypot(...airspeed)}}
    return {...base,craft,air}
  }
  window.__afterFlightFrame=f=>{
    if(telemetry.done)return
    const {canvas,planetScene:scene,lumen,sampleLand,focus,low,elev,camera}=f
    if(canvas.dataset.state!=='ready')return
    const tiles=scene?.auditTiles
    if(!started){
      quiet=scene?.whole&&(!tiles||tiles.settled)&&lumen.web.ready?quiet+1:0
      if(!warm||quiet>=warm)started=true
    }
    const now=performance.now()
    screen.drawImage(canvas,0,0,W,H)
    const data=screen.getImageData(0,0,W,H).data
    const gray=new Uint8Array(W*H)
    for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=(data[j]*54+data[j+1]*183+data[j+2]*19)>>8
    const dif=prev?score(prev.gray,gray,W,H):{}
    const probes=[]
    if(focus.every(Number.isFinite)&&low){
      const sample=last?.probes??[]
      for(const [x,z] of sample){
        const [drawn]=sampleLand(x,z)
        probes.push(drawn)
      }
    }
    const ground=focus.every(Number.isFinite)?sampleLand(...focus):[]
    const r={frame:frames.length,at,ms:now,t:f.t,alt:elev,low,focus,ground,detail:canvas.dataset.detail,whole:!!scene?.whole,
      active:scene?.auditActive,port:scene?.auditPort,sketch:scene?.auditSketch,chart:scene?.auditChart,coming:scene?.auditComing,
      width:lumen.targets?.w,tiles,mesh:f.scene.meshes.length,draws:f.scene.getEngine()._drawCalls?.current,
      rays:lumen.web.triangles,shadow:lumen.mapped,cloud:scene?.weather?.cloud,eye:camera.globalPosition.asArray(),...dif}
    const anchors=[]
    if(low&&focus.every(Number.isFinite))for(let i=0;i<9;i++){
      const x=focus[0]+((i%3)-1)*128,z=focus[1]+(Math.floor(i/3)-1)*128
      anchors.push([x,z,sampleLand(x,z)[0]])
    }
    const reasons=[]
    if(last){
      const shift=probes.map((h,i)=>Math.abs(h-last.probes[i][2])).filter(Number.isFinite)
      r.rise=shift.length?Math.max(...shift):null
      if(r.rise>2&&JSON.stringify(r.chart)===JSON.stringify(last.r.chart))reasons.push('terrain displacement')
      if(r.blacks)reasons.push('black block')
      if(r.hard>.035||Math.abs(r.mean-last.r.mean)>12)reasons.push('frame jump')
      if(last.r.active===r.active&&r.active&&last.r.tiles?.covered&&!r.tiles?.covered)reasons.push('coverage lost')
      if(r.active!==last.r.active)reasons.push('surface handoff')
      if(last.r.port!==r.port||last.r.sketch!==r.sketch)reasons.push('port handoff')
      if(r.width!==last.r.width)reasons.push('resolution')
      if(prev2&&r.hard>.01&&Math.abs(r.mean-prev2.mean)<2&&Math.abs(r.mean-last.r.mean)>6)reasons.push('one-frame flash')
    }
    const rank=(r.blacks??0)*30+(r.hard??0)*150+(r.changed??0)*30+Math.min(80,r.rise??0)+(reasons.length?4:0)
    const snap={frame:r.frame,mean:r.mean,gray}
    if(reasons.length)faults.push({frame:r.frame,at,reasons,rank})
    if(prev){
      for(const a of stills)if(a.frame===r.frame-1)a.after=image.toDataURL('image/jpeg',.96)
      if(stills.length<10||rank>stills[stills.length-1].rank){
        // Retain temporal context even when many candidate jumps cluster.
        const where=stills.findIndex(a=>Math.abs(a.frame-r.frame)<4)
        if(where===-1||rank>stills[where].rank){
          if(where>=0)stills.splice(where,1)
          stills.push({frame:r.frame,rank,reasons,before:prev.png,during:image.toDataURL('image/jpeg',.96)})
          stills.sort((a,b)=>b.rank-a.rank)
          stills.length=Math.min(10,stills.length)
        }
      }
    }
    snap.png=image.toDataURL('image/jpeg',.96)
    prev2=prev;prev=snap;last={probes:anchors,r};frames.push(r)
    if(frames.length===1)telemetry.start=f.describe()
    if(at===path.length-1||frames.length>=path.length+1800){
      telemetry.end=f.describe();telemetry.done=true;window.__holdFlight=true
    }
  }
}
async function flight(site,n){
  const params={...settings,seed:settings.seed+n}
  const path=course(params)
  const key=[site.replace(/[^a-z0-9-]+/gi,'_'),profile,speed,params.seed].join('-')
  const out=join(root,key)
  mkdirSync(out,{recursive:true})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>{if(errors.length<12)errors.push(String(e).slice(0,500))})
  page.on('console',m=>{if(errors.length<12&&(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text())))errors.push(m.text().slice(0,500))})
  try{
    const args=JSON.stringify({path,warm:+(o.warm??12),W,H})
    await page.addInitScript({content:'('+record.toString()+')({...'+args+',score:'+analyse.toString()+'})'})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+site,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.__telemetry?.done,null,{timeout:300000}).catch(e=>{errors.push(String(e))})
    const report=await page.evaluate(()=>window.__telemetry)
    assert(report)
    const {frames,stills,faults}=report
    const summary={key,total:frames.length,travel:frames.filter(f=>f.at>=0).length,
      events:faults.reduce((m,f)=>{for(const kind of f.reasons)m[kind]=(m[kind]||0)+1;return m},{}),
      worstDisplacement:Math.max(0,...frames.map(f=>f.rise??0)),errors}
    console.log(JSON.stringify(summary))
    for(const still of stills){
      const input=['before','during','after'].flatMap((key,i)=>still[key]?[{input:Buffer.from(still[key].split(',')[1],'base64'),left:W*i,top:0}]:[])
      await sharp({create:{width:W*3,height:H,channels:3,background:'#222'}}).composite(input).png().toFile(join(out,still.frame+'.png'))
      delete still.before;delete still.after;delete still.during
    }
    writeFileSync(join(out,'frames.json'),JSON.stringify({params,...report,summary}))
    if(errors.length||summary.travel!==path.length||summary.events['coverage lost']||summary.events['black block']||summary.events['one-frame flash'])process.exitCode=1
  }finally{await page.close()}
}
try{
  for(let i=0;i<+(o.repeat??1);i++)for(const site of positionals.length?positionals:['badlands','ice','forest','snowport&stand=F1','dustport&stand=C4'])await flight(site,i)
}finally{
  await browser.close()
  await server.close()
}

