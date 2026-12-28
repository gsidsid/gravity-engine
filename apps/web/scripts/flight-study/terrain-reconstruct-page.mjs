// Disposable renderer-fixture page only. Sample the primary attachments at
// the entrance to light(), after visibility, meshes and ordinary cutouts.
export function installReconstruction(options,markTerrain,reconstruct,depthReader,compareSurfaces){
  const data=window.__reconstruction={errors:[],programs:0,frames:[]}
  const check=(v,s)=>{if(!v)throw Error(s)}
  const fail=e=>{if(data.errors.length<4)data.errors.push(String(e.stack??e).slice(0,900))}
  const proto=WebGL2RenderingContext.prototype,source=proto.shaderSource,attach=proto.attachShader,use=proto.useProgram
  const shaders=new WeakSet(),programs=new WeakSet(),uniforms=new WeakMap()
  let active=()=>false
  proto.shaderSource=function(shader,text){
    if(this.canvas.id==='space')try{
      const tagged=markTerrain(text)
      if(tagged){text=tagged;shaders.add(shader);data.programs++}
    }catch(e){fail(e)}
    return source.call(this,shader,text)
  }
  proto.attachShader=function(p,s){
    if(shaders.has(s))programs.add(p)
    return attach.call(this,p,s)
  }
  proto.useProgram=function(p){
    const value=use.call(this,p)
    if(programs.has(p)){
      if(!uniforms.has(p))uniforms.set(p,this.getUniformLocation(p,'studyLandOwner'))
      const location=uniforms.get(p)
      if(location)this.uniform1i(location,active()?1:0)
    }
    return value
  }
  function install({scene,lumen,camera}){
    const engine=scene.getEngine(),gl=engine._gl,light=lumen.light
    let target,pack,attachments,w,h
    const gathering=()=>{
      const log=window.__routeLog
      return log?.startup?.warm&&!log.done&&!data.errors.length&&lumen.drawing&&!lumen.lit&&
        scene.activeCamera===camera&&engine._currentRenderTarget===lumen.targets?.main
    }
    active=()=>gathering()&&window.__routeLog.sequence>0
    function checkTarget(){
      const draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
      check(draw&&draw===gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)&&
        !gl.getParameter(gl.SAMPLES)&&!gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING)&&
        !gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING)&&!gl.isContextLost()&&!gl.getError(),'Unsupported main attachment state')
      for(const k of ['PACK_ROW_LENGTH','PACK_SKIP_ROWS','PACK_SKIP_PIXELS','UNPACK_ROW_LENGTH',
        'UNPACK_SKIP_ROWS','UNPACK_SKIP_PIXELS'])check(!gl.getParameter(gl[k]),'Unexpected '+k)
      const current=[0,1,2,3,4].map(i=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,
        i===4?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0+i,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME))
      if(!target){
        target=draw;attachments=current
        ;({w,h}=lumen.targets)
        for(let i=0;i<4;i++){
          const get=k=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,k)
          check(get(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)===(i?gl.UNSIGNED_NORMALIZED:gl.FLOAT)&&
            get(gl.FRAMEBUFFER_ATTACHMENT_RED_SIZE)===(i?8:16),'Unexpected main format')
        }
        pack=depthReader(gl,w,h)
      }
      check(draw===target&&w===options.width&&h===options.height&&w===lumen.targets.w&&h===lumen.targets.h&&
        current.every((t,i)=>t&&t===attachments[i]),'Changed targets or renderer resolution')
    }
    function read(){
      const dst=[new Float32Array(w*h*4),...Array.from({length:4},()=>new Uint8Array(w*h*4))]
      const prior=gl.getParameter(gl.READ_BUFFER)
      try{
        for(let i=0;i<4;i++){
          gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
          gl.readPixels(0,0,w,h,gl.RGBA,i?gl.UNSIGNED_BYTE:gl.FLOAT,dst[i])
        }
      }finally{gl.readBuffer(prior)}
      pack(dst[4])
      check(!gl.getError(),'Material read failed')
      return dst
    }
    function write(src){
      const bound=gl.getParameter(gl.TEXTURE_BINDING_2D)
      const flags=[gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,gl.UNPACK_ALIGNMENT]
      const old=flags.map(k=>gl.getParameter(k))
      try{
        flags.forEach((k,i)=>gl.pixelStorei(k,i===2?4:0))
        for(let i=0;i<4;i++){
          gl.bindTexture(gl.TEXTURE_2D,attachments[i])
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,i?gl.UNSIGNED_BYTE:gl.FLOAT,src[i])
        }
      }finally{
        gl.bindTexture(gl.TEXTURE_2D,bound)
        flags.forEach((k,i)=>gl.pixelStorei(k,old[i]))
      }
      check(!gl.getError(),'Material transfer failed')
    }
    function capture({frames,sequence}){
      checkTarget()
      const step=options.arms[sequence],index=frames.length,src=read()
      const {result,counts,error}=reconstruct(w,h,src,camera.minZ,camera.maxZ,step||1)
      if(!step)check(!counts.tagged,'Marker escaped into native control')
      else write(result)
      const mismatch=compareSurfaces(result,read())
      const delta=compareSurfaces(src,result)
      data.frames.push({sequence,index,step,counts,error,mismatch,delta})
      check(!mismatch.some(Boolean)&&!delta[4]&&delta[0]===counts.tagged,'Readback changed depth, marker or material bytes')
      check(step>1||!delta.slice(1).some(Boolean),'Changed material in control')
    }
    lumen.light=function(...args){
      if(gathering())try{capture(window.__routeLog)}catch(e){fail(e)}
      return light.apply(this,args)
    }
  }
  addEventListener('DOMContentLoaded',()=>{
    const next=window.__afterFlightFrame
    let attached=false
    window.__afterFlightFrame=function(f){
      if(!attached&&f.canvas.dataset.state==='ready'){install(f);attached=true}
      return next(f)
    }
  },{once:true})
}
