// Diagnostic only. Keep the last submissions even if the surface is lost.
// Explicitly separate observations from altered command-buffer boundaries.
export function installSentry(mode) {
  const trace=window.__sentry={mode,cursor:0,programs:{},frames:[],waits:[],lost:null,
    submitted:0,seen:0,step:-1,view:null,draws:0,recent:[],polls:0}
  const proto=WebGL2RenderingContext.prototype
  const shaders=new WeakMap(), fields=new WeakMap(), ids=new WeakMap(), targets=new WeakMap()
  let gl,id=0,tick=0,tid=0,target=0,cmd=0,active=0,face=0,running,units=0,batches=0,now=0
  const queue=[],used=new Set(),time=()=>Math.round(performance.now()*10)*.1
  function program(p){
    if(!p)return 0
    if(!ids.has(p))ids.set(p,++id)
    return ids.get(p)
  }
  function frame(){
    const stamp=time()
    if(gl&&!trace.lost){
      poll()
      if(running?.draws){
        if(mode==='fences'||mode==='split')mark('frame')
        running.complete=trace.seen
        running.duration=stamp-running.began
        trace.frames.push(running)
        if(trace.frames.length>280)trace.frames.shift()
      }
      running=undefined
    }
    tick++
    if(!trace.lost)requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  function begin(){
    if(!running)running={frame:tick,phase:window.__matrix?.phase,step:trace.step,began:time(),
      vertices:0,draws:0,programs:{},first:[],since:trace.submitted}
    return running
  }
  function mark(reason){
    if(!gl||gl.isContextLost()||queue.length>512||!units)return
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!fence)return
    gl.flush()
    const record={n:++trace.submitted,at:time(),i:cmd,frame:tick,reason,units,count:batches,program:active,target,face}
    queue.push([fence,record]);trace.waits.push(record)
    if(trace.waits.length>768)trace.waits.shift()
    units=batches=0
  }
  function poll(){
    if(!queue.length||gl.isContextLost())return
    const stamp=time()
    trace.polls++
    while(queue.length){
      const [f,r]=queue[0],value=gl.clientWaitSync(f,0,0)
      if(value===gl.TIMEOUT_EXPIRED)break
      if(value===gl.WAIT_FAILED){trace.failure=true;return}
      gl.deleteSync(f);queue.shift()
      r.signaled=stamp
      trace.seen=r.n
    }
  }
  function intercept(name,fn){
    const prev=proto[name]
    if(prev)proto[name]=function(...args){
      if(!gl&&this.canvas instanceof HTMLCanvasElement&&this.canvas.width>=320)gl=this
      if(this!==gl||trace.lost)return Reflect.apply(prev,this,args)
      return fn(prev,args)
    }
  }
  intercept('shaderSource',(fn,a)=>{
    const s=a[1]
    const label=s.match(/#define SHADER_NAME\s+([^\n]{1,100})/)?.[1]||''
    const tags=['TILED','CONTACT_GROUND','PORT_FACE','THIN_INSTANCES','LUMEN','SKIN','TRUNK','PILOT','CITY_OPAQUE','WALL_PANES'].filter(t=>s.includes('#define '+t+'\n')||s.includes('#define '+t+' '))
    const keys=['landPoint','lumenNormal','lumenSurface','mirror','wavelet','pathGrid','sky','atmosphere','exposure','jitter','leaf','branches','wheel','apron','contactBounds','depthMap','depthSampler','grain','canopy','wind','sunward','dunes','tower','inertia','lawn','turf','twigs'].filter(t=>s.includes(t))
    shaders.set(a[0],{label,tags,keys,size:s.length})
    return Reflect.apply(fn,gl,a)
  })
  intercept('attachShader',(fn,a)=>{
    const list=fields.get(a[0])||[];list.push(shaders.get(a[1]));fields.set(a[0],list)
    trace.programs[program(a[0])]=list
    return Reflect.apply(fn,gl,a)
  })
  intercept('useProgram',(fn,a)=>{active=program(a[0]);return Reflect.apply(fn,gl,a)})
  intercept('bindFramebuffer',(fn,a)=>{
    if(a[0]!==gl.READ_FRAMEBUFFER){
      if(a[1]&&!targets.has(a[1]))targets.set(a[1],++tid)
      target=targets.get(a[1])||0;face=0
    }
    return Reflect.apply(fn,gl,a)
  })
  intercept('framebufferTexture2D',(fn,a)=>{if(a[0]!==gl.READ_FRAMEBUFFER)face=a[2]===gl.TEXTURE_2D?0:a[2]-gl.TEXTURE_CUBE_MAP_POSITIVE_X+1;return Reflect.apply(fn,gl,a)})
  for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const at=name.includes('Elements')?1:2
    const many=name.endsWith('Instanced')
    intercept(name,(fn,a)=>{
      const size=a[at]*(many?a.at(-1):1)
      const first=!used.has(active),r=begin()
      if(first){
        if(mode==='split')mark('before first use')
        used.add(active);r.first.push(active)
      }
      const before=performance.now()
      const result=Reflect.apply(fn,gl,a)
      const dt=performance.now()-before
      cmd++;r.vertices+=size;r.draws++;units+=size;batches++
      r.programs[active]=(r.programs[active]||0)+size
      trace.recent[cmd%4096]=[cmd,tick,trace.step,active,target,face,size,Math.round(before),Math.round(dt*10)]
      trace.cursor=cmd;trace.draws++
      if(mode==='split'&&(first||units>=540000||batches>=64))mark(first?'first use':'limit')
      return result
    })
  }
  addEventListener('webglcontextlost',e=>{
    if(e.target!==gl?.canvas)return
    trace.lost={t:time(),tick,phase:window.__matrix?.phase,running,message:e.statusMessage}
  },true)
}
