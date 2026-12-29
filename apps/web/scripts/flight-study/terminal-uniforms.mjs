// Node 24, existing renderer fixture. No rebuild.
// node --import ./scripts/flight-study/terminal-uniforms.mjs scripts/flight-study/native-entry.mjs BUILD city NEWDIR --headed
// node scripts/flight-study/terminal-uniforms.mjs NEWDIR/entry.json
// Diagnostic only. Forward every draw. No GL queries, fences or GPU readbacks.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

// Serialized into the pilot observer. Never persist per-draw buffers or
// Babylon object identities in the recording. Count actual submitted uploads
// separately from equal CPU values with no observed upload in the bind.
export function terminalUniforms(live){
  const report=live.terminalUniforms={frames:[],errors:[]}
  let camera,scene,engine,gl,frame,active,pending,prior,program,bound
  const materials=new WeakSet(),slots=new Map(),groups=new Map(),worlds=new Map()
  const same=(a,b)=>a.length===b.length&&a.every((w,i)=>w===b[i])
  function count(key,amount=1){frame[key]=(frame[key]??0)+amount}
  const fail=e=>{if(!report.errors.length)report.errors.push(String(e))}

  function watch(material){
    if(material.name!=='Terminal • shell and glazing'||materials.has(material))return
    materials.add(material)
    const bind=material.bindForSubMesh
    material.bindForSubMesh=function(world,mesh,part){
      if(!frame||live.done)return bind.apply(this,arguments)
      pending=undefined
      const outer=active
      active={world,mesh,part,material:this,writes:new Map(),bases:[]}
      try{
        const result=bind.apply(this,arguments)
        pending=active
        return result
      }finally{active=outer}
    }
  }

  // Only a complete Float32 upload, beginning at zero, can be our evidence.
  // Unknown writes invalidate it. Babylon uploads the whole Mesh block.
  function upload(target,data,offset,first=0,length=0){
    if(target!==gl.UNIFORM_BUFFER||!bound||!active)return
    active.writes.delete(bound)
    if(offset!==0||!(data instanceof Float32Array))return
    const words=length||data.length-first
    if(words<17||words>20||first+words>data.length)return
    active.writes.set(bound,new Uint32Array(data.buffer,data.byteOffset+4*first,words).slice())
  }
  // Babylon 9.40 forces loose uniforms for Mesh on WebGL even when the
  // Material and Scene blocks use UBOs. Count a redundant world command
  // only against the last payload to the same linked location this frame.
  // A different call at that location, even outside terminal draws, wins.
  function matrix([address,transpose,data,first=0,length=0]){
    if(address==null)return
    const last=worlds.get(address)
    worlds.delete(address)
    if(!program||transpose||(length||data.length-first)!==16)return
    const f=data instanceof Float32Array?data:Float32Array.from(data)
    const words=new Uint32Array(f.buffer,f.byteOffset+4*first,16).slice()
    worlds.set(address,{program,words,bind:active,duplicate:last?.program===program&&same(last.words,words)})
  }
  function draw(method,args){
    count('draws')
    const last=prior,bind=pending
    pending=prior=undefined
    if(!bind)return
    count('terminal')
    const {material,mesh,world,part,writes,bases}=bind
    if(scene.metadata?.portCapture||scene.activeCamera!==camera||
       engine.currentRenderPassId!==camera.renderPassId||!engine.getColorWrite())return
    count('main')
    if(method!=='drawElementsInstanced'||!args[1]||!args[4]||
       !mesh.hasThinInstances||mesh.material!==material||mesh.visibility!==1)return
    count('thin')
    const effect=part.effect,ubo=mesh._uniformBuffer,loc=ubo?._uniformLocations,m=world?.m
    if(!m||m.length!==16){count('missingWorld');return}
    const pipeline=effect?.getPipelineContext()
    if(!program||pipeline?.program!==program){count('unconfirmedBinding');return}
    let words,sent,slot,buffer
    if(!ubo?.useUbo){
      count('loose')
      // Effect.getUniform is a cache lookup in Babylon, never a GL query.
      slot=effect.getUniform?.('world')??pipeline._uniforms?.world
      if(slot==null){count('missingAddress');return}
      buffer=mesh
      const latest=worlds.get(slot)
      if(latest?.program!==program){count('unseenWorld');return}
      const world32=m instanceof Float32Array?m:Float32Array.from(m)
      words=new Uint32Array(world32.buffer,world32.byteOffset,16)
      if(!same(words,latest.words)){count('inputMismatch');return}
      if(latest.bind===bind){
        sent=latest.words
        count('worldWrites')
        if(latest.duplicate){count('redundantWorldWrites');count('redundantWorldBytes',64)}
      }else count('worldCached')
    }else{
      slot=effect?._uniformBuffersNames?.Mesh;buffer=ubo.getBuffer()?.underlyingResource
      const mirror=ubo.getData()
      if(!ubo.isSync||loc?.world!==0||loc?.visibility!==16||
         !(mirror instanceof Float32Array)||mirror.length<17||mirror.length>20||
         !buffer||!Number.isInteger(slot)){count('unknownLayout');return}
      if(slots.get(slot)!==buffer){count('unconfirmedBinding');return}
      if(bases.includes(buffer))count('meshBinds')
      words=new Uint32Array(mirror.buffer,mirror.byteOffset,mirror.length)
      sent=writes.get(buffer)
      if(mirror[16]!==1){count('inputMismatch');return}
      for(let i=0;i<16;i++)if(!Object.is(mirror[i],Math.fround(m[i]))){
        count('inputMismatch');return
      }
    }
    count('bound')
    if(sent){
      count('uploads');count('uploadBytes',sent.byteLength)
      if(!same(sent,words)){count('mirrorMismatch');return}
    }
    const meta=mesh.metadata
    const family=meta?.streetInstances?'street':meta?.city?'otherCity':meta?.gravityMobile?'mobile':'shell'
    count(family)
    // Hash only accelerates the lookup. Require equality of every word,
    // including padding and signed zeros, before crediting any repetition.
    let hash=0
    for(let i=0;i<words.length;i++)hash=Math.imul(hash^words[i],16777619)
    let bucket=groups.get(hash)
    if(!bucket)groups.set(hash,bucket=[])
    let group=bucket.find(g=>same(g.words,words))
    if(!group){
      group={words:words.slice(),buffers:new Set(),sent:new Set()}
      bucket.push(group)
      count('distinctBlocks')
    }
    if(ubo?.useUbo&&!group.buffers.has(buffer)){
      if(group.buffers.size)count('otherBuffer')
      group.buffers.add(buffer)
    }
    if(sent&&ubo?.useUbo){
      if(!group.sent.has(buffer)&&group.sent.size){
        count('duplicateUploads');count('duplicateBytes',sent.byteLength)
      }
      group.sent.add(buffer)
    }
    // A stricter bound for uninterrupted runs. Even these are opportunities,
    // not a license to suppress callbacks or the entire material bind.
    const current=prior={group,buffer,sent,program,material,slot,effect,day:meta?.daylight,
      entry:meta?.cityEntry,share:meta?.cityEntry?.share,shapes:meta?.cityShapes,
      render:scene.getRenderId(),parent:mesh.parent}
    if(last?.group!==group||last.buffer===buffer)return
    count('adjacent')
    if(last.program!==program||last.effect!==effect||last.material!==material||
       last.slot!==slot||last.render!==current.render)return
    count('sameProgram')
    if(last.parent!==current.parent||last.day!==current.day||last.entry!==current.entry||
       last.share!==current.share||last.shapes||current.shapes)return
    count('siblings')
    if(sent&&last.sent)count('siblingUploads')
  }
  function install(){
    const tap=(name,observe)=>{
      const original=gl[name]
      gl[name]=function(...args){
        if(frame&&!live.done&&!report.errors.length)try{observe(args)}catch(e){fail(e)}
        return original.apply(this,args)
      }
    }
    tap('useProgram',([p])=>{program=p})
    tap('uniformMatrix4fv',matrix)
    tap('bindBuffer',([t,b])=>{if(t===gl.UNIFORM_BUFFER)bound=b})
    tap('bindBufferBase',([t,i,b])=>{
      if(t!==gl.UNIFORM_BUFFER)return
      slots.set(i,b);bound=b;active?.bases.push(b)
    })
    tap('bindBufferRange',([t,i,b])=>{
      if(t===gl.UNIFORM_BUFFER){slots.delete(i);bound=b}
    })
    tap('bufferData',([t,data,,first,n])=>upload(t,data,0,first,n))
    tap('bufferSubData',([t,at,data,first,n])=>upload(t,data,at,first,n))
    tap('copyBufferSubData',([,to])=>{
      if(to===gl.UNIFORM_BUFFER)active?.writes.delete(bound)
    })
    for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])
      tap(method,args=>draw(method,args))
  }
  return context=>{
    if(live.start==null||live.done||report.errors.length)return
    try{
      frame={index:live.frames.length}
      report.frames.push(frame)
      groups.clear()
      worlds.clear()
      pending=prior=undefined
      if(!scene){
        camera=context.camera;scene=camera.getScene();engine=scene.getEngine();gl=engine._gl
        install()
      }
      if(camera!==context.camera)throw Error('Camera replaced')
      for(const material of scene.materials)watch(material)
    }catch(e){fail(e)}
  }
}

export function pilotHook(source){
  function inject(target,code){
    if(source.split(target).length!==2)throw Error('Missing or ambiguous pilot anchor '+target)
    source=source.replace(target,()=>code)
  }
  const begin='  window.__beforeFlightFrame=(_,ctx)=>{state=ctx'
  inject(begin,'  const watchTerminal=('+terminalUniforms+')(p)\n'+begin+';watchTerminal(ctx)')
  const finish='  const data=await page.evaluate(()=>window.__live).catch(fail)'
  inject(finish,finish+`
  if(data){
    data.mode='terminal-uniforms'
    data.clock='diagnostic only / observed WebGL commands / no readbacks'
    if(!data.terminalUniforms?.frames?.length)fail('No terminal uniform sample')
    for(const error of data.terminalUniforms?.errors??[])fail(error)
  }`)
  return source
}
const pages=['native-entry','wall-live'].map(n=>new URL(n+'.mjs',import.meta.url).href)
registerHooks({load(url,context,next){
  const result=next(url,context)
  if(!pages.includes(url))return result
  return {...result,source:pilotHook(Buffer.from(result.source).toString())}
}})

export function summary(log){
  const trace=log.terminalUniforms
  if(log.mode!=='terminal-uniforms'||!trace)throw Error('Not a terminal diagnostic')
  const rows=trace.frames.filter(q=>log.frames[q.index]?.ms<=log.start+log.duration)
  if(!rows.length)throw Error('No submitted frames')
  const total={}
  for(const row of rows)for(const [key,value] of Object.entries(row))
    if(key!=='index')total[key]=(total[key]??0)+value
  return {errors:[...log.errors,...trace.errors],frames:rows.length,
    perFrame:Object.fromEntries(Object.entries(total).map(([k,v])=>[k,Math.round(100*v/rows.length)/100]))}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const file of process.argv.slice(2))console.log(file,summary(JSON.parse(readFileSync(file))))
}
