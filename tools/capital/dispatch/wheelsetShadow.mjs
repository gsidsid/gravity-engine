// Hosted GL2. Old height and unloaded shadow field vs a supported through
// lane at the exact street camera. Both use the actual loaded tyre shader.
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {Works,library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {fleet,rolling,axles,spec}=await library('../urban/fleet.ts')
const {steerLock}=await library('../motorpool/chassis.ts')

const {contactFragment}=await library('mobility/motor/contactShader.ts')

const {rotateDrive}=await library('../motorpool/finish.ts')
const {axleSeat}=await library('../urban/motorways/timetable.ts')
const {place}=await library('../urban/placements.ts')
const {coupeHalf}=await library('mobility/workshop/coupePlan.ts')
const file=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const code=file('citykit/mobility/motor/contact'),vehicle=file('urban/carriageways')
const start=code.indexOf('let capacity = 0'),end=code.indexOf('  return { place, commit,',start)
assert(start>0&&end>start)
const uploads={}
const mesh={subMeshes:[{}],setVerticesData(){},setIndices(){},updateVerticesData(k,v){uploads[k]=v}}
const src=stripTypeScriptTypes('function held(){'+code.slice(start,end)+'return {place,commit}}')
const quad=Function('mesh','coupeHalf','chassis','wheels','centers',src+';return held()')(mesh,coupeHalf,spec,rolling,axles)
assert.match(vehicle,/contact\.place\(matrix, 16 \* index, gauge, p\.bend, range, id, deflection\)/)
assert.match(vehicle,/patch\.place\(matrix,k\*16,gauge,0,range,id\)/)
const mat=new Float32Array(16)

// Measured using the metadata of #337b fleet-vesper-road and #330i
// fleet-ordo-profile. Rebuild the exact same eye in car coordinates.
const shots={
  10:{w:1456,center:[865.4812603199953,431.9885,-6015.008574421347],fov:.8853715777941633,
    tangent:[.6075719279401185,.7942646614190558],
    from:[869.390743530379,432.6784586,-6017.715643184189],
    at:[865.5298660742304,432.70423999999997,-6014.945033248433]},
  4:{w:1264,center:[-10464.878707209802,827.9885,-1421.2929436024965],fov:.8664014715104863,
    tangent:[.11273935162400785,-.9936245964122459],
    from:[-10460.253327337445,829.297595,-1420.006347104228],
    at:[-10464.887726357932,828.88436,-1421.2134536347835]}
}
function camera(id){
  const {w,center,tangent:[dx,dz],from,at,fov}=shots[id]
  const local=v=>{
    const [x,y,z]=v.map((p,i)=>p-center[i])
    return [x*dz-z*dx,y,x*dx+z*dz]
  }
  return [local(from),local(at),fov,w]
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 for(const [slot,theme,id] of [[10,'badlands',0],[4,'ice',4]]){
   const w=new Works()
   fleet(w,theme,slot,2)
   const {pos,norm,tint,idx}=w.g
   const running={y:0,grade:0},load=axleSeat(running,id,41,1,false)
   const charts=new Float32Array(2*pos.length/3),tyres=[]
   place(mat,0,0,running.y,0,1,0)
   const heights=[]
   for(const v of [0,1]){
     quad.place(mat,0,id,0,25,slot,load,v)
     quad.commit()
     assert.equal(uploads.contactBed[0],v)
     heights.push(uploads.position[1])
   }
   const body=Array.from(uploads.car.slice(0,4)),steering=Array.from(uploads.stations.slice(0,4))
   for(const [first,last,joint,radius] of w.uniforms){
     if(Math.abs(radius-body[3]*.25)>1e-7||!axles[id].some(a=>Math.abs(joint+32+a)<1e-6))continue
     const hand=Math.sign(pos[3*first])
     let tread=0,sidewall=0
     for(let i=first;i<last;i++){
       charts[2*i]=radius
       charts[2*i+1]=joint
       if(pos[3*i+1]<=.00035)tread=Math.max(tread,hand*pos[3*i])
       sidewall=Math.max(sidewall,hand*pos[3*i])
     }
     assert(tread>body[2]&&sidewall>=tread)
     tyres.push({hand,tread,sidewall,z:-32-joint})
   }
   assert.equal(tyres.length,4)
   const [from,at,fov,width]=camera(slot)
   from[1]+=running.y
   at[1]+=running.y
   const h=Math.sign(from[0])
   const views=[[from,at,fov],[[2.25*h,.31,.76],[.72*h,.118,1.46],.68],[[2.11*h,.257,-2.03],[.74*h,.123,-1.51],.728]]
   const shadow=contactFragment(Math.tan(steerLock),true)
   const {jpg,samples}=await page.evaluate(run,{pos,norm,tint,idx,body,steering,views,width,tyres,rotateDrive,load,charts:Array.from(charts),
      controls:[shadow,shadow],heights,datum:running.y})
   console.log(JSON.stringify({slot,theme,heights,samples}))
   writeFileSync('wheelsetShadow-'+theme+'.jpg',Buffer.from(jpg,'base64'))
   writeFileSync('wheelsetShadow-'+theme+'.json',JSON.stringify({slot,theme,heights,samples},null,2))
   assert(samples.every(q=>q.axles.length&&q.axles.every(a=>a.after<a.before*.21)),'footprint remains suspended')
   assert(samples.every(q=>q.visible>0&&q.under[1]>0),'missing tyre field')
   assert(samples.every(q=>q.strays[1]===0),'detached dark tread beyond outer shoulder')
 }
}finally{await browser.close()}
function run({pos,norm,tint,idx,body,steering,controls,views,tyres,width,rotateDrive,load,charts,heights,datum}){
  const w=width,h=Math.round(width*9/16)
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true,antialias:true})
  if(!gl)throw Error('WebGL2 required')
  gl.disable(gl.DITHER)
  const output=document.createElement('canvas')
  const tw=860,th=484
  output.width=2*tw;output.height=views.length*th
  const ctx=output.getContext('2d')
  ctx.imageSmoothingQuality='high'
  const vhead=['#version 300 es','precision highp float;',
    'uniform vec3 eye,forward,right,up;uniform float zoom;',
    'vec4 clip(vec3 p){vec3 v=p-eye;float t=dot(forward,v);',
    'return vec4(.5625*zoom*dot(right,v),zoom*dot(up,v),1.01*t-.081,t);}'].join('\n')
  const compile=(vp,fp)=>{
    const p=gl.createProgram()
    for(const [code,type] of [[vp,gl.VERTEX_SHADER],[fp,gl.FRAGMENT_SHADER]]){
      const s=gl.createShader(type)
      gl.shaderSource(s,code)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const car=compile(vhead+'\n'+[
    '#define THIN_INSTANCES','#define UV1','#define NORMAL','#define MOTOR_TRACTION','#define MOTOR_LOAD',
    'layout(location=3) in vec2 uv;',
    'uniform vec4 motorDemand,motorPhase;uniform float motorLoad,datum;',
    'layout(location=0) in vec3 point;layout(location=1) in vec3 norm;',
    'layout(location=2) in vec4 tint;out vec3 colour,N;',
    'void main(){vec3 positionUpdated=point,normalUpdated=norm;vec2 motorLights;',
    rotateDrive,
    'gl_Position=clip(positionUpdated+vec3(0.,datum,0.));colour=tint.rgb;N=normalUpdated;}'].join('\n'),
    ['#version 300 es','precision highp float;in vec3 colour,N;out vec4 pixel;',
      'void main(){float level=.616+.536*dot(normalize(N),normalize(vec3(.52,1.,.61)));',
      'pixel=vec4(.008+colour*level,1.);}'].join('\n'))
  const under=controls.map((text,i)=>compile(vhead+[
    'out vec2 localPoint;out vec4 body,steering;out float depth,support;',
    'uniform vec4 chassis,gear;',
    'void main(){vec2 corner=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);',
    'localPoint=corner*(chassis.xy+.68);body=chassis;steering=gear;',
    'support='+i+'.;vec3 p=vec3(localPoint.x,'+heights[i].toFixed(9)+',localPoint.y);depth=length(p-eye);gl_Position=clip(p);}'].join('\n'),
    '#version 300 es\n'+text.replaceAll('varying ','in ').replace('void main(){','out vec4 pixelOut;void main(){').replace('gl_FragColor','pixelOut')))
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  for(const [id,source] of [pos,norm,tint,charts].entries()){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(source),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(id)
    gl.vertexAttribPointer(id,id===2?4:id===3?2:3,gl.FLOAT,false,0,0)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STATIC_DRAW)
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const samples=[]
  for(const [row,[eye,target,fov]] of views.entries()){
    const zoom=1/Math.tan(fov*.5)
    const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    function project(pos){
      const v=sub(pos,eye)
      const t=dot(v,forward),f=h*.5*zoom/t
      return [w*.5+dot(v,right)*f,h*.5-dot(v,up)*f]
    }
    const axles=[]
    for(const s of [-1,1])for(const z of steering.slice(0,2)){
      if(s!==Math.sign(eye[0]))continue
      const p=project([s*body[2],0,z])
      const displacement=y=>Math.hypot(...sub(project([s*body[2],y,z]),p))
      if(p[0]>=0&&p[0]<w&&p[1]>=0&&p[1]<h)
        axles.push({xy:p.map(Math.round),before:displacement(heights[0]),after:displacement(heights[1])})
    }
    function bind(p){
      gl.useProgram(p)
      for(const [k,v] of Object.entries({eye,forward,right,up}))gl.uniform3fv(gl.getUniformLocation(p,k),v)
      gl.uniform1f(gl.getUniformLocation(p,'zoom'),zoom)
    }
    const values=[]
    for(const [i,p] of under.entries()){
      gl.clearColor(.72,.75,.74,1)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.bindVertexArray(vao)
      gl.enable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      bind(car)
      gl.uniform1f(gl.getUniformLocation(car,'motorLoad'),load)
      gl.uniform1f(gl.getUniformLocation(car,'datum'),datum)
      gl.uniform4f(gl.getUniformLocation(car,'motorDemand'),body[2],0,0,0)
      gl.uniform4f(gl.getUniformLocation(car,'motorPhase'),.327,.327,0,0)
      gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0)
      const raw=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw)
      gl.bindVertexArray(null)
      bind(p)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform4fv(gl.getUniformLocation(p,'chassis'),body)
      gl.uniform4fv(gl.getUniformLocation(p,'gear'),steering)
      gl.uniform1f(gl.getUniformLocation(p,'air'),0)
      gl.depthMask(false)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      gl.depthMask(true)
      if(gl.getError()!==0)throw Error('draw error')
      const done=new Uint8Array(raw.length)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,done)
      // Compare the shadows on the same physical pavement. Only pixels
      // where the whole original camera ray escaped bodywork qualify.
      let under=0,visible=0,strays=0,near=0,mid=0,alpha=0,sample=0
      for(let k=0;k<raw.length;k+=4){
        if(raw[k]!==184||raw[k+1]!==191||done[k]===184)continue
        const px=(k/4%w+.5-w*.5)/(h*.5*zoom)
        const py=(Math.floor(k/4/w)+.5-h*.5)/(h*.5*zoom)
        const ray=d=>forward[d]+right[d]*px+up[d]*py
        const f=-eye[1]/ray(1)
        if(!(f>0))continue
        const x=eye[0]+ray(0)*f,z=eye[2]+ray(2)*f
        const tyre=tyres.find(a=>a.hand===Math.sign(eye[0])&&Math.abs(a.z-z)<.24)
        if(!tyre||tyre.hand*x<body[2]+.04||tyre.hand*x>tyre.sidewall+.2)continue
        visible++
        if(done[k]<120)under++
        if(done[k]<57&&tyre.hand*x>tyre.sidewall+.038)strays++
        if(Math.abs(tyre.z-z)<.074&&tyre.hand*x<tyre.tread+.01)near++
        if(Math.abs(tyre.z-z)<.074&&tyre.hand*x>=tyre.tread&&tyre.hand*x<tyre.sidewall+.01){
          mid++
          alpha+=Math.max(0,184-done[k])/182
        }
        if(done[k]<57&&tyre.hand*x>=tyre.sidewall)sample++
      }
      values.push({visible,under,strays,near,mid,meanShoulder:alpha/Math.max(1,mid),outerDark:sample})
      ctx.drawImage(canvas,i*tw,row*th,tw,th)
    }
    samples.push({row,axles,visible:values[1].visible,under:values.map(q=>q.under),
      strays:values.map(q=>q.strays),values})
  }
  return {jpg:output.toDataURL('image/jpeg',.97).split(',')[1],samples}
}
