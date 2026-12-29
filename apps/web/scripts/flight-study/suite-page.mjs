// One flight page per world. Use the fixture's before/after hooks at the
// rendering boundary. No screenshots, queries or waits inside timing runs.
export function matrixPage(o,a) {
  if(o.lights)window.__lightResults=[]
  const run=window.__matrix={origin:performance.timeOrigin,phase:'launch',done:false,errors:[],completed:0}
  const feedback=o.screen?a.installFeedback():null
  let ready=0,source,paths,c,start,step,extra,armed,observer,draws,wait=false,flight,turn=0
  let releaseControls
  function restore(){
    releaseControls?.()
    releaseControls=undefined
  }
  const fail=e=>{
    restore()
    run.errors.push(String(e?.stack??e).slice(0,1500))
    run.done=true;window.__holdFlight=true
  }
  addEventListener('webglcontextlost',()=>fail('Context lost'),true)
  addEventListener('error',e=>fail(e.error??e.message))
  function next() {
    c=o.schedule[run.completed]
    if(!c){run.done=true;window.__holdFlight=true;return}
    run.phase=c.id;step=-o.warm;extra=0
    flight={...c,viewProof:1,frames:[],warm:{frames:0,started:performance.now()}}
  }
  // A replay drives the game's real lens, horizon orientation and terrain
  // stream. Flight controls and physics are verified in a separate live run.
  function pose(ctx,p,seconds) {
    if(!p)return source
    const {radius,spin,directionOn,vectorOn,matrixPose}=ctx
    if(!matrixPose)throw Error('Build with renderer-fixture --matrix')
    const place=source.setup.place, time_s=source.craft.state.time_s+seconds
    const co=Math.cos(spin*time_s),si=Math.sin(spin*time_s)
    const rotate=([x,y,z])=>[x*co-y*si,x*si+y*co,z]
    const pos=rotate(directionOn(place,p.east,p.south).map(v=>v*(radius+p.altitude)))
    const airspeed=rotate(vectorOn(place,[p.speed*Math.cos(p.yaw),p.climb,p.speed*Math.sin(p.yaw)]))
    const velocity_m_s=[airspeed[0]-spin*pos[1],airspeed[1]+spin*pos[0],airspeed[2]]
    const state={...source.craft.state,time_s,position_m:pos,velocity_m_s}
    const craft={...source.craft,state,altitude_m:p.altitude,speed_m_s:Math.hypot(...velocity_m_s)}
    const speed=Math.hypot(...airspeed)
    const air={...source.air,state,airspeed_m_s:speed,ground_m:p.ground,environment:{...source.air.environment,
      offset_m:[p.east,p.south],relative_air_m_s:airspeed,speed_m_s:speed}}
    // At zero horizontal speed keep the exact same bearing as the traverse.
    const forPose=p.speed?state:{...state,velocity_m_s:rotate(vectorOn(place,[Math.cos(p.yaw),0,Math.sin(p.yaw)]))
      .map((v,i)=>v+velocity_m_s[i])}
    return {...source,craft,air,pose:matrixPose(forPose)}
  }
  let plants
  window.__beforeFlightFrame=(sample,ctx)=>{
    restore()
    if(run.done||wait||ready<6)return
    try{
      const {camera,ctrl,route}=ctx
      if(ctrl.running||!['flight','map'].includes(ctrl.view)||!['track','pilot'].includes(ctrl.camera))
        throw Error('Unexpected simulation or lens mode '+[ctrl.running,ctrl.view,ctrl.camera])
      if(!source){
        source=sample
        const at=performance.now()
        paths=a.worldPath(o,ctx,source,plants,a.planRoute,a.planStreet,a.routeObstacles)
        plants=undefined
        run.planningMs=performance.now()-at
        run.paths=paths
        run.launch.time=source.craft.state.time_s
        start={alpha:camera.alpha,beta:camera.beta}
        next()
      }
      const i=Math.max(0,step),p=a.matrixPoint(o,c,paths,i)
      const view=a.framing(c.view,i/o.steps,p?.pitch??.38)
      if(o.sentry&&window.__sentry)Object.assign(window.__sentry,{step,view})
      route.go(view.level,true)
      camera.alpha=view.yaw==null?start.alpha:Math.PI+(p?.yaw||0)+view.yaw
      camera.beta=view.beta??start.beta
      camera.inertialAlphaOffset=camera.inertialBetaOffset=camera.inertialRadiusOffset=0
      const seconds=c.speed?i/o.rate:0
      const replay=pose(ctx,p,seconds)
      const shot=step>=0&&(step%Math.max(1,o.film||o.steps/4)===0||step===o.steps)
      draws?.start(shot,shot&&o.screen)
      observer=undefined
      // route.go(..., true) has already selected the rendered band. React's
      // orders can still describe the previous one when this submission
      // begins. A pilot order in a tracking shot moves the focal centre by
      // .003 of the output height. Supply the matching orders to this draw
      // only. Leave the asynchronous UI state observable and untouched.
      const uiMode=ctrl.camera,uiDeck=ctrl.view
      const chase=c.view==='chase'||c.view==='chasezoom'
      const mode=chase?'chase':route.band==='cockpit'?'pilot':'track',deck=route.band==='orbit'?'map':'flight'
      if(mode!==uiMode||deck!==uiDeck){
        releaseControls=()=>{
          ctrl.camera=uiMode
          ctrl.view=uiDeck
        }
        ctrl.camera=mode
        ctrl.view=deck
      }
      if(o.lights&&step>=0&&step<o.steps){
        const canvas=camera.getScene().getEngine().getRenderingCanvas()
        if(!canvas.labLightPair)throw Error('No lightPair on this build')
        const id=c.id,index=step
        canvas.labLightPair.capture(index===Math.floor(o.steps/2)).then(
          result=>window.__lightResults.push({id,index,...result}),fail)
      }
      armed={i:step,route,p,shot,seconds,view,time:replay.craft.state.time_s,mode,deck,uiMode,uiDeck,bodyRadius:ctx.radius,
        from:camera.getScene().getEngine()._drawCalls?.current,began:performance.now()}
      return replay
    }catch(e){fail(e)}
  }
  window.__probeLand=f=>{
    if(!armed||run.done)return
    const {observer:eye,sampleLand,focus,chart,active,survey}=f
    observer={eye,chart,survey,active,ground:eye?sampleLand(...focus):null,below:eye?sampleLand(eye[0],eye[2]):null}
  }
  const needsMap=f=>f.lens.orbit===1||(o.mission.space||f.lens.range>=14100)&&f.mapInView!==false
  const planetReady=f=>f.mapped===true&&(f.skyPath===1||f.skyPath===2)
  function settle(f,visibility) {
    const {planetScene:land,lumen,canvas}=f
    // view/handover.ts transfers the whole picture at 14.1 km. The
    // separate 14.5 km camera scaling limit says nothing about residency.
    // Instant navigation skips the normal wait for a first map. A space
    // camera can face empty sky, but a full orbital lens aims at the body.
    const shell=canvas.dataset.state==='ready'&&(f.direct?f.extent?.length===2&&f.extent.every(n=>n>0)&&!!canvas.dataset.optics:!!lumen.targets)
    if(f.mainCamera!==true||f.lens.seat>0&&f.cabinDrawn!==true||needsMap(f)&&!planetReady(f))return false
    if(o.mission.space)return shell
    if(f.lens.range>=14100)return shell&&f.low===false
    if(!f.low||f.lens.range>5800&&f.share!==0&&f.mapped!==true)return false
    const tiles=land?.auditTiles
    return !!(land?.whole&&land.auditActive&&tiles?.covered&&(tiles.lensReady&&tiles.focused||a.terrainExcused(tiles,visibility))&&(f.direct||lumen.web.usable)&&
      (!o.mission.port||land.auditPort&&f.portShare>=1))
  }
  // Run once outside the measured interval. A sequence of requested levels
  // alone says nothing about a camera that stayed frozen at its first pose.
  function cameraEvidence(){
    const frames=flight.frames,first=frames[0]
    const span=k=>[Math.min(...frames.map(f=>f[k])),Math.max(...frames.map(f=>f[k]))]
    const distance=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])
    const eye=Math.max(...frames.map(f=>distance(first.eye,f.eye)))
    const angles=frames.map(f=>Math.acos(Math.max(-1,Math.min(1,
      f.view[2]*first.view[2]+f.view[6]*first.view[6]+f.view[10]*first.view[10]))))
    const turn=Math.max(...angles)
    const moving=frames.filter(f=>f.observer)
    const travel=moving.length?Math.max(...moving.map(f=>distance(moving[0].observer,f.observer))):null
    const range=span('range'),fov=span('fov'),errors=[]
    const zoom=['zoom','chasezoom','drag','switch','return','brake','hold','seam','aloft'].includes(c.view)
    if(zoom&&!(range[1]>range[0]*1.1&&eye>1))errors.push('Frozen dolly')
    if(zoom&&!['drag','hold','aloft'].includes(c.view)&&!(fov[1]-fov[0]>.001))errors.push('Frozen field of view')
    if(['drag','orbit'].includes(c.view)&&!(turn>.01&&eye>1))errors.push('Frozen angular sweep')
    if(c.speed&&moving.length===frames.length&&!(travel>1))errors.push('Frozen ground observer')
    return {range,fov,levels:new Set(frames.map(f=>f.level)).size,maxEyeDelta:eye,maxTurnRad:turn,
      maxObserverDelta:travel,uiLag:frames.filter(f=>f.uiMode!==f.mode||f.uiDeck!==f.deck).length,errors}
  }
  async function endFrame(shot,canvas,frame,last) {
    if(shot&&o.film){
      if(!canvas.width||!canvas.height)throw Error('No framebuffer')
      const png=canvas.toDataURL('image/png').split(',')[1]
      if(!png)throw Error('Frame capture failed')
      frame.image=await window.__matrixShot(c.id,c.pass,frame.i,png)
    }
    if(shot&&draws)await draws.drain()
    if(last){
      // Measured flight has ended. Finish the sample before serializing
      // the record or changing camera. Never pause an active interval.
      if(window.__matrixBoundary)await window.__matrixBoundary()
      flight.camera=cameraEvidence()
      await window.__matrixCell(flight,run.completed,run)
      if(flight.camera.errors.length)throw Error(c.id+' '+flight.camera.errors.join(', '))
      run.completed++
      next()
    }
    if(!run.done){wait=false;window.__holdFlight=false}
  }
  window.__afterFlightFrame=f=>{
    const ms=performance.now()
    restore()
    if(run.done||wait)return
    try{
      const {canvas,scene,lens,lumen,planetScene:land,camera}=f
      const engine=scene.getEngine(),gl=engine._gl
      if(gl.isContextLost())throw Error('GL lost')
      if(document.visibilityState!=='visible')throw Error('Background frame')
      if(!armed){
        run.firstDraw??=ms
        if(land?.auditPort)run.port??=ms
        if(land?.whole)run.whole??=ms
        if(canvas.dataset.state==='ready')run.ready??=ms
        if(!run.ready||!o.mission.space&&(!land?.whole||!land.auditActive||o.mission.port&&!land.auditPort))return
        if(!ready){
          const v=f.describe(),ext=gl.getExtension('WEBGL_debug_renderer_info')
          run.device={renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),threads:navigator.hardwareConcurrency}
          run.launch={ms,mission:v.mission,world:v.world,seed:v.seed,place:v.place,sun:v.sun,output:v.output,render:v.render}
          if(v.mission!==(o.mission.actual??o.site)||o.mission.world&&v.world!==o.mission.world||
            o.mission.place&&JSON.stringify(v.place)!==JSON.stringify(o.mission.place))throw Error('Wrong mission or site')
          if(o.work)draws=a.observeSubmissions(scene,lumen,true,o.screen?gl=>a.collectFeedback(gl,feedback,a.classifyScreen,a.screenBucket):null)
        }
        plants=land?.auditPlants
        ready++;return
      }
      const {route,shot,p,began,from,view,seconds,time,mode,deck,uiMode,uiDeck,bodyRadius}=armed
      armed=undefined
      const draw=draws?.stop(),visibility=a.visibleTerrain(f,observer?.eye),solar=a.sunCache(f)
      const settled=settle(f,visibility)
      if(step<0){
        const warm=flight.warm
        warm.frames++
        if(settled)warm.firstReadyMs??=ms-warm.started
        warm.slowestMs=Math.max(warm.slowestMs??0,ms-(warm.lastMs??warm.started))
        warm.lastMs=ms
        warm.stable=settled?(warm.stable??0)+1:0
        // On a seasonal planet the first map is worker-built on demand.
        // Match the eight-second launch allowance in aloft/first.ts. Never
        // pause a measured sweep, or turn expiry into synthetic readiness.
        if(needsMap(f)){
          const g=warm.globe??={began,waitMs:0,misses:0}
          if(!g.ready&&!g.expired){
            g.waitMs=ms-g.began
            if(!planetReady(f))g.misses++
            if(g.misses&&g.waitMs>=8000)g.expired=true
            else if(planetReady(f))g.ready=true
            else if(step===-1)return
          }
        }
        // Warm-up costs and misses are results, never billed to the next
        // case or silently turned into fast incomplete frames.
        const align=o.film&&!f.direct&&(lumen.count%32!==31||lumen.historyAge<24)
        if(step===-1&&((!warm.globe?.expired&&warm.stable<4)||align)&&extra++<(o.film?128:64))return
        if(++step===0){
          warm.ms=ms-warm.started;warm.ready=warm.stable>=4&&!warm.globe?.expired;warm.focus=f.focus
          warm.phase=lumen?lumen.count%32:null;warm.history=lumen?.historyAge
          if(align)throw Error('Unaligned initial photo frame in '+c.id)
          window.__matrixBoundary?.().catch(fail)
        }
        return
      }
      const last=step===o.steps
      const tiles=land?.auditTiles
      const previous=flight.frames.at(-1)
      const row={i:step,ms,dt:previous?ms-previous.ms:null,cpu:ms-began,turn:turn++,time:f.t,expected:time,mode,deck,uiMode,uiDeck,
        seconds,pose:p&&[p.east,p.altitude,p.south],speed:p?.speed,airSpeed:f.sample.air?.airspeed_m_s,
        requested:view.level,level:route.level,band:route.band,
        range:lens.range,fov:camera.fov,seat:lens.seat,orbit:lens.orbit,bodyRadius,trackRadius:f.trackRadius,
        mapped:f.mapped,mapInView:f.mapInView,globeShare:f.share,mainCamera:f.mainCamera,
        skyPath:f.skyPath,cabinDrawn:f.cabinDrawn,
        eye:lens.view.eye.asArray(),view:Array.from(camera.getViewMatrix().m),projection:Array.from(camera.getProjectionMatrix().m),
        position:Array.from(f.sample.craft.state.position_m),focus:[...f.focus],altitude:f.elev,
        chart:observer?.chart,observer:observer?.eye,active:observer?.active,
        terrain:observer?.ground?.[0],floor:observer?.below?.[0],survey:observer?.survey,
        output:[canvas.width,canvas.height],render:f.direct?f.extent:[lumen.targets?.w,lumen.targets?.h],
        phase:lumen?lumen.count%32:null,count:lumen?.count,exposure:lumen?.exposure,history:lumen?.historyAge,reset:lumen?.reset,jitter:lumen&&[...lumen.jitter],
        scene:canvas.dataset.surface,whole:land?.whole,low:f.low,port:land?.auditPort,share:f.portShare,
        tiles:tiles&&{covered:tiles.covered,focused:tiles.focused,lensReady:tiles.lensReady,metres:tiles.metres,
          wanted:tiles.wanted,waiting:tiles.waiting,stale:tiles.stale},
        visibility,solar,ready:settled,shadows:canvas.dataset.shadows,lighting:lumen?.web.usable,
        cockpit:canvas.dataset.cockpit,cloud:land?.weather?.cloud,sun:f.sunDir.asArray(),
        calls:engine._drawCalls?.current-from,meshes:scene.meshes.length,activeMeshes:scene.getActiveMeshes().length,
        cards:window.__woods?.drawn,branches:window.__woods?.branches,draw:shot?draw:undefined}
      if(o.lab){
        const {dataset:d}=canvas
        row.lab={probe:d.labProbe,probeDraws:scene.metadata?.labProbe?.last?{...scene.metadata.labProbe.last}:undefined,vertex:d.labVertex,vertexStats:d.labVertexStats?JSON.parse(d.labVertexStats):undefined,vertexError:d.labVertexMismatch,anchor:d.labAnchor,anchorStats:d.labAnchorStats?JSON.parse(d.labAnchorStats):undefined,mismatch:d.labAnchorMismatch,stride:d.labStride,direct:f.direct,directCity:d.labDirectCity,directAir:d.labDirectAir,directDraws:scene.metadata?.labDirectDraws?.last?{...scene.metadata.labDirectDraws.last}:undefined,layers:d.labReprojectionLayers,programs:scene.metadata?.labDirect?{...scene.metadata.labDirect}:undefined,optics:canvas.dataset.optics,daylight:d.labDaylight,day:scene.metadata?.labDaylight?{...scene.metadata.labDaylight}:undefined,light:d.labLight,flight:d.labFlight,retained:d.labRetained,vault:d.labVault,kernel:scene.metadata?.labVault?{...scene.metadata.labVault}:undefined,mode:d.labReprojection,
          frame:d.labReprojectionFrame,reason:d.labReprojectionReason,full:d.labReprojectionFull,reused:d.labReprojectionReused,
          border:d.labReprojectionBorder,age:d.labReprojectionAge,elapsed:d.labReprojectionMs,partial:d.labReprojectionPartial,stats:scene.metadata?.labRetained?{...scene.metadata.labRetained}:undefined,
          motion:scene.metadata?.labMotion?{...scene.metadata.labMotion}:undefined,
          busy:scene.metadata?.labBusy?{...scene.metadata.labBusy}:undefined}
        if(globalThis.__labTiming)row.lap=globalThis.__labTiming()
      }
      flight.frames.push(row)
      step++
      if(last||shot&&(o.work||o.film)){
        wait=true;window.__holdFlight=true
        endFrame(shot,canvas,row,last).catch(fail)
      }
    }catch(e){fail(e)}
  }
}
