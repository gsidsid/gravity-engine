// One terminal frame only. The hidden-cost runner owns both the original
// clear and the exact draw signature, MRT and depth comparisons. Its optional
// prepass callback merely arms our next opaque queue. It draws nothing.
export function installAdjacent(ceiling){
  window.__terrainDepth=({scene,group,engine,report})=>{
    const queue=group._opaqueSubMeshes,opaque=group._renderOpaque
    const plan=[],seen=new Set()
    const info=report.adjacent={ceiling,queue:queue.length,parts:0,eligible:0,followers:0,
      indices:0,runs:0,longest:0,reason:{},families:{},passes:[],
      stages:[scene._beforeRenderingMeshStage.length,scene._afterRenderingMeshStage.length]}
    function reject(why){
      info.reason[why]=(info.reason[why]??0)+1
      return false
    }
    function eligible(p,m,a,e){
      if(a?.name!=='Terminal • shell and glazing')return reject('other')
      info.parts++
      const d=p.materialDefines,w=p._drawWrapper
      if(m.material!==a||m.getClassName()!=='Mesh'||!m.hasThinInstances||m.hasInstances||
        m.forcedInstanceCount||m.thinInstanceCount<=0||m.isUnIndexed||p.getRenderingMesh()!==m||
        !p.indexCount||p._isDisposed||m._internalAbstractMeshDataInfo._actAsRegularMesh||
        scene.needsPreviousWorldMatrices||m.visibility!==1||m.occlusionType||m.ignoreCameraMaxZ||
        m.skeleton||m.morphTargetManager||m.bakedVertexAnimationManager)return reject('geometry')
      if(m._hasDrawObservers?.()||m.onBeforeRenderObservable.hasObservers()||
        m.onBeforeBindObservable.hasObservers()||m.onAfterRenderObservable.hasObservers()||
        m.onBetweenPassObservable.hasObservers()||a.onBindObservable.hasObservers()||
        a.onUnBindObservable.hasObservers())return reject('observer')
      if(a.fillMode||a.disableDepthWrite||a.forceDepthWrite||a.disableColorWrite||
        a.depthFunction||a.separateCullingPass||a.stencil.enabled||a.useVertexPulling||
        a.zOffset||a.zOffsetUnits||a.needAlphaBlendingForMesh(m)||a.needAlphaTestingForMesh(m)||
        !a._storeEffectOnSubMeshes||a.checkReadyOnEveryCall)return reject('state')
      if(!d?.LUMEN||!d.THIN_INSTANCES||d.SURVEYED_PARTS||d.CITY_SHAPES||m.metadata?.cityShapes||
        d.MULTIVIEW||d.LOGARITHMICDEPTH||d.DEPTHPREPASS||d.ALPHATEST)return reject('shader')
      if(d.isDirty||!w?._wasPreviouslyReady||!w._wasPreviouslyUsingInstances||p._drawWrapperOverride||
        w._forceRebindOnNextCall||!e?.isReady())return reject('unready')
      return true
    }
    function same(a,b){
      if(a.e!==b.e||a.a!==b.a||a.m.metadata?.daylight!==b.m.metadata?.daylight||
        a.m.metadata?.cityEntry!==b.m.metadata?.cityEntry||
        a.m._internalMeshDataInfo._effectiveSideOrientation!==b.m._internalMeshDataInfo._effectiveSideOrientation)return false
      const x=a.m.getWorldMatrix().m,y=b.m.getWorldMatrix().m
      for(let k=0;k<16;k++)if(!Object.is(x[k],y[k]))return false
      return true
    }
    // Learn the release's actual stable sorted sequence on its first
    // clear replay. No sorting, geometry fusion or shader substitution.
    let armed=false,learn=true,n=0,used=0,previous,run=0
    for(let i=0;i<queue.length;i++){
      const p=queue.data[i],original=p.render
      if(seen.has(p))throw Error('Duplicate opaque submesh')
      seen.add(p)
      p.render=function(alpha){
        if(alpha||this!==p)throw Error('Unexpected submesh invocation')
        if(learn){
          const value=original.call(p,alpha)
          const m=p.getMesh(),a=p.getMaterial(),e=p.effect
          const ok=eligible(p,m,a,e)
          const entry={p,m,a,e,ok}
          entry.follow=ok&&previous?.ok&&same(entry,previous)
          if(ok)info.eligible++
          if(entry.follow){
            const family=m.metadata?.daylight?'city':'terminal'
            info.families[family]=(info.families[family]??0)+1
            info.indices+=p.indexCount*m.thinInstanceCount
            if(++run===2)info.runs++
            info.longest=Math.max(info.longest,run)
            info.followers++
          }else run=1
          plan.push(entry)
          previous=entry
          return value
        }
        const entry=plan[n++]
        if(entry?.p!==p)throw Error('Changed sorted order')
        if(!armed||!entry.follow)return original.call(p,alpha)
        const {a,m,e}=entry,prior=plan[n-2]
        // Measured guard retains per-part readiness. The explicit ceiling
        // arm knows readiness only for this single fixed, warmed replay.
        if(engine._currentEffect!==e||!ceiling&&(!same(entry,prior)||p.effect!==e||
          p.getMaterial()!==a||p.materialDefines.isDirty||!a.isReadyForSubMesh(m,p,true)||p.effect!==e))
          return original.call(p,alpha)
        used++
        m._internalAbstractMeshDataInfo._isActive=false
        m._renderWithThinInstances(p,0,e,engine)
        return p
      }
    }
    group._renderOpaque=function(...args){
      n=used=0
      const value=opaque.apply(this,args)
      if((learn?plan.length:n)!==queue.length)throw Error('Incomplete sorted queue')
      info.passes.push({arm:armed?'adjacent':'stock',used})
      learn=armed=false
      return value
    }
    return ()=>{armed=true}
  }
}
