// This is a hosted graphics test. Import the real modules through Vite,
// using a test-only named export for the private airlight passes.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createServer} from '../../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library} from '../terrace/load.mjs'
const {Evening,districts,projectMoon,dusk,moonStrength}=await library('roadlights/afterDark.ts')
const h=Math.SQRT1_2,sun={x:h,y:-h,z:0},m={x:-h,y:h,z:0,w:.00453}
const clear={cloud:0,precipitation:0,sunHeight:-h,sight_m:80000,sunshine:1,forward:.61}
const over={...clear,cloud:1}
const full=moonStrength(sun,m,clear),quarter=moonStrength(sun,{...m,x:h},clear),cover=moonStrength(sun,m,over)
console.log({full,quarter,cover})
assert(full>.03&&full>quarter*5&&quarter>cover)
assert.equal(moonStrength(sun,{...m,y:-h},clear),0)
assert.equal(moonStrength({...sun,y:1},m,clear),0)
assert.equal(moonStrength(sun,{...m,w:0},clear),0)
assert.equal(dusk(.1),0)
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
for(const path of process.argv.slice(2)){
  const {wards,gate}=JSON.parse(readFileSync(path)).capital,centres=districts(wards)
  assert.equal(centres.length,4)
  assert(Math.abs(centres.reduce((s,q)=>s+q.power*q.power,0)-1)<1e-6)
  const theme=['alpine','badlands','ice'][gate[6]]
  let frame=31
  const evening=new Evening(),scene={getFrameId:()=>frame}
  const city={amount:1,theme,centres,root:{getWorldMatrix:()=>({m:identity})}}
  projectMoon(scene,m)
  evening.measure(scene,sun,clear,1,city)
  const check=new Map()
  evening.bind({setFloat4:(key,...v)=>check.set(key,v),setFloatArray4:(key,v)=>check.set(key,[...v])})
  assert(Math.abs(check.get('lunar')[3]-full)<1e-6)
  assert.equal(check.get('urbanNight')[0],1)
  assert.equal(check.get('wardSky').length,16)
  assert([...check.values()].flat().every(Number.isFinite))
  console.log(path,theme,centres.map(q=>[Math.round(q.radius),q.power.toFixed(2)]))
  frame+=4
  evening.measure(scene,sun,clear,1,city)
  assert.equal(evening.disk[3],0)
  projectMoon(scene,m)
  for(const [s,share,c] of [[{...sun,y:.2},1,city],[sun,0,city],[sun,1,undefined]]){
    evening.measure(scene,s,clear,share,c)
    assert.equal(evening.disk[3],0);assert.equal(evening.scattering[0],0)
  }
}
const srv=await createServer({root:process.cwd()+'/apps/web',configFile:false,appType:'custom',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:[]},
  plugins:[{name:'inspect-air',enforce:'pre',transform(src,id){
    if(id.endsWith('/sandbox/light/haze.ts'))return src+'\nexport {haloVertex,haloFragment,poolVertex,poolFragment,coreVertex,coreFragment,sums,streetHalo}\n'
  }}]})
await srv.listen()
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await browser.newPage()
page.on('console',msg=>console.log('page',msg.text().slice(0,546)))
page.on('response',res=>{if(res.status()>=400)console.log('HTTP',res.status(),res.url())})
await page.route('**/lamp-field',r=>r.fulfill({contentType:'text/html',body:'<canvas width="64" height="64"></canvas>'}))
await page.goto('http://127.0.0.1:'+srv.httpServer.address().port+'/lamp-field')
const report=await page.evaluate(async({identity,air})=>{
 const haze=await import('/src/sandbox/light/haze.ts'),passes=await import('/src/sandbox/light/passes.ts')
 const {terms,skyglow}=await import('/src/sandbox/citykit/roadlights/radiance.ts')
 const gl=document.querySelector('canvas').getContext('webgl2',{antialias:false})
 if(!gl?.getExtension('EXT_color_buffer_float'))throw Error('No float target')
 const v='#version 300 es\n'
 const quad='precision highp float;out vec2 vUV;void main(){vUV=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(vUV*2.-1.,0.,1.);}'
 function program(label,a,b){
   const p=gl.createProgram()
   for(const [type,src] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){
     const s=gl.createShader(type)
     gl.shaderSource(s,v+src);gl.compileShader(s)
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(label+' '+gl.getShaderInfoLog(s))
     gl.attachShader(p,s)
   }
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(label+' '+gl.getProgramInfoLog(p))
   console.log(label+' linked')
   return p
 }
 const rebound=program('return',quad,passes.streetReturnShader)
 const trace=program('trace',quad,passes.traceShader)
 const shade=program('shade',quad,passes.shadeShader)
 for(const [p,key] of [[trace,'lunar'],[trace,'urbanNight'],[shade,'afterglow'],[shade,'wardSky[0]']]){
   if(!gl.getUniformLocation(p,key))throw Error('not active '+key)
 }
 const pool=program('pool',haze.poolVertex,haze.poolFragment)
 const halo=program('halo',haze.haloVertex,haze.haloFragment)
 program('core',haze.coreVertex,haze.coreFragment)
 const sky=program('sky',quad,'precision highp float;'+terms+skyglow+
   'uniform vec3 target;out vec4 o;void main(){o=vec4(cityVeil(target,vec3(0.),false),1.);}')
 const lamp=new Float32Array([0,6,-18,45000,1,.83,.76,.33,.02,-.9998,0,-1])
 const bright={count:1,root:{isEnabled:()=>true,computeWorldMatrix:()=>({m:identity})},data:lamp}
 const local=new Set([bright,{...bright,root:{isEnabled:()=>false}}])
 const model=Object.assign(Object.create(haze.Haze.prototype),{
   effects:Object.fromEntries(['pool','halo','core'].map(k=>[k,{isReady:()=>true}])),
   live:{count:21},web:{usable:false},on:true,local,hidden:[],
   streets:{limit:2,data:new Float32Array(24),count:0,texture:{update(){}}}
 })
 model.prepare(undefined,{})
 if(!model.active||model.live.count||model.streets.count!==1||model.airport)throw Error('No independent street survey')
 model.on=false
 model.prepare(undefined,{})
 if(model.active||model.streets.count!==0)throw Error('Leaked survey')
 const f=gl.createFramebuffer()
 gl.bindFramebuffer(gl.FRAMEBUFFER,f)
 function texture(u,w,h,d){
   const t=gl.createTexture()
   gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,d)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   return t
 }
 for(let i=0;i<2;i++)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,texture(7+i,64,64,null),0)
 gl.viewport(0,0,64,64)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No framebuffer')
 texture(0,3,1,lamp);texture(1,256,1,haze.sums())
 let p
 const u=k=>gl.getUniformLocation(p,k)
 function draw(w){
   gl.useProgram(p=w)
   gl.drawBuffers(w===pool?[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]:[gl.COLOR_ATTACHMENT0])
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
 }
 function measure(){
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1)
   const d=new Float32Array(64*64*4)
   gl.readPixels(0,0,64,64,gl.RGBA,gl.FLOAT,d)
   if(gl.getError()||!d.every(Number.isFinite))throw Error('Reading beam pixels')
   let sum=0,low=0,above=0,peak=0,n=0
   for(let i=0;i<d.length;i+=4){
     const y=i>>8
     peak=Math.max(peak,d[i]);sum+=d[i];if(y<37)low+=d[i];if(y>=46)above+=d[i]
     if(d[i]>1e-7)n++
   }
   return {low,above,sum,n,peak,centre:d[(31*64+31)*4]}
 }
 const {lamp:gain,ground}=haze.adaptation(air)
 function light(program,range,bridge=false,wet=0,night=1,roof=0,loss=.00152,x=0,top=6,scale=5.16){
   draw(program)
   const z=(1-1/range)/(1-1/1000)
   const depth=new Float32Array(256*256*4).fill(z)
   if(bridge)for(const row of [133,153])depth.fill((1-1/16.6)/(1-1/1000),row*1024,(row+12)*1024)
   texture(2,256,256,depth)
   for(const [k,v] of [['embers',0],['phaseSums',1],['depthMap',2]])gl.uniform1i(u(k),v)
   gl.uniform2f(u('clip'),1,1000);gl.uniform4f(u('lens'),1,1,0,0)
   gl.uniform2f(u('full'),256,256)
   gl.uniform1f(u('streetAir'),night);gl.uniform1f(u('streetDew'),wet)
   gl.uniform4f(u('localCeiling'),roof,0,0,1)
   gl.uniformMatrix4fv(u('localMap'),false,identity)
   gl.uniform4fv(u('localSection[0]'),new Float32Array([x,-16,1,0,8,6,0,top]))
   gl.uniform4f(u('beam'),loss,.61,gain*(p===pool?ground*1.36:scale),.008)
   for(const k of ['observer','siteToWorld'])gl.uniformMatrix4fv(u(k),false,identity)
   return measure()
 }
 function veil(d,amount=1,sight=80000){
   draw(sky)
   gl.uniform4f(u('wardPower'),1,0,0,0)
   gl.uniform4f(u('wardSky[0]'),0,150,-4000,.00048)
   gl.uniform4f(u('urbanNight'),amount,3.912/sight,.7,0)
   gl.uniform4f(u('afterglow'),.99,.82,.71,.02)
   gl.uniform3f(u('target'),0,0,-d)
   return measure().peak
 }

 function transfers(){
   const plans=['depthMap','surfaceNormal','surfaceBase','surfaceMeta','emission','pools','poolWays']
   function probe(code,flip,lit,bar=0){
     const size=64, full=size*4
     draw(rebound)
     const all=plans.map((_,j)=>new Float32Array(4*(j<5?full:size)**2))
     const sky=[128/255,128/255,0,0],up=[128/255,1,0,1],back=[1,1,1,1]
     for(let y=0;y<full;y++){
       const ndc=(y+.5)/128-1
       const floor=ndc<0?-1.85/ndc:Infinity
       const low=floor<7
       const screen=bar&&y>=84&&y<=93
       const d=screen?1:Math.min(7,floor)
       for(let x=0;x<full;x++){
         const q=(x+y*full)*4
         all[0][q]=(1-1/d)/(1-1/1000)
         all[1].set(low?up:flip?back:sky,q)
         all[2].set([.63,.55,.48,.6],q)
         all[3].set([0,1,1,(low?1:code)/255],q)
         if(!screen&&low&&lit){
           const k=((x>>2)+(y>>2)*size)*4
           if(lit===2)all[4].set([.46,.25,.11,0],q)
           else {all[5].set([1,.2,.05,1],k);all[6].set([0,1,0,1],k)}
         }
       }
     }
     for(const [i,name] of plans.entries()){
       const n=i<5?full:size
       texture(i,n,n,all[i]);gl.uniform1i(u(name),i)
     }
     gl.uniform2f(u('full'),256,256);gl.uniform2f(u('clip'),1,1000)
     gl.uniform4f(u('lens'),1,1,0,0);gl.uniform1f(u('kindled'),1)
     gl.uniformMatrix4fv(u('observer'),false,identity)
     gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
     const px=new Float32Array(64*64*4)
     gl.readPixels(0,0,64,64,gl.RGBA,gl.FLOAT,px)
     if(gl.getError()||!px.every(Number.isFinite))throw Error('Reading the wall transfer')
     let a=[0,0,0],far=0
     for(let y=24;y<=32;y++)for(let x=8;x<=55;x++){
       for(let i=0;i<3;i++)a[i]+=px[4*(x+y*64)+i]
       far+=px[4*(x+(y+26)*64)]
     }
     return [...a,far]
   }
   return {lit:probe(1,false,1),dark:probe(1,false,0),other:probe(1,true,1),
           aboard:probe(9,false,1),glass:probe(7,false,1),parked:probe(255,false,1),
           hidden:probe(1,false,1,1),emissive:probe(1,false,2)}
 }

 const row=(data)=>{
   texture(0,3,1,new Float32Array(data))
   return {clear:light(halo,90),damp:light(halo,90,false,.44),wet:light(halo,90,false,1),blocked:light(halo,1.1,false,1),dayControl:[light(halo,90,false,0,0),light(halo,90,false,1,0)]}
 }
 const mast=row([0,8.3,-22,10213,.84,.98,1,.47,0,-1,0,-1])
 const vertical=row([0,4,-16,4282,1,.041,.36,.455,0,0,1,0])
 const marker=row([.34,4,-17,1810,1,.3,.13,.12,0,0,0,0])
 texture(0,3,1,new Float32Array([0,4,-16,4282,1,.041,.36,.455,0,0,1,0]))
 const eave=(night=1,roof=1,loss=.0081,x=0,top=6)=>light(halo,90,false,1,night,roof,loss,x,top).sum
 const covered={inside:eave(),out:eave(1,0),side:eave(1,1,.0081,16),above:eave(1,1,.0081,0,3),am:eave(0),dry:eave(0,0),fair:eave(1,1,.00206),clear:eave(1,0,.00206)}
 texture(0,3,1,lamp)
 const spray=[]
 for(const sight of [80000,4500,2000,1250,910,580,300,100]){
   const sig=3.912/sight,loss=sig+.00142,k=haze.streetHalo(sig,1,1)
   const amt=(s,roof)=>light(halo,90,false,1,1,roof,loss,0,8,s).sum
   spray.push({sight,k,day:haze.streetHalo(sig,0,1),old:amt(5.16,0),bare:amt(k,0),oldRoof:amt(5.16,1),roof:amt(k,1)})
 }
 return {spray,covered,mast,vertical,marker,pool:light(pool,18),shield:light(pool,18,true),air:light(halo,90),block:light(halo,1.1),near:veil(1),far:veil(6200),day:veil(6200,0),storm:veil(6200,1,300),bounce:transfers()}
},{identity,air:clear})
console.log('WebGL2 light response',report)
for (const {sight,k,day,old,bare,oldRoof,roof} of report.spray){
  assert.equal(day,1)
  assert(k>=1&&k<=5.161)
  assert(roof<bare&&bare>0&&roof>0)
  if(sight>=2100){assert.equal(old,bare);assert.equal(oldRoof,roof)}
  if(sight<=580){assert(bare/old<.42&&roof/oldRoof<.42)}
}
for(const {clear,damp,wet,blocked,dayControl} of [report.mast,report.vertical]){
  assert(damp.sum>clear.sum&&wet.sum>damp.sum&&wet.sum<5.7*clear.sum)
  assert(wet.sum>0&&blocked.sum<.005*wet.sum)
  assert.deepEqual(...dayControl)
}
const {inside,out,side,above,am,dry,fair,clear:outside}=report.covered
assert(out>0&&inside/out>.068&&inside/out<.30)
assert(fair/outside>inside/out&&fair/outside<.94)
assert.equal(side,out);assert.equal(above,out);assert.equal(am,dry)
assert.deepEqual(report.marker.wet,report.marker.clear)
const {lit,dark,other,aboard,glass,parked,hidden,emissive}=report.bounce
assert(lit[0]>.001&&lit[0]>lit[1]&&lit[1]>lit[2]&&lit[2]>0&&lit[3]<lit[0]*.04)
assert.equal(0,dark[0]+other[0]+aboard[0])
assert.equal(parked[0],lit[0]);assert.equal(glass[0],lit[0])
assert(hidden[0]<lit[0]);assert(emissive[0]>.001&&emissive[0]>emissive[1])
assert(report.air.low>0&&report.air.n>36&&report.air.sum>30*report.block.sum&&report.air.above<.001*report.air.sum)
assert(report.pool.centre>.1&&report.shield.centre<report.pool.centre*.05)
assert(report.pool.low>0&&report.pool.n>36&&report.pool.above<.001*report.pool.sum)
assert(report.far>report.near&&report.near>0&&report.day===0&&report.storm<report.far*.1)
}finally{await browser.close();await srv.close()}
