// Diagnosis only. Never treat a fence, a synchronous read or an omitted
// family as speed or fidelity evidence. All sites keep their normal code.
export function retirement(strategy) {
  // Distinguish dependence on geometry from a command buffer boundary.
  // A split is never a reported speedup. Every draw stays present.
  const split=/^(read|flush|fence)-(city|main|start|tiles)$/.exec(strategy)
  if(!split&&!['trace','drain','read','blank','cube','main','city','ground','screen','other',
     'walls','rest','plants','rocks','canopy','late','first'].includes(strategy))
    throw Error('Unknown isolation strategy')
  const report=window.__retirement={strategy,frames:[],lost:[],events:[],programs:[],errors:[],pending:[]}
  const time=()=>performance.now()
  let active,flight,context,query,running,seen,order=0
  const live=[],cache=new WeakMap(),parts=new WeakMap(),programs=new WeakMap()
  const p=WebGL2RenderingContext.prototype
  const wrap=(key,f)=>{
    const raw=p[key]
    p[key]=function(...args){return f(this,raw,args)}
  }
  const describe=source=>({
    name:source.match(/#define SHADER_NAME\s+([^\n]+)/)?.[1]?.trim(),
    flags:[...source.matchAll(/^#define (ALPINE_TILE|CONTACT_GROUND|TILED|DUNE_TILE|NO_DESERT_TILE|THIN_INSTANCES|CITY_COVER|CITY_OPAQUE|PORT_FACE|WALL_PANES|PROFILE_PANES|PANES|CITY_SHAPES|WALL_FABRIC)\b/gm)].map(m=>m[1]),
    bytes:source.length,
  })
  wrap('shaderSource',(gl,raw,[s,text])=>{cache.set(s,describe(text));return raw.call(gl,s,text)})
  wrap('attachShader',(gl,raw,[program,s])=>{
    let a=parts.get(program)
    if(!a)parts.set(program,a=[])
    a.push(cache.get(s))
    return raw.call(gl,program,s)
  })
  wrap('linkProgram',(gl,raw,[program])=>{
    if(!programs.has(program))programs.set(program,report.programs.length)
    report.programs[programs.get(program)]={linked:time(),sources:parts.get(program)}
    return raw.call(gl,program)
  })
  wrap('useProgram',(gl,raw,[program])=>{
    if(gl===context)active=programs.get(program)
    return raw.call(gl,program)
  })
  const sample=new Uint8Array(4)
  function lost(reason){
    if(report.lost.length>11)return
    report.lost.push({reason,ms:time(),frame:flight?.id,last:flight?.last,queue:live.map(r=>r.row.id)})
  }
  addEventListener('webglcontextlost',e=>lost(e.statusMessage||'Event'),true)
  // A read of the default opaque output is valid even in an MRT pass.
  // Preserve its independent read binding and pixel pack state. Never touch
  // the draw target or any caller's pack parameters.
  function complete(gl,tag){
    const start=time()
    if(gl.isContextLost())return lost('before '+tag)
    const dest=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    const pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)
    if(pack)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    if(dest)gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample)
    const error=gl.getError()
    if(dest)gl.bindFramebuffer(gl.READ_FRAMEBUFFER,dest)
    if(pack)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
    const elapsed=time()-start
    if(error&&report.errors.length<6)report.errors.push({error,tag,id:flight.id})
    if(elapsed>15||error)flight.slow.push({tag,elapsed,draw:flight.calls})
    if(gl.isContextLost())lost('during '+tag)
  }
  function poll(){
    if(!context||!live.length)return
    if(context.isContextLost())return lost('fence')
    while(live.length){
      const {sync,row}=live[0]
      const status=context.clientWaitSync(sync,0,0)
      if(status===context.TIMEOUT_EXPIRED)break
      if(status===context.WAIT_FAILED||context.isContextLost())return lost('wait')
      row.retired=time()
      context.deleteSync(sync)
      live.shift()
    }
    report.pending=live.map(r=>r.row.id)
  }
  function hold(){
    if(!live.length)return
    const start=time()
    window.__holdFlight=true
    const wait=()=>{
      if(context.isContextLost()){
        lost('retiring')
        window.__holdFlight=false
        return
      }
      poll()
      if(!live.length||time()-start>18000){
        if(live.length)report.errors.push({timeout:live[0].row.id})
        window.__holdFlight=false
      }else setTimeout(wait,2)
    }
    wait()
  }
  function launch(log){
    const i=log.frames.length,seq=log.sequence
    const row=flight={id:++order,seq,i,ms:time(),calls:0,skip:0,queue:live.length,slow:[],groups:{},cuts:[],main:0,city:0}
    running=seq>0&&i>=40&&i<=58
    if(i>=36&&i<=58)row.stream=[]
    report.frames.push(row)
    poll()
  }
  function intercept(phase,family,n,program=active){
    if(!flight)return false
    const group=phase+'/'+family
    const main=phase==='main',city=main&&family==='city'
    const wall=city&&report.programs[program]?.sources.some(s=>s?.flags.includes('WALL_PANES'))
    if(running&&split&&!flight.cuts.length){
      const at=split[2]
      if((at==='start'&&main)||(at==='city'&&flight.city&&!city)||
         (at==='tiles'&&main&&family==='tiles')||(at==='main'&&flight.main&&!main)){
        const start=time(),tag='after '+flight.calls+' before '+group
        if(split[1]==='read')complete(context,tag)
        else{
          const sync=split[1]==='fence'?context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0):null
          context.flush()
          if(sync)context.deleteSync(sync)
        }
        flight.cuts.push({tag,elapsed:time()-start})
      }
    }
    if(main)flight.main++
    if(city)flight.city++
    const skip=running&&(strategy==='blank'||strategy===phase||main&&(
      strategy===family||strategy==='ground'&&['contact','tiles'].includes(family)||
      strategy==='walls'&&wall||strategy==='rest'&&!city||
      strategy==='first'&&flight.main<=160||strategy==='late'&&flight.main>160))
    const r=flight.groups[group]??=[0,0,0,0]
    r[0]++;r[1]+=n
    if(skip){r[2]++;r[3]+=n;flight.skip++}
    const index=++flight.calls
    if(flight.stream){
      const last=flight.last
      if(last&&last[1]===group&&last[2]===program&&last[4]===n&&last[5]===Number(skip))last[3]++
      else{
        flight.last=[index,group,program,1,n,Number(skip)]
        flight.stream.push(flight.last)
      }
    }
    if(running&&strategy==='read'&&flight.calls>1&&
       (seen!==group||query!==program||index%32===0))complete(context,'before '+index+' '+group)
    query=program
    seen=group
    return skip
  }
  function submitted(){
    if(!flight)return
    if(context.isContextLost())lost('submit')
    else{
      if(running&&strategy==='read')complete(context,'end')
      if(live.length<64){
        const sync=context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE,0)
        if(!sync)lost('no fence')
        else{
          live.push({row:flight,sync})
          report.pending=live.map(r=>r.row.id)
        }
      }else report.errors.push('Too many outstanding frames')
    }
    flight.sent=time()
    if(running&&(strategy==='drain'||strategy==='read')){context.flush();hold()}
    flight=undefined
  }
  window.__isolateFlight={install(gl){context=gl},launch,intercept,submitted,poll}
}
