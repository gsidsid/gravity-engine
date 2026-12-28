// Hosted Node 24. PAINT_GL=1 additionally exercises the glazing on the cut
// triangles in headless Chromium. Does not instantiate the city or client.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {root,library} from '../terrace/load.mjs'
const read=file=>readFileSync(new URL(file,root),'utf8')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const {finish}=await library('../view/slices.ts')
const {flightGlass}=await library('glazing/flightFrames.ts')
const optics=await library('glazing/flightDeck.ts')
const shader=read('light/craft.ts')
for(const key of Object.keys(optics))assert.ok(shader.includes(key),key)
const vertex=shader.split('vertexSource: String.raw'+'\x60')[1].split('\x60')[0].replace('$'+'{flightSight}',()=>optics.flightSight)
assert.equal((vertex.match(/varying vec3 flightRay/g)||[]).length,1)
assert.ok(shader.includes('$'+'{flightDeck}')&&shader.includes('flightOptics +'))
const a=read('view/airTraffic.ts')
assert.ok(a.includes('liftCraft(lane.fleet,issue,fine)')&&a.includes('craft as lit'))
// Observe the hardware ranges without modifying the model or production API.
const ranges=[]
globalThis.airwiseRange=(g,s,kind,emit)=>{
  const start=g.pos.length/3,first=g.idx.length
  emit()
  ranges.push({s,kind,start,first,end:g.pos.length/3,last:g.idx.length})
}
const entry=new URL('view/liftCraft.ts',root)
const hooks=registerHooks({load(url,context,next){
  if(url!==entry.href)return next(url,context)
  const source=read('view/liftCraft.ts').replace(/^(  )((canopyBars|saloonReturns)\(g, s, [^\n]+\))$/gm,
    (_,pad,call,name)=>pad+"globalThis.airwiseRange(g,s,'"+name+"',()=>"+call+")")
  return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(source)}
}})
const {liftCraft}=await import(entry)
hooks.deregister()
const frames=[]
const position=(data,i)=>data.slice(i*3,i*3+3)
function hardware(g,r){
  const {s,first,last,start,end}=r,seen=new Set()
  const inside=[]
  let setback=1,rise=-1,flipped=0
  for(let i=start;i<end;i++){
    const p=position(g.pos,i),x=p[0]
    const angle=Math.atan2(p[2],p[1]-s.at(x,.25)[1])/(2*Math.PI)
    const h=dot(sub(p,s.at(x,angle)),s.out(x,angle))
    assert.ok(Number.isFinite(h),'nonfinite frame')
    inside.push(h<0)
    setback=Math.min(setback,h);rise=Math.max(rise,h)
    assert.ok(Math.abs(h)<.148,'out of channel '+h+' '+p)
  }
  assert.ok(setback<-.006&&rise>.029&&inside.some(Boolean),'unseated hardware '+r.kind)
  for(let k=first;k<last;k+=3){
    const indices=g.idx.slice(k,k+3)
    assert.ok(indices.every(i=>i>=start&&i<end))
    const points=indices.map(i=>position(g.pos,i))
    const [a,b,c]=points,axis=cross(sub(b,a),sub(c,a))
    assert.ok(Math.hypot(...axis)>1.e-9,'zero area')
    const normal=position(g.norm,indices[0])
    if(dot(axis,normal)>1.e-8)flipped++
    const key=points.map(p=>p.map(v=>Math.round(v*1.e6)).join(',')).sort().join('/')
    assert.ok(!seen.has(key),'duplicate channel face '+key);seen.add(key)
  }
  assert.equal(flipped,0,'reversed frame triangles '+r.kind)
  return (last-first)/3
}
function group(g,name,role,issue,fine){
  const tag=flightGlass[name][2],mesh=g.content(),indices=[],values=[],ids=new Map()
  let count=0,previous=0
  for(let i=0;i<mesh.finish.length/2;i++){
    if(mesh.finish[i*2+1]!==tag){previous=0;continue}
    const [u,v]=mesh.uv.slice(i*2,i*2+2)
    assert.ok(u>=-3.00001&&u<=-1.99999&&v>=-1.e-5&&v<=1.00001,'UV')
    if(previous===0||previous< -2.98&&u> -2.02)count++
    previous=u
    ids.set(i,values.length/8)
    values.push(...position(g.pos,i),...position(g.norm,i),u,v)
  }
  for(let k=0;k<g.idx.length;k+=3){
    if(ids.has(g.idx[k])){
      for(let j=0;j<3;j++)indices.push(ids.get(g.idx[k+j]))
    }
  }
  assert.ok(indices.length&&indices.every(Number.isInteger)&&values.every(Number.isFinite))
  assert.equal(count,name==='lookout'?10:16,role+'/'+name+' panels')
  if(fine&&issue===0)frames.push({name,tag,values,indices})
  return indices.length/3
}
for(const [role,issue] of [['tender',0],['ferry',0],['lighter',0],['lighter',1],['lighter',2]]){
  for(const fine of [false,true]){
    ranges.length=0
    const g=finish(liftCraft(role,issue,fine))
    assert.equal(ranges.length,role==='ferry'?2:1)
    let extra=0
    for(const range of ranges) {
      if(fine)extra+=hardware(g,range)
      else assert.equal(range.last,range.first,'coarse frame')
    }
    assert.ok(extra<2250,'frame cost '+extra)
    const kinds=role==='lighter'?[role,'lookout']:role==='ferry'?[role,'saloon']:[role]
    const windows=kinds.map(name=>group(g,name,role,issue,fine))
    console.log(role,issue,fine?'near':'medium',g.idx.length/3,'triangles',extra,'hardware',windows,'glazing')
  }
}
delete globalThis.airwiseRange
assert.equal(frames.length,5)

if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  try{
    const page=await browser.newPage()
    const {response}=await library('../light/glsl.ts')
    const def=read('light/port.ts')
    const frame=def.slice(def.indexOf('void lumenFrame('),def.indexOf('\n}',def.indexOf('void lumenFrame('))+2)
    const reports=await page.evaluate(({vertex,response,frames,optics,frame})=>{
      const canvas=document.createElement('canvas'),width=224,height=144
      canvas.width=width;canvas.height=height
      const gl=canvas.getContext('webgl2',{antialias:false,alpha:true})
      const program=gl.createProgram()
      function compile(type,code) {
        const shader=gl.createShader(type)
        gl.shaderSource(shader,'#version 300 es\n'+code)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
      }
      compile(gl.VERTEX_SHADER,vertex.replaceAll('attribute ','in ').replaceAll('varying ','out ')
        .replace('void main(){','uniform vec3 checkEye; uniform int referenceRay; void main(){')
        .replace(/}\s*$/,'if(referenceRay==1)flightRay=position-checkEye;}'))
      // Use the real sight reconstruction and full transmission. Hold weather
      // fixed while comparing to analytical eye rays on every projected pane.
      const fs=[
        'precision highp float; in vec3 vNormalW,lumenP,lumenN,flightRay; in vec4 finish;',
        'uniform mat4 world;uniform float serial,size;uniform vec4 wear;const float body=7.;',frame,
        'layout(location=0) out vec4 result; vec4 glowTarget;',
        'float cloudy(vec2 q){return .42;}',
        'void lumenSurface(vec3 N,vec3 c,float rough,float metal,float sun,float ao,float kind,float frame){',
        ' result=vec4(min(vec3(1.),glowTarget.rgb+sqrt(c)*.88),1.);}',
        response,optics.flightOptics,
        'void main(){vec3 n=normalize(lumenN),N=normalize(vNormalW),at=lumenP*size;',
        'vec3 dpx=dFdx(at),dpy=dFdy(at);float px=.5*(length(dpx)+length(dpy)),kind=finish.w;',
        optics.flightDeck.replaceAll('gl_FragColor','glowTarget'),
        'result=vec4(1.,0.,1.,0.);}',
      ].join('\n')
      compile(gl.FRAGMENT_SHADER,fs)
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
      const loc=name=>gl.getUniformLocation(program,name)
      gl.uniform1f(loc('size'),1.75);gl.uniform1f(loc('serial'),5)
      gl.uniform4f(loc('wear'),.1,.45,.87,.3)
      gl.uniformMatrix4fv(loc('world'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
      const bind=(type,payload)=>{
        const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,payload,gl.STATIC_DRAW)
      }
      const unit=p=>p.map(x=>x/Math.hypot(...p))
      const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
      const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
      const output=[]
      for(const {name,tag,values,indices} of frames) {
        bind(gl.ARRAY_BUFFER,Float32Array.from(values))
        bind(gl.ELEMENT_ARRAY_BUFFER,Uint32Array.from(indices))
        for(const [attr,n,k] of [['position',3,0],['normal',3,3],['uv',2,6]]) {
          const id=gl.getAttribLocation(program,attr)
          gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,8*4,k*4)
        }
        gl.vertexAttrib2f(gl.getAttribLocation(program,'uv2'),.134,tag)
        const ferry=name==='saloon',floor=name==='lookout'
        const anchor=ferry?[.2,1.24,2.32]:floor?[7.42,-.317,1.08]:[name==='tender'?5.57:7.38,1.44,.41]
        for(const rightSide of [-1,1]){
          const offset=ferry?[1.3,1.51,9.46*rightSide]:floor?[1.3,-3.94,4.46*rightSide]:[3.62,2.54,4.9*rightSide]
          const target=anchor.map((x,i)=>i===2?x*rightSide:x)
          const eye=target.map((v,i)=>v+offset[i])
          const d=unit(offset.map(v=>-v)),x=unit(cross(d,[0,1,0])),y=cross(x,d)
          const zoom=Math.hypot(...offset)/(ferry?6.28:2.67)
          const rows=[x.map((v,k)=>zoom*v+.017*d[k]),y.map((v,k)=>zoom*v*width/height-.009*d[k]),d.map(v=>v*.98),d]
          const matrix=[0,1,2,3].flatMap(i=>rows.map((row,j)=>i===3?-dot(row,eye)-(j===2?.12:0):row[i]))
          gl.uniformMatrix4fv(loc('worldViewProjection'),false,matrix)
          const sample=origin=>{
            gl.uniform1i(loc('referenceRay'),origin?1:0)
            gl.uniform3fv(loc('checkEye'),origin??[0,0,0])
            gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
            gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
            const pixels=new Uint8Array(width*height*4)
            gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
            if(gl.getError()!==gl.NO_ERROR)throw Error('draw '+name)
            return pixels
          }
          const actual=sample(),reference=sample(eye),move=sample([eye[0]-2.6,eye[1]+.7,eye[2]])
          let n=0,diff=0,shift=0,lo=255,hi=0
          for(let k=0;k<actual.length;k+=4)if(actual[k+3]===255) {
            const v=actual[k+1]
            n++;lo=Math.min(lo,v);hi=Math.max(hi,v)
            diff+=Math.abs(v-reference[k+1]);shift+=Math.abs(v-move[k+1])
          }
          output.push({name,rightSide,n,lo,hi,diff:diff/n,shift:shift/n})
        }
      }
      return output
    },{vertex,response,frames,frame,optics:{...optics}})
    console.table(reports)
    for(const {name,n,lo,hi,diff,shift} of reports){
      assert.ok(n>150&&hi-lo>22,name+' insufficient transmission range')
      assert.ok(diff<1,name+' inverse projection error')
      assert.ok(shift>.18,name+' no movement behind glass')
    }
  }finally{await browser.close()}
}
console.log('Liftcraft apertures passed')
