// From apps/web, build the fixtures with a separate folder for each method.
// for m in temporal fxaa linear ssaa; do
//   node scripts/renderer-fixture.mjs --root . --sample $m --out /tmp/test-$m
// done
// GRAVITY_BROWSER=chromium node scripts/flight-aliasing.mjs /tmp /tmp/aa meadow
// Optional ARMS=temporal,fxaa and DPR=1 WIDTH=1280. Image readback changes timing.
// COST=1 times camera through resolve on RaySynapse, resolve only on older builds.
// Use a separate output directory. Compare AB and BA orders.
// Compare display pixels to four-sample supersampling and its *changes*.
// A sharp image can still flicker. Blur can hide flicker and lose structure.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { webGPUArgs } from './gpu-observer.mjs'
import { machine, readCanvas, rendererDevice, watchRenderer } from './renderer-webgpu.mjs'
import { watchResolve } from './alias-cost.mjs'

const [,,fixtures,out,...names]=process.argv
assert(fixtures && out,'Pass the fixture parent and an output folder')
const routes = {
  meadow: { at:'-10.5883,-99.8597,0', heading:255, weather:0, ground:true, tilt:1.68, x:.06,y:.706 },
  wind:   { at:'-10.5883,-99.8597,0', heading:255, weather:98, ground:true, tilt:1.68, animate:true, x:.06,y:.706 },
  reeds:  { at:'52.0689,-17.6629,0', heading:120, weather:98, ground:true, tilt:1.68, x:.645,y:.525 },
  forest: { at:'49.0764,-13.6179,128', heading:150, weather:10, tilt:1.23, x:.63,y:.48 },
  sea:    { at:'-0.8,1.88,143', heading:278, weather:70, tilt:1.08, animate:true, x:.20,y:.655 },
  copper: { at:'25.8012,36.3046,850', heading:205, weather:15, stand:'C4', tilt:1.27, x:.31,y:.44 },
  snow:   { at:'-71.1587,-144.3314,220', heading:180, weather:25, day:354, stand:'F1', tilt:1.09, x:.23,y:.62 },
  pilot:  { at:'-56.5725,107.9589,265', heading:242, weather:0, day:78, pilot:true, x:.35,y:.53 },
  ridge:  { at:'-56.5725,107.9589,265', heading:242, weather:0, day:78, pilot:true, x:.11,y:.26 },
}
if (!names.length)names.push(...Object.keys(routes))
const arms=(process.env.ARMS??'temporal,fxaa,linear,ssaa').split(',')
const dpr=Number(process.env.DPR??2),w=Number(process.env.WIDTH??1440)
const cost=process.env.COST==='1'
const frames=140
const viewport={width:w,height:Math.round(w*5/8)}
const size=[Math.min(544,Math.floor(w*dpr*.32)),Math.min(244,Math.floor(viewport.height*dpr*.26))]
const phases={still:[23,54],slow:[55,86],turn:[87,118],brake:[119,126],rest:[127,139]}
const film=[28,54,67,86,102,117,119,139]
function capture({site,frames,size,film,cost},read) {
  const info=window.aaRun={frames:[],losses:0}
  const shots=window.aaFilm=[]
  let first,view,alpha,start,i=-1
  const pending=[]
  function keep(key,engine,region){
    const task=read(engine,region).then(image=>shots.push([key,image.png]))
    // Surface failed mappings immediately, even on a paused final frame.
    pending.push(task.catch(error=>{info.error=String(error);info.done=true}))
  }
  window.__beforeFlightFrame=(sample,{radius,spin,offsetOn,directionOn,vectorOn})=>{
    if(!view||!sample?.air||i>=frames-1)return
    if(!first){
      first=structuredClone(sample)
      if(site.pilot) start=offsetOn(sample.setup.place,first.craft.state)
    }
    ++i
    const track=Math.min(64,Math.max(0,i-54))
    const arc=x=>.5-.5*Math.cos(2*Math.PI*x/32)
    // Hold atmosphere, place, time of day and camera, then repeat an
    // orbit at very different speeds. Both return to the starting pose.
    const turn=arc(track)*(track<=32?.008:.15)
    window.__flightAnimation=22+(site.animate?i/30:0)
    window.__canopyPhase=undefined
    window.__flightPhase=34+i
    if(!site.pilot){
      view.inertialAlphaOffset=view.inertialBetaOffset=0
      view.alpha=alpha+turn
      view.beta=site.tilt-.34*turn
      return first
    }
    // A seated camera follows the craft. Move the physical frame and
    // retain the eye, panel, pose and daylight relative to the surface.
    if(!turn)return first
    const place=first.setup.place,{state,altitude_m}=first.craft
    const theta=site.heading*Math.PI/180, r=4000*turn
    const offset=[start[0]+r*Math.sin(theta),start[1]-r*Math.cos(theta)]
    const up=directionOn(place,...offset)
    const c=Math.cos(spin*state.time_s),s=Math.sin(spin*state.time_s)
    const rotate=([x,y,z])=>[x*c-y*s,x*s+y*c,z]
    const position_m=rotate(up.map(v=>v*(radius+altitude_m)))
    const v=rotate(vectorOn(place,[0,0,0]))
    const velocity_m_s=[v[0]-spin*position_m[1],v[1]+spin*position_m[0],v[2]]
    const craft={...first.craft,state:{...state,position_m,velocity_m_s}}
    return {...first,craft,air:{...first.air,environment:{...first.air.environment,offset_m:offset}}}
  }
  window.__afterFlightFrame=f=>{
    if(info.done||f.canvas.dataset.state!=='ready'||!f.sample?.air)return
    if(!view){
      if(f.lumen.count%32!==17)return
      view=f.camera
      alpha=f.camera.alpha
      const device=f.scene.getEngine()._device
      const {vendor,architecture,description,isFallbackAdapter}=device.adapterInfo
      info.gpu={vendor,architecture,description,software:isFallbackAdapter}
      info.renderer=f.canvas.dataset.renderer
      info.method=f.canvas.dataset.aliasSample
      void device.lost.then(()=>{info.losses++})
      return
    }
    if(i<0)return
    const {position,eye,view:camera,projection,output,render,sun,radiance,weather,jitter,ship,whole,ground,air,sky,webReady}=f.describe()
    const region=[Math.floor(output[0]*site.x),Math.floor(output[1]*site.y),...size]
    if(region[0]+size[0]>output[0]||region[1]+size[1]>output[1])throw Error('Crop outside the image')
    const control={i,canopy:window.__canopyPhase,position,eye,camera,projection,output,sun,radiance,ship,region,fov:f.camera.fov,grain:f.detailGrain,
      seat:f.lens.seat,animated:f.animated,rain:weather.rain,snow:weather.snowDepth,air}
    info.frames.push({control,jitter,render,weight:f.lumen.ray?.aliasWeight,whole,coverage:ground?.covered,sky,webReady,ms:performance.now()})
    const engine=f.scene.getEngine()
    if(!cost&&film.includes(i))keep('full-'+i,engine)
    if(!cost&&i>=23)keep(i,engine,{x:region[0],y:region[1],width:size[0],height:size[1]})
    if(i===frames-1){
      window.__holdFlight=true
      Promise.all(pending).then(()=>{info.done=true})
    }
  }
}

function validate(run,ref,arm) {
  assert.equal(run.losses,0)
  assert(!run.error,run.error)
  assert.equal(run.frames.length,frames)
  const frame0=run.frames[0], [W,H]=frame0.control.output
  const spatial=['linear','ssaa','fxaa'].includes(arm)
  if(run.renderer==='raysynapse'){
    assert.equal(run.method,spatial?arm:'temporal','Unexpected RaySynapse fixture')
    assert.deepEqual(frame0.render,arm==='ssaa'?[2*W,2*H]:[W,H])
    if(spatial)assert(run.frames.every(f=>f.weight===0),'Native history active on a spatial method')
    else assert(run.frames.some(f=>f.weight>0),'Temporal history never accumulated')
  }else{
    if(arm==='ssaa')assert.deepEqual(frame0.render,[W*2,H*2])
    if(arm==='native')assert.deepEqual(frame0.render,[W+(W&1),H+(H&1)])
  }
  if(spatial)assert(run.frames.every(f=>f.jitter.every(k=>!k)),'Jitter on a spatial method')
  else assert.equal(new Set(run.frames.map(f=>f.jitter.join(','))).size,32)
  for(const [i,row] of run.frames.entries()){
    assert.equal(row.control.i,i)
    assert.equal(row.control.canopy,(34+i)%64,'vegetation phase at '+i)
    assert.deepEqual(row.render,frame0.render)
    if(ref){
      // In the orbit view the target is on the optical axis. Taking
      // its dot product with camera right can leave round-off instead
      // of zero. Only admit this at the origin and in that one entry.
      const controls=({camera,...rest})=>({
        ...rest,camera:camera.map((x,j)=>j===12&&Math.abs(x)<1e-12?0:x),
      })
      assert.deepEqual(controls(row.control),controls(ref.frames[i].control),arm+' pose or light at '+i)
      if(![arm,ref.arm].some(a=>a==='ssaa'||a==='native'))assert.deepEqual(row.render,ref.frames[i].render)
    }
    if(row.whole===false||row.coverage===false)throw Error('Incomplete ground at '+i)
  }
  if(run.route.pilot)assert(frame0.control.seat>.9,'Cockpit view missing')
  const pose=i=>JSON.stringify([run.frames[i].control.position,run.frames[i].control.camera])
  assert.equal(pose(23),pose(54))
  assert.notEqual(pose(54),pose(70),'No movement')
  assert.equal(pose(54),pose(130),'Did not return to starting pose')
}

async function shot(folder,i) {
  const raw=await sharp(join(folder,i+'.png')).removeAlpha().raw().toBuffer()
  const y=new Float32Array(raw.length/3)
  assert.equal(y.length,size[0]*size[1])
  for(let p=0;p<y.length;p++)y[p]=(raw[3*p]+2*raw[3*p+1]+raw[3*p+2])*.25
  return y
}

async function analyse(folder,oracle,[first,last]){
  let change=0,large=0,shimmer=0,flashes=0,err=0,energy=0,edges=0,halo=0,quiet=0
  let previous,before,old
  const [w,h]=size
  const width=w*h,all=(last-first+1)*width,pairs=all-width
  for(let i=first;i<=last;i++){
    const now=await shot(folder,i)
    const target=oracle&&(folder===oracle?now:await shot(oracle,i))
    for(let p=0;p<width;p++){
      if(p%w)edges+=Math.abs(now[p]-now[p-1])
      if(p>=w)edges+=Math.abs(now[p]-now[p-w])
      if(target){
        const delta=now[p]-target[p]
        err+=Math.abs(delta)
        energy+=delta*delta
      }
      if(!previous)continue
      const d=now[p]-previous[p]
      change+=Math.abs(d)
      if(Math.abs(d)>12)large++
      if(before && Math.abs(d)>16 && Math.abs(previous[p]-before[p])>16 &&
          Math.abs(now[p]-before[p])<16 && Math.abs(previous[p]-(now[p]+before[p])*.5)>24) flashes++
      if(target){
        // A genuine movement appears in the supersampled image too.
        const dt=target[p]-old[p]
        shimmer+=Math.abs(d-dt)
        if(Math.abs(dt)<4){
          quiet++
          if(Math.abs(d)>16)halo++
        }
      }
    }
    before=previous;previous=now;old=target
  }
  const round=n=>+n.toFixed(5)
  return {first,last,edge:round(edges/((last-first+1)*((w-1)*h+w*(h-1)))),change:round(change/pairs),
    largePercent:round(100*large/pairs),spikePercent:round(100*flashes/(pairs-width)),
    ...(oracle?{mae:round(err/all),rms:round(Math.sqrt(energy/all)),changeError:round(shimmer/pairs),
      quietPct:round(100*quiet/pairs),falseChangePct:round(100*halo/Math.max(quiet,1))}:{}),
  }
}

// A noisy pixel can score as extra detail on any one frame. Compare the
// gradients of two 32-frame averages at a fixed pose too. Report the
// aligned component and correlation alongside total edge contrast.
async function fixedDetail(folder,oracle){
  const [w,h]=size, n=w*h, [from,to]=phases.still, count=to-from+1
  const sum=new Float64Array(n), ref=new Float64Array(n), square=new Float64Array(n)
  for(let frame=from;frame<=to;frame++){
    const image=await shot(folder,frame)
    const target=folder===oracle?image:await shot(oracle,frame)
    for(let p=0;p<n;p++){
      sum[p]+=image[p]
      square[p]+=image[p]*image[p]
      ref[p]+=target[p]
    }
  }
  let a=0,b=0,c=0,noise=0,difference=0,edges=0
  function pair(i,j){
    const g=sum[i]-sum[j], t=ref[i]-ref[j]
    edges+=Math.abs(g)
    a+=g*g
    b+=t*t
    c+=g*t
  }
  for(let p=0;p<n;p++){
    noise+=Math.max(0,square[p]/count-(sum[p]/count)**2)
    difference+=Math.abs(sum[p]-ref[p])
    if(p%w)pair(p,p-1)
    if(p>=w)pair(p,p-w)
  }
  const round=x=>+x.toFixed(5)
  return {meanEdge:round(edges/(count*((w-1)*h+w*(h-1)))),
    meanError:round(difference/(n*count)),deviation:round(Math.sqrt(noise/n)),
    correlation:round(c/Math.max(.001,Math.sqrt(a*b))),
    alignedContrast:round(c/Math.max(.001,b))}
}

function urlFor(site){
  const query=new URLSearchParams({start:site.ground?'landed':'air',at:site.at,heading:site.heading,time:'12:45',weather:site.weather})
  if(site.stand)query.set('stand',site.stand)
  if(site.day)query.set('day',site.day)
  if(site.pilot)query.set('camera','cockpit')
  return '/sandbox.html?'+query
}

const errors=[]
async function record(arm,name){
  const folder=join(out,name,arm),route=routes[name]
  mkdirSync(folder,{recursive:true})
  const url=urlFor(route)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(fixtures,'test-'+arm)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER,args:webGPUArgs()})
    const page=await browser.newPage({viewport,deviceScaleFactor:dpr})
    const problems=[]
    const stop=e=>{
      problems.push(String(e).slice(0,400))
      void page.evaluate(()=>{if(window.aaRun)window.aaRun.done=true}).catch(()=>{})
    }
    await watchRenderer(page,stop)
    if(cost)await page.addInitScript(watchResolve)
    const input=JSON.stringify({site:route,size,frames,film,cost})
    await page.addInitScript({content:'('+capture.toString()+')('+input+','+readCanvas.toString()+')'})
    await page.goto(new URL(url,server.resolvedUrls.local[0]).href)
    await page.waitForFunction(()=>window.aaRun?.done||window.aaRun?.losses,null,{timeout:240000})
    const run=await page.evaluate(()=>window.aaRun)
    const report={...run,arm,route,url,viewport,dpr,host:machine(browser),device:await rendererDevice(page,problems)}
    if(cost && !problems.length && !run.losses)report.timer=await page.evaluate(()=>window.collectCost())
    writeFileSync(join(folder,'controls.json'),JSON.stringify(report))
    assert.deepEqual(problems,[])
    validate(report,undefined,arm)
    if(cost){
      const {timer}=report
      const expected=['linear','ssaa','fxaa'].includes(arm)?arm:'temporal'
      assert.equal(timer.method,expected)
      assert.equal(timer.scope,report.renderer==='raysynapse'?'camera through resolve':'resolve')
      if(!timer.available){
        console.log(name,arm,run.gpu,timer.reason)
        return
      }
      assert.deepEqual(timer.samples.map(s=>s.index),Array.from({length:104},(_,i)=>23+i))
      assert.deepEqual(timer.viewport,[0,0,...run.frames[0].control.output])
      const times=timer.samples.map(s=>s.ms).sort((a,b)=>a-b)
      assert(times.every(x=>x>=0&&Number.isFinite(x)))
      // Keep small and zero readings. Selecting only the positive ones
      // biases a short shader upward on coarse guest clocks.
      const median=(times[51]+times[52])*.5
      console.log(name,arm,run.gpu,timer.scope,median,times.filter(t=>t<.001).length+' below 1 us')
      return
    }
    const n=await page.evaluate(()=>window.aaFilm.length)
    assert.equal(n,frames-23+film.length)
    for(let offset=0;offset<n;offset+=5){
      const batch=await page.evaluate(k=>window.aaFilm.slice(k,k+5),offset)
      for(const [i,png] of batch)writeFileSync(join(folder,i+'.png'),Buffer.from(png,'base64'))
    }
    console.log(name,arm,run.gpu,run.frames[0].render,run.frames[0].control.output)
  }finally{await browser?.close();await server.close()}
}
async function score(name){
  const base=join(out,name),summary={}
  const report=arm=>JSON.parse(readFileSync(join(base,arm,'controls.json')))
  const ref=report(arms[0])
  if(cost){
    for(const arm of arms){
      const run=report(arm)
      validate(run,ref,arm)
      if(!run.timer.available){
        summary[arm]={gpu:run.gpu,available:false,reason:run.timer.reason}
        continue
      }
      const values=run.timer.samples.map(s=>s.ms).sort((a,b)=>a-b)
      assert.equal(values.length,104)
      const interval=run.frames[126].ms-run.frames[22].ms
      summary[arm]={gpu:run.gpu,render:run.frames[0].render,output:run.frames[0].control.output,
        median:(values[51]+values[52])*.5,belowMicrosecond:values.filter(v=>v<.001).length,
        mean:values.reduce((a,b)=>a+b)/values.length,interval}
    }
    for(const arm of arms)assert.equal(report(arm).timer.scope,ref.timer.scope,'Different GPU intervals')
    writeFileSync(join(base,'times.json'),JSON.stringify({name,viewport,dpr,scope:ref.timer.scope,summary},null,2))
    return
  }
  const oracle=arms.includes('ssaa')?join(base,'ssaa'):undefined
  for(const arm of arms){
    const folder=join(base,arm),run=report(arm)
    validate(run,ref,arm)
    const result=summary[arm]={render:run.frames[0].render,output:run.frames[0].control.output}
    for(const [label,times] of Object.entries(phases))result[label]=await analyse(folder,oracle,times)
    if(oracle&&!run.route.animate)result.fixed=await fixedDetail(folder,oracle)
  }
  writeFileSync(join(base,'summary.json'),JSON.stringify({name,dpr,viewport,summary},null,2))
  for(const [arm,r] of Object.entries(summary))console.log(name,arm,r.still.edge,r.still.spikePercent,r.turn.mae,r.slow.changeError,r.turn.changeError)
}
for(const name of names){
  assert(Object.hasOwn(routes,name),name)
  const before=errors.length
  for (const arm of arms){
    if(process.env.ANALYSE==='1')break
    if(!cost&&process.env.CONTINUE==='1'&&existsSync(join(out,name,arm,'139.png')))continue
    try{await record(arm,name)}catch(e){
      console.error(name,arm,e.message.slice(0,320))
      errors.push([name,arm])
    }
  }
  if(before===errors.length&&process.env.CAPTURE!=='1'){
    try{await score(name)}catch(e){console.error(name,e.stack.slice(0,650));errors.push([name,'score'])}
  }
}
if(errors.length){console.error(errors);process.exitCode=1}
