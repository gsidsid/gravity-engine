import { runInThisContext } from 'node:vm'
import { installTerrain } from './terrain-webgl.mjs'

// Reuse the common MRT rig, vertex and uniform binding, absolute byte checks,
// physical decoding and preview verbatim. Only adapt this in-memory copy of
// the Playwright installer. No inputs or shader text are evaluated as JS.
export function alpineInstaller() {
  let s=installTerrain.toString()
  function replace(find,value){
    if(s.split(find).length!==2)throw Error('Alpine study lost fixture anchor '+find)
    s=s.replace(find,()=>value)
  }
  replace('gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.RGBA8,1,1,2)',`
  function filter(target,linear){
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    if(linear){
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,k,gl.CLAMP_TO_EDGE)
    }else{
      gl.generateMipmap(target)
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
      if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    }
  }
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,data.reliefSize,data.reliefSize,2,0,gl.RGBA,gl.UNSIGNED_BYTE,u8(data.crags))
  filter(gl.TEXTURE_2D_ARRAY,false)
  let unit=4+data.lights.length
  for(const [name,[w,h,value]] of Object.entries(data.maps)){
    data.uniforms[name]=unit
    tex(unit++)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,u8(value))
    filter(gl.TEXTURE_2D,name==='forestKinds')
  }
  if(data.guide){
    const [w,h,value]=data.guide
    data.uniforms.guideways=unit
    tex(unit)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,f32(value))
  }`)
  // In this experiment both programs have *the same* defines. Only the
  // candidate fragment source receives the substitutions.
  replace('const code=fragment?source.fragmentSource:source.vertexSource',
    "const code=fragment?(variant==='alpine'?data.alpine:source.fragmentSource):source.vertexSource")
  replace("{warm:link('warm'),dune:link('dune')}","{present:link('present'),alpine:link('alpine')}")
  replace('...(probe?{compile}:{})','compile')
  replace('window.terrainLab={',`window.terrainLab={
    alpine(shot){
      const samples={},images={}
      for(const key of shot.reverse?['alpine','present']:['present','alpine']){
        const start=performance.now()
        images[key]=draw(key,shot)
        samples[key]=performance.now()-start
      }
      const a=images.present,b=images.alpine
      const repeat=diff(a,draw('present',shot))
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      const empty=read('empty'),covered=diff(a,empty).pixels
      const delta=diff(a,b)
      delta.physical=contactDifferences(a,b,empty,width,height,shot.glimpse[3]>0,delta.pixels)
      if(!covered||!a[2].some((v,i)=>i%4!==3&&v>0))throw Error('Empty Alpine crop '+shot.label)
      return {covered,samples,repeat,delta,png:preview([a,b])}
    },`)
  return runInThisContext('('+s+')')
}
