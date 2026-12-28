// Hosted, Node 24 + Playwright. Draw the production panes and complete
// optical finish in both paths. Optional output: coachGlass.mjs coachGlass.jpg
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {chassis,coachSlot,coachworks}=await library('mobility/workshop/identity.ts')
const {roadDemand,roadLot}=await library('mobility/trafficPaint.ts')
const {roadGlass,roadFrame}=await library('mobility/motor/roadGlass.ts')
const {finish}=await library('../motorpool/finish.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {prepareWorks}=await library('../port/prepared.ts')
assert(finish.includes(roadGlass))
assert(readFileSync(new URL('port/finish.ts',root),'utf8').includes('${roadFrame}'))
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const groups=[],complete=it=>{for(;;){const q=it.next();if(q.done)return q.value}}
let total=0,uploads=0
for(const [index,theme] of themes.entries())for(const [job,roof] of coachworks.entries())for(const lod of [0,1,2]){
  const body=job+6,id=chassis(body)
  const tag=[theme,roof,lod].join('/'),work=new Works()
  fleet(work,theme,body,lod)
  const {position,normal,uv,indices}=complete(prepareWorks(work)).data
  uploads++
  const number=Array.from({length:230},(_,k)=>k+1).find(k=>coachSlot(id,k)===body)
  assert.ok(number)
  const light=roadDemand(roadLot(theme,id),number,.5)
  const windows=[[],[],[],[]]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],v=uv[a*2+1]
    if(v<= -11.95||v>= -9.95)continue
    const slot=Math.floor((Math.abs(uv[2*a])-.25)*32)
    assert.equal(id,slot,tag+' pane identity')
    const flank=uv[2*a]<0
    const face=flank?(normal[3*a]>0?1:2):normal[3*a+2]>0?0:3
    for(let j=i;j<i+3;j++){
      const k=indices[j]
      assert.equal(Math.floor((Math.abs(uv[k*2])-.25)*32),id)
      const code=-uv[2*k+1]-10
      assert.equal(code>1.03125,id!==2,'fitted band '+tag)
      const t=id===2?code:(code-1.0625)/.875
      assert.ok(t>=-.00001&&t<=1.00001,'pane height '+tag)
      windows[face].push(...position.slice(k*3,k*3+3),...normal.slice(k*3,k*3+3),...uv.slice(k*2,k*2+2))
    }
    total++
  }
  for(const [face,list] of windows.entries()){
    if(face===3&&id!==2){assert.equal(list.length,0);continue}
    const count=id===2?(face===3?6:12):face===0?[4,8,16][lod]:
      (id===3?(face===1?5:4):2)*2*(lod+1)
    assert.equal(list.length/24,count,tag+' triangulation '+face)
    if(lod!==2)continue
    const low=[Infinity,Infinity,Infinity],high=low.map(x=>-x)
    for(let i=0;i<list.length;i+=8)for(let k=0;k<3;k++){
      low[k]=Math.min(low[k],list[i+k]);high[k]=Math.max(high[k],list[i+k])
    }
    const center=low.map((x,k)=>(x+high[k])*.5)
    const span=1.037*Math.max(high[1]-low[1],.5*(face===1||face===2?high[2]-low[2]:high[0]-low[0]))
    groups.push({name:tag+'/'+face,id,face,job,index,light,center,span,list})
  }
}
console.log({total,uploads,sets:groups.length})
// A separate diagnostic program identifies actual first hits. It keeps
// the same uniforms, masks, sight line and intersections as the final pass.
let debug=finish
function inject(needle,add){
  assert.equal(debug.split(needle).length,2,'missing diagnostic '+needle)
  debug=debug.replace(needle,()=>needle+' '+add)
}
inject('float closest=max(.012,min(ty,min(tx,tz)));','float glassEnd=closest; surfaceId=2.;')
inject('float aperture=1.-smoothstep(-aa,aa,cut);','if(aperture>.5)surfaceId=1.;')
inject('if(enclosed&&!side&&D.z<0.){','surfaceId=3.;')
inject('float cover=min(cap,min(shoulder,binWall));','if(cover<.0)surfaceId=3.;')
inject('outside=mix(outside,bankSkin*(.173+.827*roadDay),1.-smoothstep(-aa,aa,cover));','if(cover<0.)surfaceId=3.;')
inject('cabin=mix(quilt,cover,lid)*fill;','surfaceId=4.;')
inject('cabin=upholstery*fill+stripTint*(.014+.06*float(coach))*night;','surfaceId=5.;')
inject('if(single&&aa<.038){','if(closest<glassEnd&&surfaceId!=5.)surfaceId=6.;')
inject('cabin=mix(cabin,bay,share);','if(share>.5)surfaceId=top?8.:7.;')
// Check the visible far window at rays entering known solids at least
// 25 mm inside the silhouette. Keep the test independent of pixel RGB.
debug=debug.replace('vec3 cabin=vec3(.04,.054,.064);',`vec3 cabin=vec3(.04,.054,.064);
  if((job==1||job==3||job==4)&&D.z<-.06){
    float wall=job==1?.302:job==3?-1.691:-.317;
    vec2 p=P.xy+D.xy*((wall-P.z)/D.z);
    float width=job==1?.683:job==3?.807:.607;
    float bottom=job==1?1.204:job==3?1.017:.978;
    float top=job==1?1.943:job==3?2.166:1.593;
    if(abs(p.x)<width&&p.y>bottom&&p.y<top)solidTest=1.;
  }else if(job==2&&D.x>.1){
    vec2 p=P.yz+D.yz*((.730-P.x)/D.x);
    if(p.x>1.17&&p.x<1.449&&p.y>1.146&&p.y<2.306)solidTest=1.;
  }`)
assert(debug.includes('solidTest=1.'))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const report=await page.evaluate(({groups,finish,debug,roadFrame,siteNoise})=>{
    const W=364,H=W/2
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const draw=make(W,H),sheet=make((W+5)*4,(H+23)*8)
    const ctx=sheet.getContext('2d')
    ctx.fillStyle='#11181d';ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle='#c9d2d7';ctx.font='13px monospace'
    const gl=draw.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
    gl.disable(gl.DITHER)
    const program=(deferred,chart)=>{
      const p=gl.createProgram()
      function add(type,body){
        const s=gl.createShader(type)
        gl.shaderSource(s,`#version 300 es
          precision highp float;
          precision highp int;
          #define UV1
          #define DIFFUSE
          #define MOTOR_TRACTION
          #define THIN_INSTANCES
          ${deferred?'#define LUMEN':''}
          ${body}`)
        gl.compileShader(s)
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(p,s)
      }
      add(gl.VERTEX_SHADER,`
        layout(location=0) in vec3 position;
        layout(location=1) in vec3 normal;
        layout(location=2) in vec2 uv;
        uniform vec3 outwards,center,delta;
        uniform vec2 angles;
        uniform float span;
        out vec3 componentP,vPositionW,lumenP,normalW,viewRay;
        out vec2 vDiffuseUV;
        void main(){
          float c=cos(angles.x),s=sin(angles.x),u=cos(angles.y),v=sin(angles.y);
          mat3 spin=mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,u,v,0.,-v,u);
          mat4 finalWorld=mat4(spin);
          vec3 rightAxis=cross(vec3(0.,1.,0.),outwards);
          normalW=spin*normal;
          vDiffuseUV=uv;
          lumenP=componentP=position;
          vPositionW=spin*position;
          ${roadFrame}
          vec3 toCentre=position-center;
          vec2 coord=vec2(dot(toCentre,rightAxis),2.*toCentre.y)/span;
          gl_Position=vec4(coord,0.,1.);
          viewRay=spin*(delta.z*outwards+delta.x*rightAxis+vec3(0.,delta.y,0.)-toCentre);
        }`)
      add(gl.FRAGMENT_SHADER,`
        in vec3 componentP,vPositionW,lumenP,normalW,viewRay;
        in vec2 vDiffuseUV;
        uniform float sun;
        uniform vec2 motorLights;
        out vec4 result;
        ${siteNoise}
        void main(){
          vec3 viewDirectionW=normalize(viewRay);
          vec4 paneSun=vec4(0.,sun,.0,1.),portStar=paneSun;
          vec3 finalSpecular=vec3(.011);
          vec4 color=vec4(.128,.149,.163,1.);
          float portTime=1.;
          float surfaceId=0.,solidTest=0.;
          ${chart?debug:finish}
          bool bad=any(isnan(roadWindow))||any(isinf(roadWindow))||any(isnan(color))||any(isinf(color));
          vec3 d=${deferred?'sqrt(max(vec3(0.),roadWindow.rgb)*(sun<0.?pow(24.,.6):1.))':'color.rgb'};
          ${chart?'d=vec3(surfaceId/255.,solidTest,roadWindow.a);':''}
          result=vec4(d,bad?.49:1.);
        }`)
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
      return p
    }
    const active=program(true,false),forward=program(false,false),classified=program(true,true)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    for(const [i,n,start] of [[0,3,0],[1,3,3],[2,2,6]]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,start*4)
    }
    const errors=[],rows=[],coverage={}
    const orientations=[[0,0,1],[1,0,0],[-1,0,0],[0,0,-1]]
    for(const {id,index,job,face,name,center,span,list,light} of groups){
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list),gl.STREAM_DRAW)
      const key=name.split('/').slice(0,2).join('/')
      const record=coverage[key]??(coverage[key]={cases:0,enters:0,sky:0,miss:0,classes:Array(9).fill(0)})
      const selected=job%Math.max(...groups.map(g=>g.index+1))
      const row=index===selected&&(face===0||face===(id===2?2:1))?job*2+(face>0?1:0):-1
      if(row>=0)ctx.fillText(name+'   daylight / cross angle / night / forward draw',5,row*(H+23)+15)
      function frame(p,shift=0,night=false,turn=false,col=-1){
        gl.useProgram(p)
        const loc=n=>gl.getUniformLocation(p,n)
        gl.uniform3fv(loc('outwards'),orientations[face])
        gl.uniform3fv(loc('center'),center)
        gl.uniform1f(loc('span'),span)
        gl.uniform1f(loc('sun'),night?-.41:.55)
        gl.uniform2f(loc('angles'),turn?2.411:0,turn?.119:0)
        gl.uniform2f(loc('motorLights'),0,light)
        gl.uniform3f(loc('delta'),shift===0?.062:shift===1?.71:-.821,shift===0?.071:.477,1.743)
        gl.clearColor(.067,.092,.114,0.)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES,0,list.length/8)
        const pixels=new Uint8Array(W*H*4)
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError())errors.push(name+' gl')
        if(col>=0&&row>=0)ctx.drawImage(draw,col*(W+5),row*(H+23)+19)
        return pixels
      }
      const day=frame(active,0,false,false,0),move=frame(active,1,false,false,1)
      const night=frame(active,0,true,false,2),loose=frame(forward,0,false,false,3)
      const labels=frame(classified),turned=frame(classified,0,false,true)
      const more=[frame(classified,1),frame(classified,-1)]
      let pixels=0,invalid=0,parallax=0,mean=0,square=0,dark=0,drift=0,forwardPeak=0,clipped=0
      for(let i=0;i<labels.length;i+=4){
        if(labels[i+3]===0)continue
        pixels++
        const value=(day[i]+day[i+1]+day[i+2])/3
        mean+=value;square+=value*value
        dark+=(night[i]+night[i+1]+night[i+2])/3
        parallax+=Math.abs(value-(move[i]+move[i+1]+move[i+2])/3)
        forwardPeak=Math.max(forwardPeak,loose[i],loose[i+1],loose[i+2])
        clipped+=+(value>248)
        drift+=+(labels[i]!==turned[i])
        for(const p of [day,night,loose,move,turned,labels,...more])invalid+=+(p[i+3]!==255)
        for(const p of [labels,...more]){
          record.classes[p[i]]++
          if(p[i+1]>127){
            record.enters++
            if(p[i]===1)record.miss++
            if(p[i]===3)record.sky++
          }
        }
      }
      record.cases++
      mean/=pixels;dark/=pixels;parallax/=pixels
      const sigma=Math.sqrt(square/pixels-mean*mean)
      rows.push({name,pixels,day:+mean.toFixed(2),sigma:+sigma.toFixed(2),night:+dark.toFixed(2),
        parallax:+parallax.toFixed(2),drift,invalid,clipped})
      if(pixels<5600||invalid||forwardPeak<28||drift>pixels*.002)errors.push(name+' registration or samples')
      if(mean<9||mean>160||dark>160||sigma<3||clipped>.005*pixels)errors.push(name+' exposure')
      if(parallax<1.2)errors.push(name+' parallax')
    }
    for(const [name,p] of Object.entries(coverage)){
      const cab=name.endsWith('/linecrew'),single=cab||name.endsWith('/parcel')
      if(p.cases!==(cab?4:3)||p.miss)errors.push(name+' sky through bulkhead')
      if(p.enters<110||p.sky<110)errors.push(name+' no wall or plant tested')
      // Work consoles only occupy the two single-seat cabs.
      for(const k of single?[1,2,5,6,7,8]:[1,2,5])if(p.classes[k]<36)errors.push(name+' absent class '+k)
    }
    return {errors,rows,coverage,image:sheet.toDataURL('image/jpeg',.96).split(',')[1]}
  },{groups,finish,debug,roadFrame,siteNoise})
  console.table(report.rows)
  console.log(JSON.stringify(report.coverage))
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(report.image,'base64'))
  assert.deepEqual(report.errors,[])
}finally{await browser.close()}
