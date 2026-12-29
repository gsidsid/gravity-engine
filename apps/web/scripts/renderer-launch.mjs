// Standalone browser instrumentation, installed before the flight engine starts.
export function observeLaunch(stalls){
  const p=window.times={events:[],frames:[],marks:{},stages:[]}
  window.__buildStep=e=>{
    p.events.push(e)
    let stage=p.stages.find(s=>s.total===e.total&&s.id===e.id)
    if(!stage)p.stages.push(stage={total:e.total,id:e.id,cpu:0,longest:0,steps:0})
    if(e.event!=='slice')stage[e.event]??=Math.round(e.now)
    if(e.delta>0){
      stage.cpu+=e.delta
      stage.longest=Math.max(stage.longest,e.delta)
      stage.steps++
    }
  }
  // Optional instrumentation for an already instrumented build. Keep
  // actual nested costs so a blocking WebGPU upload can be distinguished
  // from a builder or the entire frame it held up.
  function track(scene, lumen) {
    const e = scene?.getEngine()
    p.stalls??=[]
    p.geometry??={allocations:0,capacityBytes:0,wholeBytes:0,patches:0,patchBytes:0}
    let packing
    const gpu = p.gpuCalls ??= {}
    const hooks=scene ? [
      ['scene',scene,['render','_evaluateActiveMeshes','_renderForCamera','_renderTargets']],
      ['rays',lumen.web,['update','install','pack','send','refreshMovers']],
      ['light',lumen,['prepare','light','finish','bind']],
      ['engine',e,['createEffect','createRawTexture','updateRawTexture','updateTextureData',
        'createVertexBuffer','createIndexBuffer','updateDynamicVertexBuffer','flushFramebuffer']],
    ] : [
      ['device',GPUDevice.prototype,['createShaderModule','createRenderPipeline','createRenderPipelineAsync',
        'createComputePipeline','createComputePipelineAsync','createTexture','createBuffer','createBindGroup']],
      ['queue',GPUQueue.prototype,['submit','writeBuffer','writeTexture','copyExternalImageToTexture']],
    ]
    for(const [tag, target, methods] of hooks){
      for(const name of methods){
        const run=target?.[name]
        if(typeof run!=='function') continue
        target[name]=function(...args){
          if(p.firstControl)return run.apply(this,args)
          const start=performance.now()
          // A new ray texture may receive its initial data in the constructor
          // or in a separate partial update that skips spare rows. Record the
          // actual typed payload once. A later edit is a patch in either case.
          if(tag==='rays'&&name==='pack') packing={previous:this.texture,bytes:0}
          if(tag==='engine'&&name==='createRawTexture'&&packing) packing.bytes+=args[0]?.byteLength??0
          if(tag==='engine'&&name==='updateTextureData'&&args[0]===lumen.web.texture?.getInternalTexture()){
            if(packing&&packing.previous!==lumen.web.texture) packing.bytes+=args[1].byteLength
            else{
              p.geometry.patches++
              p.geometry.patchBytes+=args[1].byteLength
            }
          }
          try{return run.apply(this,args)}
          finally{
            const t=performance.now(),elapsed=t-start
            // These are synchronous time inside each API call and logical
            // payloads. No GPU timing is inferred from enqueue duration.
            if(tag==='device'||tag==='queue'){
              const call=gpu[name]??={count:0,cpuMs:0,longestMs:0}
              call.count++
              call.cpuMs+=elapsed
              call.longestMs=Math.max(call.longestMs,elapsed)
              if(name==='writeBuffer'||name==='createBuffer'){
                const [buffer,,source,offset=0,count]=args,unit=source?.BYTES_PER_ELEMENT??1
                const bytes=name==='createBuffer'?buffer.size:count===undefined?source.byteLength-offset*unit:count*unit
                call.bytes=(call.bytes??0)+bytes
                // Usage is a mask. Keep the exact combination to avoid
                // counting a shared storage/vertex buffer under both roles.
                const byUsage=call.byUsage??={}
                const bucket=byUsage[buffer.usage]??={count:0,bytes:0,cpuMs:0,longestMs:0}
                bucket.count++
                bucket.bytes+=bytes
                bucket.cpuMs+=elapsed
                if(elapsed>bucket.longestMs){
                  bucket.longestMs=elapsed
                  bucket.longestBytes=bytes
                  bucket.longestLabel=buffer.label?.slice(0,120)
                }
              }
              if(name==='writeTexture'||name==='copyExternalImageToTexture'){
                const s=args.at(-1)
                const pixels=(s.width??s[0])*(s.height??s[1]??1)*(s.depthOrArrayLayers??s[2]??1)
                call.texels=(call.texels??0)+pixels
              }
            }
            if(tag==='rays'&&name==='pack'){
              if(packing.previous!==this.texture){
                p.geometry.allocations++
                p.geometry.capacityBytes+=this.data.byteLength
                p.geometry.wholeBytes+=packing.bytes
              }
              packing=undefined
            }
            if(elapsed>=5)p.stalls.push({t,elapsed,source:tag+'.'+name,at:p.frames.length})
          }
        }
      }
    }
  }
  // Capture shader compilation and device-level allocation from bootstrap.
  // Scene builders become observable once the first draw hook can reach them.
  if(stalls&&navigator.gpu)track()
  let previous,begin,prior=0
  window.__beforeFlightFrame=()=>{begin=performance.now()}
  window.__afterFlightFrame=({canvas,lumen,planetScene,scene,describe})=>{
    const t=performance.now(),g=planetScene?.auditTiles,c=canvas.dataset
    const f={t,dt:previous?t-previous:0,cpu:t-begin,draws:scene.getEngine()._drawCalls.current-prior,meshes:scene.meshes.length,active:scene.getActiveMeshes().length,triangles:lumen.web.triangles}
    prior+=f.draws
    previous=t
    if(stalls&&!p.frames.length)track(scene,lumen)
    p.frames.push(f)
    const mark=(k,v)=>{if(v)p.marks[k]??=Math.round(t);return v}
    mark('covered',g?.covered)
    mark('focused',g?.focused)
    mark('port',planetScene?.auditPort)
    mark('retired',planetScene?.auditPort&&!planetScene?.auditSketch)
    const ready=mark('ready',c.state==='ready')
    mark('whole',planetScene?.whole)
    mark('shadows',planetScene?.auditPort&&lumen.web.ready&&(!lumen.sunPlane||lumen.mapped))
    if(ready){
      p.firstControl=describe()
      window.__holdFlight=true
    }
  }
}
