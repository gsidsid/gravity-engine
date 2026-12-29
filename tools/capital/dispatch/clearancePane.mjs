// Hosted Node 24 and Playwright. The model silhouettes are read from the
// uploaded triangles, independently of the optical bearing table. Only
// the surrounding camera, uniform feeder and output target are fixtures.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {cutLights,throughVertex,throughFragment}=await library('mobility/motor/transmission.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {roadGlass,roadFrame}=await library('mobility/motor/roadGlass.ts')
const {expressPane,expressView}=await library('rail/expressGlassShader.ts')
const {intercityPane,intercityView}=await library('fabric/railGlass.ts')
const {apronPane,apronView}=await library('mobility/motor/apronGlass.ts')
const body=readFileSync(new URL('motorpool/finish.ts',root),'utf8')
const from=body.indexOf('#ifdef DIFFUSE',body.indexOf('export const finish = String.raw'))
const to=body.indexOf(String.fromCharCode(96),from)
assert(from>0&&to>from)
let shader=body.slice(from,to)
for(const [key,value] of Object.entries({roadGlass,expressPane,expressView,intercityPane,intercityView,apronPane,apronView}))
  shader=shader.replace('$'+'{'+key+'}',()=>value)
assert(!shader.includes('$'+'{'))
const record='float aperture=1.-smoothstep(-aa,aa,cut);'
assert(shader.includes(record))
shader=shader.replace(record,record+' farMask=aperture;')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const captures=[]
let checked=0
for(const theme of themes)for(const id of [0,3,4,10,11,12,13,14,15,16,17])for(const lod of [0,1,2]){
  const w=new Works()
  fleet(w,theme,id,lod)
  registerDye(w,id)
  const light=cutLights(w,id,lod),local=lod===2&&[0,4,10,11,12,13,14,17].includes(id)
  let cursor=0
  const {panel,data}=finish(prepareWorks(w,false,true))
  const {uv,indices,position,normal}=data
  const gauge=id===16?5:id===14?1:id===17||id===10||id===0?0:id===15||id===13||id===3?3:4
  const expected=id>=10?id:0
  const label=[theme,id,lod].join('/')
  const seat={id,theme,lod,gauge,code:roadDemand(roadLot(theme,gauge),16,0),left:[],right:[],front:[],back:[]}
  const isPane=i=>Math.abs(uv[2*i])>.25&&Math.abs(uv[2*i])<.5&&uv[2*i+1]< -9.95&&uv[2*i+1]> -11.95
  for(let i=0;i<position.length/3;i++){
    const tag=panel[4*i+1]
    if(isPane(i)){
      assert.equal(tag,expected,label+' unregistered pane')
      assert.equal(Math.floor((Math.abs(uv[2*i])-.25)*32),gauge,label+' changed chassis')
    }else if(tag>=9.5&&tag<=17.5)assert.fail(label+' glass label on steel')
  }
  for(let t=0;t<indices.length;t+=3){
    const a=indices[t]
    if(!isPane(a))continue
    const which=uv[a*2]<0?(position[3*a]>0?'right':'left'):(position[3*a+2]>(id===16?2.4:0)?'front':'back')
    for(let k=0;k<3;k++){
      const j=indices[t+k]
      assert(isPane(j),label+' material split')
      if(local && uv[2*j+1] > -11.03) {
        assert(light,label+' missing sheet')
        const key=(Math.abs(uv[2*j])-.25)*32,u=(key-Math.floor(key)-.0625)/.875
        const values=[...position.slice(3*j,3*j+3),...normal.slice(3*j,3*j+3),(uv[2*j]<0?-1:1)*(2+u),-uv[2*j+1]-10]
        for(const x of values){
          assert(Math.abs(light[cursor]-x)<.0001,[label,'sheet discrepancy',cursor,x,light[cursor]].join(' '))
          cursor++
        }
      }
      seat[which].push(...position.slice(3*j,3*j+3),...normal.slice(3*j,3*j+3),...uv.slice(2*j,2*j+2),panel[4*j+1])
    }
    checked++
  }
  const counts=['left','right','front','back'].map(k=>seat[k].length/27)
  assert(counts.every(n=>n>0),label+' missing optical side')
  if(lod===2)console.log(label,'pane triangles',counts)
  if(!local)assert.equal(light,undefined)
  else {
    assert.equal(light?.length||0,cursor)
    console.log('film records',id,cursor/24)
    if(cursor){
      const gaps=sideClearance(data,isPane)
      console.log('cross-cabin',label,gaps)
      assert(gaps.pass>gaps.both*.09&&gaps.pass>25,label+' cabin blocked')
      captures.push(seat)
    }
  }
}
console.log('registered real pane triangles',checked)
if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const fail=[]
  try{
    const page=await browser.newPage()
    for(const theme of themes){
      const {data,jpg}=await page.evaluate(run,{seats:captures.filter(c=>c.theme===theme),theme,roadFrame,shader,throughVertex,throughFragment,sheet:process.env.SHEET==='1'})
      writeFileSync('throughwet-'+theme+'.json',JSON.stringify(data))
      if(jpg)writeFileSync('throughwet-'+theme+'.jpg',Buffer.from(jpg,'base64'))
      for(const m of data){
        console.log(theme,JSON.stringify(m))
        if(m.holes<8||m.kept<30||m.holes>.8*m.area||m.spill||m.forward)fail.push(m)
      }
    }
    console.log('flags',fail.length,fail.slice(0,5))
    assert.equal(fail.length,0)
  }finally{await browser.close()}
}

function run({seats,theme,roadFrame,shader,throughVertex,throughFragment,sheet}){
  const canvas=document.createElement('canvas')
  const W=512,H=138
  canvas.width=W;canvas.height=H
  const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
  if(!gl)throw Error('WebGL2 unavailable')
  gl.disable(gl.DITHER)
  const header=`#version 300 es
    precision highp float; precision highp int;
    #define PORT_FACE
    #define MOTOR_TRACTION
    #define THIN_INSTANCES
    #define DIFFUSE
    #define UV1
    uniform float hand,model,gauge,code,sunDown,parked,yaw,crossfall;
    uniform int mode;
    uniform vec3 remote,look;
    mat3 rotation(){
      float c=cos(yaw),s=sin(yaw),a=sin(crossfall),b=cos(crossfall);
      return mat3(c,0.,-s, 0.,1.,0., s,0.,c)*mat3(1.,0.,0., 0.,b,-a, 0.,a,b);
    }
  `
  const vertex=header+`
    layout(location=0)in vec3 point;
    layout(location=1)in vec3 direction;
    layout(location=2)in vec2 chart;
    layout(location=3)in float row;
    out vec3 surface,normal,component,positionW;
    out vec2 address;
    out float badge;
    void main(){
      vec3 position=point;
      normal=direction;
      vec2 uv=chart;
      badge=row;
      bool endView=abs(hand)>1.5;
      float sideCenter=row==16.?1.91:-.18;
      float cy=row==16.?1.753:row==15.?1.671:1.209;
      vec2 ndc=vec2((endView?point.x+.18:point.z-sideCenter)/2.08,(point.y-cy)/.56);
      if(mode==1){
        ndc=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        position=vec3(-hand*.601-(row==16.?.178:0.),cy+.56*ndc.y,ndc.x*2.08+sideCenter);
        uv=vec2(-(.25+(gauge+.5+.35*ndc.x)/32.),-10.5+.38*ndc.y);
        normal=vec3(-hand,0.,0.);
        badge=model;
      }
      mat3 spin=rotation();
      mat4 finalWorld=mat4(spin);
      finalWorld[3].xyz=remote;
      vec3 componentP=position;
      ${roadFrame}
      component=componentP;positionW=(finalWorld*vec4(position,1.)).xyz;
      surface=position;address=uv;
      gl_Position=vec4(ndc,0.,1.);
    }
  `
  function prepare(deferred){
    const fragment=header+(deferred?'#define LUMEN\n':'')+`
      in vec3 surface,normal,component,positionW;
      in vec2 address;
      in float badge;
      out vec4 result;
      float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
      float siteNoise(vec2 p){return siteHash(p);}
      void main(){
        if(mode==0){result=vec4(1.);return;}
        mat3 spin=rotation();
        vec3 normalW=spin*normalize(normal),viewDirectionW=spin*normalize(look);
        vec3 lumenP=surface,componentP=component,vPositionW=positionW;
        vec2 vDiffuseUV=address,motorLights=vec2(parked*3.,code);
        vec4 fitted=vec4(mode==3?319.:0.,badge,0.,0.);
        vec4 ${deferred?'paneSun':'portStar'}=vec4(0.,sunDown>.5?-.4:.67,0.,1.);
        float portTime=.71,farMask=0.;
        vec3 finalSpecular=vec3(.035);
        vec4 color=vec4(.119,.135,.153,1.);
        ${shader}
        if(mode==1){result=vec4(vec3(farMask),1.);return;}
        vec3 rgb=${deferred?'sqrt(max(vec3(0.),roadWindow.rgb))':'color.rgb'};
        if(any(isnan(rgb))||any(isinf(rgb))){result=vec4(1.,0.,1.,1.);return;}
        result=vec4(rgb,1.);
      }`
    const p=gl.createProgram()
    for(const [mode,code] of [[gl.VERTEX_SHADER,deferred?vertex.replace('#define UV1','#define UV1\n#define LUMEN'):vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(mode)
      gl.shaderSource(s,code);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const shaders=[prepare(true),prepare(false)]
  const coat=gl.createProgram()
  for (const [type,src] of [[gl.VERTEX_SHADER,throughVertex],[gl.FRAGMENT_SHADER,throughFragment]]) {
    const s=gl.createShader(type)
    const preamble='#version 300 es\n'+(type===gl.VERTEX_SHADER?'#define attribute in\n#define varying out\n':'#define varying in\n#define gl_FragColor filmColour\nout highp vec4 filmColour;\n')
    gl.shaderSource(s,preamble+src)
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(coat,s)
  }
  gl.linkProgram(coat)
  if(!gl.getProgramParameter(coat,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(coat))
  gl.viewport(0,0,W,H)
  const sheetCanvas=document.createElement('canvas')
  sheetCanvas.width=W*3+56;sheetCanvas.height=8*(H*3+82)+61
  const ink=sheetCanvas.getContext('2d')
  ink.fillStyle='#191e22';ink.fillRect(0,0,sheetCanvas.width,sheetCanvas.height)
  ink.fillStyle='#f3e9de';ink.font='bold 22px sans-serif'
  ink.fillText('Cabin transmission   /   '+theme,17,30)
  ink.fillStyle='#a3c7c9';ink.font='17px sans-serif'
  for(const [i,h] of ['Opaque fallback', 'Open through opposing pane', 'Admitted light'].entries())ink.fillText(h,18+i*(W+12),61)
  const rows=[]
  const setup=values=>{
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW)
    for(const [k,size,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,1,8]]){
      gl.enableVertexAttribArray(k)
      gl.vertexAttribPointer(k,size,gl.FLOAT,false,36,offset*4)
    }
    return vao
  }
  for(const s of seats){
    const {id,gauge,code,lod}=s
    const panels=['right','left','front','back'].map(k=>({vao:setup(s[k]),n:s[k].length/9}))
    const draw=(mode,p,hand,model,look,night=0,parked=0,shift=0,turn=0)=>{
      gl.useProgram(p)
      const loc=key=>gl.getUniformLocation(p,key)
      for(const [k,v] of Object.entries({hand,model,gauge,code,sunDown:night,parked,yaw:turn*1.51,crossfall:turn*.061}))
        gl.uniform1f(loc(k),v)
      gl.uniform3fv(loc('look'),look)
      gl.uniform3f(loc('remote'),shift,-shift*.33,shift*.81)
      gl.uniform1i(loc('mode'),mode)
      gl.clearColor(.022,.03,.034,0.);gl.clear(gl.COLOR_BUFFER_BIT)
      const i=hand===1?0:hand===-1?1:hand===2?2:3
      gl.bindVertexArray(panels[i].vao)
      gl.drawArrays(gl.TRIANGLES,0,mode===1?3:panels[i].n)
      const rgba=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      if(gl.getError()!==gl.NO_ERROR)throw Error('readback')
      return rgba
    }
    const y=75+seats.indexOf(s)*(H*3+82)
    ink.fillStyle='#ecddbf';ink.fillText('Unit '+id,19,y+11)
    const sums={id,area:0,holes:0,kept:0,spill:0,forward:0,sides:[]}
    for(const [step,[hand,look]] of [[1,[1,.07,0]],[-1,[-1,.04,.28]],[2,[0,.02,1]],[-2,[-.1,.12,-1]]].entries()){
      const a=draw(2,shaders[0],hand,id,look), b=draw(3,shaders[0],hand,id,look), c=draw(3,shaders[1],hand,id,look)
      let holes=0,area=0
      const l=a.slice()
      for(let k=0;k<a.length;k+=4){
        const on=a[k+3]>0, off=b[k+3]===0
        if(on)area++
        if(on&&off)holes++
        if(!on&&!off)sums.spill++
        if(on&&!c[k+3])sums.forward++
        l.set(on?(off?[134,215,232,255]:[41,50,60,255]):[17,20,24,255],k)
      }
      sums.sides.push([area,holes])
      sums.area+=area;sums.holes+=holes;sums.kept+=area-holes
      if(step<3)for(const [col,v] of [a,b,l].entries()){
        const image=ink.createImageData(W,H)
        for(let r=0;r<H;r++)image.data.set(v.subarray(r*W*4,(r+1)*W*4),(H-r-1)*W*4)
        ink.putImageData(image,17+col*(W+12),y+19+step*(H+3))
      }
    }
    rows.push(sums)
  }
  return {data:rows,jpg:sheet?sheetCanvas.toDataURL('image/jpeg',.961).split(',')[1]:undefined}
}

// Opposing sheets can be blocked by untagged lining even when the shader
// alone transmits correctly. Project all triangles along X at a fixed
// 24 mm pitch, from the side, and look for free geometric lines of sight.
function sideClearance({position:P,indices:I},glass) {
  const w=198,h=48,lights=new Uint8Array(w*h)
  for(let j=0;j<I.length;j+=3) {
    const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3
    const ax=(P[a+2]+2.4)/.024,ay=(P[a+1]-.79)/.024
    const bx=(P[b+2]+2.4)/.024,by=(P[b+1]-.79)/.024
    const cx=(P[c+2]+2.4)/.024,cy=(P[c+1]-.79)/.024
    const minY=Math.max(0,Math.ceil(Math.min(ay,by,cy))),maxY=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
    if(maxY<minY)continue
    const minX=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),maxX=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
    const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,k=dx*ey-dy*ex
    if(Math.abs(k)<1e-7)continue
    const bit=glass(I[j])?(P[a]>0?1:2):4
    for(let y=minY;y<=maxY;y++) for(let x=minX;x<=maxX;x++){
      const u=((x-ax)*ey-(y-ay)*ex)/k,v=((y-ay)*dx-(x-ax)*dy)/k
      if(u>=0&&v>=0&&u+v<=1)lights[x+y*w]|=bit
    }
  }
  return {both:lights.filter(v=>(v&3)===3).length,pass:lights.filter(v=>v===3).length}
}
