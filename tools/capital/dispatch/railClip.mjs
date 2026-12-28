// Hosted Node 24 + Playwright. Drive the exact camera-depth path through
// transform feedback and render actual train triangles against the #128
// view and instance matrices. Optional argument is a comparative PNG.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,root,Works} from '../terrace/load.mjs'
const {carriage,doors}=await library('../dispatch/rollingStock.ts')
const {specify}=await library('letterpress/measure.ts')
const read=p=>readFileSync(new URL(p,root),'utf8')
const emit=read('light/port.ts'),plugin=read('port/finish.ts')
const gate=emit.match(/export const portDepth = String\.raw`([\s\S]*?)`/)?.[1]
assert(gate?.includes('gl_Position.z='))
assert.match(emit,/portVertex = [\s\S]*?\$\{portDepth\}/)
assert.match(plugin,/INTERCITY_TRACK: false/)
assert.match(plugin,/INTERCITY_TRACK: mesh\.parent\?\.metadata\?\.intercityTrack === true &&\s*_scene\.getEngine\(\)\.supportsUniformBuffers/)
assert.match(plugin,/this\.surfaces \? portVertex\.end : [^\n]+INTERCITY_TRACK[^\n]*\+ portDepth/)
assert.match(read('metropolis/intercity/index.ts'),/root\.metadata = \{ \.\.\.root\.metadata, intercityTrack: true \}/)
assert.match(read('port/raise.ts'),/far.parent = mesh.parent/)
assert.match(read('port/raise.ts'),/hero = uploadWorks\(high, surface, root,/)
assert.match(plugin,/worldPos.y-=fall\(worldPos.xyz\)/)
const poses=[{"theme":"spaceport","key":"cab","v":[1.2497451305389404,0.04267386719584465,0.4293597340583801,0.4293585419654846,0.000008833625543047674,2.4587059020996094,-0.04070545732975006,-0.04070534557104111,0.5949852466583252,-0.08967112004756927,-0.9022188186645508,-0.9022163152694702,6222.458984375,1433.6239013671875,-716.3012084960938,-716.1572265625],"w":[1,0,0,0,0,1,0,0,0,0,1,0,1800,-775,-160,1],"m":[0.5427619218826294,1.7344570204219885e-18,0.8398866057395935,0,-0.014721343293786049,0.9998463988304138,0.00951340887695551,0,-0.8397575616836548,-0.01752777397632599,0.5426785349845886,0,-5549.00439453125,171.39402770996094,-2411.822509765625,1],"r":1000000,"role":0,"detail":2},{"theme":"spaceport","key":"glass","v":[1.3552255630493164,-0.011782419867813587,-0.13841968774795532,-0.13841931521892548,-0.000003857894625980407,2.4312777519226074,-0.03555445373058319,-0.03555435687303543,-0.18964441120624542,-0.08424746990203857,-0.9897380471229553,-0.9897353053092957,4532.5361328125,1221.1041259765625,-3098.74951171875,-3098.59912109375],"w":[1,0,0,0,0,1,0,0,0,0,1,0,1800,-775,-160,1],"m":[0.5436241030693054,0,0.8393288254737854,0,-0.01617421768605709,0.9998143315315247,0.010475864633917809,0,-0.8391729593276978,-0.01927042007446289,0.5435231328010559,0,-5509.3701171875,172.26693725585938,-2437.5126953125,1],"r":1000000,"role":1,"detail":2},{"theme":"spaceport","key":"door","v":[1.2043269872665405,-0.0023216716945171356,-0.07095726579427719,-0.07095707207918167,0.000008543872354493942,2.1461195945739746,-0.01574810780584812,-0.01574806496500969,-0.08513830602169037,-0.032632842659950256,-0.9973577857017517,-0.997355043888092,4187.859375,1213.30859375,-2882.7138671875,-2882.56396484375],"w":[1,0,0,0,0,1,0,0,0,0,1,0,1800,-775,-160,1],"m":[-0.535152018070221,-1.734410801705262e-18,-0.8447557687759399,0,-0.016037311404943466,0.9998197555541992,0.010159622877836227,0,0.8446035385131836,0.018984554335474968,-0.5350555777549744,0,-5469.62158203125,173.1934051513672,-2463.023193359375,1],"r":1000000,"role":2,"detail":2},{"theme":"snowport","key":"cab","v":[-0.789394736289978,0.08577299118041992,0.7810922861099243,0.7810901403427124,0.0000052395630518731195,2.248687505722046,-0.04828794673085213,-0.04828781262040138,0.9902527928352356,0.06836321949958801,0.6225500702857971,0.6225483417510986,-586.4405517578125,4208.60791015625,-8493.318359375,-8493.1533203125],"w":[1,0,0,0,0,1,0,0,0,0,1,0,2800,-2498,2750,1],"m":[-0.7660362124443054,0,0.6427974700927734,0,0,1,0,0,-0.6427974700927734,0,-0.7660362124443054,0,3486.73095703125,249.33995056152344,2856.24853515625,1],"r":1000000,"role":0,"detail":2},{"theme":"snowport","key":"glass","v":[0.27069616317749023,0.02695578895509243,0.9677410125732422,0.9677383303642273,0.000011693175110849552,1.9182758331298828,-0.014368613250553608,-0.014368574135005474,1.0446414947509766,-0.007006702944636345,-0.2515479326248169,-0.251547247171402,-7605.60205078125,4246.22119140625,-4721.4892578125,-4721.33447265625],"w":[1,0,0,0,0,1,0,0,0,0,1,0,2800,-2498,2750,1],"m":[-0.7660362124443054,0,0.6427974700927734,0,0,1,0,0,-0.6427974700927734,0,-0.7660362124443054,0,3517.0966796875,249.33995056152344,2892.436279296875,1],"r":1000000,"role":1,"detail":2},{"theme":"snowport","key":"door","v":[0.20884349942207336,0.06303710490465164,0.9814291000366211,0.9814264178276062,-0.00001607251397217624,1.9578711986541748,-0.0329165980219841,-0.03291650861501694,1.0819222927093506,-0.012139098718762398,-0.18899446725845337,-0.18899394571781158,-7476.6328125,4137.31884765625,-5229.04638671875,-5228.89013671875],"w":[1,0,0,0,0,1,0,0,0,0,1,0,2800,-2498,2750,1],"m":[0.7660362124443054,0,-0.6427974700927734,0,0,1,0,0,0.6427974700927734,0,0.7660362124443054,0,3547.46240234375,249.33995056152344,2928.623779296875,1],"r":1000000,"role":2,"detail":2},{"theme":"dustport","key":"cab","v":[-0.43448495864868164,0.1398291289806366,0.9476988315582275,0.9476962089538574,-0.000006557174401677912,2.4562997817993164,-0.06043108180165291,-0.060430917888879776,1.3141891956329346,0.046241141855716705,0.31340157985687256,0.3134007155895233,-4725.716796875,-711.3734130859375,-6939.1611328125,-6939],"w":[1,0,0,0,0,1,0,0,0,0,1,0,1.1638215391407414e-10,-285,-5.819107695703707e-11,1],"m":[-0.7660444378852844,-2.1684013722906825e-19,0.6427876353263855,0,-0.0010536879999563098,0.9999986290931702,-0.0012557364534586668,0,-0.6427867412567139,-0.001639247639104724,-0.7660434246063232,0,5537.8994140625,184.96372985839844,5432.0859375,1],"r":1000000,"role":0,"detail":2},{"theme":"dustport","key":"glass","v":[0.3551277816295624,0.10197769105434418,0.9647098183631897,0.9647071957588196,0.00002379347279202193,2.430471897125244,-0.043856244534254074,-0.04385612532496452,1.3215467929840088,-0.027446892112493515,-0.25964781641960144,-0.25964710116386414,-9205.9775390625,-107.3914794921875,-3950.300048828125,-3950.147216796875],"w":[1,0,0,0,0,1,0,0,0,0,1,0,1.1638215391407414e-10,-285,-5.819107695703707e-11,1],"m":[-0.7660444378852844,1.0842007507688266e-19,0.6427876353263855,0,-0.0010483410442247987,0.9999986886978149,-0.0012493642279878259,0,-0.6427867412567139,-0.0016309291822835803,-0.7660434246063232,0,5568.2646484375,185.04100036621094,5468.27392578125,1],"r":1000000,"role":1,"detail":2},{"theme":"dustport","key":"door","v":[0.24619683623313904,0.0527707040309906,0.978801429271698,0.9787987470626831,-0.000019335459001013078,2.1456921100616455,-0.025456581264734268,-0.025456512346863747,1.1819642782211304,-0.010957233607769012,-0.2032369077205658,-0.20323635637760162,-7892.740234375,39.73761749267578,-4361.1591796875,-4361.00537109375],"w":[1,0,0,0,0,1,0,0,0,0,1,0,1.1638215391407414e-10,-285,-5.819107695703707e-11,1],"m":[0.7660444378852844,0,-0.6427876353263855,0,-0.0010419717291370034,0.9999986886978149,-0.0012417734833434224,0,0.6427867412567139,0.0016210201429203153,0.7660434246063232,0,5598.6298828125,185.11778259277344,5504.4619140625,1],"r":1000000,"role":2,"detail":2}]
const submitted=[[-0.1304931640625,-0.52197265625,6.4013671875,6.5419921875],[-0.2559814453125,-0.32470703125,6.501953125,6.6435546875],[0.0555419921875,2.57421875,7.65625,7.7978515625]]
const selected=[[0.22300000488758087,2.5334200859069824,11.331562995910645],[0.10499999672174454,2.616858720779419,11.248124122619629],[0.10499999672174454,3.857124090194702,10.007858276367188]]
const where=[[686,267],[722,240],[644,298],[490,307],[686,233],[686,304],[490,286],[490,324]]
const encode=data=>Buffer.from(new Float32Array(data).buffer).toString('base64')
const cam=[]
for(const pose of poses){
  const {theme,key,role}=pose
  const civic=theme==='snowport'?'ice':theme==='dustport'?'badlands':'alpine'
  const g=specify(new Works(),civic)
  carriage(g,civic==='ice',['cab','saloon','reverse'][role],true)
  const {idx,pos,uv}=g.g
  if(key==='door'){
    // Actual coach-door captures are from the reverse carriage. Convert
    // the separately posed door from service.ts into that local frame.
    // The two running cases shut, the stationary Frost case fully open.
    assert.equal(role,2)
    for(const hand of [-1,1]){
      const door=new Works()
      doors(door,civic==='ice',hand,true)
      const n=pos.length/3,h=door.g
      const open=civic==='ice'
      for(let i=0;i<h.pos.length;i+=3){
        pos.push(-h.pos[i]-(open?.176:0),h.pos[i+1],-h.pos[i+2]-(open?1.128*hand:0))
      }
      for(const x of h.uv)uv.push(x)
      for(const id of h.idx)idx.push(n+id)
    }
  }
  const stream=[]
  let pane=0,word=0
  for(let k=0;k<idx.length;k+=3){
    const ids=idx.slice(k,k+3),v=ids.map(i=>pos.slice(3*i,3*i+3))
    // Only the captured half of each car can cover its leading surface.
    if(key==='glass'&&v.every(p=>p[1]<3.844||p[0]<1.972))continue
    if(key==='cab'&&v.every(p=>p[2]<8.307))continue
    if(key==='door'&&v.every(p=>p[2]<3.9))continue
    const window=ids.every(i=>uv[2*i]>.96875&&uv[2*i]<.98828125&&uv[2*i+1]<-10&&uv[2*i+1]>-11)
    const cap=key==='glass'?v.every(p=>Math.abs(p[0]-2.555)<.00004&&p[1]>4.063&&p[1]<4.341):
      v.every(p=>Math.abs(p[2]-11.784)<.00004)
    pane+=Number(window);word+=Number(cap)
    for(const p of v)stream.push(...p,window?2:cap?3:1)
  }
  if(key!=='door')assert(word>0)
  if(key!=='glass')assert(pane>0)
  cam.push({...pose,stream:encode(stream)})
}
// Recover the effective A,B perspective rows in the captured combined
// matrix. No near or far constant is shared between camera configurations.
const parts=m=>{
  const A=(m[2]*m[3]+m[6]*m[7]+m[10]*m[11])/(m[3]**2+m[7]**2+m[11]**2)
  return [A,m[14]-A*m[15]]
}
const [a,b]=parts(poses[3].v)
const recorded=Math.max(...submitted.map(([, ,z,w])=>Math.abs(b*w/(z-a*w)-w)))
assert(recorded>.03)
console.log('Recorded witness, max eye-depth error (m)',recorded)
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
const page=await browser.newPage()
const results=await page.evaluate(({gate,cam,selected,where})=>{
  const fail=(ok,label)=>{if(!ok)throw Error(label)}
  const W=1152,H=648
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const gl=canvas.getContext('webgl2',{antialias:false,depth:true,preserveDrawingBuffer:true})
  fail(gl,'WebGL2 unavailable')
  gl.disable(gl.DITHER)
  const view=document.createElement('canvas')
  view.width=3*424;view.height=6*215
  const ctx=view.getContext('2d')
  ctx.fillStyle='#12161b';ctx.fillRect(0,0,view.width,view.height)
  ctx.fillStyle='#ccd2d6';ctx.font='13px monospace'
  const vertex=`
    precision highp float;precision highp int;
    layout(location=0) in vec4 point;
    layout(location=1) in float clipW;
    uniform mat4 world,instance,viewProjection,projection;
    uniform vec4 motorDemand;
    uniform float curvature;
    out vec4 raw,corrected;
    flat out float kind;
    void main(){
      vec4 worldPos=world*instance*vec4(point.xyz,1.);
      worldPos.y-=dot(worldPos.xz,worldPos.xz)*curvature;
      gl_Position=viewProjection*worldPos;
      #ifdef REFERENCE
        gl_Position=vec4(point.xyz,clipW);
      #endif
      raw=gl_Position;
      ${gate}
      corrected=gl_Position;
      kind=point.w;
    }`
  const frag=`precision highp float;flat in float kind;out vec4 result;
  void main(){result=vec4(kind/255.,kind==2.?.594:kind==3.?1.:.094,kind==2.?.816:kind==3.?.896:.154,1.);}`
  const modes=new Map()
  const get=(name,flags)=>{
    if(modes.has(name))return modes.get(name)
    const p=gl.createProgram()
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
      const s=gl.createShader(type)
      gl.shaderSource(s,'#version 300 es\n'+flags.map(f=>'#define '+f+'\n').join('')+source)
      gl.compileShader(s)
      fail(gl.getShaderParameter(s,gl.COMPILE_STATUS),name+' '+gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.transformFeedbackVaryings(p,['raw','corrected'],gl.INTERLEAVED_ATTRIBS)
    gl.linkProgram(p)
    fail(gl.getProgramParameter(p,gl.LINK_STATUS),name+' '+gl.getProgramInfoLog(p))
    modes.set(name,p)
    return p
  }
  const array=gl.createBuffer(),tf=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,array)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0)
  const setup=(p,pose,matrix,motor=1)=>{
    gl.useProgram(p)
    const u=k=>gl.getUniformLocation(p,k)
    for(const [name,v] of [['world',pose.w],['instance',pose.m],['viewProjection',pose.v],['projection',matrix]])
      gl.uniformMatrix4fv(u(name),false,v)
    gl.uniform1f(u('curvature'),.5/pose.r)
    gl.uniform4f(u('motorDemand'),0,0,0,motor)
  }
  const project=(m,hand=-1)=>{
    const A=(m[2]*m[3]+m[6]*m[7]+m[10]*m[11])/(m[3]**2+m[7]**2+m[11]**2)
    return new Float32Array([1,0,0,0,0,1,0,0,.001,-.002,A*hand,hand,0,0,m[14]-A*m[15],0])
  }
  const measure=(p,pose,m,pts,patch,motor=1)=>{
    setup(p,pose,m,motor)
    gl.bufferData(gl.ARRAY_BUFFER,pts,gl.STREAM_DRAW)
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,tf)
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,pts.byteLength*2,gl.DYNAMIC_READ)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,tf)
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS,0,pts.length/4)
    gl.endTransformFeedback()
    gl.disable(gl.RASTERIZER_DISCARD)
    const values=new Float32Array(2*pts.length)
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,values)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
    fail(gl.getError()===0,'capture readback')
    let old=0,now=0,relative=0,n=0
    const A=m[10]*m[11],B=m[14]
    for(let i=0;i<values.length;i+=8){
      for(const k of patch?[0,1,3]:[0,1,2,3])fail(values[i+k]===values[i+4+k],'unexpected clip channel '+k)
      const w=values[i+3],z=values[i+2],v=values[i+6]
      fail(Number.isFinite(w+z+v),'nonfinite clip')
      if(!patch||w<.31)continue
      n++
      const residual=Math.abs(v-(A*w+B))
      fail(residual<=Math.max(1,w)*1.5e-7,'depth residual '+[residual,z,v,w,A,B])
      old=Math.max(old,Math.abs(B*w/(z-A*w)-w))
      now=Math.max(now,Math.abs(B*w/(v-A*w)-w))
      relative=Math.max(relative,residual/Math.max(w,1))
    }
    return {old,now,relative,n}
  }
  const plain=get('untagged',['WEBGL2','THIN_INSTANCES'])
  const regular=get('deferred',['WEBGL2','THIN_INSTANCES','INTERCITY_TRACK','LUMEN'])
  const oracle=get('double reference',['REFERENCE'])
  const labels=['prior','fixed','double precision']
  const trials=[],summary=[],pixels=[]
  const markers=new Float32Array(selected.flatMap(p=>[...p,2]))
  const frost=cam[3]
  for(const [name,flags,patch,hand,mod,motor] of [
    ['moving rear',['INTERCITY_TRACK','THIN_INSTANCES'],true,-1],
    ['forward',['INTERCITY_TRACK'],true,-1],
    ['left handed',['INTERCITY_TRACK'],true,1],
    ['reverse depth',['INTERCITY_TRACK'],true,-1,'reverse'],
    ['shifted lens',['INTERCITY_TRACK'],true,-1,'jitter'],
    ['perspective actor',['INTERCITY_TRACK','MOTOR_TRACTION'],true,-1],
    ['driven negative',['MOTOR_TRACTION'],true,-1,'',-1],
    ['ordinary vehicle',['MOTOR_TRACTION'],false,-1,'',1],
    ['urban',['CITY_COVER','LUMEN'],true,-1],
    ['other stock',[],false,-1],
    ['log depth',['INTERCITY_TRACK','LOGARITHMICDEPTH'],false,-1],
    ['multiview',['INTERCITY_TRACK','MULTIVIEW'],false,-1],
    ['shadow',['INTERCITY_TRACK','SM_NORMALBIAS 0'],false,-1],
    ['oblique',['INTERCITY_TRACK'],false,-1,'oblique'],
    ['orthographic',['INTERCITY_TRACK'],false,-1,'ortho'],
    ['skew W',['INTERCITY_TRACK'],false,-1,'skew'],
    ['webgl1',['INTERCITY_TRACK'],false,-1,'unsupported'],
  ]){
    const m=project(frost.v,hand),pose={...frost,v:frost.v.slice()}
    if(mod==='reverse'){
      m[10]*=-1;m[14]*=-1
      for(const k of [2,6,10,14])pose.v[k]*=-1
    }
    if(mod==='jitter'){m[8]=.003563;m[9]=-.00121}
    if(mod==='oblique')m[2]=.0171
    if(mod==='ortho'){m[11]=0;m[15]=1}
    if(mod==='skew')m[3]=.06
    const r=measure(get(name,mod==='unsupported'?flags:['WEBGL2',...flags]),pose,m,markers,patch,motor)
    if(patch)fail(r.n===3&&r.now<.00013,name+' depth '+JSON.stringify(r))
    trials.push({name,patch,...r})
  }
  for(const distance of [1.51,93,517,4211]){
    const m=project(frost.v),pose={...frost,v:frost.v.slice()}
    pose.v[15]+=distance-6.54
    pose.v[14]+=(distance-6.54)*m[10]*m[11]
    const detail=measure(regular,pose,m,markers,true)
    fail(detail.n===3&&detail.relative<1.5e-7,'range '+distance)
    trials.push({name:'range '+distance,patch:true,...detail})
  }
  const mul=(m,x,y,z)=>[0,1,2,3].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12])
  function oraclePoints(pose,data,m){
    // Keep W until clipping. A long rail car seen from the side can
    // span both sides of the eye plane on the same skin triangle.
    const result=new Float32Array(5*data.length/4)
    for(let j=0;j<data.length;j+=4){
      const place=mul(pose.m,...data.subarray(j,j+3))
      const q=mul(pose.w,...place)
      q[1]-=(q[0]*q[0]+q[2]*q[2])*.5/pose.r
      const [x,y,,w]=mul(pose.v,...q)
      result.set([x,y,m[10]*m[11]*w+m[14],data[j+3],w],5*j/4)
    }
    return result
  }
  const draw=(p,pose,m,data)=>{
    setup(p,pose,m)
    const size=p===oracle?5:4
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW)
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,4*size,0)
    if(size===5){
      gl.enableVertexAttribArray(1)
      gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16)
    }
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.clearColor(0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLES,0,data.length/size)
    if(size===5){
      gl.disableVertexAttribArray(1)
      gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0)
    }
    const b=new Uint8Array(W*H*4)
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,b)
    fail(gl.getError()===0,'mask readback')
    return b
  }
  const at=(buf,x,y)=>buf[(x+(H-1-y)*W)*4]
  let row=0
  for(const pose of cam){
    const m=project(pose.v)
    const input=new Float32Array(Uint8Array.from(atob(pose.stream),c=>c.charCodeAt(0)).buffer)
    const proj=measure(regular,pose,m,input,true)
    const sets=[plain,regular,oracle].map((prog,col)=>{
      const buf=draw(prog,pose,m,col===2?oraclePoints(pose,input,m):input)
      if(pose.key!=='door'){
        const x=8+col*424,y=17+row*215
        ctx.fillText(pose.theme+' / '+pose.key+' / '+labels[col],x,y-4)
        const region=pose.key==='cab'?[290,152,556,267]:[190,0,760,360]
        ctx.drawImage(canvas,...region,x,y,404,194)
      }
      return buf
    })
    if(pose.key!=='door')row++
    if(pose===frost){
      for(const [x,y] of where){
        const atPixel=sets.map(buf=>at(buf,x,y))
        pixels.push([x,y,...atPixel])
        fail(atPixel[1]===2&&atPixel[2]===2,'wedge '+[x,y,atPixel])
      }
    }
    const marks={2:0,3:0}
    let prior=0,current=0
    for(let j=W*4+4;j<sets[2].length-4*W-4;j+=4){
      const code=sets[2][j]
      if(code<2||[4,-4,4*W,-4*W].some(u=>sets[2][j+u]!==code))continue
      marks[code]++
      if(sets[0][j]!==code)prior++
      if(sets[1][j]!==code)current++
    }
    summary.push({theme:pose.theme,frame:pose.key,prior,current,glass:marks[2],glyphs:marks[3],...proj})
  }
  return {trials,summary,pixels,png:view.toDataURL('image/png').split(',')[1]}
},{gate,cam,selected,where})
console.table(results.trials)
console.table(results.summary)
console.table(results.pixels)
if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(results.png,'base64'))
for(const x of results.summary){
  assert(x.n>30&&x.relative<1.5e-7)
  if(x.frame==='cab'||x.frame==='door')assert(x.glass>3000)
  if(x.frame==='glass')assert(x.glyphs>40)
  assert(x.current<=Math.max(4,.0007*(x.glass+x.glyphs)),'residual occultation '+JSON.stringify(x))
}
assert.equal(results.pixels.length,8)
console.log('9 captured poses, radius and projection controls, x/y/w invariant, all Frost through-glass probes visible')
}finally{await browser.close()}
