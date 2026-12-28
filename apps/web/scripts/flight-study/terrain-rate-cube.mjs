// Optional second terminal experiment. A real observation has a single
// RGBA8 output. Verify every visible colour byte, draw packet and depth
// state, without claiming a readback of the probe depth renderbuffer.
import {lensGrid,routeObstacles} from '../flight-paths.mjs'
import {planRoute} from './route-plan.mjs'
import {planStreet} from './route-street.mjs'
import {recordRoute,photoWarm,terrainWarm} from './route-page.mjs'
import {installRate,rateShader,ratesHeld,splitMasks} from './terrain-rate-page.mjs'

export function cubeProof(w,h,original,witness,makeMasks=splitMasks) {
  const words=a=>new Uint32Array(a.buffer,a.byteOffset,w*h)
  const base=words(original), marked=words(witness).slice()
  const field=new Uint8Array(w*h),order=new Uint8Array(w*h)
  const coverage={close:0,remote:0,tile:0,contact:0,other:0}
  for (let i=0;i<w*h;i++) {
    if(base[i]===marked[i]){coverage.other++;continue}
    const k=i*4
    if(original[k+3]!==255||witness[k+3]!==0||witness[k+2]!==255||
       ![0,255].includes(witness[k])||![0,255].includes(witness[k+1]))
      throw Error('Invalid reflected terrain witness at '+i)
    order[i]=[0,2,3,1][(((i%w)>>3)&1)+2*((Math.floor(i/w)>>3)&1)]
    field[i]=witness[k]?1:2
    coverage[witness[k]?'close':'remote']++
    coverage[witness[k+1]?'contact':'tile']++
  }
  if (!coverage.tile&&!coverage.contact) throw Error('No reflected terrain')
  const masks=makeMasks(w,h,field)
  return {coverage,masks,verify(sample,arm){
    let close=0,remote=0
    const actual=words(sample)
    for(let i=0;i<w*h;i++){
      const id=field[i]
      const cut=id&&(arm.close===arm.remote||!masks.mixed[i])&&((order[i]+arm.phase)&3)>=(id===1?arm.close:arm.remote)
      if(cut) {
        if(id===1)close++
        else remote++
      }
      if(actual[i] !== (cut?marked:base)[i])throw Error('Unexpected cube colour at '+i+' in '+arm.key)
    }
    return {close,remote}
  }}
}

export function cubeSource(options,at,plan,rounds) {
  return '('+installRate+')('+rateShader+',true);\n('+
    recordRoute+')('+JSON.stringify(options)+','+(options.lowStreet?planStreet:planRoute)+','+
    routeObstacles+','+lensGrid+','+photoWarm+','+terrainWarm+');\n('+
    captureCube+')('+at+','+options.face+','+JSON.stringify(plan)+','+rounds+','+ratesHeld+','+cubeProof+','+splitMasks+')'
}

function captureCube(at,face,choices,rounds,run,proof,makeMasks){
  const report=window.__hidden={cube:true,errors:[],requested:at,face,rounds,seen:[]}
  const check=(ok,message)=>{if(!ok)throw Error(message)}
  const stop={}
  const after=window.__afterFlightFrame
  let installed=false
  window.__afterFlightFrame=f=>{
    after(f)
    if(installed||f.canvas.dataset.state!=='ready')return
    installed=true
    const {scene}=f,engine=scene.getEngine(),gl=engine._gl
    const frame=scene.render
    scene.render=function(...args){
      if(report.done)return
      try{return frame.apply(this,args)}
      catch(e){
        if(e!==stop)throw e
        window.__holdFlight=true
        engine.stopRenderLoop()
        report.done=true
      }
    }
    // Do not request a capture or change the list / orientation. The normal
    // scheduler may not expose the chosen face on the exact requested pose.
    scene.onBeforeRenderingGroupObservable.add(info=>{
      const n=window.__routeLog?.frames.length
      if(!(n>=at)||info.renderingManager===scene.renderingManager||!scene.metadata?.portCapture||
        scene._viewHistoryIsReadOnly)return
      const rt=engine._currentRenderTarget
      const cube=scene.customRenderTargets.find(t=>t.isCube&&t.name==='Forward observation'&&t.renderTarget===rt)
      if(!cube||cube.skipInitialClear)return
      const active=gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,
        gl.FRAMEBUFFER_ATTACHMENT_TEXTURE_CUBE_MAP_FACE)-gl.TEXTURE_CUBE_MAP_POSITIVE_X
      report.seen.push([n,active])
      if(active!==face)return
      window.__holdFlight=true
      report.at=n
      try{
        const field=cube.metadata.observation
        report.origin=field.origin.asArray()
        report.instant=field.instant
        report.pending=field.pending
        check(scene.metadata.gravityRadiance!==cube,'Capture already published')
        sample(scene,engine,gl,rt,cube.getSize(),info.renderingManager.getRenderingGroup(0))
      }catch(e){report.errors.push(e.stack||String(e))}
      throw stop
    },1)
  }
  function sample(scene,engine,gl,rt,{width:w,height:h},group){
    const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    const attr=k=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,k)
    check(target&&w===h&&[64,128].includes(w)&&group?._opaqueSubMeshes.length&&!group._depthOnlySubMeshes.length&&
      gl.getParameter(gl.VIEWPORT).join()===[0,0,w,h].join()&&!gl.isEnabled(gl.SCISSOR_TEST)&&
      !gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)&&!gl.getParameter(gl.SAMPLES)&&
      gl.getParameter(gl.DEPTH_BITS)>0&&gl.getParameter(gl.DEPTH_CLEAR_VALUE)===1&&
      attr(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===gl.UNSIGNED_NORMALIZED&&
      attr(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)===8&&attr(gl.FRAMEBUFFER_ATTACHMENT_ALPHA_SIZE)===8,
      'Unexpected cube target or queue')
    report.size=[w,h]
    report.depthBits=gl.getParameter(gl.DEPTH_BITS)
    report.queues={opaque:group._opaqueSubMeshes.length,alpha:group._alphaTestSubMeshes.length}
    function healthy(){
      check(!gl.isContextLost()&&!gl.getError()&&rt===engine._currentRenderTarget&&
        gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)===target&&gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)===target&&
        gl.getParameter(gl.DRAW_BUFFER0)===gl.COLOR_ATTACHMENT0&&!gl.isEnabled(gl.SCISSOR_TEST),
        'Invalid reflected target')
    }
    healthy()
    const original=new Uint8Array(w*h*4),next=new Uint8Array(original.length)
    const read=buffer=>{gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer);healthy()}
    read(next)
    const colour=Array.from(next.slice(0,4),n=>n/255)
    check(next.every((n,i)=>n===next[i&3]),'Existing geometry in cube face')
    const clear=()=>{
      scene.resetCachedMaterial()
      engine.setColorWrite(true)
      engine.applyStates()
      gl.colorMask(true,true,true,true)
      gl.depthMask(true)
      gl.depthRange(0,1)
      gl.clearBufferfv(gl.COLOR,0,colour)
      gl.clearBufferfv(gl.DEPTH,0,[1])
      engine.wipeCaches(true)
    }
    const ids=new Map(),signature=[],families=report.families={}
    let reference=true,count=0
    const tap=(method,before)=>{
      const fn=gl[method]
      gl[method]=function(...args){before(...args);return fn.apply(this,args)}
    }
    let program=gl.getParameter(gl.CURRENT_PROGRAM),depth=gl.getParameter(gl.DEPTH_FUNC)
    let test=gl.isEnabled(gl.DEPTH_TEST),write=gl.getParameter(gl.DEPTH_WRITEMASK)
    tap('useProgram',p=>program=p)
    tap('depthFunc',d=>depth=d)
    tap('depthMask',m=>write=m)
    tap('enable',k=>{if(k===gl.DEPTH_TEST)test=true})
    tap('disable',k=>{if(k===gl.DEPTH_TEST)test=false})
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      tap(name,(...args)=>{
        if(!ids.has(program)){
          const effect=engine._currentEffect,source=effect?.defines||effect?.fragmentSourceCode||''
          const label=['TILED','CONTACT_GROUND'].find(k=>new RegExp('^\\s*#define\\s+'+k+'\\b','m').test(source))??'other'
          ids.set(program,{id:ids.size,label})
        }
        const {id,label}=ids.get(program)
        const row=[name,id,depth,test,write,false,...args]
        if(reference){
          signature.push(row)
          families[label]=(families[label]||0)+1
        }else{
          const expected=signature[count]
          check(expected?.length===row.length&&row.every((v,i)=>v===expected[i]),'Changed reflected draw '+count)
        }
        count++
      })
    }
    const draw=()=>{
      count=0
      group._renderOpaque(group._opaqueSubMeshes)
      if(group._alphaTestSubMeshes.length)group._renderAlphaTest(group._alphaTestSubMeshes)
      check(count===signature.length&&count>0,'Changed reflected queue')
    }
    draw()
    reference=false
    read(original)
    report.calls=count
    return run({gl,w,h,ids,report,healthy,check,draw,clear,read,original,next,restore(){},signature,cube:true},
      choices,rounds,proof,makeMasks)
  }
}
