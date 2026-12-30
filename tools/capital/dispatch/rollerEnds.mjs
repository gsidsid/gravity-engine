// Hosted. Quantify the pressure bell independently of texture noise.
// Pose A is the final cross-section of a chord, B the first of the next,
// C the next physical joint. Mirrored curves use the same lane gauge.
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

const readout='  brightness=clamp(brightness'
assert.equal(streetWear.split(readout).length,2)
const wear=streetWear.replace(readout,'  measured=vec3(wheel,sweep+.5,wash);\n'+readout)
const shader=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 portDust,pose;
out vec4 color;
${siteNoise}
void main(){
  vec2 ij=floor(gl_FragCoord.xy);
  float station=-128.+ij.x; // 256 successive boundaries along the motorway.
  float hand=pose.x;
  float localZ=.44+11.92*(ij.y+.5)/596.;
  float axis=hand*localZ;
  float i=station+pose.y;
  vec2 forward=normalize(vec2(.875604691,-.483028389));
  vec2 absolute=vec2(7792.8705,6910.314)+(36.*i)*forward+
      (axis+2.42)*vec2(-forward.y,forward.x);
  vec3 siteP=vec3(absolute.x,359.9885,absolute.y);
  vec2 at=vec2(18.*pose.z,axis),slope=vec2(0.);
  vec3 measured=vec3(-1.);
  float span=pose.w;
  float offset=localZ-2.42-3.76*floor((localZ-.54)/3.76);
  float coating=abs(abs(offset)-.84)<.235&&pose.z>0. ? .593 : .801;
  vec4 fitted=vec4(-1.,-224.-localZ,76.,coating);
  int coat=76;
  float brightness=1.,depression=1.,surface=coating;
  vec3 pavementTint=vec3(1.);
  ${wear}
  bool ok=brightness>0.&&depression>0.&&!any(isnan(measured))&&all(greaterThanEqual(measured,vec3(0.)));
  color=vec4(measured,ok?1.:0.);
}
`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const rows=await page.evaluate(({src,dust})=>{
    const el=document.createElement('canvas')
    const w=256,h=596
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

    const p=program(src)
    gl.useProgram(p)
    gl.uniform4fv(gl.getUniformLocation(p,'portDust'),dust)
    const draw=(hand,station,end,span)=>{
      gl.uniform4f(gl.getUniformLocation(p,'pose'),hand,station,end,span)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const a=new Uint8Array(4*w*h)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a)
      if(gl.getError())throw Error('readback')
      return a
    }
    const out=[]
    for(const hand of [-1,1])for(const span of [.0031,.082,.233]){
      const a=draw(hand,0,1,span),b=draw(hand,0,-1,span),c=draw(hand,1,-1,span)
      let stitch=0,invalid=0,core=0,pattern=0,max1=0,adjacent=0
      for(let z=0;z<h;z++)for(let x=0;x<w;x++){
        const k=4*(z*w+x),u=.44+11.92*(z+.5)/596
        if(a[k+3]!==255||b[k+3]!==255||c[k+3]!==255)invalid++
        for(let j=0;j<3;j++)stitch=Math.max(stitch,Math.abs(a[k+j]-b[k+j]))
        if(x<w-1)max1=Math.max(max1,Math.abs(c[k]-b[k+4]))
        const t=u-2.42-3.76*Math.round((u-2.42)/3.76)
        if(Math.abs(Math.abs(t)-.84)<.04){
          core++;pattern+=Math.abs(c[k]-a[k])
          if(Math.abs(c[k]-a[k])>=7)adjacent++
        }
      }
      out.push({hand,span,stitch,invalid,core,max1,pattern:pattern/core,changed:adjacent/core})
    }
    return out
  },{src:shader,dust:climate[theme]})
  console.log(theme,rows)
  proof.push({theme,rows})
  for(const row of rows)if(row.invalid||row.stitch||row.max1||row.core<5000||row.pattern<10||row.changed<.43)flags.push([theme,row])
}
}finally{await browser.close()}
writeFileSync('rollerEnds.json',JSON.stringify({proof,flags},null,2))
console.log('flags',flags.length)
if(flags.length)process.exitCode=1
