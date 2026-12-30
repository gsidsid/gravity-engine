// Node 24 / Playwright, hosted. Production vertex code via transform
// feedback, including the branch without the compact load stream.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {root,library,Works} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {fleetSource} from './pressureLens.mjs'
const {rotateDrive}=await library('../motorpool/finish.ts')
const {fleet,axles,rolling}=await library('../urban/fleet.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {axleSeat}=await library('../urban/motorways/timetable.ts')
const file=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const finish=file('port/finish'),batches=file('urban/carriageways')
stripTypeScriptTypes(fleetSource(batches))
assert.match(finish,/MOTOR_LOAD\s*:\s*false/)
assert.match(finish,/MOTOR_LOAD\s*:\s*mesh\.isVerticesDataPresent\(['"]motorLoad['"]\)/)
assert.match(finish,/attributes\.push\(['"]motorLoad['"]\)/)
assert.match(finish,/attribute\s+float\s+motorLoad\s*;/)
assert.match(batches,/thinInstanceSetBuffer\('motorLoad', motorLoad, 1, false\)/)
assert.match(batches,/motorLoad\[index\] = deflection/)
assert.match(batches,/motorLoad\[k\] = 0/)
const result=[]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try {
  const page=await browser.newPage()
  for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
    const groups=[],samples=[]
    for(const slot of [0,4,9,10,11,12,17])for(const lod of [0,1,2]){
      const w=new Works(),g=w.g,id=chassis(slot),[r]=rolling[id]
      fleet(w,theme,slot,lod)
      const seat={y:0,grade:0},load=axleSeat(seat,id,65,1,false)
      for(const [a,b,v,h] of w.uniforms){
        const axis=-32-v
        if(!axles[id].some(z=>Math.abs(axis-z)<1e-6)||Math.abs(4*h-r)>1e-6)continue
        const side=Math.sign(g.pos[3*a]),begin=samples.length/8
        const distinct=new Set()
        for(let i=a;i<b;i++){
          const p=g.pos.slice(i*3,i*3+3),n=g.norm.slice(i*3,i*3+3)
          const y=p[1]-r,z=p[2]-axis
          if(Math.hypot(y,z)<r-.042)continue
          // Collapse only duplicates on the same transverse generator.
          const key=y.toFixed(7)+'/'+z.toFixed(7)
          if(distinct.has(key))continue
          distinct.add(key)
          samples.push(...p,...n,h,v)
        }
        const end=samples.length/8
        assert(end>begin+8)
        groups.push({slot,lod,axis,side,r,begin,end,load,datum:seat.y})
      }
    }
    assert.equal(groups.length,84)
    const data=await page.evaluate(({groups,samples,rotateDrive})=>{
      const gl=document.createElement('canvas').getContext('webgl2')
      if(!gl)throw Error('no GL')
      const inbuf=gl.createBuffer(),out=gl.createBuffer(),tf=gl.createTransformFeedback()
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,tf)
      gl.bindBuffer(gl.ARRAY_BUFFER,inbuf)
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(samples),gl.STATIC_DRAW)
      for(const [id,size,start] of [[0,3,0],[1,3,3],[2,2,6]]){
        gl.enableVertexAttribArray(id)
        gl.vertexAttribPointer(id,size,gl.FLOAT,false,32,start*4)
      }
      const count=samples.length/8
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,out)
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,count*16,gl.DYNAMIC_READ)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,out)
      gl.enable(gl.RASTERIZER_DISCARD)
      function stage(kind,s){
        const shader=gl.createShader(kind)
        gl.shaderSource(shader,s);gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        return shader
      }
      function program(enabled){
        const vert=['#version 300 es','precision highp float;',
          '#define THIN_INSTANCES','#define UV1','#define NORMAL','#define MOTOR_TRACTION',
          enabled?'#define MOTOR_LOAD\nlayout(location=3) in float motorLoad;':'',
          'layout(location=0) in vec3 pos; layout(location=1) in vec3 n; layout(location=2) in vec2 uv;',
          'uniform vec4 motorDemand,motorPhase;out vec4 footprint;',
          'void main(){vec3 positionUpdated=pos,normalUpdated=n;vec2 motorLights;',
          rotateDrive,
          'footprint=vec4(positionUpdated,length(normalUpdated));gl_Position=vec4(0.,0.,0.,1.);}'].join('\n')
        const prog=gl.createProgram()
        gl.attachShader(prog,stage(gl.VERTEX_SHADER,vert))
        gl.attachShader(prog,stage(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float; out vec4 q; void main(){q=vec4(0.);}'))
        gl.transformFeedbackVaryings(prog,['footprint'],gl.INTERLEAVED_ATTRIBS)
        gl.linkProgram(prog)
        if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
        const turn=gl.getUniformLocation(prog,'motorPhase'),demand=gl.getUniformLocation(prog,'motorDemand')
        return (buffer,a,h,load)=>{
          gl.useProgram(prog)
          if(enabled)gl.vertexAttrib1f(3,load)
          gl.uniform4f(turn,a,-a*1.07,0,0)
          gl.uniform4f(demand,.714,h,0,0)
          gl.beginTransformFeedback(gl.POINTS)
          gl.drawArrays(gl.POINTS,0,count)
          gl.endTransformFeedback()
          gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
          const error=gl.getError()
          if(error)throw Error('GL '+error)
        }
      }
      const control=program(false),loaded=program(true)
      const a=new Float32Array(4*count),b=a.slice()
      let min=1,max=-1,longest=0,leak=0,feet=0,off=0,controls=0
      const spans=[]
      for(let i=0;i<47;i++){
        const angle=2*Math.PI*i/47,turn=i%3===0?-.06:i%3===1?.03:0
        if(i%8===0){
          control(a,angle,turn,0)
          loaded(b,angle,turn,0)
          for(let j=0;j<a.length;j++)off=Math.max(off,Math.abs(a[j]-b[j]))
          controls+=count
        }
        loaded(a,angle,turn,groups[0].load)
        for(const {slot,lod,begin,end,datum,axis,side} of groups){
          let low=1,back=1,front=-1
          for(let j=begin;j<end;j++){
            const y=a[j*4+1]+datum,z=a[j*4+2]-axis
            if(!Number.isFinite(y+z+a[j*4]+a[j*4+3]))throw Error('NaN')
            low=Math.min(low,y)
            leak=Math.max(leak,Math.abs(a[j*4+3]-1))
            if(y<.000402){front=Math.max(front,z);back=Math.min(back,z)}
          }
          if(turn===0&&lod===2)longest=Math.max(longest,front-back)
          min=Math.min(min,low)
          max=Math.max(max,low)
          if((low<.00038||low>.00042)&&spans.length<12)spans.push({slot,lod,axis,side,angle,low})
          feet++
        }
      }
      return {min,max,feet,controls,off,leak,longest,spans,vertices:count}
    },{groups,samples,rotateDrive})
    console.log(theme,JSON.stringify(data))
    result.push({theme,...data})
  }
}finally{await browser.close()}
writeFileSync('pressureGL.json',JSON.stringify(result,null,2))
for(const q of result){
  assert(q.min>.00038&&q.max<.00042&&q.off<.000001&&q.leak<.0005&&q.longest>.08&&q.longest<.181)
}
