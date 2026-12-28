// Serialized into a renderer-fixture.mjs build. Only the renderer sees the
// trajectory. The paused simulation worker retains the original save state.
// Hold the initial camera pose for real frames. Never reset or assign the
// renderer's counter, jitter, exposure, temporal buffers or resolution.
export function photoWarm(sync,f,city){
  const {canvas,planetScene:land,lumen}=f
  const tiles=land?.auditTiles
  sync.frames++
  sync.count=lumen.count
  sync.age=lumen.historyAge
  const gates={whole:land?.whole,covered:tiles?.covered,focused:tiles?.focused,lens:tiles?.lensReady,
    lighting:lumen.web.usable,shadows:canvas.dataset.shadows==='ready',port:!city||land?.auditPort&&f.portShare>=1}
  sync.waiting=Object.keys(gates).filter(key=>!gates[key])
  sync.scene=!sync.waiting.length
  for(const key of sync.waiting){
    const counts=sync.blocked??={}
    counts[key]=(counts[key]??0)+1
  }
  sync.complete=sync.scene?sync.complete+1:0
  const aligned=sync.frames>=sync.minimum&&sync.count%32===31&&sync.age===24&&sync.complete>=4
  if(!aligned&&sync.frames>=sync.minimum+96){
    sync.tiles=tiles
    sync.focus=f.focus
    throw Error('Photo warm-up failed '+JSON.stringify(sync))
  }
  return aligned
}

// A separate control for the fixed turn warm-up. Hold only the initial
// pose. Never pause the measured segment for a packet or an upload.
export function terrainWarm(state,f,city){
  const {planetScene:land,lumen,canvas}=f
  const a=land?.auditTiles
  const ok=a?.covered&&a.focused&&a.lensReady&&a.settled&&!a.stale&&a.waiting===0&&a.wanted===0&&
    a.moving===0&&land.whole&&lumen.web.usable&&canvas.dataset.shadows==='ready'&&
    (!city||land.auditPort&&f.portShare>=1)
  state.frames++
  state.consecutive=ok?state.consecutive+1:0
  if(state.consecutive>=4)return true
  if(state.frames>=state.minimum+540)
    throw Error('Initial terrain did not settle '+JSON.stringify(a))
  return false
}

export function recordRoute(options, planRoute, obstacleScan, lensGrid, photoWarm, terrainWarm) {
  const {site,warm,steps,speed,rate,every}=options
  let zoom,photos,log
  const capture=new Set([0,.25,.5,.75,1].map(x=>Math.round(x*steps)))
  let source, plants, route, observer, start, n, began, planned, readyCount=0, setupMs
  window.__nextFlightMode=mode=>{
    if(log&&(!log.done||log.errors.length))throw Error('Previous flight failed or still active')
    zoom=mode.startsWith('zoom')
    photos=mode==='pictures'||mode==='zoomPictures'
    // Keep the initial survey and launch. All trajectories restart from
    // the same source sample. Worker, mesh and shader caches remain hot.
    const {warm:prior,alignment,residence,...startup}=log?.startup??{}
    log=window.__routeLog={...log,...options,mode,timed:!photos,errors:[],shots:[],frames:[],
      sequence:(log?.sequence??-1)+1,done:false,ready:log?.ready??null,whole:log?.whole??null,startup}
    if(photos&&options.syncPhase){
      startup.alignment={frames:0,complete:0,minimum:Math.max(24,warm)}
    }else delete log.syncPhase
    if(options.settle)startup.residence={frames:0,consecutive:0,minimum:warm}
    n=-warm
    setupMs=0
    observer=planned=undefined
    window.__holdFlight=false
  }
  window.__nextFlightMode(options.mode)
  const stop=message=>{
    if(message)log.errors.push(String(message))
    log.done=true
    window.__holdFlight=true
  }
  addEventListener('webglcontextlost',()=>stop('WebGL context lost'),true)
  window.addEventListener('error',e=>{if(e.message)stop(e.message)})
  function observeDraws(scene,camera,engine){
    // Babylon may clear the active list when a mesh is disposed during
    // after-render work. Read it before drawing and require real draws
    // between camera events so a surviving full-screen pass cannot pass.
    const activePhase=scene.onAfterActiveMeshesEvaluationObservable??scene.onBeforeDrawPhaseObservable
    activePhase.add(()=>{
      if(!planned||n<0||scene.activeCamera!==camera)return
      const active=scene.getActiveMeshes()
      planned.activeMeshes=active.length
      if(site==='city'&&capture.has(n)){
        planned.cityMeshes=planned.cityInstances=0
        for(let j=0;j<active.length;j++){
          const m=active.data[j]
          if(!m.metadata?.city||!m.isVisible)continue
          planned.cityMeshes++
          planned.cityInstances+=m.thinInstanceCount||0
        }
      }
    })
    scene.onBeforeDrawPhaseObservable.add(()=>{
      if(planned&&scene.activeCamera===camera)planned.before=engine._drawCalls?.current
    })
    scene.onAfterDrawPhaseObservable.add(()=>{
      if(planned&&scene.activeCamera===camera)planned.calls=engine._drawCalls?.current-planned.before
    })
  }
  const levelAt=i=>{
    if(!zoom)return 2
    const keys=[2,2.55,1.8,2.55,2]
    const u=Math.max(0,4*i/steps),k=Math.min(3,Math.floor(u))
    return keys[k]+(keys[k+1]-keys[k])*(u-k)
  }
  window.__beforeFlightFrame=(sample,ctx)=>{
    if(log.done||!log.whole||readyCount<6)return
    try{
      if(options.interventions&&n===-warm){
        const arm=options.interventions[log.sequence]
        window.__flightTest={...arm,stats:{...arm.stats}}
        log.intervention=arm.name
      }
      const {ctrl,camera,radius,spin,directionOn,vectorOn,offsetOn}=ctx
      if(ctrl.running || ctrl.camera!=='track' || ctrl.view!=='flight')throw Error('Need paused flight tracking mode')
      if(!source){
        if(!ctx.route||!camera||!ctx.sounding?.base||!sample.air?.environment)throw Error('Missing route fixture hooks or sounding')
        const begin=performance.now()
        log.route=planRoute(options,ctx,plants,obstacleScan)
        setupMs=performance.now()-begin
        route=ctx.route
        source=sample
        start=source.craft.state.time_s
        log.origin={time:start,mission:source.setup.mission,place:source.setup.place,offset:offsetOn(source.setup.place,source.craft.state)}
        plants=undefined
      }
      const {points,yaw,pitch}=log.route
      const i=zoom?Math.floor(steps/2):Math.max(0,n), p=points[i]
      const level=levelAt(n)
      route.go(level,true)
      camera.alpha=Math.PI+yaw
      camera.beta=Math.PI/2-pitch
      camera.inertialAlphaOffset=camera.inertialBetaOffset=0
      const seconds=zoom?0:Math.max(n,0)/rate
      const time_s=start+seconds, place=source.setup.place
      const c=Math.cos(time_s*spin),s=Math.sin(time_s*spin)
      const rotate=([x,y,z])=>[x*c-y*s,x*s+y*c,z]
      const position_m=rotate(directionOn(place,p.east,p.south).map(v=>v*(radius+p.altitude)))
      const climb=(points[Math.min(steps,i+1)].altitude-points[Math.max(0,i-1)].altitude)*rate/(i===0||i===steps?1:2)
      const local=zoom?[0,0,0]:[speed*Math.cos(yaw),climb,speed*Math.sin(yaw)]
      const airspeed=rotate(vectorOn(place,local))
      const velocity_m_s=[airspeed[0]-spin*position_m[1],airspeed[1]+spin*position_m[0],airspeed[2]]
      const state={...source.craft.state,time_s,position_m,velocity_m_s}
      const craft={...source.craft,state,altitude_m:p.altitude}
      const air={...source.air,ground_m:p.ground,environment:{...source.air.environment,
        offset_m:[p.east,p.south],relative_air_m_s:airspeed,speed_m_s:Math.hypot(...airspeed)}}
      planned={i,level,seconds,offset:offsetOn(place,state),from:camera.getScene().getEngine()._drawCalls?.current}
      observer=undefined
      began=performance.now()
      return {...source,craft,air}
    }catch(e){stop(e.stack||e)}
  }
  window.__probeLand=({observer:eye,sampleLand,focus,active,chart,survey})=>{
    if(!planned || log.done)return
    try{
      const ground=sampleLand(...focus)
      observer={eye,ground,below:eye?sampleLand(eye[0],eye[2])[0]:null,active,chart,survey}
    }catch(e){stop(e.stack||e)}
  }
  window.__afterFlightFrame=f=>{
    const ms=performance.now()
    if(log.done)return
    try{
      const {canvas,planetScene:land,lumen,scene,camera,lens}=f
      const engine=scene.getEngine(), gl=engine._gl
      if(gl.isContextLost())throw Error('WebGL context lost')
      if(log.startup.firstDraw==null)log.startup.firstDraw=ms
      if(land?.auditPort)log.startup.port??=ms
      if(land?.auditTiles?.covered)log.startup.covered??=ms
      if(land?.auditTiles?.lensReady)log.startup.lens??=ms
      if(land?.whole)log.whole??=ms
      if(canvas.dataset.state!=='ready')return
      if(log.ready===null){
        observeDraws(scene,camera,engine)
        log.ready=ms
        const ext=gl.getExtension('WEBGL_debug_renderer_info')
        log.gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
        const v=f.describe()
        log.launch={mission:v.mission,world:v.world,seed:v.seed,place:v.place,output:v.output,render:v.render,t:v.t,
          sun:v.sun,scenery:v.whole,port:land?.auditPort,shadows:v.scene.shadows}
      }
      readyCount++
      if(!source){plants=land?.auditPlants;return}
      if(!planned||!observer)throw Error('Missing paired pre-render probe')
      if(n<0){
        if(log.settle&&!terrainWarm(log.startup.residence,f,site==='city')&&n===-1)return
        if(log.syncPhase&&!photoWarm(log.startup.alignment,f,site==='city')&&n===-1)return
        n++
        if(!n)log.startup.warm={ms,setupMs,tiles:land?.auditTiles,woods:{...window.__woods},grove:{...window.__grove}}
        return
      }
      const tiles=land?.auditTiles
      const {height,required}=lensGrid(observer.eye,observer.below,f.viewHeight,observer.ground[0],f.detailGrain,tiles?.metres)
      const row={
        index:n,ms,at:ms,began,cpu:ms-began,dt:n?ms-log.frames.at(-1).ms:null,
        t:f.t,sim:planned.seconds,point:planned.i,level:route.level,dest:route.destination,band:route.band,
        requested:planned.level,focus:f.focus,offset:planned.offset,altitude:f.elev,
        range:lens.range,eye:lens.view.eye.asArray(),view:Array.from(camera.getViewMatrix().m),
        projection:Array.from(camera.getProjectionMatrix().m),fov:camera.fov,
        output:[canvas.width,canvas.height],render:[lumen.targets?.w,lumen.targets?.h],phase:lumen.count%32,
        mission:f.sample.setup.mission,theme:canvas.dataset.surface,active:observer.active,chart:observer.chart,survey:observer.survey,
        low:f.low,ground:observer.ground,observer:observer.eye,below:observer.below,cameraHeight:height,
        clearance:f.elev-observer.ground[0],requiredMetres:required,
        whole:land?.whole,port:land?.auditPort,portShare:f.portShare,sketch:land?.auditSketch,
        tiles,rock:land?.auditRubble,grove:{...window.__grove},woods:{...window.__woods},
        contactDraws:lumen.contactDepth?.draws,
        lighting:!!lumen.web.usable&&canvas.dataset.shadows==='ready',lightReady:lumen.web.ready,
        rays:lumen.web.triangles,sun:lumen.frame.sunward.asArray(),cloud:land?.weather?.cloud,
        calls:planned.calls,totalCalls:engine._drawCalls?.current-planned.from,
        meshes:scene.meshes.length,activeMeshes:planned.activeMeshes,afterActive:scene.getActiveMeshes().length,
        cityMeshes:planned.cityMeshes,cityInstances:planned.cityInstances,
      }
      if(options.interventions){
        row.intervention={...window.__flightTest.stats,contact:lumen.contactDepth?.draws,walls:lumen.wallDepth?.draws}
      }
      if(log.syncPhase){
        row.count=lumen.count
        row.historyAge=lumen.historyAge
        row.jitter=[...lumen.jitter]
      }
      log.frames.push(row)
      if(photos&&(every?n%every===0:capture.has(n))){
        const png=canvas.toDataURL('image/png').split(',')[1]
        if(!png||gl.isContextLost())throw Error('Failed PNG at '+n)
        const index=n
        log.shots.push({index})
        // Only diagnostic replays may pause to transfer images.
        window.__holdFlight=true
        window.__routeShot({index,png},log.mode).then(()=>{
          if(index===steps)stop()
          else if(!log.done)window.__holdFlight=false
        },e=>stop(e.stack||e))
      }
      if(n++===steps&&!photos)stop()
    }catch(e){stop(e.stack||e)}
  }
}
