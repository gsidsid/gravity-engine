// From apps/web after npm run build, run
// GRAVITY_BROWSER=chromium node scripts/alias-cost.mjs /tmp/cost calm grass marsh alpine sea
// Isolated time of ONE reconstruction pass on existing lit data. The
// comparison is not a frame time, and does not time the supersampled scene.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { spatialShader } from './alias-sampling.mjs'

// Interleave comparisons inside one draw. Every program sees the same
// textures, viewport, vertex source, uniforms and render target. Draw the
// real program last, so that the following passes see the original image.
function gauge({shaders,step}){
 const P=WebGL2RenderingContext.prototype,link=P.linkProgram,bind=P.useProgram,programs=new WeakMap(),live=new WeakMap()
 const must=(v,k)=>{if(!v)throw Error(k||'failed')}
 P.linkProgram=function(p){
   const r=link.call(this,p)
   const ss=this.getAttachedShaders(p)
   if(!ss)return r
   const source=ss.map(s=>[this.getShaderParameter(s,this.SHADER_TYPE),this.getShaderSource(s)])
   const frag=source.find(([k])=>k===this.FRAGMENT_SHADER)?.[1]
   if(frag&&frag.includes('pastAt(')&&frag.includes('foliage=0.'))programs.set(p,{p,source})
   return r
 }
 P.useProgram=function(p){live.set(this,programs.get(p));return bind.call(this,p)}
 function prepare(gl,z){
   const {p,source}=z
   const modes=['clone',...Object.keys(shaders)]
   const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
   must(ext,'query missing')
   const variants={}
   let q=gl.getParameter(gl.CURRENT_PROGRAM)
   for(const m of modes){
     const c=gl.createProgram()
     for(const [stage,s] of source){
       const h=gl.createShader(stage)
       gl.shaderSource(h,stage===gl.FRAGMENT_SHADER&&m!=='clone'?'#version 300 es\n'+shaders[m]:s)
       gl.compileShader(h)
       must(gl.getShaderParameter(h,gl.COMPILE_STATUS),m+' '+gl.getShaderInfoLog(h))
       gl.attachShader(c,h);gl.deleteShader(h)
     }
     for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);i++){
       const {name}=gl.getActiveAttrib(p,i)
       if(!name.startsWith('gl_'))gl.bindAttribLocation(c,gl.getAttribLocation(p,name),name)
     }
     link.call(gl,c)
     must(gl.getProgramParameter(c,gl.LINK_STATUS),gl.getProgramInfoLog(c))
     bind.call(gl,c)
     for(let j=0;j<gl.getProgramParameter(c,gl.ACTIVE_UNIFORMS);j++){
       const {name,size,type}=gl.getActiveUniform(c,j)
       for(let i=0;i<size;i++){
         const k=name.replace('[0]','['+i+']')
         const l=gl.getUniformLocation(c,k)
         if(!l) continue
         const before=gl.getUniformLocation(p,k)
         must(before,'missing uniform '+k)
         const v=gl.getUniform(p,before)
         if(type===gl.FLOAT_MAT4)gl.uniformMatrix4fv(l,false,v)
         else if(type===gl.FLOAT_MAT3)gl.uniformMatrix3fv(l,false,v)
         else if(type===gl.FLOAT_VEC4)gl.uniform4fv(l,v)
         else if(type===gl.FLOAT_VEC3)gl.uniform3fv(l,v)
         else if(type===gl.FLOAT_VEC2)gl.uniform2fv(l,v)
         else if(type===gl.FLOAT)gl.uniform1f(l,v)
         else gl.uniform1i(l,v)
       }
     }
     variants[m]=c
   }
   bind.call(gl,q); must(gl.getError()===0,'initial error')
   return {ext,variants,modes}
 }
 let frames=0,busy=false
 addEventListener('webglcontextlost',()=>{window.__timing={error:'WebGL context lost'}},true)
 function measure(gl,z,draw,args){
   busy=true
   let initialized
   try{initialized=prepare(gl,z)}catch(e){window.__timing={error:e.message};return}
   const {ext,variants,modes}=initialized
   const {p}=z,records=[],pairs=[]
   const [x,y,w,h]=gl.getParameter(gl.VIEWPORT)
   const glState={w,h,origin:[x,y],blend:gl.isEnabled(gl.BLEND),scissor:gl.isEnabled(gl.SCISSOR_TEST),depth:gl.isEnabled(gl.DEPTH_TEST)}
   must(!glState.blend&&!glState.depth&&!glState.scissor,'unexpected blend, depth or clip')
   const renderer=gl.getExtension('WEBGL_debug_renderer_info')
   const lit=gl.getUniform(p,gl.getUniformLocation(p,'full'))
   const report=window.__timing={glState,modes,pairs,tick:frames,records,source:[...lit],
     gpu:renderer?gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL):'unavailable'}
   // Discard the disjoint flag from any earlier shader compilation.
   gl.getParameter(ext.GPU_DISJOINT_EXT)
   // One draw per timer. Do not divide repeated overwrites on a
   // tile GPU, where an earlier draw can disappear before the store.
   report.drawsPerTimer=1
   function drawSet(prog,group,arm,round){
     bind.call(gl,prog)
     let query
     if(round>=0){
       query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
     }
     draw.apply(gl,args)
     if(query){
       gl.endQuery(ext.TIME_ELAPSED_EXT)
       const entry={group,arm,round}
       pairs.push(entry);records.push({query,entry})
     }
   }
   for(const mode of modes){drawSet(variants[mode],mode,'trial',-1);drawSet(p,mode,'stock',-1)}
   for(let round=0;round<16;round++)for(const key of (round%2?[...modes].reverse():modes)){
     const stock=()=>drawSet(p,key,'stock',round),trial=()=>drawSet(variants[key],key,'trial',round)
     if(round%2){trial();stock()}else {stock();trial()}
   }
   bind.call(gl,p)
   for(const v of Object.values(variants))gl.deleteProgram(v)
   report.err=gl.getError()
   const get=()=>{
     if(gl.isContextLost()){report.error='context loss';return}
     if(records.some(r=>!gl.getQueryParameter(r.query,gl.QUERY_RESULT_AVAILABLE))){setTimeout(get,12);return}
     report.disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
     for(const {query,entry} of records){entry.ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;gl.deleteQuery(query)}
     report.done=true;delete report.records
   }
   setTimeout(get,0)
 }
 for(const name of ['drawElements','drawArrays']){
  const draw=P[name]
  P[name]=function(...args){
   const z=live.get(this)
   if(z&&!busy&&this.canvas.dataset?.state==='ready'&&++frames===step){
     try {measure(this,z,draw,args)}catch(e){window.__timing={error:e.message};throw e}
   }
   return draw.apply(this,args)
  }
 }
}

const sites={"grass":"?start=landed&at=-10.5883,-99.8597,0&heading=255&weather=98&time=12:45","canopy":"?start=landed&at=49.0764,-13.6179,0&heading=150&weather=98&time=12:45","marsh":"?start=landed&at=52.0689,-17.6629,0&heading=120&weather=98&time=12:45"}
sites.polar="?start=landed&at=81.75,54.68,0&heading=225&weather=98&time=12:45"
sites.calm=sites.grass.replace('weather=98','weather=0')
sites.alpine='?start=air&at=-56.5725,107.9589,265&heading=242&camera=cockpit&weather=0&time=12:45&day=78'
sites.sea='?start=air&at=-0.8,1.88,133&heading=278&weather=98&time=12:45'
sites.copper='?start=air&at=25.8012,36.3046,850&stand=C4&heading=205&time=12:45&weather=15'
const step=Number(process.env.STEP || 118)
const [,,file,...args]=process.argv
assert(file && Number.isInteger(step) && step>0,'Specify output prefix and a valid STEP')
if(!args.length)args.push(...Object.keys(sites))
const shaders=Object.fromEntries(['fxaa','linear'].map(name=>[name,spatialShader(name)]))
const app=await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
let browser
const rows=[]
function median(values){
  const v=[...values].sort((a,b)=>a-b)
  const m=v.length>>1
  return v.length%2?v[m]:(v[m-1]+v[m])/2
}
try {
 browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[]})
 for(const site of args){
   assert(Object.hasOwn(sites,site),site)
   const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.addInitScript(gauge,{step,shaders})
   try{
     await page.goto(new URL('/sandbox.html'+sites[site],app.resolvedUrls.local[0]).href)
     await page.waitForFunction(()=>window.__timing?.error||window.__timing?.done,null,{timeout:105000})
     const r=await page.evaluate(()=>window.__timing)
     const result={site,...r,errors,medians:{}}
     rows.push(result)
     const save=()=>writeFileSync(file+'.json',JSON.stringify(rows,null,2))
     save()
     console.log(site,r.glState,r.source,r.gpu)
     assert(!r.error&&!r.err&&!r.disjoint&&r.done&&!errors.length,JSON.stringify([r.error,r.err,r.disjoint,errors]))
     for(const key of r.modes){
       const ms=k=>r.pairs.filter(s=>s.group===key&&s.arm===k).map(s=>s.ms)
       const a=ms('stock'),b=ms('trial')
       assert.equal(a.length,16)
       assert.equal(b.length,16)
       // Retain every reading for review. Some virtualized GPU counters
       // return zero for a draw. Exclude both sides in that case.
       const ids=a.flatMap((v,i)=>v>0&&b[i]>0?[i]:[])
       assert(ids.length>=10,'Too few valid pairs for '+key)
       const mid=fn=>+median(ids.map(fn)).toFixed(5)
       const summary={pairs:ids.length,temporal:mid(i=>a[i]),trial:mid(i=>b[i]),pairedDelta:mid(i=>b[i]-a[i])}
       result.medians[key]=summary
       console.log(key,JSON.stringify(summary))
     }
     save()
   }finally{await page.close()}
 }
}finally{await browser?.close();await app.close()}
