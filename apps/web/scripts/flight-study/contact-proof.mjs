// Isolated same-submission proof for the experimental color layout.
// Apply the recipe to a disposable tree before this instrument. Never time
// a proof build. The ordinary seeded scene remains after the test.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

export function compareSeed(gl,expectedDraw){
  function check(ok,why){if(!ok)throw Error('Contact proof '+why)}
  const get=k=>gl.getParameter(k)
  const [x,y,w,h]=get(gl.VIEWPORT)
  const src=get(gl.DRAW_FRAMEBUFFER_BINDING),reader=get(gl.READ_FRAMEBUFFER_BINDING)
  check(src&&w>0&&h>0&&x===0&&y===0&&!gl.getError(),'state')
  const depth=gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)
  check(gl.isTexture(depth),'depth texture')
  // Read the actual four attachments. Sixteen bit float is represented
  // exactly by float32. Preserve byte values of the remaining targets.
  function snapshot(){
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,src)
    const previous=get(gl.READ_BUFFER),channels=[]
    try{
      for(let i=0;i<4;i++){
        const bytes=i?new Uint8Array(w*h*4):new Float32Array(w*h*4)
        gl.readBuffer(gl.COLOR_ATTACHMENT0+i)
        gl.readPixels(0,0,w,h,gl.RGBA,i?gl.UNSIGNED_BYTE:gl.FLOAT,bytes)
        channels.push(new Uint32Array(bytes.buffer))
      }
    }finally{
      gl.readBuffer(previous)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reader)
    }
    check(!gl.getError(),'color readback')
    const oldProg=get(gl.CURRENT_PROGRAM),oldVao=get(gl.VERTEX_ARRAY_BINDING),unit=get(gl.ACTIVE_TEXTURE)
    gl.activeTexture(gl.TEXTURE0)
    const oldTexture=get(gl.TEXTURE_BINDING_2D),oldSampler=get(gl.SAMPLER_BINDING)
    const paused=[gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.DITHER].filter(c=>gl.isEnabled(c))
    const tex=gl.createTexture(),buf=gl.createFramebuffer(),sampler=gl.createSampler(),vao=gl.createVertexArray(),program=gl.createProgram()
    try{
      gl.bindFramebuffer(gl.FRAMEBUFFER,buf)
      gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8UI,w,h)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
      check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,'depth copy destination')
      for(const [type,source] of [
        [gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.);}'],
        [gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float; precision highp int; uniform highp sampler2D d; layout(location=0) out uvec4 c; void main(){uint v=floatBitsToUint(texelFetch(d,ivec2(gl_FragCoord.xy),0).x); c=uvec4(v,v>>8u,v>>16u,v>>24u)&255u;}']
      ]){
        const shader=gl.createShader(type)
        gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader)
      }
      gl.linkProgram(program)
      check(gl.getProgramParameter(program,gl.LINK_STATUS),'depth copy shader '+gl.getProgramInfoLog(program))
      for(const k of paused)gl.disable(k)
      gl.bindVertexArray(vao)
      gl.useProgram(program)
      gl.samplerParameteri(sampler,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.samplerParameteri(sampler,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      gl.bindSampler(0,sampler)
      gl.bindTexture(gl.TEXTURE_2D,depth)
      gl.uniform1i(gl.getUniformLocation(program,'d'),0)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,data)
      channels.push(new Uint32Array(data.buffer))
    }finally{
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,src);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,reader)
      gl.bindTexture(gl.TEXTURE_2D,oldTexture);gl.bindSampler(0,oldSampler);gl.activeTexture(unit)
      gl.bindVertexArray(oldVao);gl.useProgram(oldProg)
      for(const k of paused)gl.enable(k)
      gl.deleteTexture(tex);gl.deleteFramebuffer(buf);gl.deleteSampler(sampler);gl.deleteVertexArray(vao);gl.deleteProgram(program)
    }
    check(!gl.getError(),'depth readback')
    return channels
  }
  const test=snapshot()
  expectedDraw()
  const expected=snapshot()
  const mismatch=test.map((a,i)=>{
    const b=expected[i]
    let n=0
    for(let j=0;j<a.length;j++)if(a[j]!==b[j])n++
    return n
  })
  let occupied=0,empty=0
  const field=new Float32Array(expected[4].buffer)
  for(const z of field){
    check(z>0&&z<=1,'invalid depth sample')
    if(z<1)occupied++;else empty++
  }
  const a=new Float32Array(test[0].buffer), b=new Float32Array(expected[0].buffer)
  let peak=0,otherColors=0
  for(let i=0;i<a.length;i++){
    peak=Math.max(peak,Math.abs(a[i]-b[i]))
    if(a[i]!==a[i%4]||b[i]!==b[i%4])otherColors++
  }
  return {w,h,mismatch,occupied,empty,peak,otherColors,changed:[...a.slice(0,4)],original:[...b.slice(0,4)]}
}

export function proof(src){
  const marker='          const prior = this.contactDepth.layoutDraws'
  const arm='        } else this.contactDepth.seed(scene, engine, opaque)'
  if(src.split(arm).length!==2||src.split(marker).length!==2||src.includes('__contactProof'))throw Error('Use a new contact-layout treatment root')
  return src.replace(arm,`          const log=(globalThis as any).__matrix
          if (log && this.contactDepth.layoutDraws > prior && [0,4,8,12,16,20,24].includes(log.seedFrame)) {
            const before=this.contactDepth.draws
            const evidence=__contactProof(gl,()=>{
              gl.drawBuffers(all)
              gl.colorMask(true,true,true,true)
              gl.depthMask(true)
              gl.clearBufferfv(gl.COLOR, 0, [c.r,c.g,c.b,1])
              for(let i=1;i<4;i++)gl.clearBufferfv(gl.COLOR,i,[0,0,0,0])
              gl.clearBufferfv(gl.DEPTH, 0, [1])
              gl.drawBuffers(one)
              this.wide=false
              engine.wipeCaches(true)
              this.contactDepth.seed(scene,engine,opaque)
            })
            const actual=this.contactDepth.layoutDraws-prior,control=this.contactDepth.draws-before
            ;(log.seedProof??=[]).push({phase:log.phase,frame:log.seedFrame,actual,control,...evidence})
            if(!actual||actual!==control||evidence.mismatch.some(Boolean)||evidence.otherColors)throw Error('Contact seed changed')
          }
`+arm)+'\nconst __contactProof='+compareSeed.toString()+'\n'
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const path=join(process.argv[2],'src/sandbox/light/pipeline.ts')
  const p=join(process.argv[2],'scripts/flight-study/suite-page.mjs')
  const body=readFileSync(p,'utf8')
  const key='      armed={i:step,'
  if(body.split(key).length!==2||body.includes('run.seedFrame'))throw Error('New diagnostic root required')
  writeFileSync(path,proof(readFileSync(path,'utf8')))
  writeFileSync(p,body.replace(key,'      run.seedFrame=step\n'+key))
}
