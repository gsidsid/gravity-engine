// Hosted-only. Node 24 and Playwright, paired with throughcabFit.mjs. The body, apertures and through
// draw are the deployed versions. Count masked pixels against actual
// opposite panes and the complete assembled silhouette before grading.
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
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

const {chassis}=await library('mobility/workshop/identity.ts')
function mark(after,code){
  assert.equal(shader.split(after).length,2,after)
  shader=shader.replace(after,()=>after+' '+code)
}
mark('float closest=max(.012,min(ty,min(tx,tz)));','farT0=closest;')
mark('cabin=upholstery*fill+stripTint*(.014+.06*float(coach))*night;','label=rest?5.:4.;witness=t;')
mark('cabin=mix(quilt,cover,lid)*fill;','label=10.;witness=closest;')
mark('cabin=mix(cabin,wheel*fill,1.-smoothstep(-aa,aa,contour));','label=6.;witness=wT;')
mark('if(plantWindow&&share>.0)closest=t;','if(share>.0){label=8.;witness=t;}')
mark('closest=vT;','label=9.;witness=vT;')
mark('closest=pull;','label=11.;witness=pull;')
mark('transmitted=mix(transmitted,clamp(cabin,vec3(.023),vec3(.917)),reach);',
     'if(closest<farT0&&closest<witness-.00001)label=7.;')

// Label the foremost actual component without replacing its surface,
// depth test, transmission mask, lighting, derivative frame or sensor.
mark('if(pad&&D.y<-.018&&drop<.00005)continue;', 'label=pad?17.:18.; witness=t;')
mark('closest=shaft;', 'label=12.; witness=shaft;')
mark('if(rim<.0){\n                    float roll=clamp(rimShape/.017,-1.,1.);',
     'onRim=1.;')
mark('label=6.;witness=wT;', 'if(onRim>.0)label=13.;')
mark('if(workSeat){\n                vec3 n=paddingNormal;',
     'rolled=(max(abs(n.x),max(abs(n.y),abs(n.z)))<.994)?1.:.0; yokeHeld=.0;')
mark('pad=mix(pad,vec3(.342,.304,.245),ferrule);', 'yokeHeld=max(strap,ferrule);')
mark('label=rest?5.:4.;witness=t;', 'if(yokeHeld>.5)label=15.;else if(rolled>.5)label=rest?16.:14.;')
mark('float stem=plantWindow?(job==1?.132:.184):single?.106:.174;',`
  if(plantWindow){
    // Shoulder to rim and minimum room between knees and wheel housing
    // use the actual absolute metre centres inside the linked program.
    float backZ=drive.y-.087-.069+.065;
    float gap=drive.w-stem-backZ;
    float knee=drive.w-stem-.025-(drive.y+.081+.227);
    float head=sash.y-(seatTop+.056+.081);
    if(gap<.566||gap>.705||knee<.168||head<.066||head>.134)yokeBadFit=1.;
    if(abs(drive.x)+.257>sash.z-sash.w-.023)yokeBadFit=1.;
  }`)
mark('vec3 o=P-pedestal;',`
  if(plantWindow){
    float clearance=abs(drive.x-pedestal.x)-size.x-.257;
    if(clearance<.024)yokeBadFit=1.;
  }`)
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const binary=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 for(const theme of themes){
  const groups=[]
  // The backed H82 and parcel cab, Mica's job 1 alias and the
  // passenger panes must retain the exact eligibility they had.
  for(const id of [2,7,1,5,6,16,14,11,0,3,4,8,9,10,12,13,15,17]){
    const work=[2,7,1,5].includes(id)
    for(const lod of work?[0,1,2]:[2]){
      const label=[theme,id,lod].join('/')
      const w=new Works()
      fleet(w,theme,id,lod)
      registerDye(w,id)
      const gauge=chassis(id)
      const laminate=cutLights(w,id,lod)
      assert.equal(Boolean(laminate),lod===2&&(work||[0,4,10,11,12,13,14,17].includes(id)),label+' ready')
      if(!work)continue
      const {data}=finish(prepareWorks(w,false,true))
      const {position,normal,color,uv,indices}=data
      const list=new Float32Array(position.length/3*12)
      const tags=[0,0,0,0]
      const shell=[],pane=[]
      let cursor=0
      for(let i=0;i<position.length/3;i++){
        const u=uv[2*i],v=uv[2*i+1]
        const glass=v< -9.95&&v> -11.03&&Math.abs(u)>.25&&Math.abs(u)<.5
        if(glass)assert.equal(Math.floor((Math.abs(u)-.25)*32),gauge,label+' job')
        list.set(position.subarray(i*3,i*3+3),12*i)
        list.set(normal.subarray(i*3,i*3+3),12*i+3)
        list.set(color.subarray(i*4,i*4+3),12*i+6)
        list.set([u,v,+glass],12*i+9)
      }
      for(let t=0;t<indices.length;t+=3){
        const a=indices[t]
        if(list[12*a+11]===0){
          shell.push(a,indices[t+1],indices[t+2])
          continue
        }
        tags[uv[2*a]<0?(normal[3*a]>0?1:2):normal[3*a+2]>0?0:3]++
        for(let k=0;k<3;k++){
          const j=indices[t+k]
          assert.equal(list[12*j+11],1,label+' mixed tri')
          pane.push(j)
          if(!laminate)continue
          const key=(Math.abs(uv[2*j])-.25)*32,u=(key-Math.floor(key)-.0625)/.875
          const row=[...position.slice(3*j,3*j+3),...normal.slice(3*j,3*j+3),(uv[2*j]<0?-1:1)*(2+u),-uv[2*j+1]-10]
          for(const q of row){
            assert(Math.abs(laminate[cursor]-q)<.0001,label+' shifted sheet '+cursor)
            cursor++
          }
        }
      }
      assert.deepEqual(tags,[12,12,12,id===5?0:6],label+' glass faces')
      assert.equal(laminate?.length||0,cursor,label+' film faces')
      if(lod===2)groups.push({id,list:binary(list),ix:binary(Uint32Array.from([...pane,...shell])),
        n:pane.length,light:binary(laminate),code:roadDemand(roadLot(theme,gauge),19,.1)})
    }
  }
  const {rows,jpg}=await page.evaluate(run,{shader,roadFrame,groups,throughVertex,throughFragment})
  writeFileSync('yokecabFoot-'+theme+'.jpg',Buffer.from(jpg,'base64'))
  writeFileSync('yokecabFoot-'+theme+'.json',JSON.stringify(rows,null,2))
  for(const row of rows)console.log(theme,JSON.stringify(row))
  assert(rows.some(m=>m.id===2&&m.rail>=36&&m.pan>=72),'no visible suspension and cushion return together')
  assert(rows.some(m=>m.shaft>=12),'steering spindle never reaches the opening')
  for(const id of [1,2,5,7]){
    const fleet=rows.filter(m=>m.id===id)
    for(const field of ['rolled','belt','rest','griprim']){
      assert(fleet.some(m=>m[field]>=8),id+' missing visible '+field)
    }
  }
  assert(rows.some(m=>m.grip>20&&m.id===2),'no tug grab handle')
  assert(rows.some(m=>m.screen>32&&m.id===2),'no header visor')
  for(const m of rows){
    assert.equal(m.invalid,0,m.name+' out of envelope or nonfinite')
    assert.equal(m.lost,0,m.name+' projected through seat or equipment')
    assert.equal(m.leak,0,m.name+' missing opposite leaf')
    assert.equal(m.bare,0,m.name+' unpaired opening')
    assert.equal(m.contamination,0,m.name+' occluding near object')
    assert(m.solid>350&&m.pane>900,m.name+' weak sample')
    if(m.expected)assert(m.through>90&&m.actual>35,m.name+' obscured exterior')
    if(m.name==='driver')assert(m.seat>140&&m.control>22,m.name+' missing cockpit')
  }
 }
}finally{await browser.close()}

function run({shader,roadFrame,groups,throughVertex,throughFragment}){
  const W=456,H=250
  const base=document.createElement('canvas')
  base.width=W;base.height=H
  const gl=base.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,
    alpha:true,premultipliedAlpha:false,depth:true})
  if(!gl)throw Error('WebGL2')
  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.frontFace(gl.CW)
  const header=`#version 300 es
    precision highp float;precision highp int;
    #define LUMEN
    #define PORT_FACE
    #define THIN_INSTANCES
    #define MOTOR_TRACTION
    #define DIFFUSE
    #define UV1
    uniform mat3 camera;
    uniform vec3 eyeP,origin;
    uniform vec2 lens;
    uniform float demand,dark,show,transmits,stopped;
  `
  const vert=header+`
    layout(location=0)in vec3 vertex;
    layout(location=1)in vec3 normal;
    layout(location=2)in vec3 rgb;
    layout(location=3)in vec2 chart;
    layout(location=4)in float mark;
    out vec3 N,paint,site,world,offset;
    out vec2 address;
    out float badge;
    void main(){
      vec3 position=vertex;
      vec3 componentP=vertex;
      vec2 uv=chart;
      mat4 finalWorld=mat4(1.);
      finalWorld[3].xyz=origin;
      ${roadFrame}
      site=vertex;offset=componentP;world=origin+vertex;
      address=chart;badge=mark;N=normal;paint=rgb;
      vec3 local=transpose(camera)*(vertex-eyeP);
      float d=-local.z;
      gl_Position=vec4(local.xy/lens,d*1.00013-.066,d);
    }
  `
  const frag=header+`
    in vec3 N,paint,site,world,offset;
    in vec2 address;
    in float badge;
    out vec4 result;
    float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
    float siteNoise(vec2 p){return siteHash(p);}
    void main(){
      vec3 normalW=normalize(N),viewDirectionW=normalize(eyeP-site);
      vec3 lumenP=site,componentP=offset,vPositionW=world;
      vec2 vDiffuseUV=address,motorLights=vec2(stopped,demand);
      vec4 fitted=vec4(transmits>.5?319.:0.,0.,0.,0.);
      vec4 paneSun=vec4(normalize(vec3(.485,dark>.5?-.4:.67,.42)),1.52);
      float yokeHeld=.0,rolled=.0,onRim=.0,yokeBadFit=.0;
      float portTime=.71,witness=1.e9,label=1.,farT0=1.e9;
      vec3 finalSpecular=vec3(.035);
      vec4 color=vec4(.119,.135,.153,1.);
      if(show<-.5){result=vec4(1.);return;}
      if(badge<.5){
        if(show<.5)discard;
        vec3 top=vec3(.56,.78,.27);
        float n=.538+.42*dot(normalW,normalize(top));
        float rim=.096*pow(1.-abs(dot(normalW,viewDirectionW)),3.);
        float gloss=pow(max(.0,dot(normalW,normalize(top+viewDirectionW))),38.);
        vec3 trim=paint*n+.141*gloss+rim;
        result=vec4(trim*(1.-dark*.56),254./255.);
        return;
      }
      ${shader}
      vec3 linear=roadWindow.rgb;
      if(yokeBadFit>.5||roadWindow.a<-.5||any(isnan(linear))||any(isinf(linear))){
        result=vec4(1.,0.,1.,1.);return;
      }
      result=vec4(sqrt(max(vec3(.0),linear))*1.37,label/255.);
    }
  `
  const p=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,code);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(p,sh)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  gl.viewport(0,0,W,H)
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

  const buffer=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
  function vao(vertices,stride,attributes,program){
    const id=gl.createVertexArray()
    gl.bindVertexArray(id);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(buffer(vertices)),gl.STATIC_DRAW)
    let start=0
    for(const [key,size] of attributes){
      const at=typeof key==='number'?key:gl.getAttribLocation(program,key)
      if(at>=0){
        gl.enableVertexAttribArray(at)
        gl.vertexAttribPointer(at,size,gl.FLOAT,false,stride*4,start*4)
      }
      start+=size
    }
    return id
  }
  const models=new Map(groups.map(({id,list,ix,n,light,code})=>{
    const model=vao(list,12,[[0,3],[1,3],[2,3],[3,2],[4,1]],p)
    const idx=new Uint32Array(buffer(ix))
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)
    const sheet=vao(light,8,[['position',3],['normal',3],['uv',2]],coat)
    return [id,{model,sheet,n,total:idx.length,code}]
  }))
  const views=[
    ['driver',2,[-.73,1.692,5.258],[-.402,1.566,2.781],.442,0,0,1],
    ['bolster',2,[-1.071,1.799,4.71],[-.397,1.641,1.473],.193,0,0,0],
    ['collet',2,[-2.223,1.645,2.975],[-.407,1.497,2.185],.251,0,0,0],
    ['carrier',2,[-2.587,1.653,3.392],[-.397,1.342,1.748],.187,0,0,0],
    ['return',2,[-1.863,1.675,1.882],[-.39,1.668,1.492],.382,0,3,0],
    ['park-night',7,[-2.883,1.724,4.571],[-.561,1.446,2.235],.476,1,3,1],
    ['linecrew',7,[-1.72,1.685,4.4],[-.396,1.635,1.49],.265,0,0,0],
    ['linecrew-front',7,[-.783,1.775,4.781],[-.401,1.598,1.484],.244,0,0,0],
    ['sweeper',1,[-.301,1.664,3.602],[-.334,1.571,.571],.245,0,3,0],
    ['reefer',5,[-1.217,1.841,4.517],[-.394,1.695,1.676],.248,0,0,0],
  ]
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const loc=name=>gl.getUniformLocation(p,name)
  const canvas=document.createElement('canvas')

  const rows=[]
  canvas.width=3*W+8;canvas.height=views.length*(H+22)
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#151719';ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.font='14px sans-serif';ctx.fillStyle='#dfd5bc'
  const read=()=>{
    const pixels=new Uint8Array(W*H*4)
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    const err=gl.getError()
    if(err!==0)throw Error('readback '+err)
    return pixels
  }
  for(const [j,[name,id,eye,aim,angle,dark,stopped,expected]] of views.entries()){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,...up,...forward.map(v=>-v)]
    const ly=Math.tan(angle*.5),lx=ly*W/H
    const {model,sheet,n,total,code}=models.get(id)
    gl.useProgram(p)
    gl.bindVertexArray(model)
    gl.uniformMatrix3fv(loc('camera'),false,matrix)
    gl.uniform3fv(loc('eyeP'),eye)
    gl.uniform2f(loc('lens'),lx,ly)
    gl.uniform1f(loc('demand'),code)
    gl.uniform1f(loc('stopped'),stopped)
    gl.uniform1f(loc('dark'),dark)
    gl.uniform3f(loc('origin'),-20216,520,8100)
    function draw(show,on){
      gl.uniform1f(loc('show'),show)
      gl.uniform1f(loc('transmits'),on)
      gl.clearColor(.108,.148,.181,0)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      if(show===1){
        // A fixed optical chart. Only the background is drawn by the
        // fixture. Its stripes help distinguish an actual transmitted
        // ray from an attractive (but painted-on) sky approximation.
        gl.enable(gl.SCISSOR_TEST)
        for(let x=0;x<W;x+=24){
          gl.scissor(x,0,11,H)
          gl.clearColor(...(dark?[.48,.36,.26,0]:[.82,.83,.79,0]))
          gl.clear(gl.COLOR_BUFFER_BIT)
        }
        gl.disable(gl.SCISSOR_TEST)
      }
      gl.cullFace(show<0?gl.FRONT:gl.BACK)
      gl.drawElements(gl.TRIANGLES,show===1?total:n,gl.UNSIGNED_INT,0)
      return read()
    }
    const far=draw(-1,0)
    const fallback=draw(0,0)
    const near=draw(0,1)
    const before=draw(1,1)
    // Depth-test the actual throughVertex and throughFragment over the
    // uploaded truck including the opaque seat, cowl and rear machinery.
    gl.useProgram(coat)
    gl.bindVertexArray(sheet)
    const at=name=>gl.getUniformLocation(coat,name)
    const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
    const f=forward.map(v=>-v)
    gl.uniformMatrix4fv(at('view'),false,[right[0],up[0],f[0],0,right[1],up[1],f[1],0,
      right[2],up[2],f[2],0,-dot(right,eye),-dot(up,eye),-dot(f,eye),1])
    gl.uniformMatrix4fv(at('world'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    gl.uniformMatrix4fv(at('projection'),false,
      [1/lx,0,0,0,0,1/ly,0,0,0,0,-1.00013,-1,0,0,-.066,0])
    gl.uniform3fv(at('sun'),unit([.485,dark?-.4:.67,.42]))
    gl.uniform3f(at('blockField'),0,0,0)
    gl.enable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(false)
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArrays(gl.TRIANGLES,0,n)
    const after=read()
    gl.disable(gl.BLEND);gl.enable(gl.CULL_FACE);gl.depthMask(true)
    const m={name,id,expected,stopped,dark,pane:0,solid:0,through:0,actual:0,
      bare:0,leak:0,lost:0,seat:0,rolled:0,belt:0,griprim:0,rail:0,pan:0,shaft:0,rest:0,control:0,wall:0,grip:0,screen:0,invalid:0,contamination:0}
    const chart=fallback.slice()
    for(let i=0;i<near.length;i+=4){
      const a=fallback[i+3],b=near[i+3]
      if(!a)continue
      if(a===255||b===255)m.invalid++
      m.pane++
      let c
      if(!b){
        m.through++
        if(a>1)m.lost++
        if(far[i+3]===0)m.leak++
        if(!before[i+3]){
          m.actual++
          if(!after[i+3])m.bare++
        }
        c=far[i+3]===0?[255,0,112]:before[i+3]?[91,117,140]:[128,207,218]
      }else{
        m.solid++
        // Reject features hidden by external wipers or the engine case.
        if(before[i+3]===b){
          if(b===14||b===16)m.rolled++
          if(b===5||b===16)m.rest++
          if(b===15)m.belt++
          if(b===12)m.shaft++
          if(b===17)m.pan++
          if(b===18)m.rail++
          if(b===13)m.griprim++
        }
        if(b===4||b===5||(b>=14&&b<=16))m.seat++
        if(b===6||b===7||b===8||b===12||b===13)m.control++
        if(b===9)m.screen++
        if(b===10)m.wall++
        if(b===11)m.grip++
        if(before[i+3]===b&&before[i+3]!==after[i+3])m.contamination++
        c=b===17?[168,116,86]:b===18?[133,132,151]:b===16?[247,201,142]:b===14?[251,197,98]:b===15?[134,81,30]:b===13?[97,157,99]:
          b===12?[193,195,169]:b===10?[87,126,95]:b===11?[178,135,115]:b===9?[143,111,82]:
          b===4||b===5?[206,154,91]:b>=6?[159,169,135]:[53,63,70]
      }
      chart.set(c,i)
    }
    for(const [k,[pixels,label]] of [[fallback,'Fallback'],[chart,'Clear rays and first hits'],[after,'Uploaded cab + through film']].entries()){
      const patch=ctx.createImageData(W,H)
      for(let y=0;y<H;y++)patch.data.set(pixels.subarray(y*W*4,(y+1)*W*4),(H-1-y)*W*4)
      for(let i=3;i<patch.data.length;i+=4)patch.data[i]=255
      ctx.fillText(name+'  /  '+label,k*(W+4)+6,j*(H+22)+16)
      ctx.putImageData(patch,k*(W+4),j*(H+22)+22)
    }
    rows.push(m)
  }
  return {rows,jpg:canvas.toDataURL('image/jpeg',.944).split(',')[1]}
}
