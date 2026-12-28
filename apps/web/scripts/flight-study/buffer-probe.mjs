// Serialize before the first WebGL call. Only storage reuse changes. Leave
// Babylon in charge of binding, recovery data, unpack settings and mipmaps.
export function installBufferProbe(){
  const proto=globalThis.WebGL2RenderingContext?.prototype
  if(!proto)return
  const contexts=new WeakMap()
  function state(gl){
    let s=contexts.get(gl)
    if(!s){
      s={}
      const reset=lost=>Object.assign(s,{lost,array:null,unpack:null,unit:gl.TEXTURE0,
        textures:new Map(),images:new WeakMap(),stores:new WeakMap(),shared:new WeakSet()})
      reset(false)
      gl.canvas?.addEventListener('webglcontextlost',()=>reset(true))
      gl.canvas?.addEventListener('webglcontextrestored',()=>reset(false))
      contexts.set(gl,s)
    }
    return s
  }
  function after(key,observe){
    const raw=proto[key]
    if(raw)proto[key]=function(...a){
      const value=raw.apply(this,a)
      observe(this,state(this),a)
      return value
    }
  }
  // Do not assume the store size of buffers that can be reallocated via
  // another binding point. ARRAY_BUFFER itself is independent of the VAO.
  after('bindBuffer',(gl,s,[target,b])=>{
    if(target===gl.ARRAY_BUFFER)s.array=b
    else if(b&&target!==gl.ELEMENT_ARRAY_BUFFER)s.shared.add(b)
    if(target===gl.PIXEL_UNPACK_BUFFER)s.unpack=b
  })
  for(const key of ['bindBufferBase','bindBufferRange'])after(key,(_gl,s,[,,b])=>{if(b)s.shared.add(b)})
  after('deleteBuffer',(_gl,s,[b])=>{
    if(s.array===b)s.array=null
    if(s.unpack===b)s.unpack=null
    s.stores.delete(b)
  })
  const allocate=proto.bufferData
  after('bufferData',(gl,s,a)=>{
    const [target,src,usage]=a
    if(target!==gl.ARRAY_BUFFER||!s.array)return
    const size=typeof src==='number'?src:src?.byteLength
    if(a.length===3&&size>0)s.stores.set(s.array,{size,usage})
    else s.stores.delete(s.array)
  })
  const sub=proto.bufferSubData
  proto.bufferSubData=function(...a){
    const test=window.__flightTest
    if(test&&a.length===3&&a[0]===this.ARRAY_BUFFER&&a[1]===0&&ArrayBuffer.isView(a[2])){
      const s=state(this),known=s.stores.get(s.array)
      if(!s.lost&&known&&known.size===a[2].byteLength&&!s.shared.has(s.array)){
        test.stats.eligibleBuffers++
        if(test.buffers){
          test.stats.bufferSwaps++
          test.stats.bufferBytes+=known.size
          return allocate.call(this,a[0],a[2],known.usage)
        }
      }
    }
    return sub.apply(this,a)
  }
  after('activeTexture',(_gl,s,[unit])=>{s.unit=unit})
  after('bindTexture',(gl,s,[target,t])=>{if(target===gl.TEXTURE_2D)s.textures.set(s.unit,t)})
  after('deleteTexture',(_gl,s,[t])=>{
    s.images.delete(t)
    for(const [u,x] of s.textures)if(t===x)s.textures.delete(u)
  })
  for(const key of ['texStorage2D','compressedTexImage2D','copyTexImage2D'])
    after(key,(gl,s,[target])=>{if(target===gl.TEXTURE_2D)s.images.delete(s.textures.get(s.unit))})
  const image=proto.texImage2D
  proto.texImage2D=function(...a){
    const [target,level,sized,w,h,border,format,type,data]=a
    if(target!==this.TEXTURE_2D||level!==0)return image.apply(this,a)
    const s=state(this),t=s.textures.get(s.unit)
    if(!t||s.lost)return image.apply(this,a)
    const prior=s.images.get(t)
    // Narrow to tightly packed, already-allocated RawTexture formats.
    const bytes=type===this.UNSIGNED_BYTE&&data instanceof Uint8Array
      ? sized===this.RG8&&format===this.RG?2:sized===this.RGBA8&&format===this.RGBA?4:sized===this.R8&&format===this.RED?1:0
      : type===this.FLOAT&&data instanceof Float32Array
      ? sized===this.R32F&&format===this.RED?4:sized===this.RGBA32F&&format===this.RGBA?16:0
      : 0
    if(a.length!==9||s.unpack||border!==0||!bytes||w<=0||h<=0||data.byteLength!==w*h*bytes){
      s.images.delete(t)
      return image.apply(this,a)
    }
    const test=window.__flightTest
    if(test&&prior&&prior.sized===sized&&prior.w===w&&prior.h===h&&prior.format===format&&prior.type===type){
      test.stats.eligibleImages++
      if(test.images){
        test.stats.imageSwaps++
        test.stats.imageBytes+=data.byteLength
        return this.texSubImage2D(target,0,0,0,w,h,format,type,data)
      }
    }
    const result=image.apply(this,a)
    s.images.set(t,{sized,w,h,format,type})
    return result
  }
}
