// Observe the first real gesture. No new context, resume, polling or playback.
export function installAudio(){
  const now=()=>performance.now(),c=window.__audioCosts={available:!!window.AudioContext}
  if(!c.available)return
  const Original=window.AudioContext
  window.AudioContext=new Proxy(Original,{construct(target,args,ctor){
    window.AudioContext=Original
    c.start=now()
    let ctx
    try{ctx=Reflect.construct(target,args,ctor)}
    finally{c.constructMs=now()-c.start}
    const resume=ctx.resume
    ctx.resume=function(...params){
      delete ctx.resume
      const at=now()
      c.graphMs=at-c.start-c.constructMs
      const pending=resume.apply(this,params)
      c.end=now()
      c.resumeMs=c.end-at
      c.rate=ctx.sampleRate
      pending.then(()=>{c.running=now()},()=>{c.rejected=now()})
      return pending
    }
    return ctx
  }})
}
