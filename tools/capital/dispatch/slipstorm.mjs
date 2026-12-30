// Hosted. Ordo estate over the actual PortMetal transfer and the complete
// deferred weather shader. Documented flat material coupons isolate coverage
// from image-based lighting, tone mapping and the final motor enamel grade.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const {soakShader}=await library('../light/rain.ts')
const {flowSnow,writeRoadLoad}=await library('mobility/motor/flowSnow.ts')
const {surfaceOutputs,heatedFloorKind}=await library('../light/glsl.ts')
const {packDeposit,deposits}=await library('../light/matter.ts')
const {fleet}=await library('../urban/fleet.ts')
const {roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {restless}=await library('../light/motion.ts')
const file=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const port=file('light/port'), finish=file('port/finish')
const noise=port.slice(port.indexOf('float lumenHash('),port.indexOf('void lumenTap('))
assert(noise.includes('lumenPick'))
assert.match(port,/fleetGLSL \+ trafficPaint \+ flowSnow/)
assert.match(port,/\? writeRoadLoad : ''/)
assert.match(finish,/MOTOR_AIR:\s*mesh.isVerticesDataPresent\('motorSpeed'\)/)
assert.match(finish,/attributes.push\('motorSpeed'\)/)
assert.match(finish,/attribute float motorSpeed;/)
assert.match(finish,/roadSpeed=motorSpeed;/)
assert.match(finish,/deepest\(weather\) > 0 \|\| weather.hoar > 0/)
const w=new Works()
fleet(w,'ice',4,2)
const {g}=w, count=g.pos.length/3
const records=new Float32Array(10*count)
for(let i=0;i<count;i++)records.set([...g.pos.slice(i*3,i*3+3),...g.norm.slice(i*3,i*3+3),
  ...g.tint.slice(i*4,i*4+3),g.finish[i*2+1]],i*10)
assert.ok(records.every(Number.isFinite))
const packed=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await browser.newPage()
const {tests,jpeg}=await page.evaluate(({flow,write,noise,surface,soak,vertices,indices,deposit,frame,heated,demand})=>{
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('no WebGL2')
 const W=580,H=252
 const plain='#version 300 es\nprecision highp float;precision highp int;\n'
 const observer=[0,0,1,0,1,0,0,0,0,1,0,0,0,6,0,1],extent=[.54,.54*H/W,0,0]
 const draw=plain+`
 layout(location=0) in vec3 p;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 tint;
 layout(location=3) in float stockId;
 uniform mat4 observer;
 uniform vec4 lens;
 uniform vec2 clip;
 out vec3 lumenP,ink,orientation;
 flat out int stock;
 void main(){
   vec3 q=transpose(mat3(observer))*(p-observer[3].xyz);
   float d=-q.z;
   gl_Position=vec4(q.xy/lens.xy,((clip.y+clip.x)*d-2.*clip.x*clip.y)/(clip.y-clip.x),d);
   lumenP=p;ink=tint;orientation=normal;stock=int(stockId+.5);
 }`
 const gbuffer=plain+`
 #define MOTOR_AIR
 #define MOTOR_TRACTION
 #define PORT_FACE
 #define DIFFUSE
 in vec3 lumenP,ink,orientation;
 flat in int stock;
 uniform float motorWeather,roadSpeed,kindForDisplay,frame;
 uniform vec2 motorLights;
 `+noise+surface+flow+`
 void main(){
   float x=abs(lumenP.x),y=lumenP.y,z=lumenP.z;
   vec3 n=normalize(orientation),dpx=dFdx(lumenP),dpy=dFdy(lumenP);
   vec2 vDiffuseUV=vec2(-1.,-1.);
   bool glass=stock==71;
   float kindOut=kindForDisplay>0.?kindForDisplay:glass?2.:1.;
   float sunlit=1.;
   `+write+`
   vec3 pigment=pow(clamp(ink,vec3(.012),vec3(1.)),vec3(2.2));
   if(stock==69||stock==72)pigment=vec3(.293,.042,.028);
   if(glass)pigment=vec3(.011,.028,.036);
   bool lid=y>.722&&y<1.145&&z>1.38&&z<2.31&&n.y>.59;
   bool centre=lid&&x<.50&&z>1.68&&z<2.12;
   bool cowl=lid&&x<.55&&z<1.531;
   bool seam=lid&&x>.637&&x<.742&&z>1.59&&z<2.09;
   bool top=y>1.5&&x<.644&&n.y>.67;
   bool screen=glass&&n.y>.13&&z>.71;
   float sampleId=centre?1.:cowl?2.:seam?3.:top?4.:screen?5.:6.;
   lumenSurface(n,pigment,glass?.069:.28,glass?0.:.21,sunlit,sampleId/255.,kindOut,frame);
 }`
 const quad=plain+`
 out vec2 vUV;void main(){vUV=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(vUV*2.-1.,0.,1.);}`
 function compile(v,f){
   const prog=gl.createProgram()
   for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     const shader=gl.createShader(kind)
     gl.shaderSource(shader,src.includes('#version')?src:'#version 300 es\n'+src)
     gl.compileShader(shader)
     if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader).slice(0,720))
     gl.attachShader(prog,shader)
   }
   gl.linkProgram(prog)
   if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
   return prog
 }

 const drawProgram=compile(draw,gbuffer),weather=compile(quad,soak)
 const mesh=gl.createVertexArray()
 gl.bindVertexArray(mesh)
 const data=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
 const elements=new Uint32Array(data(indices))
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data(vertices)),gl.STATIC_DRAW)
 for(const [i,size,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,1,9]]){
   gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,4*offset)
 }
 gl.bindVertexArray(null)
 const id=(x=0,y=0,z=0)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]
 function texture(unit,W,H,depth=false,data=null){
   const q=gl.createTexture()
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,q)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
   gl.texImage2D(gl.TEXTURE_2D,0,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,W,H,0,depth?gl.DEPTH_COMPONENT:gl.RGBA,depth?gl.UNSIGNED_INT:gl.UNSIGNED_BYTE,data)
   return q
 }
 texture(0,1,1,false,new Uint8Array([128,128,128,128]))
 const attachments=[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]

 const photos=document.createElement('canvas')
 photos.width=2*W;photos.height=4*(H+31)
 const ctx=photos.getContext('2d')
 ctx.fillStyle='#17222b';ctx.fillRect(0,0,photos.width,photos.height)
 const tests=[]
 let name='start'
   const target=(slot,depth)=>{
     const buffer=gl.createFramebuffer()
     gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
     attachments.forEach((where,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,where,gl.TEXTURE_2D,texture(slot+i,W,H),0))
     gl.drawBuffers(attachments)
     if(depth)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture(4,W,H,true),0)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('bad target')
     return buffer
   }
   const base=target(1,true),processed=target(5,false)
   const at=(p,n)=>gl.getUniformLocation(p,n)
   function camera(p){
     gl.useProgram(p)
     gl.uniformMatrix4fv(at(p,'observer'),false,observer)
     gl.uniform4fv(at(p,'lens'),extent)
     gl.uniform2f(at(p,'clip'),.45,2200)
   }
   function read(i){
     const bytes=new Uint8Array(W*H*4)
     gl.readBuffer(attachments[i])
     gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
     const err=gl.getError()
     if(err)throw Error('webgl '+err+' '+name)
     return bytes
   }

 gl.viewport(0,0,W,H)
 gl.disable(gl.DITHER)
 let previous
 function run(label,{speed=21,weatherMode=2,snow=.105,wet=0,hoar=.25,park=0,apron=false,covered=false,head=0,unit=0}={}){
   name=label
   gl.bindFramebuffer(gl.FRAMEBUFFER,base)
   gl.bindVertexArray(mesh)
   camera(drawProgram)
   const set=(n,x)=>gl.uniform1f(at(drawProgram,n),x)
   set('roadSpeed',speed)
   set('frame',frame)
   set('kindForDisplay',park===4?heated:0)
   set('motorWeather',weatherMode)
   gl.uniform2f(at(drawProgram,'motorLights'),park,apron?13:demand-2*unit)
   gl.clearColor(0,0,0,0)
   gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT)
   gl.enable(gl.DEPTH_TEST)
   gl.depthFunc(gl.LEQUAL)
   gl.drawElements(gl.TRIANGLES,elements.length,gl.UNSIGNED_INT,0)
   gl.disable(gl.DEPTH_TEST)
   gl.bindVertexArray(null)
   const meta=read(2),paint=read(1)
   gl.bindFramebuffer(gl.FRAMEBUFFER,processed)
   camera(weather)
   const loc=n=>at(weather,n)
   gl.uniform2f(loc('full'),W,H)
   ;['surfaceNormal','surfaceBase','surfaceMeta','depthMap'].forEach((n,i)=>gl.uniform1i(loc(n),i+1))
   gl.uniform4f(loc('localCeiling'),+covered,0,0,+covered)
   gl.uniform4fv(loc('localSection[0]'),[0,0,1,0,6,6,-1,6])
   gl.uniformMatrix4fv(loc('localMap'),false,id())
   gl.uniform4f(loc('pile'),snow>0?1:0,0,20,90)
   gl.uniform4f(loc('plan'),0,0,100,100)
   gl.uniform4f(loc('fall'),wet,0,snow,0)
   gl.uniform4f(loc('chill'),hoar,0,0,0)
   gl.uniform4f(loc('liquid'),.73,.75,.79,.16)
   gl.uniform2f(loc('snowWind'),.917,.399)
   gl.uniform4fv(loc('deposit[0]'),deposit)
   gl.uniform3f(loc('sunward'),.5,.8,.2)
   gl.uniform1f(loc('detailGrain'),extent[1]*2/H)
   gl.uniform1f(loc('most'),snow)
   gl.uniform1f(loc('yard'),0)
   const c=Math.cos(head),s=Math.sin(head)
   gl.uniformMatrix4fv(loc('toSite'),false,[c,0,-s,0,0,1,0,0,s,0,c,0,781.15*head,285,-1917.8*head,1])
   gl.drawArrays(gl.TRIANGLES,0,3)
   const rgb=read(1),final=read(2)
   const groups=['all','centre','cowl','seam','roof','screen','trim'].map(()=>({pixels:0,greenDelta:0,load:0,peak:0}))
   let leakage=0,packed=0,clearGlass=0,hot=0,drift=0
   const bytes=ctx.createImageData(W,H)
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const k=(j*W+i)*4,l=((H-1-j)*W+i)*4
      const part=meta[k+2]
      const running=meta[k+1]>0&&meta[k+1]<81
      const load=running ? .56*((meta[k+1]-1)/79)**2:0
      if(part){
        packed+=+running
        if(final[k+1]!==255)leakage++
        if(part===5&&(running||final[k+3]!==frame*8+(park===4?heated:2)))clearGlass++
        for(const g of [groups[0],groups[part]]){
          g.pixels++
          g.greenDelta+=rgb[k+1]-paint[k+1]
          g.load+=load
          g.peak=Math.max(g.peak,load)
        }
        if((part===4||part===1)&&rgb[k+1]>paint[k+1]+8)hot++
        if(previous&&head!==0&&part<=4&&Math.abs(rgb[k+1]-previous[k+1])>1)drift++
      }
      for(let h=0;h<3;h++)bytes.data[l+h]=part?rgb[k+h]:[36,47,55][h]
      bytes.data[l+3]=255
   }
   if(label==='Highway')previous=rgb
   const round=x=>+x.toFixed(5)
   const state={label,packed,leakage,clearGlass,hot,drift}
   for(const [key,g] of Object.entries({centre:groups[1],cowl:groups[2],seam:groups[3],roof:groups[4],screen:groups[5]}))
     state[key]=[g.pixels,round(g.load/g.pixels),round(g.peak),round(g.greenDelta/g.pixels)]
   if(tests.length<8){
     const x=W*(tests.length%2),y=(H+31)*Math.floor(tests.length/2)
     ctx.fillStyle='#e3ebea'
     ctx.font='15px sans-serif'
     ctx.fillText(label+'    /    '+Math.round(speed*3.6)+' km/h    /    centre '+(100*state.centre[1]).toFixed(1)+'%    scuttle '+(100*state.cowl[1]).toFixed(1)+'%',x+13,y+21)
     ctx.putImageData(bytes,x,y+31)
   }
   tests.push(state)
 }
 run('Exposed parking',{speed:0,park:3})
 run('Traffic stop',{speed:0})
 run('Avenue',{speed:10})
 run('Highway')
 run('Express',{speed:32})
 run('Different unit',{unit:8})
 run('Under a roof',{covered:true})
 run('Dry',{weatherMode:0,snow:0,hoar:0})
 run('Rebase + rotation',{head:1.87})
 run('Wet only',{weatherMode:1,wet:.72,snow:0,hoar:0})
 run('Display',{park:4})
 run('Apron',{apron:true})
 run('High frost',{hoar:.9,snow:0})
 return {tests,jpeg:photos.toDataURL('image/jpeg',.961).split(',')[1]}
},{flow:flowSnow,write:writeRoadLoad,noise,surface:surfaceOutputs.replace(/location=(\d)/g,(_,v)=>'location='+(Number(v)-1)),
   soak:soakShader,vertices:packed(records),indices:packed(new Uint32Array(g.idx)),deposit:packDeposit(deposits.snow),
   frame:restless,heated:heatedFloorKind,demand:roadDemand(roadLot('ice',4),5,0)})
console.log('pixels / mean coverage / peak coverage / green gain',JSON.stringify(tests))
writeFileSync('slipstorm.json',JSON.stringify(tests,null,2))
writeFileSync('slipstorm.jpg',Buffer.from(jpeg,'base64'))
for(const t of tests){
  assert.equal(t.leakage,0,t.label+' directional exposure not restored')
  assert.equal(t.clearGlass,0,t.label+' heated screen')
  assert.equal(t.drift,0,t.label+' world-locked grit')
  const control=['Exposed parking','Display','Dry','Apron'].includes(t.label)
  assert(control?t.packed===0:t.packed>10000,t.label+' vehicle scope')
  for(const key of ['centre','cowl','seam','roof','screen'])assert(t[key][0]>90,t.label+' absent '+key)
}
const [park,stop,avenue,fast,express,alt,inside,dry,,,dealer]=tests
assert(stop.centre[1]>avenue.centre[1]&&avenue.centre[1]>fast.centre[1]&&fast.centre[1]>express.centre[1])
assert(fast.centre[1]<.036&&fast.cowl[1]>fast.centre[1]+.019&&fast.seam[1]>fast.centre[1]+.012)
assert(fast.cowl[2]>.104&&Math.abs(alt.cowl[1]-fast.cowl[1])>.00001)
assert(fast.centre[3]<park.centre[3]*.47)
assert(inside.hot===0&&dry.hot===0&&dealer.hot===0)
console.log('Frost moving-road scouring, cover restoration and controls clear')
}finally{await browser.close()}
