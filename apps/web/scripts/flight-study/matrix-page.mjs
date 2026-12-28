// A diagnostic page, never imported by the renderer. Work is withheld for
// the duration of a repeatable course and is restored between courses.
export function installMatrix(arms){
  const held=[],workers=new WeakMap(),proto=Worker.prototype,post=proto.postMessage
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame,installed=false
  let row,scale=1,arm,log,probe,ledger={},previous,inside=false
  const ctx=window.__matrix={front(scene){
    if(!row)return false
    row.probeUpdates++
    if(!arm.cube||!scene.metadata.gravityRadiance)return false
    if(probe&&probe!==scene.metadata.gravityRadiance)row.changed++
    probe=scene.metadata.gravityRadiance
    row.heldProbe++
    return true
  }}
  window.Worker=class extends Worker{
    constructor(url,opts){
      super(url,opts)
      const role=/\/([A-Za-z0-9_-]+)\.worker[-.]/.exec(String(url))?.[1]
      workers.set(this,role)
    }
  }
  proto.postMessage=function(q,...rest){
    const role=workers.get(this)
    if(inside&&role){
      ledger[role]=(ledger[role]??0)+1
      // Never block the pilot, visibility order or item-selection replies.
      // Preserve the immediate transfer/detachment that the caller expects.
      if(arm.supply&&/^(landscape|pasture|gardener)$/.test(role)){
        const transfer=Array.isArray(rest[0])?rest[0]:rest[0]?.transfer??[]
        const packet=structuredClone({q,rest},{transfer})
        held.push({worker:this,...packet})
        return
      }
    }
    return post.call(this,q,...rest)
  }
  const drain=()=>{
    inside=false
    for(const {worker,q,rest} of held)post.call(worker,q,...rest)
    held.length=0
    ledger={}
    probe=undefined
  }
  function install({scene,surface,lumen}){
    const budget=lumen.budget,update=budget.update,terrain=surface.update
    const render=scene.render,engine=scene.getEngine(),bind=engine.bindFramebuffer
    budget.update=function(w,h,ms){
      return update.call(this,Math.round(w*scale),Math.round(h*scale),ms,false,false)
    }
    surface.update=function(...args){
      if(!row)return previous=terrain.apply(this,args)
      const start=performance.now()
      row.surveys++
      try{
        if(!arm.lock)return previous=terrain.apply(this,args)
        const sample=args[0],foot=args[6],point=sample.air?.environment?.offset_m,y=sample.craft.altitude_m+foot
        if(!previous?.ground?.position||!point||!Number.isFinite(point[0]+point[1]+y))
          throw Error('No resident terrain at requested pose')
        previous.ground.position.set(-point[0],-y,-point[1])
        row.locked++
        return previous
      }finally{row.land+=performance.now()-start}
    }
    engine.bindFramebuffer=function(rt,...args){
      if(row&&rt?.isCube)row.faces++
      return bind.call(this,rt,...args)
    }
    scene.render=function(...args){
      if(!row)return render.apply(this,args)
      const start=performance.now()
      try{return render.apply(this,args)}
      finally{row.render+=performance.now()-start}
    }
    installed=true
  }
  function enter(...args){
    const sample=before?.(...args)
    log=window.__routeLog
    if(sample&&installed&&log&&!log.done){
      arm=arms[log.sequence]
      scale=arm.scale
      // Frame zero on the new path must populate its initial view fully.
      if(log.frames.length)row={land:0,render:0,faces:0,heldProbe:0,probeUpdates:0,
        changed:0,surveys:0,locked:0}
    }
    return sample
  }
  function leave(f){
    if(!installed&&f.canvas.dataset.state==='ready'&&f.surface&&f.lumen)install(f)
    const count=log?.frames?.length
    const out=after?.(f)
    if(log?.frames.length>count){
      const index=log.sequence
      if(!count){
        if(held.length||inside||!arm)throw Error('Dirty entry to a measured pass')
        inside=true
        performance.mark('flight-matrix-start-'+index)
      }else if(row){
        row.queued=held.length
        row.bound=f.scene.metadata?.gravityRadianceTarget==='vessel'
        log.frames.at(-1).parts=row
        if(log.done){
          performance.mark('flight-matrix-stop-'+index)
          log.matrix={arm,ledger,queued:held.length}
          drain()
        }
      }
    }
    row=undefined
    return out
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:fn=>{before=fn}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:fn=>{after=fn}})
  addEventListener('webglcontextlost',drain,true)
  ctx.pending=()=>held.length
}
