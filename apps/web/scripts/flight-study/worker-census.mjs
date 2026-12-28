// Flight census only. No requests delayed, cancelled, substituted or replayed.
// Do not compare FPS on this clock. Deep mode verifies byte equality of
// complete request inputs, irrespective of the reply routing token.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {matchRoutes,runRoutes} from './route.mjs'

export function inputIdentity(limit=64*1024*1024){
  const byAddress=new Map()
  let next=0,bytes=0,overflow=0
  const visit=(x,arrays)=>{
    if(typeof x==='number'&&(!Number.isFinite(x)||Object.is(x,-0)))return ['number',Object.is(x,-0)?'-0':String(x)]
    if(x===undefined)return ['missing']
    if(!x||typeof x!=='object')return x
    if(ArrayBuffer.isView(x)||x instanceof ArrayBuffer){
      const view=ArrayBuffer.isView(x)?new Uint8Array(x.buffer,x.byteOffset,x.byteLength):new Uint8Array(x)
      arrays.push(view)
      return ['bytes',x.constructor.name,view.length]
    }
    if(Array.isArray(x))return ['array',x.map(v=>visit(v,arrays))]
    if(Object.getPrototypeOf(x)!==Object.prototype)throw Error('Unsupported worker request')
    return ['record',Object.entries(x).map(([k,v])=>[k,visit(v,arrays)])]
  }
  function identify(address,value){
    const arrays=[]
    const scalars=JSON.stringify(visit(value,arrays))
    let rows=byAddress.get(address)
    if(!rows)byAddress.set(address,rows=[])
    outer:for(const row of rows){
      if(row.scalars!==scalars)continue
      for(let i=0;i<arrays.length;i++){
        const v=arrays[i],u=row.arrays[i]
        for(let j=0;j<v.length;j++)if(v[j]!==u[j])continue outer
      }
      return row.id
    }
    const size=2*scalars.length+arrays.reduce((n,a)=>n+a.byteLength,0)
    if(bytes+size>limit){overflow++;return null}
    bytes+=size
    const id=++next
    rows.push({id,scalars,arrays:arrays.map(a=>a.slice())})
    return id
  }
  return {identify,stats:()=>({bytes,keys:byAddress.size,unique:next,overflow})}
}

export function installWork(identity,deep){
  const Native=window.Worker,post=Native.prototype.postMessage
  const known=new WeakMap(),memo=identity(),worlds=[],rows=[],errors=[]
  let serial=0
  const world=w=>{
    const key=JSON.stringify(w)
    let i=worlds.indexOf(key)
    if(i===-1){i=worlds.length;worlds.push(key)}
    return i
  }
  const token=(kind,q)=>JSON.stringify([kind,q.to,q.tile?.level,q.tile?.x,q.tile?.z,q.x,q.z])
  const enqueue=(worker,q)=>{
    const {role,id,waiting}=worker
    const log=window.__routeLog
    if(!log||log.done||!log.frames?.length)return
    const data=role==='pasture'?q.survey??q.afar??q.sow??q.strew:q
    const kind=role==='pasture'?Object.keys(q)[0]:role==='gardener'?'tree':q.kind
    if(role==='landscape'&&!['tile','rubble','detail','gravel','seat','terrain','ground','region','rocks','paint'].includes(kind))return
    if(!data||!kind)throw Error('Unexpected job '+role)
    const layer=data.tile?.level??data.scale??data.level??data.ring??data.fine
    const x=data.tile?.x??data.i??data.east??data.x??data.from??data.part
    const z=data.tile?.z??data.j??data.south??data.z??data.strip
    const w=world(data.world)
    const key=JSON.stringify([role,w,kind,layer,x,z])
    const out={sequence:log.sequence,frame:log.frames.length,worker:id,kind,world:w,layer,x,z,to:data.to}
    if(deep&&!(role==='landscape'&&['ground','paint','terrain','seat'].includes(kind))){
      const payload={...data}
      if(role==='landscape')delete payload.to
      else delete payload.id
      out.input=memo.identify(key,payload)
    }
    rows.push(out)
    // A worker can have >1 outstanding request. Pair by the returned
    // address, never the order in which asynchronous storage replies.
    if(role==='landscape'&&!['tile','rubble','gravel'].includes(kind))return
    const k=role==='landscape'?token(kind,data):data.id
    const prior=waiting.get(k)
    if(prior){prior.ambiguous=true;out.ambiguous=true}
    waiting.set(k,out)
  }
  function answer(worker,data){
    const {role,waiting}=worker
    const d=role==='pasture'?data.plot??data.strewn??data.chart:data
    if(!d)return
    const k=role==='landscape'?token(d.kind,d):d.id
    const r=waiting.get(k)
    if(!r)return
    waiting.delete(k)
    if(r.ambiguous)return
    r.replied=true
    if(typeof data.ms==='number')r.workerMs=data.ms
    if(r.kind==='rubble'){
      if(!d.data?.stones)throw Error('Missing rubble buffer')
      r.empty=!d.data.stones.length
      r.bytes=d.data.stones.byteLength
    }else if(r.kind==='survey'){
      r.empty=true
      for(let j=3;j<d.pixels.length;j+=4)if(d.pixels[j]!==128){r.empty=false;break}
      r.bytes=d.pixels.byteLength+d.heights.byteLength
    }else if(r.kind==='sow'||r.kind==='afar'){
      r.bytes=d.blades.byteLength
      r.empty=!r.bytes
    }else if(r.kind==='strew'){
      r.bytes=d.mesh.byteLength+d.indices.byteLength
      r.empty=!r.bytes
    }
  }
  window.Worker=class extends Native{
    constructor(url,opts){
      super(url,opts)
      const role=/\/(landscape|pasture|gardener)\.worker[-.]/.exec(String(url))?.[1]
      if(!role)return
      const record={role,id:++serial,waiting:new Map()}
      known.set(this,record)
      this.addEventListener('message',e=>{try{answer(record,e.data)}catch(e){errors.push(String(e))}})
    }
  }
  Native.prototype.postMessage=function(q,...rest){
    const record=known.get(this)
    if(record)try{enqueue(record,q)}catch(e){errors.push(String(e))}
    return post.call(this,q,...rest)
  }
  window.__flightWork=()=>({workers:serial,worlds,rows,errors,cache:memo.stats()})
}

export function summarizeWork(info,count){
  const seen=new Map()
  const passes=Array.from({length:count},()=>({}))
  for(const row of info.rows){
    const k=row.kind+(row.layer==null?'':'/'+row.layer)
    const group=passes[row.sequence][k]??={posted:0,verified:0,unique:0,within:0,prior:0,
      responses:0,empty:0,repeatedEmpty:0,workerMs:0,ambiguous:0}
    group.posted++
    group.responses+=+!!row.replied
    group.ambiguous+=+!!row.ambiguous
    group.workerMs+=row.workerMs??0
    if(row.empty)group.empty++
    if(row.input==null)continue
    group.verified++
    const last=seen.get(row.input)
    if(last){
      group[last.sequence===row.sequence?'within':'prior']++
      if(last.empty&&row.empty)group.repeatedEmpty++
    }else group.unique++
    seen.set(row.input,row)
  }
  return passes
}

export async function runWork(){
  const s={type:'string'},b={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    lowStreet:b,deep:b,software:b,width:s,steps:s,rate:s,warm:s,channel:s,modes:s}})
  if(!out||!['forest','dune','city'].includes(site))throw Error('Expected BUILD SITE OUTPUT')
  const modes=(v.modes??'timed,timed,zoom,timed').split(',')
  if(modes.length<2||modes.some(m=>m!=='timed'&&m!=='zoom'))throw Error('Unknown trajectory')
  const steps=Number(v.steps??60),rate=Number(v.rate??30),warm=Number(v.warm??28)
  const width=Number(v.width??1280),height=Math.round(width*9/16)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(k,r)=>writeFileSync(join(out,k+'.json'),JSON.stringify(r))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    await page.addInitScript({content:'('+installWork+')('+inputIdentity+','+!!v.deep+')'})
    const logs=await runRoutes({page,url,site,warm,steps,rate,timeout:840000,settle:true,
      lowStreet:!!v.lowStreet,modes,onLog:log=>save('pass-'+log.sequence,log)})
    const info=await page.evaluate(()=>window.__flightWork())
    const errors=info.errors.slice(0,10),checks=new Map()
    for(const l of logs){
      errors.push(...l.errors)
      if(!v.software&&(!l.gpu||/swiftshader|llvmpipe|software/i.test(l.gpu)))errors.push('Unexpected renderer')
      if(checks.has(l.mode))errors.push(...matchRoutes(checks.get(l.mode),l))
      else checks.set(l.mode,l)
    }
    if(info.cache.overflow)errors.push('Unrecorded request bodies')
    const passes=summarizeWork(info,logs.length)
    if(!info.workers||!info.rows.length||passes.some(p=>!Object.keys(p).length))errors.push('Missing dispatch census')
    const options={site,modes,steps,rate,warm,width,height,deep:!!v.deep,software:!!v.software,lowStreet:!!v.lowStreet}
    const scope='Requests posted between frames zero and the final completed interval, excluding warmup. Repeats match the full serialized payload except routing ID. Different global worker state or unrecorded site edits can still change results. Survey empty means zero foliage occupancy in the alpha channel. It does not imply constant ground colour. Unobserved and ambiguous replies are excluded from reply counts. No timing conclusions.'
    save('requests',info)
    save('census',{options,errors,passes,scope})
    console.log('requests',JSON.stringify({errors,workers:info.workers,cache:info.cache,passes}))
    if(errors.length)process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await runWork()
