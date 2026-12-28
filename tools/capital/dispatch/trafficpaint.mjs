// Hosted Node 24. Set PAINT_GL=1 for the optional fragment proof.
// No flight client or scenery is constructed by this check.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const source=new URL('../../../apps/web/src/sandbox/',import.meta.url)
const text=p=>readFileSync(new URL(p,source),'utf8')
const {roadLot,roadDemand,trafficPaint}=await import(new URL('citykit/mobility/trafficPaint.ts',source))
const {lots,fleetGLSL}=await import(new URL('light/vehicles.ts',source))
const port=text('light/port.ts')
const optical=text('motorpool/finish.ts')
const fleet=text('urban/carriageways.ts')
const regional=text('urban/fleet/service.ts')
for(const file of [fleet,regional]){
  assert.match(file,/roadDemand\(lot,/)
  assert.match(file,/advance\(pending,\s*0\)/)
  assert.doesNotMatch(file,/pending\.next\(/)
}
assert.match(port,/if\(roadWindow\.a>=0\.\)/)
assert.match(port,/fleetGLSL\s*\+\s*trafficPaint/)
assert.match(optical,/motorLights\.y-2\.\*floor\(motorLights\.y\*\.5\+\.25\)/)
const themes=['alpine','ice','badlands']
const unique=new Set()
let samples=0,apron=0
for(const [depot,theme] of themes.entries())for(let model=0;model<8;model++){
  const lot=roadLot(theme,model)
  for(let number=0;number<64;number++)for(const b of [0,.5,1]){
    const raw=Math.fround(roadDemand(lot,number,b))
    const key=Math.floor(raw*.5+.25)
    const code=-key-1
    assert.ok(key<0&&Math.abs(raw)<=1024)
    assert.equal(raw-2*key,b)
    assert.equal(Math.floor(code/64),model)
    assert.equal(Math.floor(code%64/21),depot)
    assert.equal(code%64%21,number%21)
    unique.add(key)
    samples++
  }
}
assert.equal(unique.size,3*8*21)
for(let i=0;i<=lots+1;i++)for(const brake of [0,.5,1]){
  const raw=2*i+brake,lot=Math.floor(raw*.5+.25)
  assert.ok(!unique.has(lot))
  assert.equal(lot,i)
  assert.equal(raw-2*lot,brake)
  apron++
}
console.log('traffic paint', {samples,apron,roadLots:unique.size})

if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    const noise=port.slice(port.indexOf('float lumenHash('),port.indexOf('void lumenTap('))
    const start=port.indexOf('// Negative lots are')
    const end=port.indexOf('else fleetWear(',start)
    assert.ok(start>0&&end>start)
    const handoff=port.slice(start,port.indexOf(';',end)+1).replace('$'+'{layers.enamel}','1')
    const result=await page.evaluate(({code,handoff,lots})=>{
      const canvas=document.createElement('canvas')
      canvas.width=512
      canvas.height=7
      const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
      if(!gl)throw Error('No WebGL2 context')
      gl.disable(gl.DITHER)
      const program=gl.createProgram()
      function compile(type,s){
        const q=gl.createShader(type)
        gl.shaderSource(q,s)
        gl.compileShader(q)
        if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q))
        gl.attachShader(program,q)
      }
      compile(gl.VERTEX_SHADER,`#version 300 es
        void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
      compile(gl.FRAGMENT_SHADER,`#version 300 es
        #define MOTOR_TRACTION
        #define DIFFUSE
        precision highp float;
        precision highp int;
        ${code}
        out vec4 result;
        void main(){
          int row=int(gl_FragCoord.y);
          float x=floor(gl_FragCoord.x);
          float original=mod(x,${lots+2}.);
          float key=row==3||row==4?original:-(x+1.);
          vec2 motorLights=vec2(0.,2.*key+(row<3?float(row)*.5:0.));
          vec3 lumenP=vec3(.93,.737,-1.47);
          vec3 n=vec3(1.,0.,0.);
          if(row>=5){lumenP=vec3((x/512.-.5)*.52,.463,-2.41);n=vec3(0.,0.,-1.);}
          vec3 dpx=vec3(.002,0.,0.),dpy=vec3(0.,.002,0.);
          vec3 albedo=vec3(.242,.216,.167),glow=vec3(0.);
          vec2 vDiffuseUV=vec2(-2.,-1.);
          float kindOut=1.,rough=.4,metal=.17,ao=1.;
          int layer=1;
          if(row==4)fleetWear(original,lumenP,n,.002,true,albedo,rough,metal,ao);
          else {
            ${handoff}
          }
          float brake=motorLights.y-2.*floor(motorLights.y*.5+.25);
          result=vec4(albedo,brake);
        }`)
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program)
      gl.viewport(0,0,512,7)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(512*7*4)
      gl.readPixels(0,0,512,7,gl.RGBA,gl.UNSIGNED_BYTE,data)
      const colour=(i,j)=>data.slice(4*(i+512*j),4*(i+512*j)+3).join('/')
      const classes=new Set(),skins=new Set()
      let checked=0
      for(let i=0;i<512;i++){
        if(i%64===63)continue
        if(colour(i,0)!==colour(i,1)||colour(i,1)!==colour(i,2))throw Error('braking repainted body '+i)
        if(colour(i,3)!==colour(i,4))throw Error('port changed '+i)
        if(data[4*i+3]!==0||Math.abs(data[4*(i+512)+3]-127.5)>.5||data[4*(i+1024)+3]!==255)
          throw Error('brake mask '+i)
        if(i%64===0)classes.add(colour(i,0))
        skins.add(colour(i,0))
        checked++
      }
      return {checked,classes:classes.size,colours:skins.size,glError:gl.getError()}
    },{code:noise+fleetGLSL+trafficPaint,handoff,lots})
    console.log('traffic fragment',result)
    assert.equal(result.glError,0)
    assert.equal(result.checked,unique.size)
    assert.ok(result.classes>=6&&result.colours>60)
  }finally{await browser.close()}
}
