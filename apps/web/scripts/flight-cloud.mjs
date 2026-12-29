// The attachment is premultiplied radiance and transmission, upstream of
// temporal integration. This function is injected into fixed-step probes.
// Encode the copy on the current frame, before the next camera can replace
// the sparse rays. Map only after Babylon submits the frame.
export async function cloudSample(f) {
  const trace=window.__localCloud
  if (!trace) throw Error('Use --cloudSamples in renderer-fixture.mjs')
  const {part,known,phase}=trace, went=[...trace.went]
  const {width:w,height:h}=part
  const texture=part.textures?.[0]?._hardwareTexture?.underlyingResource
  if(texture?.format!=='rgba16float'||!(texture.usage & GPUTextureUsage.COPY_SRC)||
    texture.width!==w||texture.height!==h)
    throw Error('Expected a copyable RGBA16F cloud transmission target')
  const engine=f.scene.getEngine(), stride=Math.ceil(w*8/256)*256
  const buffer=engine._device.createBuffer({
    label:'Flight • cloud transmission',size:stride*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ,
  })
  try {
    engine._endCurrentRenderPass()
    engine._renderEncoder.copyTextureToBuffer({texture},{buffer,bytesPerRow:stride},[w,h])
    await new Promise(done=>engine.onEndFrameObservable.addOnce(done))
    await buffer.mapAsync(GPUMapMode.READ)
    const raw=new Float16Array(buffer.getMappedRange())
    // Preserve the diagnostic's float32 transmission signature, excluding
    // alignment padding and the radiance that changes with illumination.
    const value=new Float32Array(1), bits=new Uint32Array(value.buffer)
    let steps=0,solid=0,empty=0,transmission=0,radiance=0,signature=2166136261
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*(stride/2)+x*4, a=raw[i+3]
      if(!Number.isFinite(a))throw Error('Non-finite cloud transmission')
      transmission+=a
      value[0]=a
      signature=Math.imul(signature^bits[0],16777619)
      radiance+=.2126*raw[i]+.7152*raw[i+1]+.0722*raw[i+2]
      if(x && Math.abs(a-raw[i-1])>.4)steps++
      if(a<.1)solid++
      if(a>.98)empty++
    }
    if(!Number.isFinite(radiance))throw Error('Non-finite cloud light')
    return {w,h,phase,known,went,steps,solid,empty,signature:signature>>>0,
      transmission:transmission/(w*h),radiance:radiance/(w*h)}
  }finally{
    buffer.destroy()
  }
}
