// Optional, after closing the game page. A fresh about:blank in the same
// browser measures the renderer main thread and graphics path separately.
// Retain times including outliers. These do not estimate game FPS or GPU ms.

// Serialized by Playwright. Keep in sync with suite-capacity's cpu-v1
// workload so the two independently computed checksums can be compared.
export function cpuReferencePage(){
  const start=Date.now(),begin=performance.now(),data=new Int32Array(65536)
  const row={start,visibility:document.visibilityState,work:'cpu-v1',warmMs:[],points:[]}
  for(let i=0;i<data.length;i++)data[i]=Math.imul(i+1,7919)^(i>>2)
  function sweep(){
    let sum=0
    for(let r=0;r<96;r++){
      let k=(r*16381)&65535
      for(let i=0;i<data.length;i++){
        const q=data[i]
        k=(k+q+1)&65535
        if((q&7)<3)sum=(sum+data[k])|0
      }
    }
    return sum
  }
  for(let i=-2;i<7;i++){
    const at=performance.now(),checksum=sweep(),wallMs=performance.now()-at
    row.checksum??=checksum
    if(checksum!==row.checksum||!(wallMs>0)){row.status='invalid';break}
    if(i<0)row.warmMs.push(wallMs)
    else row.points.push({atMs:at-begin,wallMs})
    if(performance.now()-begin>500){row.status='budget';break}
  }
  return {...row,status:row.status??(row.visibility==='visible'?'ok':'hidden'),end:Date.now()}
}

// One program and one render layout for all three arms. Every pass reads
// the preceding RGBA8 result so the driver cannot discard overwritten
// passes. The extra fragment math contributes a bounded sub-byte fraction.
// With dithering disabled every arm must produce the same exact pixels.
export function graphicsReferencePage(budgetMs){
  const begin=performance.now(),width=640,height=384,passes=8,rounds=48,grid=128
  const report={start:Date.now(),visibility:document.visibilityState,
    width,height,passes,rounds,grid,warm:[],points:[]}
  const end=status=>({...report,status,end:Date.now()})
  const late=()=>performance.now()-begin>=budgetMs
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{antialias:false,depth:false,stencil:false})
  if(!gl)return end('missing-webgl2')
  let phase='renderer'
  try{
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    report.renderer=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    if(gl.isContextLost())return end('lost')
    if(!debug||!report.renderer)return end('unverified-renderer')
    if(/swiftshader|llvmpipe|softpipe|software|lavapipe|swrast/i.test(report.renderer))return end('software')
    if(report.visibility!=='visible')return end('hidden')
    if(late())return end('budget')
    phase='program'
    const program=gl.createProgram()
    const attach=(type,source)=>{
      const shader=gl.createShader(type)
      gl.shaderSource(shader,source)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    uniform int side;
    const vec2 corner[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1));
    void main(){
      int cell=gl_VertexID/6;
      vec2 xy=vec2(cell%side,cell/side)+corner[gl_VertexID%6];
      gl_Position=vec4(xy*(2./float(side))-1.,0.,1.);
    }`)
    attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    precision highp int;
    uniform highp sampler2D previous;
    uniform int work;
    uniform float gain;
    out vec4 color;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      ivec3 value=ivec3(texelFetch(previous,p,0).rgb*255.+.5);
      value=(value+ivec3(p.x+17,p.y+29,p.x+3*p.y+11))&ivec3(255);
      vec3 q=vec3(value)/256.;
      for(int i=0;i<work;i++)q=fract(q.yzx*(q.zxy+.537)+q*1.917+vec3(.073,.97,.139));
      color=vec4((vec3(value)+gain*q)/255.,1.);
    }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return end(gl.isContextLost()?'lost':'link-failed')
    gl.useProgram(program)
    const location=name=>gl.getUniformLocation(program,name)
    const side=location('side'),work=location('work'),gain=location('gain'),previous=location('previous')
    if([side,work,gain,previous].includes(null))return end(gl.isContextLost()?'lost':'inactive-uniform')
    gl.uniform1f(gain,.125)
    gl.uniform1i(previous,0)
    gl.disable(gl.DITHER)
    gl.viewport(0,0,width,height)
    phase='targets'
    const targets=[]
    for(let i=0;i<2;i++){
      const texture=gl.createTexture(),fbo=gl.createFramebuffer()
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
        return end(gl.isContextLost()?'lost':'incomplete')
      targets.push({texture,fbo})
    }
    const pixels=new Uint8Array(16),expected=[]
    for(let y=113;y<=114;y++)for(let x=271;x<=272;x++)
      expected.push((x+17)*passes&255,(y+29)*passes&255,(x+3*y+11)*passes&255,255)
    report.expected=expected
    // Warm all paths before any measured sample. Balance position and
    // sequence with the six permutations, avoiding a fixed baseline order.
    const arms={L:'light',F:'fragment',V:'vertex'}
    phase='draw'
    for(const order of ['LFVVFL','LFV','VFL','FLV','VLF','FVL','LVF']){
      const rows=order.length===6?report.warm:report.points
      for(const key of order){
        if(late())return end('budget')
        const n=key==='V'?grid:1
        pixels.fill(0)
        const at=performance.now()
        gl.bindFramebuffer(gl.FRAMEBUFFER,targets[0].fbo)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.uniform1i(side,n)
        gl.uniform1i(work,key==='F'?rounds:0)
        for(let i=0;i<passes;i++){
          gl.bindFramebuffer(gl.FRAMEBUFFER,targets[1-i%2].fbo)
          gl.bindTexture(gl.TEXTURE_2D,targets[i%2].texture)
          gl.drawArrays(gl.TRIANGLES,0,n*n*6)
        }
        // One blocking completion and validation point per whole batch,
        // exactly the same in each arm. No polling or gl.finish().
        const submitted=performance.now()
        gl.readPixels(271,113,2,2,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const wallMs=performance.now()-at
        const point={kind:arms[key],atMs:at-begin,submitMs:submitted-at,wallMs}
        rows.push(point)
        if(gl.isContextLost())return end('lost')
        const error=gl.getError()
        if(error!==gl.NO_ERROR){point.error=error;return end('gl-error')}
        if(!expected.every((v,i)=>pixels[i]===v)){point.actual=[...pixels];return end('wrong-pixels')}
        if(!(wallMs>0))return end('invalid-clock')
      }
    }
    return end('ok')
  }catch{
    return end(gl.isContextLost()?'lost':phase+'-error')
  }
}

export async function browserReference(browser){
  const t=performance.now(),result={version:'browser-v1',start:Date.now(),status:'unavailable'}
  let page,expired=false,timer
  async function run(){
    const tab=await browser.newPage()
    if(expired){await tab.close();return}
    page=tab
    const cpu=await page.evaluate(cpuReferencePage)
    if(expired)return
    result.cpu=cpu
    const budget=3200-(performance.now()-t)
    if(budget<=0){result.status='budget';return}
    const gpu=await page.evaluate(graphicsReferencePage,budget)
    if(expired)return
    result.gpu=gpu
    result.status=gpu.status==='ok'?cpu.status:gpu.status
  }
  try{
    // A stuck driver may never return from a readback. Bound the host wait
    // independently of the page's ordinary work budget.
    await Promise.race([run(),new Promise(resolve=>{
      timer=setTimeout(()=>{expired=true;result.status='timeout';resolve()},5700)
    })])
  }catch{
    result.status=page?'page-error':'unavailable'
  }finally{
    clearTimeout(timer)
    if(page)try{
      await Promise.race([page.close(),new Promise(resolve=>{
        timer=setTimeout(()=>{result.closeIssue=true;resolve()},500)
      })])
    }catch{result.closeIssue=true}finally{clearTimeout(timer)}
  }
  return {...result,end:Date.now(),ms:performance.now()-t}
}
