// Serialize into the fixture only. Count actual WebGL submissions separately from
// lighting BVH statistics. A positive samples query is an upper bound on final
// visibility. Only zero proves no sample passed at this point in draw order.
export function observeSubmissions(scene, lumen, ask, screen) {
  const engine = scene.getEngine(), gl = engine._gl
  const replay=screen?.(gl)
  let proto = scene.meshes.find(m => m.getClassName() === 'Mesh')
  while (proto && !Object.hasOwn(proto, '_draw')) proto = Object.getPrototypeOf(proto)
  if (!proto) throw Error('Cannot map draws to mesh')
  let mesh, entry, measured, project, queries = []
  const draw = proto._draw
  proto._draw = function(...args) {
    const prev = mesh
    mesh = this
    try { return draw.apply(this,args) } finally { mesh = prev }
  }
  function bucket() { return { calls:0, triangles:0, instances:0, asked:0, empty:0, rejected:0 } }
  for (const name of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced','drawRangeElements']) {
    const call = gl[name]
    if (!call) continue
    gl[name] = function(...args) {
      if (!entry || !measured) return call.apply(this,args)
      const mode=args[0], range=name==='drawRangeElements'
      const count=args[range?3:name.startsWith('drawArrays')?2:1]
      const copies=name.endsWith('Instanced')?args.at(-1):1
      const triangles=copies*(mode===4?Math.floor(count/3):mode===5||mode===6?Math.max(0,count-2):0)
      const t=engine._currentRenderTarget
      const pass=t&&t===lumen.targets?.main?'main':t?.isCube?'cube':t?'aux':'display'
      const key=mesh?.name ?? '(no mesh)'
      const p=entry.passes[pass]??=bucket()
      const mat=String(mesh?.material?.name??'').slice(0,100)
      const group=entry.meshes[pass+' / '+key+' / '+mat]??=bucket()
      const counts=[entry.total,p,group]
      for(const g of counts) {
        g.calls++
        g.instances+=copies
        g.triangles+=triangles
      }
      if(project&&pass==='main'&&triangles)replay.record(group,name,args,triangles,count,copies)
      // Never nest a game query. Inspect only the main target in paired
      // stills and keep diagnostics out of timing runs.
      if (!ask || !triangles || pass!=='main' || gl.getQuery(gl.ANY_SAMPLES_PASSED,gl.CURRENT_QUERY)) return call.apply(this,args)
      const query=gl.createQuery()
      if(!query)throw Error('Samples query allocation')
      gl.beginQuery(gl.ANY_SAMPLES_PASSED,query)
      try { return call.apply(this,args) } finally {
        gl.endQuery(gl.ANY_SAMPLES_PASSED)
        queries.push({query,counts,triangles})
        for(const g of counts)g.asked++
      }
    }
  }
  return {
    start(capture, geometry) {
      measured=capture
      project=capture&&geometry&&replay
      entry={total:bucket(),passes:Object.create(null),meshes:Object.create(null)}
    },
    stop() { const prev=entry;entry=null;if(project)replay.flush();return prev },
    async drain() {
      if(!queries.length)return
      const by=performance.now()+60000
      gl.flush()
      while(!gl.getQueryParameter(queries.at(-1).query,gl.QUERY_RESULT_AVAILABLE)){
        if(gl.isContextLost()||performance.now()>by)throw Error('Incomplete samples queries')
        await new Promise(r=>setTimeout(r,8))
      }
      for(const {query,counts,triangles} of queries){
        if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))throw Error('Invalid visibility query')
        if(!gl.getQueryParameter(query,gl.QUERY_RESULT))for(const g of counts){g.empty++;g.rejected+=triangles}
        gl.deleteQuery(query)
      }
      queries=[]
    }
  }
}

export function observeVista(o, observeSubmissions, installCityGeometry, feedback) {
  const log=window.__vista={frames:[],errors:[],done:false}
  let ready=0,camera,submitted,eye,setup,from,sequence=0,input,waiting=false
  const stop=e=>{ if(e)log.errors.push(String(e?.stack??e).slice(0,980));window.__holdFlight=true;log.done=true }
  addEventListener('webglcontextlost',()=>stop('Context lost'),true)
  addEventListener('error',e=>stop(e.error||e.message))
  if(o.cityGeometry)installCityGeometry()
  const screen=o.screen?.length?feedback():null
  window.__beforeFlightFrame=(sample,ctx)=>{
    if(log.done||ready<6||waiting)return
    try {
      if (ctx.ctrl.running||ctx.ctrl.view!=='flight'||ctx.ctrl.camera!=='track') throw Error('Need a paused tracking camera')
      const step=o.plan[sequence]
      const c=ctx.camera
      if(!camera)camera={alpha:c.alpha,beta:c.beta}
      ctx.route.go(step.level,true)
      c.alpha=camera.alpha+step.yaw
      c.beta=step.beta??camera.beta
      c.inertialAlphaOffset=c.inertialBetaOffset=0
      input={level:ctx.route.level,at:performance.now(),sim:sample.craft.state.time_s}
      from=ctx.camera.getScene().getEngine()._drawCalls?.current
      eye=null
      submitted?.start(step.shot,o.screen?.includes(step.key))
      if(o.clear){
        const env=sample.air?.environment
        if(!env)throw Error('No weather to control')
        return {...sample,air:{...sample.air,environment:{...env,
          cloud:0,precipitation:0,cloud_kg_m3:0,cloud_cirrus:0,cirrus:0,
          visibility_m:80000,convection:0}}}
      }
    } catch(e){stop(e)}
  }
  window.__probeLand=({observer,chart,survey,active,focus,sampleLand})=>{
    if(!input)return
    const floor=observer?sampleLand(observer[0],observer[2]):null
    eye={observer,chart,survey,active,focus,floor}
  }
  window.__afterFlightFrame=f=>{
    const now=performance.now()
    if(log.done||waiting)return
    try {
      const {scene,lumen,canvas,camera:c,planetScene:land,lens}=f, engine=scene.getEngine(),gl=engine._gl
      if(gl.isContextLost())throw Error('Lost GL')
      if(!setup){
        const ext=gl.getExtension('WEBGL_debug_renderer_info')
        log.device={renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),threads:navigator.hardwareConcurrency}
        setup=true
      }
      if(!input) {
        if(canvas.dataset.state==='ready'&&land?.whole&&land.auditActive&&(!o.city||land.auditPort)){
          if(!ready){
            const v=f.describe()
            log.launch={ms:now,mission:v.mission,world:v.world,seed:v.seed,place:v.place,stand:v.stand,output:v.output,render:v.render,sun:v.sun}
            if(o.inspect)submitted=observeSubmissions(scene,lumen,o.queries,screen)
            window.__cityGeometry?.take(null,f)
          }
          ready++
        }
        return
      }
      const st=o.plan[sequence]
      const frame={index:sequence,ms:now,cpu:now-input.at,dt:sequence?now-log.frames.at(-1).ms:null,
        t:f.t, requested:st, level:input.level, sim:input.sim,focus:f.focus,altitude:f.elev,range:lens.range,
        eye:lens.view.eye.asArray(), view:Array.from(c.getViewMatrix().m), fov:c.fov, projection:Array.from(c.getProjectionMatrix().m),
        target:eye,low:f.low,whole:land?.whole,port:land?.auditPort,portShare:f.portShare,
        output:[canvas.width,canvas.height],render:[lumen.targets?.w,lumen.targets?.h],phase:lumen.count%32,jitter:[...lumen.jitter],
        cloud:land?.weather?.cloud,shadows:canvas.dataset.shadows,lighting:lumen.web.usable,lightReady:lumen.web.ready,sun:lumen.frame.sunward.asArray(),
        structureTriangles:lumen.web.triangles,calls:engine._drawCalls?.current-from,
        tiles:land?.auditTiles,plants:{...window.__grove},trees:{...window.__woods},
        meshes:scene.meshes.length,active:scene.getActiveMeshes().length}
      if(o.inspect){
        const stats=submitted.stop()
        if(st.shot)frame.draw=stats
        const city=window.__cityGeometry?.take(st.shot?frame:null,f)
        if(city)frame.cityGeometry=city
      }
      log.frames.push(frame)
      sequence++;input=undefined
      if(st.shot && o.inspect){
        const png=canvas.toDataURL('image/png').split(',')[1]
        if(!png||gl.isContextLost())throw Error('Invalid capture')
        window.__holdFlight=true;waiting=true
        Promise.all([submitted.drain(),window.__saveVista(frame.index,png)]).then(()=>{
          if(sequence===o.plan.length)return stop()
          waiting=false
          if(!log.done)window.__holdFlight=false
        },stop)
      } else if(sequence===o.plan.length)stop()
    }catch(e){ stop(e) }
  }
}
