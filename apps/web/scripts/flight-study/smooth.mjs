// apps/web, Node 24 and Playwright. Isolated full four-pass comparison.
// node scripts/flight-study/smooth.mjs proof.json
// node scripts/flight-study/smooth.mjs timing.json --width 1280 --pairs 10 --batch 5
// Variants: reuse, count, pow, zero. No production shader edits.
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chromium, webkit } from 'playwright'
import { createServer } from 'vite'
import { smoothVariant } from './smooth-variant.mjs'

async function study({ shaders, options }) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2',{antialias:false,depth:false})
  if (!gl?.getExtension('EXT_color_buffer_float')) throw Error('WebGL2 float MRT required')
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const renderer=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const check=where=>{
    const code=gl.getError()
    if (code || gl.isContextLost()) throw Error(where+' GL error '+code)
  }
  function compile(type, source) {
    const shader=gl.createShader(type)
    gl.shaderSource(shader,'#version 300 es\n'+source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    return shader
  }
  const vertex=compile(gl.VERTEX_SHADER,`
    out vec2 vUV;
    void main(){
      vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(vUV*2.-1.,0.,1.);
    }`)
  const samplers=['bounceMap','mirrorMap','guideMap','countMap','surfaceBase']
  function link(text) {
    const p=gl.createProgram()
    gl.attachShader(p,vertex)
    gl.attachShader(p,compile(gl.FRAGMENT_SHADER,text))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    const loc=name=>gl.getUniformLocation(p,name)
    samplers.forEach((name,i)=>gl.uniform1i(loc(name),i))
    return {p,uniforms:Object.fromEntries(['observer','lens','full','frame','stride','level'].map(name=>[name,loc(name)]))}
  }
  const programs=Object.fromEntries(Object.entries(shaders).map(([key,text])=>[key,link(text)]))
  const attachments=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]
  gl.disable(gl.DITHER)
  const kinds=['dry','mixed','gloss','thresholds']
  function fixture(kind,w,h) {
    const textures=[], fbos=[]
    function texture(data,base=false) {
      const t=gl.createTexture()
      textures.push(t)
      gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      const width=base?w*2:w, height=base?h*2:h
      gl.texStorage2D(gl.TEXTURE_2D,1,base?gl.RGBA8:gl.RGBA16F,width,height)
      if(data)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,base?gl.UNSIGNED_BYTE:gl.FLOAT,data)
      return t
    }
    const b=new Float32Array(w*h*4),m=new Float32Array(b.length),g=new Float32Array(b.length)
    const base=new Uint8Array(w*h*16)
    // Finite post-gather data. The sign of depth separates vessel and land.
    // The four source subsamples can have different materials at an edge.
    let seed=173
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=x+y*w,j=i*4,u=x/w,v=y/h
      const edge=kind==='thresholds', mixed=kind==='mixed'
      const glass=kind==='gloss'||mixed && (u>.55 || ((x>>3)+(y>>3))%5===0)
      const ship=mixed&&u>.35&&u<.58&&v>.44&&v<.60
      if(v<.12 && !edge){b[j+3]=1;continue}
      const depth=ship?-8:mixed&&u>.62?1200:edge?[.12,20,140,64000][(y>>2)%4]:120
      const k=random(), d=random()
      g.set([edge&&x%7===0?-.85:.18*(d-.5),edge&&y%3===0?.92:.12*(k-.5),
        depth*(1+.007*d),mixed&&x%9<4?0:d],j)
      b.set([.14+d,.5*k,.4+.2*d,1+(i%32)],j)
      const distance=edge?[9.367,9.375,9.383,60][x%4]:glass?1+k*16:60
      m.set(glass||edge?[.15+2*k,.1+d,1-d,distance]:[b[j],b[j+1],b[j+2],distance],j)
      for(let a=0;a<4;a++){
        const p=2*x+(a&1)+(2*y+(a>>1))*2*w
        base[p*4+3]=edge?[0,7,8,76,77,114,115,255][(x+a)%8]:glass?Math.floor(110*d):140+Math.floor(100*k)
      }
    }
    gl.activeTexture(gl.TEXTURE0)
    const history=[texture(b),texture(m)], guide=texture(g), surface=texture(base,true)
    const waves=[0,1].map(()=>{
      const fbo=gl.createFramebuffer()
      fbos.push(fbo)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      const pair=attachments.map(a=>{
        const t=texture()
        gl.framebufferTexture2D(gl.FRAMEBUFFER,a,gl.TEXTURE_2D,t,0)
        return t
      })
      gl.drawBuffers(attachments)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete wave targets')
      return {fbo,pair}
    })
    const bind=(i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)}
    bind(2,guide);bind(3,history[0]);bind(4,surface)
    gl.viewport(0,0,w,h)
    check('prepare')
    function read(){
      return attachments.map(a=>{
        const v=new Float32Array(w*h*4)
        gl.readBuffer(a)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,v)
        check('RGBA16F read')
        if(!v.every(Number.isFinite))throw Error('Nonfinite result in '+kind)
        return new Uint32Array(v.buffer)
      })
    }
    const poses=[0,.19,-.3,.64].map(angle=>{
      const c=Math.cos(angle),s=Math.sin(angle)
      return new Float32Array([c,0,s,0,0,1,0,0,-s,0,c,0,0,0,0,1])
    })
    function draw(key,frame,inspect=false){
      const {p,uniforms:q}=programs[key]
      gl.useProgram(p)
      gl.uniformMatrix4fv(q.observer,false,poses[frame&3])
      gl.uniform4f(q.lens,.58*w/h,.58,(frame%3-1)/w,.4/h)
      gl.uniform2f(q.full,w*2,h*2)
      gl.uniform1f(q.frame,frame)
      let from=history
      const images=[]
      for(let level=0;level<4;level++){
        const target=waves[level&1]
        gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo)
        bind(0,from[0]);bind(1,from[1])
        gl.uniform1f(q.stride,1<<level)
        gl.uniform1f(q.level,level)
        gl.drawArrays(gl.TRIANGLES,0,3)
        if(inspect)images.push(read())
        from=target.pair
      }
      return images
    }
    return {draw,dispose(){
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      fbos.forEach(f=>gl.deleteFramebuffer(f))
      textures.forEach(t=>gl.deleteTexture(t))
    }}
  }
  const proof={pairs:0,components:0,changed:0,failures:[],controls:{badPower:[0,0],badCount:[0,0],badTap:[0,0]}}
  function verify(f,kind,phase){
    const a=f.draw('original',phase,true)
    const tests=['candidate']
    if(kind==='mixed' && phase===0)tests.push(...Object.keys(proof.controls))
    for(const key of tests){
      const b=f.draw(key,phase,true)
      for(let level=0;level<4;level++){
        const changed=a[level].map((v,c)=>v.reduce((n,bits,j)=>n+(bits!==b[level][c][j]),0))
        if(key!=='candidate'){
          changed.forEach((n,j)=>proof.controls[key][j]+=n)
          continue
        }
        proof.pairs++
        proof.components+=a[level][0].length*2
        proof.changed+=changed[0]+changed[1]
        if(changed.some(Boolean))proof.failures.push({kind,phase,level,changed})
      }
    }
  }
  for(const kind of kinds){
    const f=fixture(kind,63,37)
    for(let phase=0;phase<4;phase++)verify(f,kind,phase)
    f.dispose()
  }
  if(!proof.controls.badPower[1]||!proof.controls.badCount[0]||!proof.controls.badTap.every(Boolean))
    throw Error('Insensitive control '+JSON.stringify(proof.controls))
  const result={renderer,timer:!!timer,proof,timing:[]}
  if(proof.changed||!options.pairs)return result
  // Each timed sample includes four dependent passes per iteration, with
  // fresh frame uniforms but no readbacks, uploads or compilation. Wait
  // only after the entire batch. Fence wall time includes browser wakeups.
  async function sample(f,key,phase){
    const batch=options.batch
    const disjoint=timer&&gl.getParameter(timer.GPU_DISJOINT_EXT)
    const query=timer&&gl.createQuery()
    const start=performance.now()
    if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
    for(let j=0;j<batch;j++)f.draw(key,phase+j)
    if(query)gl.endQuery(timer.TIME_ELAPSED_EXT)
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(!fence)throw Error('Missing fence')
    gl.flush()
    const submitted=performance.now()
    for(;;){
      await new Promise(resolve=>setTimeout(resolve,0))
      const status=gl.clientWaitSync(fence,0,0)
      if(status===gl.WAIT_FAILED||gl.isContextLost()||performance.now()-start>45000)
        throw Error('Fence or query failed')
      if(status!==gl.TIMEOUT_EXPIRED&&(!query||gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)))break
    }
    const completed=performance.now()
    const invalid=timer&&(gl.getParameter(timer.GPU_DISJOINT_EXT)||disjoint)
    const gpu=query&&!invalid?gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6/batch:null
    if(query)gl.deleteQuery(query)
    gl.deleteSync(fence)
    check('timed pass')
    return {gpu,submit:(submitted-start)/batch,wall:(completed-start)/batch}
  }
  for(const kind of kinds.slice(0,3)){
    const w=options.width/2,h=Math.round(w*9/16)
    const f=fixture(kind,w,h)
    verify(f,kind+'-timing-size',0)
    if(proof.changed){f.dispose();return result}
    for(const key of ['original','candidate','candidate','original'])await sample(f,key,0)
    const rows=[]
    for(let i=0;i<options.pairs;i++){
      const first=i%2?'candidate':'original',second=i%2?'original':'candidate'
      const row={first,phase:Math.floor(i/2)%4}
      row[first]=await sample(f,first,row.phase)
      row[second]=await sample(f,second,row.phase)
      rows.push(row)
    }
    result.timing.push({kind,full:[2*w,2*h],rows})
    f.dispose()
  }
  return result
}

function summarize(rows,field){
  const valid=rows.filter(r=>[r.original[field],r.candidate[field]].every(x=>Number.isFinite(x)&&x>0))
  if(!valid.length)return {pairs:0}
  const median=a=>{
    a.sort((x,y)=>x-y)
    return +((a[(a.length-1)>>1]+a[a.length>>1])/2).toFixed(4)
  }
  const saved=valid.map(r=>r.original[field]-r.candidate[field])
  return {pairs:valid.length,original:median(valid.map(r=>r.original[field])),
    candidate:median(valid.map(r=>r.candidate[field])),wins:saved.filter(x=>x>0).length,
    savedMs:median(saved),savedPct:median(valid.map(r=>100*(1-r.candidate[field]/r.original[field])))}
}

const string={type:'string'},flag={type:'boolean'}
const {values,positionals:[out]}=parseArgs({allowPositionals:true,options:{
  width:string,pairs:string,batch:string,variant:string,webkit:flag,channel:string,
}})
const options={width:Number(values.width??1280),pairs:Number(values.pairs??0),batch:Number(values.batch??5),variant:values.variant??'reuse'}
if(!out||![options.width,options.pairs,options.batch].every(Number.isInteger)||options.width<64||
   options.width>3840||options.width%2||options.pairs<0||options.pairs>80||options.pairs%2||
   options.batch<1||options.batch>24||!['reuse','count','pow','zero'].includes(options.variant))
  throw Error('Specify unused OUTPUT.json, optional even --pairs and --width, --batch, --variant reuse|count|pow|zero, --webkit')
const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
  server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
let original
try{
  original=(await server.ssrLoadModule('/src/sandbox/light/passes.ts')).smoothShader
}finally{await server.close()}
const shaders={original,candidate:smoothVariant(original,options.variant)}
for(const key of ['badPower','badCount','badTap'])shaders[key]=smoothVariant(original,key)
const browser=values.webkit?await webkit.launch():await chromium.launch({
  channel:values.channel??process.env.GRAVITY_BROWSER,
  args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],
})
try{
  const page=await browser.newPage()
  const result=await page.evaluate(study,{shaders,options})
  const summary=result.timing.map(({kind,rows})=>({kind,gpu:summarize(rows,'gpu'),wall:summarize(rows,'wall')}))
  const scope='Deterministic synthetic inputs to the real four-pass smoothShader. Half-resolution RGBA16F colour, guide and history, full-resolution RGBA8 surface. Read every component of both outputs at every level for equivalence only. Timings in ms per full chain. GPU queries omit disjoint pairs. Fence wall includes polling. No live scene, frame pacing or visual approval.'
  const report={options,scope,approved:false,summary,browser:browser.version(),...result}
  writeFileSync(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({...report,timing:undefined,scope:undefined}))
  if(result.proof.changed||result.timer&&summary.some(s=>s.gpu.pairs!==options.pairs))process.exitCode=2
}finally{await browser.close()}
