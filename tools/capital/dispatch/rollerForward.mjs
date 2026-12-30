// Hosted WebGL2. Compare the complete forward finish at the exact
// same point on and off the .593 roller insert. Each cube mip gets
// a distinct RGB so a hidden LOD discontinuity also fails the test.
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {streetWear}=await library('../urban/pavement/wear.ts')
const {siteNoise}=await library('../port/weathering.ts')
const text=path=>readFileSync(new URL(path,root),'utf8')
const dust=Array.from(text('port/finish.ts').matchAll(/updateFloat4\('portDust',([^)]*)\)/g),m=>m[1].split(',').map(Number))
assert.equal(dust.length,3)
const climate={ice:dust[0],badlands:dust[1],alpine:dust[2]}

const {finishedStock}=await library('../port/stock.ts')
const {botanicalStandard}=await library('arboretum/finish.ts')
// The legacy finish is reconstructed from the same streetWear fragment.
// Only the earlier stock shine + cube lookup are the old contract.
const prior=finishedStock
  .replace(/        \/\/ The forward reflection[^]*?float rough=expressBinder[^;]+;/,'        float rough=fitted.w;')
  .replace(/        vec3 reflectedStock=[^]*?!expressBinder\)color\.rgb\+=shine\*reflectedStock;/,
           '        color.rgb+=shine*(world*(.057+.38*edge+.32*machined)+irradiance*.586);')
  .replace('surface=coating;','surface=rough;')
  .replace(/          if\(expressBinder\)\{[^]*?\n          \}\n/,'')
assert(!prior.includes('expressBinder')&&!prior.includes('reflectedStock'))
assert(prior.includes(streetWear)&&prior.includes(botanicalStandard))
const shader=fragment=>`#version 300 es
precision highp float;
precision highp int;
#define PORT_FACE
#define DIFFUSE
uniform vec4 portDust;
uniform samplerCube portScene;
uniform vec2 dims;
uniform vec4 setup;
uniform vec3 state;
out vec4 result;
${siteNoise}
vec4 legendPaint(vec2 at,vec2 uv){return vec4(.21,.28,.311,1.);}
void main(){
  vec2 screen=gl_FragCoord.xy/dims;
  vec2 localP=vec2(17.*(screen.x-.5),.44+11.93*screen.y);
  vec3 siteP=vec3(8948.4295+localP.x,359.9885,6267.3208+localP.y);
  vec3 vPositionW=siteP,installedUp=vec3(0.,1.,0.);
  vec3 siteN=state.z==1.?vec3(0.,0.,1.):installedUp;
  vec3 vNormalW=siteN,normalW=siteN;
  vec3 viewDirectionW=normalize(vec3(-1.,.105,.061));
  vec4 portStar=vec4(normalize(vec3(1.,.105,-.061)),1.);
  vec4 portFocus=vec4(8948.42,359.99,6267.32,state.y);
  vec3 diffuseBase=vec3(state.x>.5?.71:.114);
  float skyWeight=.37;
  vec4 fitted=setup;
  if(fitted.y< -200.)fitted.y-=localP.y;
  float heated=fitted.x<-.5?1.:0.;
  vec2 vDiffuseUV=localP*.0691;
  vec4 baseColor=vec4(vec3(.173,.194,.201),1.);
  vec4 color=vec4(baseColor.rgb*(state.x>.5?1.:.41),1.);
  ${fragment}
  bool valid=!(any(isnan(color))||any(isinf(color))||any(lessThan(color.rgb,vec3(-.0001))));
  result=vec4(color.rgb,valid?1.:0.);
}
`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
  const measurement=await page.evaluate(({source,dust})=>{
    const el=document.createElement('canvas')
    const w=268,h=174
    el.width=w;el.height=h
    const gl=el.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('No WebGL2')
    gl.disable(gl.DITHER)
    function program(s){
      const p=gl.createProgram()
      function compile(t,s){
        const m=gl.createShader(t)
        gl.shaderSource(m,s)
        gl.compileShader(m)
        if(!gl.getShaderParameter(m,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(m))
        gl.attachShader(p,m)
      }
      compile(gl.VERTEX_SHADER,`#version 300 es
      void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`)
      compile(gl.FRAGMENT_SHADER,s)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      return p
    }
    const versions=source.map(program)

    const cube=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_CUBE_MAP,cube)
    for(let level=0;level<=5;level++){
      const n=32>>level,arr=new Uint8Array(n*n*4)
      for(let j=0;j<arr.length;j+=4)arr.set([221-37*level,41+31*level,113+22*level,255],j)
      for(let face=0;face<6;face++)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+face,level,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,arr)
    }
    gl.texParameteri(gl.TEXTURE_CUBE_MAP,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.viewport(0,0,w,h)
    const draw=(code,c,day,probe,wall=0)=>{
      const p=versions[code],u=k=>gl.getUniformLocation(p,k)
      gl.useProgram(p)
      gl.uniform4fv(u('portDust'),dust)
      gl.uniform4fv(u('setup'),c)
      gl.uniform3f(u('state'),day,probe,wall)
      gl.uniform2f(u('dims'),w,h)
      gl.uniform1i(u('portScene'),0)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const a=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
      if(gl.getError())throw Error('readback')
      return a
    }
    const difference=(a,b)=>{
      let peak=0,sum=0
      for(let j=0;j<w*h;j++){
        if(a[4*j+3]!==255||b[4*j+3]!==255)throw Error('bad colour')
        for(let k=4*j;k<4*j+3;k++){
          const value=Math.abs(a[k]-b[k])
          sum+=value;peak=Math.max(peak,value)
        }
      }
      return {peak,delta8:+(sum/(3*w*h)).toFixed(6)}
    }
    const samples=[]
    for(const day of [0,1])for(const probe of [0,1]){
      const assess=code=>difference(draw(code,[-1,-224,76,.593],day,probe),draw(code,[-1,-224,76,.801],day,probe))
      const neutral=[[-1,0,76,.593],[0,0,76,.593],[-2,-224,76,.593],[-1,-224,77,.487],[-1,0,78,.778],
        [-1,0,79,.471],[225,-111,68,.53],[0,0,75,.39],[-1,-224,76,.593,1]]
      const controls=neutral.map(q=>difference(...[0,1].map(code=>draw(code,q.slice(0,4),day,probe,q[4]))))
      samples.push({day,probe,before:assess(0),after:assess(1),controls:controls.length,
        maxChange:Math.max(...controls.map(q=>q.peak))})
    }
    return samples
  },{source:[shader(prior),shader(finishedStock)],dust:climate[theme]})
  console.log(theme,measurement)
  proof.push({theme,measurement})
  for(const q of measurement)if(q.before.delta8<.7||q.after.peak>1||q.after.delta8>.001||q.maxChange>1)flags.push(q)
}
}finally{await browser.close()}
writeFileSync('rollerForward.json',JSON.stringify({proof,flags},null,2))
console.log('flags',flags.length,flags.slice(0,3))
if(flags.length)process.exitCode=1
