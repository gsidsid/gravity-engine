// Run in apps/web with a production --dist. The browser device stays muted.
// Observe uploads and draws instead of patching the simulation or its clock.
// This deliberately instrumented run measures behavior, never frame pacing.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { stands, rise, beaconSites } from '../src/sandbox/berths/operations.ts'
import sites from '../src/sandbox/servicing/footprints.json' with { type: 'json' }

const string = {type:'string'}, flag = {type:'boolean'}
const {values:opt,positionals} = parseArgs({allowPositionals:true, options:{
  dist:string,out:string,width:string,height:string,rounds:string,warm:string,timeout:string,
  capture:flag,opening:flag,help:flag
}})
if (opt.help) {
  console.log("node scripts/berth-effects.mjs [--dist dist] [--out artifacts/berth-effects] [--width 1280 --height 720] [--rounds 1] [--warm 600] [--timeout 900000] [--capture] [--opening] ['dustport&stand=C4' 'snowport&stand=F1']")
  console.log('--opening stops after the moving-door checks. With no flag, wait for the full handling sequence.')
  process.exit(0)
}
const width = Number(opt.width ?? 1280), height = Number(opt.height ?? 720),
  rounds = Number(opt.rounds ?? 1), timeout = Number(opt.timeout ?? 900000),
  warm = Number(opt.warm ?? 600)
for(const n of [width,height,rounds,timeout])assert(Number.isInteger(n)&&n>0)
assert(Number.isInteger(warm)&&warm>=0)
const out = resolve(opt.out ?? 'artifacts/berth-effects')
const flights = (positionals.length?positionals:['dustport&stand=C4','snowport&stand=F1']).map(flight=>{
  const params=new URLSearchParams('flight='+flight)
  const mission=params.get('flight'), id=params.get('stand')
  const theme={dustport:'badlands',snowport:'ice'}[mission]
  const bay=theme&&stands(theme).find(b=>b.id===id&&b.type==='bay')
  assert(bay,'Select a bay in dustport or snowport')
  const workers=sites[theme].filter(r=>r[6]===id&&r[7]==='operator')
  assert(workers.length)
  return {flight,mission,theme,bay,workers,beacons:beaconSites(bay),hoist:bay.capital?.hoist??rise}
})

// Runs before any production script. The only audio taps are unconnected
// analyser outputs, which leave the real sources, gains and mixer in place.
function observe({bay,workers,beacons,hoist}) {
  const r=window.berthProbe={
    phases:[],audio:{},ranges:{},draws:{bearing:0,room:0,cloud:0,air:0},
    faults:[],started:false
  }
  const record=(key,value)=>{
    if(!Number.isFinite(value)){if(!r.faults.includes(key))r.faults.push(key);return}
    const range=r.ranges[key]??={min:value,max:value}
    if(value<range.min)range.min=value
    if(value>range.max)range.max=value
  }
  const taps=new Set(), links=new WeakMap(), connect=AudioNode.prototype.connect
  const listen=(key,gain)=>{
    const analyser=gain.context.createAnalyser()
    analyser.fftSize=2048
    connect.call(gain,analyser)
    const stats=r.audio[key]??={starts:0,ended:0,peak:0,maxGain:0}
    stats.starts++
    const tap={gain,analyser,samples:new Float32Array(analyser.fftSize),stats}
    taps.add(tap)
    return tap
  }
  AudioNode.prototype.connect=function(to,...args){
    const result=connect.call(this,to,...args)
    links.set(this,to)
    if(this instanceof GainNode && to===this.context.destination)listen('master',this)
    return result
  }
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
    const result=start.apply(this,args)
    const filter=links.get(this), gain=links.get(filter), b=this.buffer
    // interlock() generates a 1 s pinion and two offset 2.74 s horns.
    // Their first audible samples start at 63 ms and 484 ms respectively.
    if(!this.loop||b?.numberOfChannels!==1||!(filter instanceof BiquadFilterNode)||
       !(gain instanceof GainNode)||Math.abs(filter.Q.value+3.6)>.01)return result
    let name
    if(Math.abs(b.duration-1)<.001)name='rack'
    if(Math.abs(b.duration-2.74)<.001){
      const attack=b.getChannelData(0).findIndex(n=>Math.abs(n)>.0001)/b.sampleRate
      if(Math.abs(attack-.063)<.02)name='nearHorn'
      if(Math.abs(attack-.484)<.02)name='farHorn'
    }
    if(name){
      const tap=listen(name,gain)
      tap.stats.duration=b.duration
      this.addEventListener('ended',()=>{
        tap.stats.ended++
        taps.delete(tap)
      },{once:true})
    }
    return result
  }
  const gl=WebGL2RenderingContext.prototype
  const programs=new WeakMap(), uniforms=new WeakMap(), current=new WeakMap()
  const watch=new Set(['room','inside','airflow','jets','settling','thrust','drift','warning',
    'bearing','beam','airJets','airWakeFlow','airWind','creepAt'])
  const get=gl.getUniformLocation, use=gl.useProgram
  gl.getUniformLocation=function(program,name){
    const location=get.call(this,program,name)
    const key=name.replace(/\[0\]$/,'')
    if(location&&watch.has(key)){
      if(!programs.has(program))programs.set(program,{})
      uniforms.set(location,{values:programs.get(program),key})
    }
    return location
  }
  gl.useProgram=function(program){
    const result=use.call(this,program)
    current.set(this,program)
    return result
  }
  for(const name of ['uniform1f','uniform3f','uniform4f','uniform4fv']){
    const set=gl[name]
    gl[name]=function(loc,...args){
      const meta=uniforms.get(loc)
      if(meta)meta.values[meta.key]=name==='uniform4fv'?args[0]:args
      return set.call(this,loc,...args)
    }
  }
  const draw=(u)=>{
    if(!u||!r.started)return
    if(u.bearing?.[3]>0&&u.beam){
      r.draws.bearing++
      record('beaconCos',u.bearing[0])
      record('beaconSin',u.bearing[1])
      record('warningPower',u.bearing[3])
    }
    if(u.room&&u.inside?.[0]>0){
      r.draws.room++
      const [deck,aperture,open,ice]=u.room
      record('open',open)
      record('deck',deck)
      record('snow',ice)
      if(u.drift?.[2]>0&&u.airflow?.[3]>0){
        r.draws.cloud++
        record('cloudEnergy',u.drift[2])
        record('shutterSpeed',u.airflow[3])
        if(u.warning?.length===16)record('projectedCos',u.warning[2])
      }
      if(aperture>0){
        record('current',u.jets?.[2]??0)
        record('extraction',u.thrust?.[3]??0)
        record('floorWash',u.thrust?.[1]??0)
        record('handling',(u.settling?.[0]??0))
        if((u.settling?.[0]??0)>0)record('closing',open)
      }
    }
    if(u.airJets?.[3]>0&&u.airWind){
      r.draws.air++
      record('jet',u.airJets[3])
      if(u.airWakeFlow)record('wake',Math.hypot(...u.airWakeFlow.slice(0,3)))
    }
    if(u.creepAt?.[3]>0)record('groundDrift',u.creepAt[3])
  }
  for(const method of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const issue=gl[method]
    gl[method]=function(...args){
      const result=issue.apply(this,args)
      draw(programs.get(current.get(this)))
      return result
    }
  }
  // Decode the surveyed instance poses that Babylon sends to WebGL,
  // independently of the room shader and HUD. Use the inner east leaf.
  const c=bay.capital, track=c?c.roof-(c.leaves-1)*8:102,
    startX=c?(c.u+8)/(2*c.leaves):16.5,travel=c?c.u+16:67.5
  const close=(x,y)=>Math.abs(x-y)<.005
  const upload=gl.bufferSubData
  gl.bufferSubData=function(target,offset,data,...args){
    const result=upload.call(this,target,offset,data,...args)
    if(!r.started||target!==this.ARRAY_BUFFER||!data?.byteLength||data.byteLength%64||
       data.byteLength>65536||data.byteOffset%4)return result
    const m=data instanceof Float32Array?data:new Float32Array(data.buffer??data,data.byteOffset,data.byteLength/4)
    for(let k=0;k<m.length;k+=16){
      if(m[k+15]!==1||m[k+3]||m[k+7]||m[k+11])continue
      const x=m[k+12],y=m[k+13],z=m[k+14]
      if(close(z,bay.z)){
        const opening=(x-bay.x-startX)/travel
        if(close(y,track)&&opening>=-.001&&opening<=1.001)record('leaf',opening)
        if(close(x,bay.x)&&y>=bay.deck-.01&&y<=bay.deck+hoist+.01)record('lift',y-bay.deck)
      }
      for(const [a,b,,,base] of workers)if(close(a,x)&&close(b,z))record('operatorLift',y-base)
      const [a,b,d]=beacons[0]
      if(close(a,x)&&close(b,y)&&close(d,z))record('rotorCos',m[k]/(c?2.22:1))
    }
    return result
  }
  const canvas=()=>document.getElementById('space')
  function sample(){
    if(r.started){
      const d=document.querySelector('main')?.dataset
      const phase=document.querySelector('.arrival-controls [data-phase]')?.dataset.phase
      if(phase&&r.phases.at(-1)?.phase!==phase)
        r.phases.push({phase,clock:Number(d.clock),status:d.status,at:Math.round(performance.now())})
      if(phase==='Servicing'||phase==='Secured')record('stoppedClock',Number(d.clock))
      if(canvas()?.dataset.state==='lost'&&!r.faults.includes('context'))r.faults.push('context')
      for(const {gain,analyser,samples,stats} of taps){
        stats.maxGain=Math.max(stats.maxGain,gain.gain.value)
        analyser.getFloatTimeDomainData(samples)
        for(const v of samples)stats.peak=Math.max(stats.peak,Math.abs(v))
      }
    }
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
}

function verify(result){
  const {evidence:r,theme,hoist}=result
  const checks=result.checks={}
  const high=key=>r.ranges[key]?.max
  const low=key=>r.ranges[key]?.min
  const span=key=>high(key)-low(key)
  const phase=name=>r.phases.findIndex(p=>p.phase===name)
  const plays=key=>r.audio[key]?.peak>1e-7&&r.audio[key].maxGain>0
  checks.doorMoves=span('leaf')>.25&&span('open')>.25
  checks.warningDrawn=r.draws.bearing>1&&span('beaconCos')>.5&&span('beaconSin')>.5
  checks.warningInCloud=span('projectedCos')>.5
  checks.cloudStirred=r.draws.cloud>1&&high('cloudEnergy')>0&&high('shutterSpeed')>0
  checks.correctMaterial=low('snow')===(theme==='ice'?1:0)&&span('snow')===0
  checks.horns=plays('nearHorn')&&plays('farHorn')
  checks.drive=plays('rack')
  checks.output=plays('master')
  if(!opt.opening){
    checks.phases=['Opening','Open','Inside','Servicing','Secured'].every((name,i,names)=>
      phase(name)>(i?phase(names[i-1]):-1))
    checks.landed=result.end.status==='Ended'&&span('stoppedClock')<.001
    checks.service=high('handling')>=(hoist>rise?28:11)
    checks.doorCloses=low('closing')<.01&&high('closing')>.98
    checks.lift=span('lift')>hoist*.97&&span('deck')>hoist*.97
    checks.operators=span('operatorLift')>hoist*.9
    checks.jetCurrent=high('current')>0&&high('floorWash')>0
    checks.extractor=high('extraction')>.95
    checks.silenced=['nearHorn','farHorn','rack'].every(key=>r.audio[key]?.starts===r.audio[key]?.ended)
  }
  checks.clean=!r.faults.length&&!result.errors.length
  const failed=Object.keys(checks).filter(key=>!checks[key])
  assert.deepEqual(failed,[], 'Missing evidence for '+failed.join(', '))
}

mkdirSync(out,{recursive:true})
const dist=resolve(opt.dist??'dist')
const server=await preview({configFile:false,logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
const url='http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='
const report={dist,width,height,opening:!!opt.opening,muted:true,results:[]}
const save=()=>writeFileSync(join(out,'berth-effects.json'),JSON.stringify(report,null,2)+'\n')
let browser
async function run(flight,round){
  const {mission,bay,theme,hoist}=flight
  const key=mission+'-'+bay.id+'-'+round
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.setDefaultTimeout(timeout)
  const r={key,flight:flight.flight,theme,hoist,errors:[],pictures:{}}
  report.results.push(r)
  let signal
  const failed=new Promise(resolve=>signal=resolve)
  const fault=e=>{
    if(r.errors.length<12)r.errors.push(String(e).slice(0,1000))
    signal(new Error(r.errors[0]))
  }
  page.on('pageerror',fault)
  page.on('crash',()=>fault('Browser page crashed'))
  page.on('console',m=>{
    if(m.type()==='error'||/INVALID_|feedback loop|incomplete framebuffer|CONTEXT_LOST_WEBGL|Spatial flight effects unavailable/i.test(m.text()))fault(m.text())
  })
  const until=async(check,arg)=>{
    const result=await Promise.race([page.waitForFunction(check,arg),failed])
    if(result instanceof Error)throw result
    await result.dispose()
  }
  const state=()=>page.evaluate(()=>({
    ...document.getElementById('space').dataset,
    ...document.querySelector('main').dataset
  }))
  const snapshot=async()=>{
    r.evidence=await page.evaluate(()=>window.berthProbe)
    r.end=await state()
    save()
  }
  async function mark(phase){
    console.log(key,phase)
    if(opt.capture){
      const name=key+'-'+phase+'.png'
      await page.screenshot({path:join(out,name),timeout:30000})
      r.pictures[phase]=name
    }
    await snapshot()
  }
  try{
    await page.addInitScript(observe,flight)
    await page.goto(url+flight.flight,{waitUntil:'domcontentloaded'})
    await until(()=>{
      const d=document.querySelector('#space')?.dataset
      return d?.state==='ready'&&d.scenery==='whole'
    })
    if(warm)await page.waitForTimeout(warm)
    r.start=await state()
    assert.equal(r.start.mission,mission)
    assert.equal(r.start.stand,bay.id)
    await page.evaluate(()=>{window.berthProbe.started=true})
    await page.getByRole('button',{name:'Auto-land',exact:true}).click()
    await until(()=>Number(document.querySelector('main').dataset.clock)>.5)
    await until(()=>window.berthProbe.phases.some(p=>p.phase==='Opening'))
    await until(()=>window.berthProbe.ranges.open?.max>.6||window.berthProbe.phases.some(p=>p.phase==='Open'))
    await mark('opening')
    await until(()=>window.berthProbe.phases.some(p=>p.phase==='Open'))
    if(!opt.opening){
      await until(()=>window.berthProbe.phases.some(p=>p.phase==='Inside'))
      await mark('inside')
      await until(()=>window.berthProbe.phases.some(p=>p.phase==='Servicing'))
      // Mid-cycle evidence must include shutter and lift motion, even
      // at low frame rates where the handling clock trails wall time.
      await until((mid)=>window.berthProbe.ranges.handling?.max>=mid||
        window.berthProbe.phases.some(p=>p.phase==='Secured'),bay.capital?12:6)
      await mark('servicing')
      await until(()=>window.berthProbe.phases.some(p=>p.phase==='Secured'))
      await page.waitForTimeout(650)
      await mark('secured')
    }else await mark('open')
    verify(r)
    console.log(key,'passed',r.checks)
  }catch(error){
    r.failure=String(error).slice(0,1300)
    console.error(key,r.failure)
    process.exitCode=1
    await snapshot().catch(()=>{})
    await page.screenshot({path:join(out,key+'-failure.png'),timeout:5000}).catch(()=>{})
  }finally{
    save()
    await page.close()
  }
}
try {
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',args:['--mute-audio']})
  report.browser=browser.version()
  for(let round=1;round<=rounds;round++)for(const flight of flights)await run(flight,round)
}finally{
  await browser?.close()
  await server.close()
}
