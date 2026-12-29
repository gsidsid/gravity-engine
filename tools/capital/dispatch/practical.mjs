// Check real worker output and the actual deferred lighting fragment.
// Models are drawn once and uploaded through prepareWorks, not reconstructed.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {Works,root,library} from '../terrace/load.mjs'
const {prepareWorks}=await library('../port/prepared.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const {metal}=await library('../port/metalwork.ts')
const {arcadeCounter}=await library('merchants/arcadeMarket.ts')
const {block}=await library('../urban/bazaars/section.ts')
const {restaurant}=await library('merchants/diningStreet.ts')
const {diningRoom}=await library('merchants/diningPlan.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {retail}=await library('merchants/trades/street.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {fixtureSurface}=await library('merchants/fixtureLight.ts')
const sea=process.env.THEMES??'ice'
const out=[]
const labels=new Map()
let unlitSide=0,spill=0,samples=0,hi=0,fixtureAreas=0,cross=0,street=0,cut=0,room=0
function survey(w,key,kind,validate=true){
 const g=w.g,edge=g.pos.length/3
 const test=metal.grit(0x998866)
 g.box(test,[.76,.093,-2],[2,.081,1])
 g.box(metal.optic(0xf6d481),[0,2.4,-1],[1.25,.06,.14])
 const pos=g.pos.slice(),norm=g.norm.slice(),idx=g.idx.slice()
 mapRoofs(w,roofStudy(23,0,100,100,75),2)
 let proc=prepareWorks(w,false,true),v=proc.next()
 while(!v.done)v=proc.next()
 const panel=v.value.panel
 let active=0,bright=0,dark=0,positive=0,negative=0,mixed=0
 const isLit=i=>panel[4*i]===-2&&Math.abs(panel[4*i+1])>.002
 for(let i=0;i<pos.length/3;i++){
   const x=panel[4*i],y=panel[4*i+1],stock=panel[4*i+2]
   if(i>=edge){
     assert.notEqual(x,-2,key+' unrelated area');street++
   }
   if(!isLit(i))continue
   if(stock===70||stock===71||stock===75||stock>=80||stock<64)spill++
   assert.ok(Math.abs(y)<=1,key+' energy')
   bright+=Math.abs(y)
   if(y>0)positive++;else negative++
   active++
   hi=Math.max(hi,Math.abs(y))
   if(norm[i*3+1]<-.96)dark++
   if((active%161===0||active===1)&&out.length<24000){
     out.push([stock,x,y,panel[4*i+3],...v.value.data.color.slice(i*4,i*4+3)])
   }
 }
 for(let i=0;i<idx.length;i+=3){
   if(isLit(idx[i])||isLit(idx[i+1])||isLit(idx[i+2])){
     fixtureAreas++
     for(let k=0;k<3;k++)if(panel[4*idx[i+k]]!==-2){mixed++;break}
   }
 }
 let q=labels.get(kind)
 if(!q)labels.set(kind,q={count:0,active:0,sum:0,positive:0,negative:0,undersides:0,mixed:0})
 q.count++
 q.active+=active;q.sum+=bright;q.positive+=positive;q.negative+=negative;q.undersides+=dark;q.mixed+=mixed
 if(validate&&(!active||!bright))console.log('unlit',key)
 if(mixed>0)console.log('mixed',key,mixed)
 unlitSide+=dark;samples+=active;cross+=mixed;room++;if(!active&&validate)cut++
}
for(const theme of sea.split(',')){
 const z=theme==='ice'?21.917:theme==='alpine'?19.237:20.021
 for(let r=0;r<4;r++)for(const s of [-1,1]){
  if((r===1&&s>0)||(r===2&&s<0))continue
  for(const fine of [false,true]){
   const w=new Works()
   arcadeCounter(block(w,theme,r,fine),s,z)
   survey(w,[theme,r,s,fine].join('/'),'hall-'+r+'-'+s,!fine||r===3&&s>0)
  }
 }
 for(let j=0;j<businesses.length;j++)for(const s of [-1,1]){
   const p=diningRoom(theme,j,s),t=tenancy(theme,j,s)
   if(!p&&(!t||!['instrument','repair'].includes(t.use)))continue
   for(const level of [1,2]){
      const w=new Works(),tag=[theme,j,s,level].join('/')
      if(p)restaurant(w,theme,j,s,level)
      else retail(w,theme,j,s,level)
      survey(w,tag,p?'dining-'+p.sash:t.use,!!p)
   }
 }
}
for(const [k,v] of labels)console.log(k,v.count,v.active,v.positive,v.negative,'mean',+(v.sum/(v.active||1)).toFixed(3),'undersides',v.undersides,'mixed',v.mixed)
console.log({samples,hi,fixtureAreas,street,spill,room,cut,cross})
if(process.env.PROBE_GL){
 const {chromium}=createRequire(new URL('station.ts',root))('playwright')
 const browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage()
  const summary=await page.evaluate(({code,out})=>{
   const gl=document.createElement('canvas').getContext('webgl2')
   if(!gl)throw Error('WebGL2')
   const samples=out.slice(0,1440)
   const controls=[[64,-2,0],[64,0,0],[64,-1,0],[65,4,1],[68,31,-.46],[68,-2,-8],[68,-2,-2],[71,0,0],[75,-2,0],[80,9,-.96]]
     .map(([s,x,y])=>[s,x,y,.41,.52,.19,.12])
   const data=samples.concat(controls)
   const n=data.length
   gl.canvas.width=n;gl.canvas.height=1
   function run(mode){
    const prog=gl.createProgram()
    const vs=['#version 300 es','precision highp float;',
     'layout(location=0) in vec4 channel;layout(location=1) in vec3 base;',
     'out vec4 fitted;out vec3 dye;',
     'void main(){gl_Position=vec4((float(gl_VertexID)+.5)*2./'+n+'.-1.,0.,0.,1.);gl_PointSize=1.;fitted=vec4(channel.yz,channel.xw);dye=base;}'].join('\n')
    const fs=['#version 300 es','precision highp float;',mode,
    'in vec4 fitted;in vec3 dye;out vec4 result;',
    'void main(){float kindOut=1.;vec3 glow=vec3(0.);vec3 albedo=pow(dye,vec3(2.2));',
    'float rough=fitted.w,ao=.88,metal=abs(fitted.z-65.)<.6?.84:.07;',code,
    'result=vec4(glow,1.);}'].join('\n')
    for(const [stage,src]of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
     const shader=gl.createShader(stage);gl.shaderSource(shader,src);gl.compileShader(shader)
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
     gl.attachShader(prog,shader)
    }
    gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(data.flat()),gl.STATIC_DRAW)
    for(let j=0;j<2;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,4-j,gl.FLOAT,false,28,j*16)}
    gl.viewport(0,0,n,1)
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,n)
    const bytes=new Uint8Array(4*n)
    gl.readPixels(0,0,n,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
    let active=0,dead=0,clipped=0,leaked=0,total=0
    for(let j=0;j<n;j++){
      const c=bytes[4*j]+bytes[4*j+1]+bytes[4*j+2]
      if(!bytes[4*j+3])dead++
      if(c){active++;if(j>=samples.length)leaked++}
      if(Math.max(...bytes.slice(j*4,4*j+3))===255)clipped++
      total+=c
    }
    return {active,n,dead,leaked,clipped,total}
   }
   return ['#define PORT_FACE\n#define DIFFUSE','#define PORT_FACE\n#define DIFFUSE\n#define MOTOR_TRACTION',''].map(run)
  },{code:fixtureSurface,out})
  console.log('actual shader',summary)
  assert.ok(summary[0].active>100&&!summary[0].leaked&&!summary[0].dead&&!summary[0].clipped&&summary.slice(1).every(q=>!q.dead&&!q.total))
 }finally{await browser.close()}
}
assert.ok(room>100&&samples>15000&&fixtureAreas>1000&&!unlitSide&&!spill&&!cross&&!cut&&hi>.5)
