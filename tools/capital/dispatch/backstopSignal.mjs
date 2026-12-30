// Hosted Node 24 with Playwright. No customer scene or orbital sim.
// Test the actual traffic controller and the moving and parked optical
// conditionals together. The output is skin red/green plus a glow gate,
// measured immediately after each lamp's finish (before scene exposure).
import assert from 'node:assert/strict'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {root,Works,library} from '../terrace/load.mjs'
const text=p=>readFileSync(new URL(p,root),'utf8')
const {roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {roadDye}=await library('mobility/workshop/dyes.ts')
const {coachSlot,chassis}=await library('mobility/workshop/identity.ts')
const {forecourt}=await library('garages/parking.ts')
const {rolling,fleet}=await library('../urban/fleet.ts')
const source=text('urban/carriageways.ts'),optical=text('motorpool/finish.ts'),port=text('light/port.ts')
const index=(s,key,a=0)=>{const j=s.indexOf(key,a);assert.ok(j>=a,'missing '+key);return j}
const start=index(source,'  function submit('),end=index(source,'  function shade(',start)
const controls=stripTypeScriptTypes(source.slice(start,end))
// The thin-placement buffers and scene contact are the only stand-ins.
const bank=new Function('roadDemand','roadDye','id','gauge','lot','radius','track',`
  const N=12,demand=new Float32Array(N*4),phase=new Float32Array(N*4)
  const motorSpeed=new Float32Array(N),matrix=new Float32Array(N*16)
  const tau=Math.PI*2,shadow=null,motorLoad=null,sheet=null
  const seat=()=>{},place=seat,contact={place},film={place:()=>0}
  let count=0,standing=0
  ${controls}
  return {submit,park,demand}
`)
const a=index(optical,'float blue=step(4.5,coatId)')
const b=index(optical,'#endif',index(optical,'if(motorLights.x>2.5&&motorLights.y<0.){',a)) + 6
const c=index(port,'if(motorLights.x>2.5 && motorLights.y<0. &&')
const d=index(port,'glow=vec3(0.);',c)+'glow=vec3(0.);'.length
const v=index(optical,'float band= -vDiffuseUV.y-4.;')
const uv=optical.slice(v,index(optical,'float cabKey=',v))
const motion=optical.match(/motorLights\s*=\s*motorDemand\.zw;/)?.[0]
assert.ok(motion)
const shaders={apply:optical.slice(a,b),clear:port.slice(c,d),motion,uv}

const lot=forecourt()
lot.begin()
lot.offer(new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),12,101,1,0)
const parked=lot.visible({x:0,y:1.65,z:0})
const batches=[]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  for(const id of [2,7]){
    const gauge=chassis(id),car=parked.find(q=>q.id===id&&q.y>4)
    assert.ok(car&&!car.showroom)
    const controls=bank(roadDemand,roadDye,id,gauge,roadLot(theme,gauge),...rolling[gauge])
    const number=Array.from({length:230},(_,i)=>i).find(i=>coachSlot(gauge,i)===id)
    assert.ok(number!==undefined)
    const {submit,park,demand}=controls
    const active=[[0,0],[0,.5],[0,1],[-1,0],[1,0],[-1,1],[1,1]]
    for(const [signal,brake] of active)submit({
      number,range:64,p:{yaw:0,wheel:3,airSpeed:7,bend:.02,signal,brake}})
    park(car,{place(){}})
    const states=active.concat([[3,0]]).map(([signal,brake],j)=>{
      const q=Array.from(demand.slice(4*j,4*j+4))
      assert.equal(q[2],signal)
      assert.equal(q[3]-2*Math.floor(.5*q[3]+.25),brake)
      return q
    })
    const w=new Works()
    fleet(w,theme,id,2)
    const {pos,uv,finish}=w.g
    const lights=[]
    for(const side of [-1,1])for(const kind of [6,9]){
      const U=[],V=[],S=[]
      for(let i=0;i<pos.length/3;i++){
        if(Math.abs(pos[3*i+2]+3.215)>.0001||Math.sign(pos[3*i])!==side)continue
        if(pos[3*i+1]>.769||pos[3*i+1]<.57)continue
        if(Math.floor(( -4-uv[2*i+1])*.5)!==kind)continue
        U.push(uv[2*i])
        V.push(uv[2*i+1])
        S.push(finish[2*i+1])
      }
      assert.ok(U.length>=4&&S.every(q=>q===S[0]),[theme,id,side,kind,U,S].join(' '))
      // Sample the actual optical bands one half pixel from the die centre.
      lights.push([side,Math.max(...U)*.46+Math.min(...U)*.54,
        Math.max(...V)*.5+Math.min(...V)*.5,S[0]])
    }
    batches.push({theme,id,states,lights})
  }
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const data=await page.evaluate(({batches,shaders})=>{
    const canvas=document.createElement('canvas')
    canvas.width=4
    canvas.height=8
    const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    if(!gl)throw Error('WebGL2 not available')
    gl.disable(gl.DITHER)
    const p=gl.createProgram()
    function compile(mode,s){
      const q=gl.createShader(mode)
      gl.shaderSource(q,s);gl.compileShader(q)
      if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q))
      gl.attachShader(p,q)
    }
    compile(gl.VERTEX_SHADER,`#version 300 es
    void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
    compile(gl.FRAGMENT_SHADER,`#version 300 es
      #define MOTOR_TRACTION
      precision highp float;
      precision highp int;
      uniform vec4 states[8],lights[4];
      out vec4 result;
      void main(){
        vec4 motorDemand=states[int(gl_FragCoord.y)],fitting=lights[int(gl_FragCoord.x)];
        vec2 motorLights;
        ${shaders.motion}
        vec2 vDiffuseUV=fitting.yz;
        int stock=int(fitting.w);
        vec3 componentP=vec3(fitting.x,.68,-3.215);
        ${shaders.uv}
        float pixel=.002,portTime=0.,bandLight=.12,buff=1.,reflection=.046;
        vec4 color=vec4(.97,.08,.04,1.);
        ${shaders.apply}
        vec3 glow=color.rgb;
        ${shaders.clear}
        result=vec4(color.rg*.48,glow.rg*.48);
      }`)
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    return batches.map(({states,lights})=>{
      gl.uniform4fv(gl.getUniformLocation(p,'states[0]'),states.flat())
      gl.uniform4fv(gl.getUniformLocation(p,'lights[0]'),lights.flat())
      gl.drawArrays(gl.TRIANGLES,0,3)
      const pixels=new Uint8Array(4*8*4)
      gl.readPixels(0,0,4,8,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError())throw Error('WebGL controller capture')
      return Array.from({length:8},(_,i)=>Array.from({length:4},(_,j)=>
        Array.from(pixels.slice(16*i+4*j,16*i+4*j+4))))
    })
  },{batches,shaders})
  for(const [i,{theme,id}] of batches.entries()){
    const [coast,half,stop,left,right,brakeL,brakeR,parked]=data[i]
    for(const j of [0,2]){
      const key=theme+'/'+id+'/'+j
      const red=q=>q[j][2],amber=q=>q[j+1][3]
      console.log(key,JSON.stringify({brake:[coast,half,stop].map(red),turn:[coast,left,right].map(amber),parked:parked.slice(j,j+2)}))
      assert.ok(red(stop)>3.85*red(coast)&&red(coast)>20,key+' running stop')
      assert.ok(Math.abs(red(coast)+red(stop)-2*red(half))<=2,key+' brake ramp')
      assert.equal(red(left),red(coast));assert.equal(red(right),red(coast))
      assert.equal(red(brakeL),red(stop));assert.equal(red(brakeR),red(stop))
      assert.ok(amber(j===0?left:right)>7*amber(coast),key+' amber')
      assert.equal(amber(j===2?left:right),amber(coast))
      assert.equal(amber(brakeL),amber(left));assert.equal(amber(brakeR),amber(right))
      for(const [r,g,b,a] of parked.slice(j,j+2)){
        assert.ok(r>4&&r>g&&b===0&&a===0,key+' parked')
      }
    }
  }
  console.log({controllerCases:8*batches.length,registeredSamples:32*batches.length})
}finally{await browser.close()}
