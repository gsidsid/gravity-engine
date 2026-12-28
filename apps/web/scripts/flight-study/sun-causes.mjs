// Re-run a single real shade draw with one upstream intervention at a
// time. These are diagnostic GPU replays on selected image frames. The
// results never feed TAA or film and the live frame is never overwritten.
export function sunCauses(samples=[],variant){
  let guide,scratch,fields,pixels
  return function inspect({stage,gl,frame,live,pass,src,targets:t,planes,w,h,read,meta,
    identical,difference,litBuffers,draw}){
    const C=gl.COLOR_ATTACHMENT0,D=gl.DRAW_FRAMEBUFFER,T=gl.TEXTURE_2D
    const nx=w/2,ny=h/2
    const rays=(fb,buffer,i)=>read(fb,buffer,C+i,nx,ny)
    if(stage==='trace'){
      guide??=new Float32Array(w*h)
      scratch??=new Float32Array(w*h)
      rays(live,guide,2)
      for(const [i,copy] of pass.copies.entries()){
        rays(copy.fb,scratch,2)
        identical(guide,scratch,'normal, signed depth and sun '+i+' frame '+frame.index)
      }
      let valid=0,ship=0,sun=0
      for(let i=0;i<guide.length;i+=4){
        if(!Number.isFinite(guide[i]+guide[i+1]+guide[i+2]+guide[i+3]))throw Error('Invalid guide')
        if(guide[i+2]===0)continue
        valid++
        if(guide[i+2]<0)ship++
        sun+=guide[i+3]
      }
      frame.guide={checked:2,valid,ship,sun}
      return
    }
    if(stage!=='shade'||!samples.includes(frame.index))return
    if(!frame.guide?.valid||gl.isEnabled(gl.BLEND)||gl.isEnabled(gl.SCISSOR_TEST)||
      gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING))throw Error('Unsupported attribution state')
    const wave=planes.get(t.wave[1]),paths=planes.get(t.paths)
    // Wave outputs have no consumers after shade. D reads both into
    // private CPU arrays before reusing the attachments as scratch.
    // The hazy target is drawn only later, after transparency.
    const scratchFbo=planes.get(t.hazy).copies[1].fb
    const spare=wave.copies[1].fb
    const units=wave.stock.map(tex=>[...src].find(([,s])=>s===tex)?.[0])
    if(!units.every(Number.isInteger)||units[0]===units[1])throw Error('Unknown lighting units')
    fields??=Array.from({length:4},()=>new Float32Array(w*h))
    pixels??=new Float32Array(4*w*h)
    const [base,baseMirror,trial,trialMirror]=fields
    for(let i=0;i<2;i++){
      rays(wave.copies[0].fb,fields[i],i)
      rays((variant==='D'?wave:paths).copies[1].fb,fields[i+2],i)
    }
    const triad=(a,i)=>(a[i]+a[i+1]+a[i+2])/3
    const input=(a,b,alpha)=>{
      let stock=0,alt=0,abs=0
      for(let i=0;i<guide.length;i+=4){
        if(guide[i+2]===0)continue
        const x=alpha?a[i+3]:triad(a,i),y=alpha?b[i+3]:triad(b,i)
        stock+=x;alt+=y;abs+=Math.abs(x-y)
      }
      const n=frame.guide.valid
      if(!Number.isFinite(stock+alt+abs))throw Error('Non-finite lighting component')
      return {stock:stock/n,trial:alt/n,mae:abs/n}
    }
    const causes=frame.causes={checks:0,input:{
      bounce:input(base,trial,false),direct:input(base,trial,true),mirror:input(baseMirror,trialMirror,false)}}
    const active=gl.getParameter(gl.ACTIVE_TEXTURE)
    const settings=[gl.UNPACK_ALIGNMENT,gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,
      gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_ROWS,gl.UNPACK_SKIP_PIXELS].map(k=>[k,gl.getParameter(k)])
    const storage=[]
    gl.bindFramebuffer(D,spare)
    for(let i=0;i<2;i++)storage.push(gl.getFramebufferAttachmentParameter(D,C+i,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME))
    gl.bindFramebuffer(D,scratchFbo)
    function upload(i,array){
      gl.activeTexture(units[i])
      gl.bindTexture(T,storage[i])
      gl.texSubImage2D(T,0,0,0,nx,ny,gl.RGBA,gl.FLOAT,array)
    }
    function test(label,bounce,mirror,exact){
      upload(0,bounce)
      upload(1,mirror)
      draw()
      read(scratchFbo,pixels)
      if(exact){
        identical(exact,pixels,'isolated '+label)
        causes.checks++
      }else causes[label]=difference(litBuffers[0],pixels,w,h,meta)
    }
    try{
      for(const [k] of settings)gl.pixelStorei(k,k===gl.UNPACK_ALIGNMENT?4:0)
      test('stock',base,baseMirror,litBuffers[0])
      test('reassembled trial',trial,trialMirror,litBuffers[1])
      test('mirror',base,trialMirror)
      scratch.set(trial)
      for(let i=3;i<scratch.length;i+=4)scratch[i]=base[i]
      test('bounce',scratch,baseMirror)
      scratch.set(base)
      for(let i=3;i<scratch.length;i+=4)scratch[i]=trial[i]
      test('direct',scratch,baseMirror)
    }finally{
      for(const [k,v] of settings)gl.pixelStorei(k,v)
      for(const u of units){
        gl.activeTexture(u)
        gl.bindTexture(T,src.get(u))
      }
      gl.activeTexture(active)
      gl.bindFramebuffer(D,live)
    }
  }
}
