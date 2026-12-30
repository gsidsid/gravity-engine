// Helpers for the hosted replay of measured GPU textures. Keep colours
// linear until the same exposure and display transform used in flight.
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'

export function readFrame(root,name,kind){
  const file=root+'/'+name+'-'+kind+'.json'
  const f=existsSync(file)?file:root+'/'+root.split('/').at(-1)+'/'+name+'-'+kind+'.json'
  if(!existsSync(f))return null
  const v=JSON.parse(readFileSync(f,'utf8'))
  if(v.error)throw Error(v.error)
  return v
}

function setCameraBench(){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true})
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('HDR WebGL2 not available')
  gl.getExtension('OES_texture_float_linear')
  gl.disable(gl.DITHER)
  const vb='#version 300 es\nprecision highp float;out vec2 vUV;void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vUV*2.-1.,0.,1.);}'
  function verify(step){
    const e=gl.getError()
    if(e!==gl.NO_ERROR)throw Error('GL error '+e+' at '+step)
  }
  function shader(type,src){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,src.includes('#version')?src:'#version 300 es\n'+src)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
      const report=gl.getShaderInfoLog(sh)
      const n=Number(report.match(/0:(\d+)/)?.[1]||0)
      throw Error(report.slice(0,590)+'\n'+src.split('\n').slice(Math.max(n-4,0),n+3).join('\n'))
    }
    return sh
  }
  const vertex=shader(gl.VERTEX_SHADER,vb)
  function program(src){
    const p=gl.createProgram(),fs=shader(gl.FRAGMENT_SHADER,src)
    gl.attachShader(p,vertex);gl.attachShader(p,fs);gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.deleteShader(fs)
    return p
  }
  function decode(data,type=gl.FLOAT){
    const r=atob(data),b=new Uint8Array(r.length)
    for(let i=0;i<b.length;i++)b[i]=r.charCodeAt(i)
    return type===gl.FLOAT?new Float32Array(b.buffer):type===gl.HALF_FLOAT?new Uint16Array(b.buffer):b
  }
  function colour(w,h,options={}){
    const {type=gl.HALF_FLOAT,bytes=null,linear=true,wrap=false}=options
    const rgba=type===gl.UNSIGNED_BYTE?gl.RGBA8:gl.RGBA16F
    const tex=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    for(const field of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,field,linear?gl.LINEAR:gl.NEAREST)
    const data=!bytes?null:typeof bytes==='string'?decode(bytes,type):bytes
    if(data&&data.length!==w*h*4)throw Error('wrong shape: '+[data.length,w,h,type])
    gl.texImage2D(gl.TEXTURE_2D,0,rgba,w,h,0,gl.RGBA,type,data)
    const fb=gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('bad target')
    verify('surface '+w+'x'+h)
    return {w,h,fb,tex,rgba}
  }
  const direct=s=>colour(s.w,s.h,s)
  function draw(p,to,sources,values){
    gl.bindFramebuffer(gl.FRAMEBUFFER,to.fb)
    gl.useProgram(p)
    gl.viewport(0,0,to.w,to.h)
    let unit=0
    for(const [k,v] of Object.entries(sources)){
      const u=gl.getUniformLocation(p,k)
      if(!u)continue
      gl.activeTexture(gl.TEXTURE0+unit)
      gl.bindTexture(gl.TEXTURE_2D,v.tex)
      gl.uniform1i(u,unit++)
    }
    for(const [k,v] of Object.entries(values)){
      const u=gl.getUniformLocation(p,k)
      if(!u||v===null)continue
      if(typeof v==='number')gl.uniform1f(u,v)
      else if(v.length===16&&!k.endsWith('Row'))gl.uniformMatrix4fv(u,false,v)
      else if(v.length===2)gl.uniform2fv(u,v)
      else if(v.length===3)gl.uniform3fv(u,v)
      else if(v.length%4===0)gl.uniform4fv(u,v)
      else throw Error('unsupported '+k)
    }
    gl.drawArrays(gl.TRIANGLES,0,3)
    verify('draw '+Object.keys(values).join())
    return to
  }
  function pixels(t){
    gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb)
    const b=t.rgba===gl.RGBA8
    const a=b?new Uint8Array(t.w*t.h*4):new Float32Array(t.w*t.h*4)
    gl.readPixels(0,0,t.w,t.h,gl.RGBA,b?gl.UNSIGNED_BYTE:gl.FLOAT,a)
    verify('read')
    return a
  }
  function picture(w,h,data){
    const c=document.createElement('canvas');c.width=w;c.height=h
    const ctx=c.getContext('2d'),out=ctx.createImageData(w,h)
    for(let i=0;i<h;i++)out.data.set(data.subarray(i*w*4,(i+1)*w*4),(h-1-i)*w*4)
    ctx.putImageData(out,0,0)
    return c.toDataURL('image/jpeg',.977).split(',')[1]
  }
  function discard(t){gl.deleteFramebuffer(t.fb);gl.deleteTexture(t.tex)}
  globalThis.lab={gl,verify,program,decode,colour,direct,draw,pixels,picture,discard}
}
export async function bench(fn){
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    page.on('pageerror',e=>console.error(e.message))
    await page.evaluate(setCameraBench)
    return await fn(page)
  }finally{
    await browser.close()
  }
}
export function save(name,{images,...report}){
  for(const [k,value] of Object.entries(images||{}))writeFileSync(name+'-'+k+'.jpg',Buffer.from(value,'base64'))
  writeFileSync(name+'.json',JSON.stringify(report,null,2))
}
