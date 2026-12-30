// The attachment is premultiplied radiance and transmission, upstream of
// temporal integration. Read it only in the manual fixed-step probes.
export function cloudSample(f) {
  const trace=window.__localCloud
  if (!trace) throw Error('Use --cloudSamples in renderer-fixture.mjs')
  const {part,known,phase,went}=trace
  const {width:w,height:h}=part
  const gl=f.scene.getEngine()._gl
  const prior=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  let buffer
  const raw=new Float32Array(w*h*4)
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,part._framebuffer)
    buffer=gl.getParameter(gl.READ_BUFFER)
    gl.readBuffer(gl.COLOR_ATTACHMENT0)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,raw)
    if(gl.getError()!==gl.NO_ERROR)throw Error('Failed to read cloud transmission')
  }finally{
    if(buffer!=null)gl.readBuffer(buffer)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prior)
  }
  let steps=0,solid=0,empty=0,transmission=0,radiance=0,signature=2166136261
  const bits=new Uint32Array(raw.buffer)
  for(let i=0;i<w*h;i++){
    const a=raw[i*4+3]
    if(!Number.isFinite(a))throw Error('Non-finite cloud transmission')
    transmission+=a
    signature=Math.imul(signature^bits[i*4+3],16777619)
    radiance+=.2126*raw[i*4]+.7152*raw[i*4+1]+.0722*raw[i*4+2]
    if(i%w && Math.abs(a-raw[i*4-1])>.4)steps++
    if(a<.1)solid++
    if(a>.98)empty++
  }
  if(!Number.isFinite(radiance))throw Error('Non-finite cloud light')
  return {w,h,phase,known,went,steps,solid,empty,signature:signature>>>0,
    transmission:transmission/(w*h),radiance:radiance/(w*h)}
}
