// Used by recordCuts' frame boundaries. A real worker can deliver several
// batches between adjacent frames. Frame zero is always fully up to date.
export function recordUploads(arms){
  const names={'Woods • bodies':'body','Woods • branches':'branch','Woods • slots':'slot','Woods • roots':'root'}
  let engine,scene,lumen,gl,trace,original,current,frame,pending=false
  const error=s=>{if(trace.errors.length<12)trace.errors.push(s)}
  const interval=()=>({chart:{},gap:{}})
  function active(){
    const found=new Map()
    for(const t of scene.textures){
      if(!Object.hasOwn(names,t.name))continue
      const key=names[t.name],tex=t.getInternalTexture()
      if(!tex||found.has(tex))error('Missing or duplicated '+key)
      found.set(tex,key)
    }
    if(found.size!==4||new Set(found.values()).size!==4)error('Expected one complete chart of tree textures')
    return found
  }
  function install(){
    original=engine.updateTextureData
    engine.updateTextureData=function(...args){
      const c=current,key=c?.textures.get(args[0])
      if(!key)return original.apply(this,args)
      const hide=c.arm==='both'||c.arm===(key==='body'||key==='branch'?'atlas':'links')
      const t=(frame?c.row.chart:c.row.gap)[key]??=[0,0,0,0]
      const data=args[1],n=data.byteLength
      // Do the same bookkeeping and copies on both arms. Babylon is allowed
      // to reuse these views immediately, including the padded body tile.
      c.info.bytes+=n
      if(c.info.bytes>128*1024*1024)throw Error('Upload replay buffer exceeded 128 MiB')
      const saved=args.slice()
      saved[1]=data.slice()
      c.copies.push({saved,hide})
      t[0]++;t[1]+=n
      const start=performance.now()
      if(hide)t[3]++
      else original.apply(this,args)
      t[2]+=performance.now()-start
    }
  }
  function restore(c){
    // This microtask runs after the last route timestamp and before any
    // later worker event. Restore in submission order so old slot values
    // can never overwrite the final ones. Abort evidence on any chart swap.
    try{
      const textures=active()
      for(const [texture,key] of c.textures)
        if(textures.get(texture)!==key)throw Error('Texture changed during pass: '+key)
      const start=performance.now()
      for(const {saved,hide} of c.copies)if(hide){
        original.apply(engine,saved)
        c.info.restored++
        c.info.restoredBytes+=saved[1].byteLength
      }
      lumen.cut()
      if(gl.isContextLost()||gl.getError())throw Error('GL failure at upload boundary')
      c.info.restoreMs=performance.now()-start
      c.info.done=true
    }catch(e){error(String(e))}
    finally{pending=false}
  }
  window.__regions={
    observe(f,t){
      if(trace)return
      trace=t
      trace.uploads=[]
      scene=f.scene
      lumen=f.lumen
      engine=scene.getEngine()
      gl=engine._gl
      install()
    },
    begin(log,cut){
      if(!log.startup?.warm)return
      const i=log.frames.length,seq=log.sequence
      if(pending)throw Error('Previous texture restore not complete')
      if(!i){
        if(current||trace.uploads.length!==seq)throw Error('Overlapping upload passes')
        const arm=arms[seq],info={arm,bytes:0,restored:0,restoredBytes:0,done:false}
        trace.uploads.push(info)
        frame={first:true,seq,arm,info,steps:log.steps}
        return
      }
      if(!current||current.seq!==seq)throw Error('Missing upload pass')
      frame={last:i===log.steps}
      cut.upload=current.row
    },
    end(){
      if(!frame)return
      if(frame.first){
        current={...frame,textures:active(),row:interval(),copies:[]}
      }else if(frame.last){
        const c=current
        current=undefined
        pending=true
        queueMicrotask(()=>restore(c))
      }else current.row=interval()
      frame=undefined
    },
  }
}
