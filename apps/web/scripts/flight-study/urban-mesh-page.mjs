// Sample the main camera only. Leave every mesh, camera, draw and side pass
// in place. The clock calls themselves perturb execution. Never infer FPS or
// add the inclusive method timings (bounds is usually nested inside world).
export function recordMeshes({sample=4,coverage=0,paired=false,hidden=false}={}){
  const trace=window.__urbanMeshes={frames:[],missing:[],queries:0,unresolved:0}
  const now=()=>performance.now()
  function family(mesh){
    const m=mesh.metadata||{},name=mesh.name
    if(m.shadowOnly)return 'outline'
    if(m.streetWall)return 'streetWall'
    if(m.cityShapes)return 'shapes'
    if(m.streetInstances)return 'street'
    if(m.city)return 'cityOther'
    if(name.startsWith('Ground '))return 'tile'
    if(m.rows&&m.node)return 'rubble'
    if(/^(Woods |Meadow |Lawn |Dead wood)/.test(name))return 'plants'
    if(name.includes(' • launch facilities'))return m.gravityMobile?'portMobile':'port'
    if(name.endsWith(' • pavement')||mesh.material?.name==='Industrial finishes')return 'industrial'
    return 'other'
  }
  // Compare the sort sphere with the span of the live, chart-transformed
  // instance origins. Read caches only. Origins approximate distance and
  // cannot be used as a conservative visibility test.
  function ranges(mesh){
    if(!mesh?.metadata?.streetInstances)return
    const m=mesh.worldMatrixFromCache?.m,a=mesh._thinInstanceDataStorage?.matrixData
    const sphere=mesh._boundingInfo?.boundingSphere,eye=camera.globalPosition
    if(!m||!a||!sphere||!mesh.thinInstanceCount)return
    const {x,y,z}=sphere.centerWorld
    const key=Math.hypot(x-eye.x,y-eye.y,z-eye.z)-sphere.radiusWorld
    let near=Infinity,far=0
    for(let i=12;i<a.length&&i<mesh.thinInstanceCount*16;i+=16){
      const u=a[i],v=a[i+1],w=a[i+2]
      const range=Math.hypot(m[0]*u+m[4]*v+m[8]*w+m[12]-eye.x,
        m[1]*u+m[5]*v+m[9]*w+m[13]-eye.y,m[2]*u+m[6]*v+m[10]*w+m[14]-eye.z)
      near=Math.min(near,range)
      far=Math.max(far,range)
    }
    return {key,near,far,material:mesh.material?.uniqueId}
  }
  function install(scene){
    const engine=scene.getEngine(),gl=engine._gl,queries=[]
    const poll=window.__urbanMeshPoll=()=>{
      let i=0
      while(i<queries.length&&gl.getQueryParameter(queries[i].q,gl.QUERY_RESULT_AVAILABLE)){
        const {q,bucket,work,draw}=queries[i++]
        bucket.resolved++
        draw.passed=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
        if(!draw.passed){
          bucket.noSamples++
          bucket.noSampleWork+=work
        }
        gl.deleteQuery(q)
      }
      if(i)queries.splice(0,i)
      trace.unresolved=queries.length
    }
    let frame,phase,current,t,pass
    const categories=new WeakMap()
    function bucket(key){
      return frame.groups[key]??={scene:0,disabled:0,hidden:0,offLayer:0,eligible:0,active:0,
        eligibleCopies:0,activeCopies:0,always:0,refreshCopies:0,submissions:0,empty:0,copies:0,
        work:0,queried:0,resolved:0,noSamples:0,noSampleWork:0,methods:{},examples:[]}
    }
    function group(mesh){
      return categories.get(mesh)??bucket('unclassified')
    }
    function cost(b,key,start){
      const elapsed=now()-start
      const a=b.methods[key]??={count:0,ms:0}
      a.count++
      a.ms+=elapsed
    }
    // The game's async new-mesh listener wraps isReady on each instance.
    // A prototype-only hook misses almost all of these checks.
    const watched=new WeakSet()
    function watchReady(m){
      if(watched.has(m)||typeof m.isReady!=='function')return
      watched.add(m)
      const ask=m.isReady
      m.isReady=function(){
        if(phase!=='evaluate'||!frame.inspect)return ask.apply(this,arguments)
        const b=group(this),start=now(),result=ask.apply(this,arguments)
        cost(b,'ready',start)
        return result
      }
    }
    scene.onBeforeActiveMeshesEvaluationObservable.add(()=>{
      const log=window.__routeLog,index=log?.frames?.length
      if(!index||log.done||!log.ready||!log.whole||scene.activeCamera!==camera)return
      pass=engine.currentRenderPassId
      const inspect=!paired&&index%sample===0,query=coverage>0&&index%coverage===0
      frame={mode:log.mode,index,inspect,query,groups:{},refits:[],empty:[]}
      if(query)frame.draws=[]
      // Work and cadence both vary during a pass. Compare ABBA in each
      // group of four poses, with no per-method wrappers on either arm.
      if(paired)frame.trial=index%4===2||index%4===3
      if(inspect||query){
        for(const mesh of scene.meshes){
          if(inspect)watchReady(mesh)
          const b=bucket(family(mesh))
          categories.set(mesh,b)
          b.scene++
          if(b.examples.length<3)b.examples.push(mesh.name)
          // These are potential candidates. Do not invoke isReady, getLOD,
          // isInFrustum or computeWorldMatrix a second time for a census.
          if(!mesh.isEnabled())b.disabled++
          else if(!mesh.isVisible||mesh.visibility<=0)b.hidden++
          else if(!(mesh.layerMask&camera.layerMask))b.offLayer++
          else{
            b.eligible++
            b.eligibleCopies+=mesh.thinInstanceCount||1
            if(mesh.alwaysSelectAsActiveMesh)b.always++
          }
        }
      }
      phase='evaluate'
      t=now()
    })
    scene.onAfterActiveMeshesEvaluationObservable.add(()=>{
      if(phase!=='evaluate')return
      frame.evaluate=now()-t
      phase=undefined
      const active=scene.getActiveMeshes()
      frame.active=active.length
      if(paired){
        frame.order=[]
        for(let i=0;i<active.length;i++){
          const m=active.data[i]
          frame.order.push([m.name,m.thinInstanceCount])
        }
      }
      if(frame.inspect||frame.query)for(let i=0;i<active.length;i++){
        const m=active.data[i],b=group(m)
        b.active++
        b.activeCopies+=m.thinInstanceCount||1
      }
    })
    scene.onBeforeDrawPhaseObservable.add(()=>{
      if(!frame||scene.activeCamera!==camera||engine.currentRenderPassId!==pass)return
      phase='submit'
      t=now()
    })
    scene.onAfterDrawPhaseObservable.add(()=>{
      if(phase!=='submit')return
      frame.submit=now()-t
      trace.frames.push(frame)
      phase=frame=undefined
    })
    if(paired){
      // Lab-only estimate for eliminating work on disabled meshes.
      // No scene graph edits. Preserve the provider, ordering and the
      // unmodified candidates outside main active-mesh evaluation.
      const all=scene.getActiveMeshCandidates,out={data:[],length:0}
      scene.getActiveMeshCandidates=function(){
        const input=all.call(this)
        if(phase!=='evaluate'||!frame.trial||this.activeCamera!==camera)return input
        let n=0,idle=0
        for(let i=0;i<input.length;i++){
          const mesh=input.data[i]
          if(!mesh.isEnabled())continue
          // Treat the mobile port only. No casters, moving shutters,
          // hidden parents, actual copies, actions or Babylon LODs.
          const m=mesh.metadata
          if(hidden&&!mesh.isVisible&&m?.gravityMobile&&!m.city&&!m.shadowOnly&&!m.movingRoof&&
            mesh.layerMask&&mesh.name.includes(' • launch facilities')&&mesh.alwaysSelectAsActiveMesh&&
            !mesh.hasThinInstances&&!mesh.hasInstances&&!mesh.actionManager&&!mesh._children?.length&&
            !mesh._internalMeshDataInfo?._LODLevels?.length&&mesh._thinInstanceDataStorage?.matrixBuffer){
            idle++
            continue
          }
          out.data[n++]=mesh
        }
        out.length=out.data.length=n
        frame.skipped=input.length-n
        frame.idle=idle
        return out
      }
      return
    }
    const instance=scene.meshes.find(m=>m.getClassName()==='Mesh'&&typeof m.thinInstanceRefreshBoundingInfo==='function')
    const mesh=instance&&Object.getPrototypeOf(instance)
    function wrap(obj,name,make){
      let p=obj
      while(p&&!Object.hasOwn(p,name))p=Object.getPrototypeOf(p)
      if(!p||typeof p[name]!=='function')trace.missing.push(name)
      else p[name]=make(p[name])
    }
    for(const [name,key] of [['computeWorldMatrix','world'],['getLOD','lod'],
      ['isInFrustum','frustum'],['thinInstanceRefreshBoundingInfo','bounds']]){
      wrap(mesh,name,fn=>function(){
        if(phase!=='evaluate'||!frame.inspect)return fn.apply(this,arguments)
        const b=group(this)
        if(key==='bounds'){
          b.refreshCopies+=this.thinInstanceCount
          if(this.thinInstanceCount>=32)frame.refits.push([this.name,this.thinInstanceCount])
        }
        const start=now(),result=fn.apply(this,arguments)
        cost(b,key,start)
        return result
      })
    }
    wrap(scene,'_activeMesh',fn=>function(mesh){
      if(phase!=='evaluate'||!frame.inspect)return fn.apply(this,arguments)
      const b=group(mesh),start=now(),result=fn.apply(this,arguments)
      cost(b,'activate',start)
      return result
    })
    wrap(mesh,'render',fn=>function(){
      if(phase!=='submit'||!(frame.inspect||frame.query))return fn.apply(this,arguments)
      const prior=current
      current=this
      try{
        const start=now(),result=fn.apply(this,arguments)
        cost(group(current),'render',start)
        return result
      }finally{current=prior}
    })
    for(const name of ['drawElementsType','drawArraysType']){
      wrap(engine,name,fn=>function(mode,start,count,instances){
        if(phase!=='submit'||!(frame.inspect||frame.query)||this.currentRenderPassId!==pass)
          return fn.apply(this,arguments)
        const b=current?group(current):bucket('unattributed'),copies=instances||1,work=count*copies
        b.submissions++
        if(!work){b.empty++;frame.empty.push(current?.name)}
        b.copies+=copies
        b.work+=work
        const q=frame.query&&queries.length<2048&&gl.createQuery()
        if(q)gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
        const before=now(),result=fn.apply(this,arguments)
        cost(b,'dispatch',before)
        if(q){
          gl.endQuery(gl.ANY_SAMPLES_PASSED)
          // Record command identity, never hold the mesh or scene alive.
          // No passing samples now gives no visibility proof next frame.
          const draw={name:current?.name,source:current?.uniqueId,copies,start,count,passed:null,city:ranges(current)}
          frame.draws.push(draw)
          queries.push({q,bucket:b,work,draw})
          b.queried++
          trace.queries++
        }
        return result
      })
    }
  }
  let handler=window.__beforeFlightFrame,camera,installed=false
  function before(sample,ctx){
    const result=handler?.(sample,ctx)
    camera=ctx.camera
    const scene=camera.getScene()
    if(coverage)window.__urbanMeshPoll?.()
    if(!installed&&window.__routeLog?.ready&&scene.meshes.length){
      install(scene)
      installed=true
    }
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>before,set:fn=>{handler=fn}})
}
