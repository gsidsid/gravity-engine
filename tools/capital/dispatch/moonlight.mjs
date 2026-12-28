// Hosted Node 24 + Playwright, tools/capital/dispatch/moonlight.mjs.
// Probe a disc against a controlled sky. Use the real orbital axes, air
// columns, moonLook and approach. The sky-only and bare-disc rows share
// the same pixel footprint, including the antialiased limb.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { library, root } from '../terrace/load.mjs'

const { approach }=await library('../sky/approach.ts')
const { moonView }=await library('../aloft/moon.ts')
const { moonAt }=await library('../aloft/orbit.ts')
const { moonStrength }=await library('roadlights/afterDark.ts')
const body=await library('../simulation/body.ts')
const { opticalColumn }=await library('../sky/column.ts')
const planet=readFileSync(new URL('view/planet.ts',root),'utf8')
const colour=planet.match(/const vec3 rayleigh\s*=\s*vec3\(([^)]+)\);/)
assert(colour,'planet shader Rayleigh constants')
const rayleigh=colour[1].split(',').map(Number)
assert.equal(rayleigh.length,3)
const side=23
const fragment=`#version 300 es
#define WEBGL2
precision highp float;
precision highp int;
uniform vec3 sun,climate,direction,rightward,upward,advection;
uniform vec4 opticalColumn,cloudDeck;
uniform vec2 cloudOrigin;
uniform vec3 groundHaze;
uniform float height,planetKm,pixel,transparency;
const float mode=0.,theme=1.,cloudSteps=1.,cloudGap=1.;
const vec3 cloudKind=vec3(0.);
${colour[0]}
// Isolate the lunar sightline. No stars, emissive cloud or ice scatter.
// Keep the live opaque cloud composition, with known transmittance.
float sat(float a){return clamp(a,0.,1.);}
float fbm(vec2 p){return 0.;}
vec3 cosmos(vec3 d,float p){return vec3(0.);}
float cloudShift(){return .5;}
vec4 bankAt(vec3 d,float u){return vec4(0.,0.,0.,transparency);}
vec4 withIce(vec4 bank,vec3 d,float shift,out float much){much=0.;return bank;}
${moonView}
${approach}
out vec4 value;
void main(){
  bool vacuum=gl_FragCoord.y>=${side}.;
  vec2 uv=gl_FragCoord.xy-vec2(0.,vacuum?${side}.:0.)-${side}.*.5;
  vec3 d=normalize(direction+pixel*(uv.x*rightward+uv.y*upward));
  if(vacuum){
    vec4 disc=moonLook(d,sun,pixel);
    value=vec4(sqrt(max(vec3(0.),disc.rgb)),disc.a);
  }else value=vec4(approach(d,length(d-sun),pixel),1.);
}`
const neg=v=>v.map(x=>-x)
const norm=v=>v.map(x=>x/Math.hypot(...v))
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const xyz=([x,y,z])=>({x,y,z})
const cases=[]
for(const globe of [true,false]){
  body.goTo(globe?{globe:true}:undefined)
  const height=.44, planetKm=body.RADIUS*.001
  const actual=moonAt(0,[body.RADIUS+height*1000,0,0])
  const horizon=([x,y,z])=>[y,x,-z]
  const way=horizon(actual.way),axes=actual.axes.map(horizon)
  const high=way[1]
  function field(name,y=high,{visibility=34,phase='full',cloud=0,rain=0,through=1,missing=false}={}){
    const d=y===high?way:[Math.sqrt(1-y*y),y,0]
    const right=norm(cross([0,1,0],d)),up=cross(d,right)
    const sun=phase==='full'?neg(d):phase==='half'?neg(up):d
    const w=missing?0:actual.radius
    const disk={...xyz(d),w}
    const flux=moonStrength(xyz(sun),disk,{cloud,precipitation:rain,sunshine:1})
    const column=opticalColumn(height,visibility,sun[1])
    const [,,air,mist]=opticalColumn(height,visibility,y)
    const f=Math.max(0,Math.min(1,(visibility-1)/24))
    const gradient=1-Math.exp(-Math.max(0,y)*(3.1+4.45*f*f*(3-2*f)))
    // Expected transfer along a *lunar* ray, independently computed
    // with the actual curved-planet CPU column, not the Sun's .zw.
    const transfer=rayleigh.map(r=>Math.exp(-r*air-mist)*gradient*through*
      (1-Math.min(1,.67*cloud*cloud+.66*rain)))
    cases.push({globe,height,planetKm,name,d,right,up,sun,w,flux,column,transfer,
      climate:[cloud,rain,visibility],through,axes:y===high?axes:[right,up,neg(d)],pixel:actual.radius/9})
  }
  field('full')
  field('quarter',high,{phase:'half'})
  field('new',high,{phase:'new'})
  field('low',.17)
  field('fog',high,{visibility:1.3})
  field('wet',high,{cloud:.65,rain:.42})
  field('cloud',high,{through:0})
  field('below',-.22)
  field('absent',high,{missing:true})
}

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const samples=await page.evaluate(({fragment,side,cases})=>{
    const canvas=document.createElement('canvas')
    canvas.width=side;canvas.height=side*2
    const gl=canvas.getContext('webgl2',{antialias:false})
    if(!gl)throw Error('WebGL 2 unavailable')
    const prog=gl.createProgram()
    function shader(type,code){
      const obj=gl.createShader(type)
      gl.shaderSource(obj,code)
      gl.compileShader(obj)
      if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj))
      gl.attachShader(prog,obj)
    }
    shader(gl.VERTEX_SHADER,`#version 300 es
    void main(){
      vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
    }`)
    shader(gl.FRAGMENT_SHADER,fragment)
    gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
    gl.useProgram(prog)
    gl.disable(gl.DITHER)
    const named=k=>gl.getUniformLocation(prog,k)
    const scalar=(k,n)=>gl.uniform1f(named(k),n)
    const triple=(k,t)=>gl.uniform3fv(named(k),t)
    // Identical to the small neutral moon texture before tiles arrive.
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,4,2,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(32).fill(128))
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
    scalar('cloudReady',1)
    gl.uniform4f(named('cloudDeck'),1.2,1.8,0,0)
    return cases.map(c=>{
      scalar('height',c.height*1000)
      scalar('planetKm',c.planetKm)
      scalar('pixel',c.pixel)
      scalar('transparency',c.through)
      triple('climate',c.climate)
      gl.uniform4fv(named('opticalColumn'),c.column)
      triple('direction',c.d)
      triple('rightward',c.right)
      triple('upward',c.up)
      triple('sun',c.sun)
      gl.uniform4fv(named('moon'),[...c.d,c.w])
      for(const [i,key] of ['moonEast','moonNorth','moonOut'].entries())triple(key,c.axes[i])
      gl.drawArrays(gl.TRIANGLES,0,3)
      const data=new Uint8Array(8*side*side)
      gl.readPixels(0,0,side,side*2,gl.RGBA,gl.UNSIGNED_BYTE,data)
      const err=gl.getError()
      if(err!==gl.NO_ERROR)throw Error('lunar probe '+err)
      const bytes=side*side*4,k=4*((side*side-1)/2)
      const centre=i=>[...data.slice(i,i+3)]
      const energy=start=>{
        let e=0
        for(let i=start;i<start+bytes;i+=4)e+=data[i+1]**2
        return e/(255**2)
      }
      return {sky:centre(k),disc:centre(k+bytes),energy:energy(0),raw:energy(bytes)}
    })
  },{fragment,side,cases})
  for(const globe of [true,false]){
    const byName={}
    for(const [i,c] of cases.entries()){
      if(c.globe!==globe)continue
      const s=samples[i]
      byName[c.name]={...s,flux:c.flux}
      if(['full','low','fog','wet','cloud'].includes(c.name)){
        for(let j=0;j<3;++j){
          const expected=s.disc[j]*Math.sqrt(c.transfer[j])
          assert(Math.abs(s.sky[j]-expected)<2.1,
            `globe=${globe} ${c.name} channel ${j}: sky=${s.sky[j]} expected=${expected}`)
        }
      }
    }
    const {full,low,quarter,fog,wet,cloud,below,absent,new:fresh}=byName
    assert(full.sky[1]>104 && full.raw>64 && full.energy>55)
    assert(quarter.raw>.28*full.raw && quarter.raw<.72*full.raw)
    assert(quarter.energy>.22*full.energy && quarter.energy<.78*full.energy)
    assert(fresh.raw<.03*full.raw && fresh.flux===0)
    assert(full.flux>quarter.flux && quarter.flux>0)
    assert(low.flux<full.flux && low.energy<full.energy*.66)
    assert(fog.energy<full.energy*.8 && wet.energy<full.energy*.75 && wet.flux<full.flux)
    assert(cloud.energy===0 && below.energy===0 && below.flux===0 && absent.flux===0)
    assert(absent.raw===0 && absent.energy<.02*full.energy)
    console.log(globe?'homeworld':'legacy',Object.fromEntries(Object.entries(byName)
      .map(([label,s])=>[label,[s.sky,+s.energy.toFixed(3),+s.flux.toFixed(6)]])))
  }
}finally{await browser.close()}
