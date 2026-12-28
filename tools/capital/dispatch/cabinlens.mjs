// Hosted WebGL probe. Use the same right jamb and same ray through the
// glass while moving the eye. Verify both registration and parallax.
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {displaySurface}=await library('fitout/display.ts')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const samples=await page.evaluate(display=>{
   const c=document.createElement('canvas')
   c.width=192
   c.height=112
   const gl=c.getContext('webgl2',{antialias:false})
   const p=gl.createProgram()
   const add=(kind,src)=>{
     const s=gl.createShader(kind)
     gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src)
     gl.compileShader(s)
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
     gl.attachShader(p,s)
   }
   add(gl.VERTEX_SHADER,'out vec2 coord;void main(){coord=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(coord*2.-1.,0.,1.);}')
   add(gl.FRAGMENT_SHADER,'#define PORT_FACE\n'+
    'in vec2 coord;uniform float theme,offset;out vec4 f;void main(){'+
    'vec3 N=vec3(0.,0.,1.),albedo=vec3(0.),glow=vec3(0.),bump=glow;'+
    'vec2 q=(coord-.5)*vec2(2.35,1.38);vec2 vDiffuseUV=vec2(-7.-.3*q.x,theme+.5+.545*q.y);'+
    'vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);vec3 viewDirectionW=normalize(vec3(offset-q.x,-q.y,3.2));'+
    'int stock=71;float rough=.0,metal=.0,stockRough=.0,kindOut=.0;\n'+display+
    '\nf=vec4(pow(max(glow,vec3(0.)),vec3(.4545)),kindOut/2.);}')
   gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   gl.useProgram(p)
   function draw(theme,offset){
     gl.uniform1f(gl.getUniformLocation(p,'theme'),theme)
     gl.uniform1f(gl.getUniformLocation(p,'offset'),offset)
     gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
     const d=new Uint8Array(192*112*4)
     gl.readPixels(0,0,192,112,gl.RGBA,gl.UNSIGNED_BYTE,d)
     if(gl.getError())throw Error('GL')
     return d
   }
   return [9,13,14,15,16,17,18].map(t=>{
     const a=draw(t,0),b=draw(t,1.1)
     let visible=0,delta=0,low=255,high=0
     for(let i=0;i<a.length;i+=4){
       if(a[i+3]===255)visible++
       if(Math.abs(a[i]-b[i])>8)delta++
       high=Math.max(high,a[i]);low=Math.min(low,a[i])
     }
     return {t,visible,delta,low,high}
   })
 },displaySurface)
 console.log(samples)
 assert.equal(samples[0].visible,0)
 for(const p of samples.slice(1)){
   assert.equal(p.visible,192*112)
   assert(p.delta>2000)
   assert(p.high>p.low+28)
 }
}finally{await browser.close()}
