// Fresh renderer per arm to avoid using a treatment shader or its branch
// in the reference. No GL state queries in the measured loop. This tests
// elapsed callback intervals, not isolated shader cost or display latency.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {runRoute,matchRoutes} from './route.mjs'
import {installOptics,checkOptics} from './optics-study.mjs'
import {identifySunPass,sunSource,sunGraph,checkSun} from './sun-source.mjs'
import {timedProbe,irradianceSource,probeCache,checkCache} from './sun-irradiance.mjs'

export function timedPlan(v){
  const arms=(v.variant??'A,B').split(',')
  if(!arms.every(k=>['A','B','C','D'].includes(k))||new Set(arms).size!==arms.length||arms.length===1&&v.reverse)
    throw Error('Expected distinct --variant choices A,B,C,D or --reverse with multiple variants')
  if(v.reverse)arms.reverse()
  return ['stock',...arms,'stock']
}

export function timedSun(variant,identify,edit,graph,build,convolve,cache){
  const {skip,edited,mark,remap}=graph
  const api=WebGL2RenderingContext.prototype,source=api.shaderSource,attach=api.attachShader
  const shaders=new WeakMap(),programs=new WeakMap()
  const shaderTexts=new WeakMap(),texts=new WeakMap()
  api.shaderSource=function(shader,text){
    const pass=identify(text)?.pass
    if(variant==='C'){
      if(pass==='trace')shaderTexts.set(shader,{fs:text})
      else if(text.includes('gl_Position'))shaderTexts.set(shader,{vs:text})
    }
    if(pass){
      const next=edit(text,pass,variant)
      if(edited(pass)!==(text!==next))throw Error('Wrong timed shader '+pass)
      shaders.set(shader,pass)
      text=next
    }
    return source.call(this,shader,text)
  }
  api.attachShader=function(program,shader){
    if(shaders.has(shader))programs.set(program,shaders.get(shader))
    if(shaderTexts.has(shader))texts.set(program,{...texts.get(program),...shaderTexts.get(shader)})
    return attach.call(this,program,shader)
  }
  let frame
  function install({lumen,scene}){
    const {bind,draw,stages}=lumen
    const watched=['trace','gather','smooth','shade','resolve']
    for(const stage of watched){
      const p=stages[stage].effect.getPipelineContext()?.program
      if(programs.get(p)!==stage)throw Error('Unrecognized timed stage '+stage)
    }
    const update=variant==='C'?build({lumen,scene},texts,convolve,cache,source,attach):undefined
    // Only these two effects use an input whose source has changed.
    for(const stage of ['shade','film']){
      const fx=stages[stage].effect,original=fx._bindTexture
      fx._bindTexture=function(name,tex,...args){
        if(frame)tex=remap(stage,tex,lumen.targets,frame)
        return original.call(this,name,tex,...args)
      }
    }
    const noop=()=>sink,sink=new Proxy({},{get:()=>noop})
    let current,omit
    lumen.bind=function(stage,target,...args){
      if(omit)throw Error('Skipped draw not consumed')
      if(stage==='trace')frame={sun:{},counts:{}}
      current=stage
      if(frame&&skip(stage,frame)){
        omit=true
        return sink
      }
      const fx=bind.call(this,stage,target,...args)
      if(frame&&watched.includes(stage)){
        if(programs.get(fx.getPipelineContext()?.program)!==stage)
          throw Error('Changed timed program '+stage)
        if(edited(stage))mark(frame,stage)
      }
      return fx
    }
    lumen.draw=function(...args){
      const stage=current
      current=undefined
      if(omit){omit=false;return}
      if(stage==='trace'&&update)update(frame)
      if(frame&&stage)frame.counts[stage]=(frame.counts[stage]??0)+1
      return draw.apply(this,args)
    }
    // No pre-ready history or launch lighting contributes to a measured arm.
    lumen.reset=lumen.freshPaths=true
  }
  return {install,observe(f,row){
    if(!frame)throw Error('Missing timed frame')
    row.sun=frame.sun
    row.stages=frame.counts
    if(variant==='C')row.probe=frame.probe
    frame=undefined
  }}
}

export function timedScript(variant,inner){
  const trial='('+timedSun+')('+JSON.stringify(variant)+','+identifySunPass+','+sunSource+
    ',('+sunGraph+')('+JSON.stringify(variant)+'),'+timedProbe+','+irradianceSource+',('+probeCache+')())'
  return '('+installOptics+')('+JSON.stringify([{inner}])+',false,'+trial+')'
}

export function checkTimed(log,variant,options){
  const errors=checkOptics(log,{inner:options.output},options)
  if(errors.length||!log.timed||log.shots.length||log.timing?.n!==options.steps||
    !log.gpu||!options.software&&/swiftshader|llvmpipe|software/i.test(log.gpu))
    throw Error('Invalid timed '+variant+': '+errors.slice(0,4).join(', '))
  const need={trace:1,gather:variant==='stock'||variant==='D'?1:0,smooth:variant==='stock'?4:variant==='D'?2:0,shade:1,
    resolve:1,shrink:6,grow:variant==='B'?0:5,meter:1,film:1}
  for(const row of log.frames){
    checkSun(row,{variant})
    for(const [stage,n] of Object.entries(need)){
      if((row.stages?.[stage]??0)!==n)throw Error('Wrong '+stage+' count at '+row.index)
    }
  }
  if(variant==='C')return checkCache(log.frames)
}

export async function runSunTimes(){
  const arg={type:'string'},flag={type:'boolean'}
  const {positionals:[build,site,out],values:v}=parseArgs({allowPositionals:true,options:{
    lowStreet:flag,zoom:flag,software:flag,reverse:flag,timed:flag,variant:arg,channel:arg,width:arg,
    steps:arg,warm:arg,rate:arg,
  }})
  const width=Number(v.width??1280),height=width*9/16,steps=Number(v.steps??120),warm=Number(v.warm??32)
  const rate=Number(v.rate??steps/4),mode=v.zoom?'zoom':'timed',lowStreet=!!v.lowStreet
  if(!v.timed||!out||!['city','forest','dune'].includes(site)||lowStreet&&site!=='city'||
    !Number.isInteger(width)||width%32||width<320||width>1280||!Number.isInteger(warm)||warm<24)
    throw Error('Use BUILD forest|city|dune OUT --timed [--variant C,D --zoom --lowStreet]')
  const arms=timedPlan(v)
  const options={output:[width,height],steps,warm,rate,site,mode,lowStreet,arms,software:!!v.software,photos:false}
  const report={options,groups:[],errors:[],
    scope:'One fresh page per arm. Fixed native surfaces, callback intervals including streaming. No GL timer, duplicate draws or image readback. Same texture allocations as stock, skipped passes retain JS setup. Compare imagery separately using paired mode.'}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  mkdirSync(out)
  const save=(n,x)=>writeFileSync(join(out,n+'.json'),JSON.stringify(x,null,2))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser,first
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    report.browser=browser.version()
    for(const [i,variant] of arms.entries()){
      const label=i+'-'+variant,group={label,variant,errors:[]}
      report.groups.push(group)
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
      try{
        await page.addInitScript({content:timedScript(variant,options.output)})
        const log=await runRoute({page,site,mode,steps,rate,warm,lowStreet,
          url:'http://127.0.0.1:'+server.httpServer.address().port,timeout:600000})
        save(label,log)
        Object.assign(group,{gpu:log.gpu,timing:log.timing,issues:log.issues,
          stages:log.frames[0]?.stages,sun:log.frames[0]?.sun})
        group.cache=checkTimed(log,variant,options)
        if(i===0)first=log
        else if(!first||first.gpu!==log.gpu)throw Error('Missing matching initial control')
        else group.errors.push(...matchRoutes(first,log))
      }catch(e){group.errors.push(String(e.stack??e).slice(0,1200))}
      finally{await page.close().catch(()=>{})}
      console.log('sun times',JSON.stringify(group))
      report.errors.push(...group.errors.map(e=>label+' '+e))
      save('summary',report)
    }
    if(!report.errors.length){
      const ms=g=>g.timing.elapsed/steps
      const start=ms(report.groups[0]),end=ms(report.groups.at(-1))
      report.controlDriftMs=end-start
      report.deltas=report.groups.slice(1,-1).map(g=>({variant:g.variant,ms:ms(g),
        savedFromFirst:start-ms(g),savedFromLast:end-ms(g)}))
      console.log('sun saved ms',JSON.stringify(report.deltas))
    }
  }catch(e){report.errors.push(String(e.stack??e).slice(0,1200))}
  finally{
    await browser?.close()
    await server.close()
    save('summary',report)
    if(report.errors.length)process.exitCode=1
  }
}
