// Capture the production fixture's first submission on Linux, then replay
// only WebGL2 calls on a fresh browser. No game build needed on replay.
// node scripts/flight-study/first-gl.mjs capture ../../game city city.gl.gz --software
// node scripts/flight-study/first-gl.mjs replay city.gl.gz report --channel chrome --modes link,nodraw,scissor,full,fenced
// Three first-use boundaries, identical draw stream:
// node scripts/flight-study/first-gl.mjs replay city.gl.gz parts --webkit --modes full,flushed,queued,grouped,full
// Private fixture data only. Use archives from your own instrumented build.
import { parseArgs } from 'node:util'
import { mkdirSync,readFileSync,writeFileSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { platform } from 'node:os'
import { chromium,webkit } from 'playwright'

function capture(){
  const get=HTMLCanvasElement.prototype.getContext
  let engine
  HTMLCanvasElement.prototype.getContext=function(...args){
    const gl=get.apply(this,args)
    if(this.id!=='space'||args[0]!=='webgl2'||!gl||engine)return gl
    engine=gl
    const log=window.__first={version:1,attrs:gl.getContextAttributes(),size:[this.width,this.height],
      commands:[],attributes:{},links:0,bytes:0,images:0,draws:0}
    let width=this.width,height=this.height,serial=0
    const keys=new WeakMap(),parts=[]
    const raw=(a,kind)=>{
      const bytes=new Uint8Array(a.buffer??a,a.byteOffset??0,a.byteLength).slice()
      const offset=log.bytes
      log.bytes+=bytes.length
      parts.push(bytes)
      return {kind,offset,length:bytes.length}
    }
    const encode=a=>{
      if(typeof a==='number'&&!Number.isFinite(a))return {numeric:String(a)}
      if(!a||typeof a!=='object')return a
      if(keys.has(a))return {ref:keys.get(a)}
      if(Array.isArray(a))return a.slice()
      if(ArrayBuffer.isView(a)||a instanceof ArrayBuffer)return raw(a,a.constructor.name)
      if(a instanceof ImageData||a instanceof HTMLImageElement||a instanceof HTMLCanvasElement||a instanceof OffscreenCanvas||a instanceof ImageBitmap){
        const w=a.naturalWidth||a.width,h=a.naturalHeight||a.height
        let image=a
        if(!(a instanceof ImageData)){
          const ctx=new OffscreenCanvas(w,h).getContext('2d')
          ctx.drawImage(a,0,0)
          image=ctx.getImageData(0,0,w,h)
        }
        log.images++
        return {...raw(image.data,'image'),w,h}
      }
      throw Error('Unknown argument '+a?.constructor?.name)
    }
    const names=new Set()
    for(let proto=Object.getPrototypeOf(gl);proto&&proto!==Object.prototype;proto=Object.getPrototypeOf(proto)){
      for(const key of Object.getOwnPropertyNames(proto))
        if(typeof Object.getOwnPropertyDescriptor(proto,key)?.value==='function')names.add(key)
    }
    for(const name of names){
      if(/^(constructor|is|check|readPixels|clientWaitSync|waitSync|fenceSync|deleteSync|flush|finish)/.test(name))continue
      if(name.startsWith('get')&&!['getExtension','getUniformLocation','getAttribLocation','getUniformBlockIndex'].includes(name))continue
      const fn=gl[name]
      gl[name]=function(...args){
        if(log.done||log.error)return fn.apply(this,args)
        const result=fn.apply(this,args)
        try{
          if(name==='getExtension'&&!result)return result
          if(width!==gl.canvas.width||height!==gl.canvas.height){
            width=gl.canvas.width
            height=gl.canvas.height
            log.commands.push(['resize',[width,height]])
          }
          const values=args.map(encode)
          let key
          if(name.startsWith('create')||name==='getUniformLocation'){
            if(result){key=++serial;keys.set(result,key)}
            else if(name!=='getUniformLocation')throw Error('Failed creation')
          }
          if(name==='getAttribLocation'&&result>=0)(log.attributes[values[0].ref]??={})[args[1]]=result
          if(name==='getUniformBlockIndex')key=result
          if(name==='linkProgram')log.links++
          if(/^draw(Arrays|Elements)/.test(name))log.draws++
          log.commands.push([name,values,key])
        }catch(e){log.error=name+': '+String(e)}
        return result
      }
    }
    gl.canvas.addEventListener('webglcontextlost',()=>{log.error='Context lost during capture'})
    window.__afterFlightFrame=f=>{
      if(log.done)return
      window.__holdFlight=true
      log.done=true
      log.frame={meshes:f.scene.meshes.length,size:[f.canvas.width,f.canvas.height],launch:f.canvas.dataset.launch,
        device:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)}
      if(f.canvas!==gl.canvas||!log.draws||gl.getError()||gl.isContextLost())log.error??='Invalid first frame'
      const blob=new Blob(parts)
      parts.length=0
      window.__readChunk=async i=>{
        const b=new Uint8Array(await blob.slice(i,i+1024*1024).arrayBuffer())
        if(b.toBase64)return b.toBase64()
        let text=''
        for(let k=0;k<b.length;k+=32768)text+=String.fromCharCode(...b.subarray(k,k+32768))
        return btoa(text)
      }
    }
    return gl
  }
}

async function captureScene(build,site,out){
  const query={city:'spaceport',forest:'forest&day=7',dune:'dune'}[site]
  if(!query)throw Error('Expected city, forest or dune')
  const {preview}=await import('vite')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await launch()
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
    page.on('pageerror',e=>console.error(String(e)))
    await page.addInitScript(capture)
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+query,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.__first?.done||window.__first?.error,null,{timeout,polling:250})
    const header=await page.evaluate(()=>window.__first)
    if(header.error)throw Error(header.error)
    header.site=site
    const pieces=[Buffer.from(JSON.stringify(header)+'\n')]
    for(let k=0;k<header.bytes;k+=1024*1024)
      pieces.push(Buffer.from(await page.evaluate(i=>window.__readChunk(i),k),'base64'))
    if(pieces.reduce((sum,p)=>sum+p.length,0)!==pieces[0].length+header.bytes)throw Error('Short archive')
    const bytes=gzipSync(Buffer.concat(pieces),{level:3})
    writeFileSync(out,bytes,{flag:'wx'})
    console.log(JSON.stringify({...header,attributes:undefined,commands:header.commands.length,compressed:bytes.length}))
  }finally{
    await browser?.close()
    await server.close()
  }
}

const flag={type:'boolean'},str={type:'string'}
const {values,positionals:[task,source,siteOrDir,out]}=parseArgs({allowPositionals:true,options:{
  software:flag,webkit:flag,channel:str,modes:str,timeout:str,chunks:str,
}})
const timeout=Number(values.timeout??120)*1000
if(values.webkit&&(values.channel||values.software))throw Error('Chromium-only --channel and --software')
function launch(){
  const args=['--enable-gpu','--mute-audio']
  if(values.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(platform()==='darwin')args.push('--use-angle=metal')
  return values.webkit?webkit.launch():chromium.launch({channel:values.channel||'chromium',args})
}
if(task==='capture'&&out)await captureScene(source,siteOrDir,out)
else if(task==='replay'&&siteOrDir)await replayArchive(source,siteOrDir)
else throw Error('Use capture BUILD SITE ARCHIVE or replay ARCHIVE NEW_DIRECTORY')

async function replay({mode,chunk}){
  const buffer=await (await fetch('/calls')).arrayBuffer()
  const boundary=new Uint8Array(buffer).indexOf(10)
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,0,boundary)))
  if(!h.done||h.version!==1||buffer.byteLength!==h.bytes+boundary+1)throw Error('Invalid first-frame archive')
  const canvas=document.body.appendChild(document.createElement('canvas'))
  ;[canvas.width,canvas.height]=h.size
  const gl=canvas.getContext('webgl2',h.attrs)
  if(!gl)throw Error('Missing WebGL 2 context')
  const renderer=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)
  const parallel=gl.getExtension('KHR_parallel_shader_compile')
  const refs=new Map(),names=new Map(),shaders=new Map(),blocks=new Map(),programs=[]
  const extMissing=new Set()
  const decode=a=>{
    if(!a||typeof a!=='object'||Array.isArray(a))return a
    if('ref' in a){
      if(!refs.has(a.ref))throw Error('Missing WebGL object '+a.ref)
      return refs.get(a.ref)
    }
    if('numeric' in a)return Number(a.numeric)
    const start=boundary+1+a.offset
    const data=buffer.slice(start,start+a.length)
    if(a.kind==='image')return new ImageData(new Uint8ClampedArray(data),a.w,a.h)
    if(a.kind==='ArrayBuffer')return data
    const type=globalThis[a.kind]
    if(!type?.BYTES_PER_ELEMENT&&type!==DataView)throw Error('Unknown buffer '+a.kind)
    return new type(data)
  }
  const shaderCall=/^(getExtension|createShader|shaderSource|compileShader|attachShader|createProgram|bindAttribLocation|linkProgram|transformFeedbackVaryings)$/
  const drawCall=/^draw(Arrays|Elements)/
  // Decode the entire stream first, outside submission and fence timings.
  const stream=[]
  for(const [name,args,key] of h.commands){
    if(mode==='link'&&!shaderCall.test(name))continue
    if(name==='shaderSource'){
      const text=args[1]
      shaders.set(args[0].ref,{length:text.length,name:text.match(/#define SHADER_NAME\s+([^\n]+)/)?.[1]?.trim()})
    }
    if(name==='createProgram'){
      const meta={id:key,shaders:[],draws:0}
      programs.push(meta)
      names.set(key,meta)
    }
    if(name==='attachShader')names.get(args[0].ref).shaders.push(shaders.get(args[1].ref))
    const values=args.map(a=>a?.ref?null:decode(a))
    if(mode==='fixed'&&(name==='bufferData'||name==='bufferSubData')&&values[0]===gl.ARRAY_BUFFER)
      for(const v of values)if(ArrayBuffer.isView(v))new Uint8Array(v.buffer).fill(0)
    stream.push({name,args,values,key})
  }
  const sleep=ms=>new Promise(done=>setTimeout(done,ms))
  const start=performance.now(),elapsed=()=>performance.now()-start
  let op=0,draws=0,active,scissor=false,rect=[0,0,...h.size],since=0
  const split=['grouped','queued','flushed'].includes(mode)
  const cubes=new Map(),boundaries=new Set(),pending=[]
  let target=null,faces=0
  const mark=(stage,extra={})=>window.__checkpoint({stage,ms:elapsed(),op,draws,id:active?.id,...extra})
  canvas.addEventListener('webglcontextlost',e=>mark('lost',{message:e.statusMessage}))
  await mark('start',{renderer,parallel:!!parallel,site:h.site,target:h.frame,programs,requested:h.draws,commands:stream.length})
  const check=()=>{
    if(gl.isContextLost())throw Error('WebGL lost')
    const err=gl.getError()
    if(err)throw Error('WebGL error 0x'+err.toString(16))
  }
  async function fence(label){
    const at=elapsed()
    const ticket=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!ticket)throw Error('Failed to issue '+label+' fence')
    const issued=elapsed()
    gl.flush()
    const began=elapsed()
    mark('fence',{label,at,issued,flushed:began})
    let polls=0
    try{
      for(;;){
        await sleep(5)
        const code=gl.clientWaitSync(ticket,0,0)
        polls++
        if(code===gl.ALREADY_SIGNALED||code===gl.CONDITION_SATISFIED)break
        if(code!==gl.TIMEOUT_EXPIRED||elapsed()-began>20000)throw Error(label+' fence failed '+code)
      }
      check()
      mark('retired',{label,polls,wall:elapsed()-began})
    }finally{gl.deleteSync(ticket)}
  }
  // No event-loop turns and no polling for either nonblocking treatment.
  // Record the API return timestamps locally before sending any telemetry.
  function splitGroup(label){
    boundaries.add(label)
    if(mode==='grouped')return fence(label)
    const at=elapsed()
    if(mode==='queued'){
      const ticket=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(!ticket)throw Error('Failed to queue '+label)
      pending.push({ticket,label})
    }
    const issued=elapsed()
    gl.flush()
    const flushed=elapsed()
    mark(mode,{label,at,issued,flushed})
  }
  try{
    for(const {name,args,values:a,key} of stream){
      op++
      if(name==='resize'){
        if(canvas.width!==a[0])canvas.width=a[0]
        if(canvas.height!==a[1])canvas.height=a[1]
        continue
      }
      if(name==='getAttribLocation')continue
      for(let i=0;i<args.length;i++)if(args[i]?.ref)a[i]=decode(args[i])
      if(name==='linkProgram')for(const [attr,n] of Object.entries(h.attributes[args[0].ref]??{}))
        gl.bindAttribLocation(a[0],n,attr)
      if(name==='uniformBlockBinding'){
        const k=args[0].ref+'/'+a[1]
        if(blocks.has(k))a[1]=blocks.get(k)
      }
      if(name==='useProgram')active=names.get(args[0]?.ref)
      if(name==='enable'&&a[0]===gl.SCISSOR_TEST)scissor=true
      if(name==='disable'&&a[0]===gl.SCISSOR_TEST)scissor=false
      if(name==='scissor')rect=a
      const draw=drawCall.test(name)
      if(split){
        if(name==='bindFramebuffer'&&a[0]!==gl.READ_FRAMEBUFFER)target=a[1]
        if(name.startsWith('framebuffer')&&a[0]!==gl.READ_FRAMEBUFFER&&a[1]===gl.COLOR_ATTACHMENT0){
          const face=a[2]-gl.TEXTURE_CUBE_MAP_POSITIVE_X
          if(name==='framebufferTexture2D'&&a[3]&&face>=0&&face<6)cubes.set(target,face)
          else cubes.delete(target)
        }
        if(draw){
          if(cubes.has(target))faces|=1<<cubes.get(target)
          else if(faces===63&&!boundaries.has('after-cube')){
            const pause=splitGroup('after-cube')
            if(pause)await pause
          }
          if(!boundaries.has('before-soak')&&active?.shaders.some(s=>s?.name==='fragment:Light • rain on surfaces')){
            const pause=splitGroup('before-soak')
            if(pause)await pause
          }
        }
      }
      if(draw){
        if(!active)throw Error('Draw with no program')
        if(mode==='nodraw')continue
        if(!active.draws)mark('first draw',{name})
        active.draws++
        draws++
        since++
        if(mode==='scissor'){
          gl.enable(gl.SCISSOR_TEST)
          gl.scissor(scissor?rect[0]:0,scissor?rect[1]:0,1,1)
        }
      }
      const result=gl[name](...a)
      if(name==='getExtension'&&!result)extMissing.add(a[0])
      if(name==='getUniformBlockIndex')blocks.set(args[0].ref+'/'+key,result)
      else if(key!=null){
        if(!result)throw Error('Failed '+name+' reference '+key+' '+(a[1]??''))
        refs.set(key,result)
      }
      if(!draw)continue
      if(split&&!boundaries.has('after-trace')&&active.shaders.some(s=>s?.name==='fragment:Light • paths')){
        const pause=splitGroup('after-trace')
        if(pause)await pause
      }
      if(mode==='scissor'){
        gl.scissor(...rect)
        if(!scissor)gl.disable(gl.SCISSOR_TEST)
      }
      const cloud=active.shaders.some(s=>s?.name==='fragment:cloud noise')
      if((mode==='fenced'&&(since>=chunk||!cloud))||(mode==='slices'&&cloud&&since>=chunk)){
        await fence('batch')
        since=0
      }
    }
    mark('submitted',{extMissing:[...extMissing]})
    if(mode==='link'){
      for(const meta of programs){
        const program=refs.get(meta.id)
        if(parallel)while(!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)){
          if(gl.isContextLost()||elapsed()>30000)throw Error('Program completion timed out')
          await sleep(5)
        }
        if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Program '+meta.id+' failed '+gl.getProgramInfoLog(program))
        meta.linked=elapsed()
      }
    }
    await fence('end')
    if(split){
      if(boundaries.size!==3)throw Error('Incomplete first-use boundaries '+[...boundaries]+' cube mask '+faces)
      for(const {ticket,label} of pending){
        const state=gl.clientWaitSync(ticket,0,0)
        gl.deleteSync(ticket)
        if(state!==gl.ALREADY_SIGNALED&&state!==gl.CONDITION_SATISFIED)throw Error('Unretired '+label)
      }
      check()
    }
    if(!['link','nodraw'].includes(mode)&&(draws!==h.draws||canvas.width!==h.frame.size[0]||canvas.height!==h.frame.size[1]))
      throw Error('Incorrect draw count or final canvas size')
    await mark('ok',{programs,size:[canvas.width,canvas.height]})
    return true
  }catch(e){
    await mark('error',{message:String(e),last:stream[op-1]?.name,lost:gl.isContextLost()})
    return false
  }
}

async function replayArchive(archive,out){
  const file=readFileSync(archive)
  const modes=(values.modes??'link,nodraw,scissor,full,fenced').split(',')
  const chunk=Number(values.chunks??16)
  if(!Number.isInteger(chunk)||chunk<1||!modes.every(m=>['link','nodraw','scissor','fixed','full','slices','fenced','grouped','flushed','queued'].includes(m)))throw Error('Invalid mode or chunk')
  mkdirSync(out)
  const server=createServer((req,res)=>{
    if(req.url==='/calls'){
      res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Encoding':'gzip','Content-Length':file.length})
      res.end(file)
    }else{
      res.writeHead(200,{'Content-Type':'text/html'})
      res.end('<!DOCTYPE html><body></body>')
    }
  })
  await new Promise(done=>server.listen(0,'127.0.0.1',done))
  try{
    for(const [index,mode] of modes.entries()){
      const log={mode,chunk,archive,options:values,os:platform(),events:[],messages:[]}
      const save=()=>writeFileSync(join(out,index+'-'+mode+'.json'),JSON.stringify(log))
      let browser,timer
      try{
        browser=await launch()
        log.browser=browser.browserType().name()
        log.version=browser.version()
        const page=await browser.newPage({viewport:{width:1280,height:720}})
        page.on('crash',()=>{log.messages.push('Crash');save()})
        page.on('console',e=>{if(log.messages.length<20)log.messages.push(e.text().slice(0,400))})
        await page.exposeFunction('__checkpoint',e=>{log.events.push(e);save()})
        await page.goto('http://127.0.0.1:'+server.address().port)
        log.ok=await Promise.race([page.evaluate(replay,{mode,chunk}),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Replay timed out')),timeout)
        })])
      }catch(e){log.ok=false;log.error=String(e)}
      finally{
        clearTimeout(timer)
        save()
        const last=log.events.at(-1)
        console.log(JSON.stringify({mode,ok:log.ok,error:log.error?.slice(0,300),last:last&&{...last,programs:last.programs?.length}}))
        await browser?.close().catch(()=>{})
      }
      if(!log.ok)process.exitCode=1
    }
  }finally{server.close()}
}
