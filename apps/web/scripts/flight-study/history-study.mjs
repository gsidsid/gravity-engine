// Test how much of the prior material could possibly be used as is.
// CPU readbacks intentionally destroy cadence. These files never enter
// timing reports. Use one launch per motion and the production framebuffer.
// node scripts/flight-study/history-study.mjs BUILD forest OUT --channel chrome
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {cpus,platform,totalmem} from 'node:os'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes} from './route.mjs'
import {depthReader} from './hidden-page.mjs'
import {compareHistory} from './pixel-history.mjs'

export function recordHistory(options,depthReader,compare){
  const result=window.__historyStudy={observations:[],errors:[],cameras:[],identity:[]}
  const check=(ok,why)=>{if(!ok)throw Error(why)}
  const required=new Set(options.poses.flatMap(i=>[i,...options.ages.map(n=>i-n)]))
  const memory=new Map()
  const checkFrame=(lumen,gl,engine,scene,camera)=>{
    check(scene.activeCamera===camera&&engine._currentRenderTarget===lumen.targets?.main,'Wrong main target')
    const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    check(draw&&gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===draw&&
      !gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)&&!gl.getParameter(gl.SAMPLES)&&
      !gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'Invalid WebGL state')
    check(!gl.getParameter(gl.PACK_ROW_LENGTH)&&!gl.getParameter(gl.PACK_SKIP_ROWS)&&
      !gl.getParameter(gl.PACK_SKIP_PIXELS),'Unsupported read layout')
    return draw
  }
  function attach({scene,lumen,camera}){
    const engine=scene.getEngine(),gl=engine._gl,light=lumen.light
    let initial,attachment,pack,chart
    function capture(index,log){
      const target=checkFrame(lumen,gl,engine,scene,camera)
      const {w,h}=lumen.targets
      check(w===options.width&&h===options.height,'Resolution changed')
      if(!pack){
        initial=target
        attachment=gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,
          gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
        for(let i=0;i<4;i++){
          const get=k=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,k)
          check(get(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===(i?gl.UNSIGNED_NORMALIZED:gl.FLOAT)&&
            get(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)===(i?8:16),'Unexpected material target')
        }
        pack=depthReader(gl,w,h)
      }
      check(target===initial&&attachment===gl.getFramebufferAttachmentParameter(
        gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME),'Changed depth storage')
      const fixed=[lumen.frame.site,lumen.frame.ground].find(x=>x?.isEnabled())
      if(!chart)chart=fixed
      check(fixed&&chart===fixed,'Changed or missing world anchor')
      const slot=index%(Math.max(...options.ages)+1),oldest=memory.get(slot)
      const original=oldest?.original??[new Float32Array(w*h*4),...Array.from({length:4},()=>new Uint8Array(w*h*4))]
      const which=gl.getParameter(gl.READ_BUFFER)
      try{
        for(let i=0;i<4;i++){
          gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
          gl.readPixels(0,0,w,h,gl.RGBA,i?gl.UNSIGNED_BYTE:gl.FLOAT,original[i])
        }
      }finally{gl.readBuffer(which)}
      pack(original[4])
      checkFrame(lumen,gl,engine,scene,camera)
      const view=camera.getViewMatrix()
      const screen=view.multiply(lumen.drawn)
      const position=camera.globalPosition.asArray()
      const cameraState={w,h,index,mode:log.mode,near:camera.minZ,far:camera.maxZ,eye:position,
        jitter:[...lumen.jitter],sight:[...view.m],projection:[...lumen.drawn.m],site:[...lumen.last.site.m]}
      result.cameras.push(cameraState)
      const current={...cameraState,original,siteClip:lumen.last.site.multiply(screen)}
      memory.set(slot,current)
      if(!options.poses.includes(index))return
      // This identity test uses the same world-to-site transform as the
      // real comparison. A misplaced pixel centre or ignored jitter fails.
      const lookup=prior=>[...lumen.toSite.multiply(prior.siteClip).m]
      const identity=compare({...current,toOld:lookup(current)},current)
      result.identity.push({index,...identity.total})
      const c=identity.total
      check(c.all>0&&c.all+c.excluded+c.far===w*h,'Projection identity failed at '+index)
      for(const age of options.ages){
        const old=memory.get((index-age)%(Math.max(...options.ages)+1))
        check(old?.index===index-age&&old.mode===log.mode,'Missing old pose')
        const sample=compare({...current,toOld:lookup(old)},old)
        result.observations.push({mode:log.mode,index,age,...sample})
      }
    }
    lumen.light=function(...args){
      const log=window.__routeLog,index=log?.frames.length
      if(this.drawing&&!this.lit&&log?.startup?.warm&&!log.done&&required.has(index)&&!result.errors.length){
        try{
          check(!result.cameras.some(x=>x.index===index),'Duplicate primary material pass')
          capture(index,log)
        }catch(e){result.errors.push(String(e.stack||e).slice(0,800))}
      }
      return light.apply(this,args)
    }
  }
  addEventListener('DOMContentLoaded',()=>{
    const next=window.__afterFlightFrame
    let attached=false
    window.__afterFlightFrame=function(f){
      if(!attached&&f.canvas.dataset.state==='ready'){
        attach(f)
        attached=true
      }
      return next(f)
    }
  },{once:true})
}

export function reduceHistory(log,data,options){
  const {width:w,height:h,poses,ages,steps,mode}=options
  if(!log?.done||log.errors.length||!log.settle||log.mode!==mode||log.frames.length!==steps+1||
     !log.gpu||!options.software&&/swiftshader|llvmpipe|software/i.test(log.gpu)||
     log.frames.some(f=>f.issues?.length||f.output.join()!==[w,h].join()||f.render.join()!==[w,h].join())||
     !data||data.errors.length||data.observations.length!==poses.length*ages.length||
     data.identity.length!==poses.length)
    throw Error(data?.errors?.[0]||log.errors?.[0]||'Incomplete world, observation or camera')
  const totals={}
  for(const index of poses){
    const self=data.identity.find(x=>x.index===index)
    if(!self?.all||self.all+self.excluded+self.far!==w*h)throw Error('Invalid identity control')
    for(const age of ages){
      const row=data.observations.find(x=>x.index===index&&x.age===age&&x.mode===mode)
      if(!row)throw Error('Missing sample')
      for(const i of [index,index-age]){
        const f=log.frames[i],c=data.cameras.find(x=>x.index===i)
        if(!c||f.index!==i||!f.active||!f.low||!f.whole||!f.tiles?.covered||
           c.eye.some((v,k)=>Math.abs(v-f.eye[k])>.01)||c.sight.some((v,k)=>Math.abs(v-f.view[k])>.0001)||
           [0,5,10,11,14,15].some(k=>Math.abs(c.projection[k]-f.projection[k])>.0001))
          throw Error('History camera differs from actual route at '+i)
      }
      const t=row.total,q=row.quads
      if([...Object.values(t),...Object.values(q)].some(v=>!Number.isSafeInteger(v)||v<0)||
         t.pixels!==w*h||q.groups!==Math.floor(w/2)*Math.floor(h/2)||
         t.excluded+t.far+t.outside+t.oldSky+t.occluded+t.behind+t.otherClass+t.overlap!==w*h||
         t.all>t.material||t.material>t.base||t.all>t.loose1||t.loose1>t.loose4||
         t.loose4>t.overlap||q.overlap>q.eligible||q.all>q.loose1||q.loose1>q.loose4||q.loose4>q.overlap)
        throw Error('Unbalanced samples')
      const sum=totals[age]??={pixels:{},quads:{}}
      for(const [counts,values] of [[sum.pixels,t],[sum.quads,q]])for(const [k,v] of Object.entries(values))
        counts[k]=(counts[k]??0)+v
    }
  }
  return totals
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    channel:arg,steps:arg,warm:arg,poses:arg,mode:arg,width:arg,timeout:arg,lowStreet:flag,software:flag,
  }})
  const width=Number(v.width??1280),height=Math.round(width*9/16)
  const poses=(v.poses??'5,15,30,45,60,75,90,105,120').split(',').map(Number)
  const mode=v.mode??'timed',steps=Number(v.steps??120),warm=Number(v.warm??45)
  if(!out||!['city','dune','forest'].includes(site)||!['timed','zoom'].includes(mode)||
    !v.software&&(width!==1280||steps!==120||warm!==45)||
    !poses.length||new Set(poses).size!==poses.length||poses.some(i=>!Number.isSafeInteger(i)||i<4||i>steps))
    throw Error('Expected BUILD SITE NEW_DIR [--mode timed|zoom]')
  const options={site,width,height,poses,mode,steps,warm,ages:[1,2,4],software:!!v.software}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const report={options,cpu:cpus()[0].model,cores:cpus().length,ram:totalmem(),platform:platform(),errors:[],
    scope:'Untimed full material captures. Old UV from current depth, world anchor, and actual jitter. One nearest historical texel, no search. No identity guarantee for intersecting static and moving geometry. Every approval would still need an independent picture and timing study.'}
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(platform()==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    report.version=browser.version()
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    await page.addInitScript({content:'('+recordHistory+')('+JSON.stringify(options)+','+depthReader+','+compareHistory+')'})
    const [log]=await runRoutes({page,site,url:'http://127.0.0.1:'+server.httpServer.address().port,
      modes:[mode],steps,warm,rate:steps/4,lowStreet:v.lowStreet,timeout:Number(v.timeout??520)*1000,settle:true})
    report.data=await page.evaluate(()=>window.__historyStudy)
    report.gpu=log.gpu
    delete log.timing
    writeFileSync(join(out,'route.json'),JSON.stringify(log))
    report.totals=reduceHistory(log,report.data,options)
  }catch(e){report.errors.push(String(e.stack||e).slice(0,990))}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'history.json'),JSON.stringify(report))
    console.log(JSON.stringify({site,mode,gpu:report.gpu,totals:report.totals,errors:report.errors}))
    if(report.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
