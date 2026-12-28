// Node 24 + Playwright on the hosted runner. Run with seatplan/live.json
// and seatplan/alternate.json. No world scene, game workers or WASM.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { Works, library } from '../terrace/load.mjs'

const { windows,wall,shut,turnWindows,sightlines,reach }=await library('nightfall/windows.ts')
const { draw,width,cells,steps,tile,paint }=await library('../urban/daylight/plan.ts')
const { roofStudy }=await library('../urban/daylight/relief.ts')
const { size,album }=await library('../urban/daylight/roofs.ts')
const { address }=await library('../urban/chart.ts')
const { silhouette }=await library('../urban/horizon.ts')
const { cityDefinitions,cityApply }=await library('../urban/daylight/shading.ts')
const { siteNoise }=await library('../port/weathering.ts')
const finish=g=>{while(!g.next().done){}}
// Drain the production generator in the same 2.3ms slices used by
// daylight.update. Timings exclude waiting for frames, uploads and GPU.
function survey(g){
  let frames=0,peak=0,chunk=0,ticks=0
  const t0=performance.now()
  let now=t0,done=false
  while(!done){
    const start=now
    do{
      const before=now
      done=g.next().done
      now=performance.now()
      chunk=Math.max(chunk,now-before)
      ticks++
    }while(!done&&now-start<2.3)
    peak=Math.max(peak,now-start)
    frames++
  }
  const ms=t=>+t.toFixed(2)
  return {totalMs:ms(now-t0),calls:ticks,updates:frames,longestUpdateMs:ms(peak),longestStepMs:ms(chunk)}
}
const themes=['alpine','badlands','ice']
const selected=(process.env.THEMES??themes.join(',')).split(',')

// An opening on the south (+Z) elevation illuminates toward +Z, hence a
// receiver looks down the -Z channel. Rotate the corresponding room
// and street entrance together before putting the survey in the city.
const south={shop:[0,0,1,0],rooms:[0,0,0,0]}
assert.equal(turnWindows(south,1,0),56<<18)
assert.equal(turnWindows(south,0,1),56<<6)
assert.equal(turnWindows(south,-1,0),56<<12)
assert.equal(turnWindows(south,0,-1),56)
const paper=album(),profiles=[]
const page=new Uint8Array(cells*4),shadow=new Uint8Array(page.length),sheet=new Uint8Array(page.length)

// Put one lit shop on the left end of the south face only. The signed
// section stays on that end when a low, wide elevation is stored sideways.
for(const wide of [false,true]){
  paper.fill(0)
  const measure=windows(paper,size,()=>({slot:0}))
  const cut=wide?5:11,columns=wide?15:7
  for(let j=0;j<cut;j++)for(let i=0;i<columns;i++){
    const x=2+(wide?j:i),v=size+66+(wide?i:j)
    paper[4*(v*size+x)+3]=255
  }
  const {sections}=measure(0,wide?41:19,12,49)
  for(const q of [0,4,8,12]){
    const m=turnWindows(sections[q],1,0)
    assert((m>>18)>0 && !(m&((1<<18)-1)))
    assert.equal(turnWindows(sections[q+3],1,0),0)
  }
}
for(const path of process.argv.slice(2)){
  const city=JSON.parse(readFileSync(path)).capital
  const theme=themes[city.gate[6]]
  if(!selected.includes(theme))continue
  profiles.length=0
  paper.fill(0)
  const catalog=windows(paper,size,roofStudy)
  // Limit geometry to a few actual addresses in a settled ward. Every
  // unstudied neighbour stays opaque in this conservative lower bound.
  let best=0,chosen
  for(const ward of city.wards){
    if(ward[9]<=best)continue
    const count=Math.min(ward[9],48)
    let score=0
    for(let j=ward[8];j<ward[8]+count;j++){
      const f=address(city,j)[5]
      if(f<9||f>=16&&f<46||f>=52)score++
    }
    if(score>best){chosen=ward;best=score}
    if(best>=15)break
  }
  assert(chosen,'needs at least one settled street')
  const field=tile(steps[0],chosen[0],chosen[1])
  let seen=0,measured=0
  for(let j=chosen[8];j<chosen[8]+chosen[9]&&seen<6;j++){
    const [,,w,d,h,f,k]=address(city,j),type=4*f+k
    if(profiles[type]||f>=9&&f<16||f>=46&&f<52)continue
    silhouette(new Works(),theme,f,k,w,d,h,profiles[type]=[],paper)
    const section=catalog(type,w,d,h)
    if(turnWindows(section,1,0)!==0)measured++
    seen++
  }
  const day=()=>survey(paint(city,profiles,shadow,field))
  const litPlan=()=>survey(paint(city,profiles,page,field,undefined,{sheet,read:catalog}))
  day()
  const cold=litPlan()
  const baseline=day()
  const warm=litPlan()
  console.log('Six prototypes only, hosted generator timings',JSON.stringify({baseline,cold,warm}))
  assert(Buffer.from(page.buffer).equals(Buffer.from(shadow.buffer)),'daylight roof/underside changed')
  let views=0,walls=0,source=0,lit=0
  // Optional human review uses the brightest address with a clear
  // approach in the same survey. Supply a physical camera, never a crop.
  let lens,rank=0
  const level=k=>(page[4*k]*256+page[4*k+1])*.1-512
  const ground=k=>Math.abs(level(k)-chosen[4])<.06&&sheet[4*k]<128
  for(let i=0;i<cells;i++){
    const a=i*4
    if(sheet[a]>=128){
      walls++
      if(sheet[a+1]|sheet[a+2]|sheet[a+3])source++
      continue
    }
    // Independent receiver-to-wall march through sampled air cells.
    // Includes zeroes so a missing run cannot pass as a baffle.
    if(i%233===0)for(let lane=0;lane<4;lane++){
      const step=[1,-1,width,-width][lane]
      let expected=0
      for(let d=1;d<=reach;d++){
        const j=i+d*step,k=j*4
        if(j<0||j>=cells||(lane<2&&Math.floor(i/width)!==Math.floor(j/width)))break
        if(sheet[k]<128)continue
        const lamps=(sheet[k+1]<<16)|(sheet[k+2]<<8)|sheet[k+3]
        if((lamps>>>(lane*6))&63)expected=d
        break
      }
      assert.equal(sheet[a+lane]&31,expected,'missed or leaking ray')
    }
    if(sheet[a]|sheet[a+1]|sheet[a+2]|sheet[a+3])lit++
    for(let lane=0;lane<4;lane++){
      const length=sheet[a+lane]&31
      if(!length)continue
      assert(length<=reach)
      const delta=[1,-1,width,-width][lane]
      const j=i+delta*length,b=j*4
      assert(j>=0&&j<cells&&sheet[b]>=128)
      if(lane<2)assert.equal(Math.floor(i/width),Math.floor(j/width),'wrap across row')
      const apertures=(sheet[b+1]<<16)|(sheet[b+2]<<8)|sheet[b+3]
      assert((apertures>>>(lane*6))&63,'direction sees blind wall')
      if(length>1)assert.equal(sheet[(i+delta)*4+lane]&31,length-1,'interrupted line')
      views++
      if(length<4||length>9||!ground(i))continue
      const flux=(apertures>>>(lane*6))&63
      const score=((flux&7)+2*(flux>>3))*(1.5+(sheet[a+lane]>>5))/(2+Math.abs(6-length))
      if(score<=rank)continue
      const col=i%width,row=Math.floor(i/width)
      if(col<8||row<8||col>=width-8||row>=width-8)continue
      let clear=true
      for(let t=-2;t<=2&&clear;t++)for(let r=-2;r<=2;r++)if(!ground(i+t+width*r)){clear=false;break}
      if(!clear)continue
      const x=field.x+(col+.5-width/2)*3,z=field.z+(row+.5-width/2)*3
      const dx=lane<2?delta:0,dz=lane<2?0:delta/width
      const m=3*(length-1)
      rank=score
      lens={metric:true,name:theme+'-lightwell',from:[x+dz*5,chosen[4]+2.35,z-dx*5],
        at:[x+dx*m,chosen[4]+3.35,z+dz*m],fov:1.02}
    }
  }
  if(lens)console.log('street camera',JSON.stringify(lens))
  console.log(path,{theme,seen,measured,walls,source,lit,views,nearMs:warm.totalMs})
  assert(measured&&source&&lit&&views)
}

// Cut a small WebGL texture from the real scan converter. Each row has
// an identical address. Only the orientation or the occluder changes.
const w=64,field=tile(steps[0],0,0),maps={}
const face=alpha=>[0,0,0,alpha]
const apertures=(upper,lower)=>turnWindows({rooms:face(upper),shop:face(lower)},1,0)
for(const name of ['open','blank','wall','bridge','shop','upper','west','north','south']){
  sheet.fill(0)
  page.fill(0)
  draw(page,field,0,0,110,110,1,0,-20,0,sheet,0)
  const lamps=name==='shop'?apertures(0,.58):name==='upper'?apertures(.58,0):apertures(.58,.58)
  const [c,s]=({west:[-1,0],north:[0,1],south:[0,-1]})[name]??[1,0]
  const oriented=c===1?lamps:turnWindows({rooms:face(.58),shop:face(.58)},c,s)
  draw(page,field,24*c,-24*s,4,39,c,s,-20,49,sheet,name==='blank'?shut:wall(oriented,49))
  if(name==='wall')draw(page,field,10,0,3,42,1,0,0,54,sheet,shut)
  if(name==='bridge')draw(page,field,10,0,3,42,1,0,3,6,sheet,0)
  finish(sightlines(sheet,width))
  const data=Buffer.alloc(w*w*4*4)
  for(let j=0;j<w;j++){
    const start=4*((j+(width-w)/2)*width+(width-w)/2)
    data.set(page.subarray(start,start+4*w),j*w*4)
    data.set(sheet.subarray(start,start+4*w),3*w*w*4+j*w*4)
  }
  maps[name]=data.toString('base64')
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const context=await browser.newPage()
 const results=await context.evaluate(({code,apply,noise,maps,w})=>{
  const gl=document.createElement('canvas').getContext('webgl2',{preserveDrawingBuffer:true})
  if(!gl)throw Error('WebGL2 unavailable')
  gl.viewport(0,0,1,1)
  const survey=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,survey)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  const elevation=new Uint8Array(4*4*4)
  for(let i=0;i<16;i++)elevation.set([119,132,144,99],4*i)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,4,4,0,gl.RGBA,gl.UNSIGNED_BYTE,elevation)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  const tables={}
  for(const mode of ['reduced','skyline','full']){
    const p=gl.createProgram()
    function compile(kind,source){
      const s=gl.createShader(kind)
      gl.shaderSource(s,source);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(mode+' '+gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    compile(gl.VERTEX_SHADER,`#version 300 es
    void main(){gl_Position=vec4(gl_VertexID==2?3.:-1.,gl_VertexID==1?3.:-1.,0.,1.);}`)
    compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    precision mediump int;
    #define CITY_COVER
    ${mode==='skyline'?'#define CITY_SHAPES\n#define DIFFUSE':mode==='full'?'#define PORT_FACE\n#define DIFFUSE':''}
    uniform vec4 citySun,cityFrame,streetFloor,streetCentre,streetAcross,streetVertical,streetTowards,terminalOrigin,canopyNear,canopyMid,canopyFar,projectionA,projectionB,projectionC;
    uniform float portTime,portClimate;
    uniform vec3 vNormalW,viewDirectionW,siteP,lumenP,vPositionW,componentP;
    uniform vec2 vDiffuseUV;
    uniform vec4 fitted,mat,meta;
    vec4 lumenBase,lumenMeta;
    vec3 pack(vec3 value){return pow(max(vec3(0.),value),vec3(1./2.2));}
    vec3 unpack(vec3 value){return pow(max(vec3(0.),value),vec3(2.2));}
    ${noise}
    ${code}
    out vec4 frag;
    void main(){
      lumenBase=mat;lumenMeta=meta;frag=vec4(0.,0.,0.,1.);
      ${apply.replaceAll('gl_FragColor','frag')}
    }`)
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    gl.useProgram(p)
    const u=name=>gl.getUniformLocation(p,name)
    gl.uniform1i(u('cityRoofs'),1)
    gl.uniform4f(u('cityFrame'),1,0,0,1)
    gl.uniform4f(u('canopyNear'),0,0,1/(3*w),3)
    const t=tables[mode]={}
    const sample=(key,{map='open',sun=-.7,x=0,y=0,n=[0,1,0],v=n,rough=.72,metal=.09,body=.42,climate=0,ao=1,distant=false}={})=>{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,4*w,0,gl.RGBA,gl.UNSIGNED_BYTE,Uint8Array.from(atob(maps[map]),c=>c.charCodeAt(0)))
      gl.uniform4f(u('citySun'),.5,sun,.51,1)
      gl.uniform3f(u('siteP'),x,y,0)
      gl.uniform2f(u('vDiffuseUV'),distant?-1.245:0,distant?-34.375:0)
      gl.uniform3fv(u('vNormalW'),n)
      gl.uniform3fv(u('viewDirectionW'),v)
      gl.uniform4f(u('mat'),body,body,body,rough)
      gl.uniform4f(u('meta'),metal,1,ao,1/255)
      gl.uniform1f(u('portClimate'),climate)
      gl.drawArrays(gl.TRIANGLES,0,3)
      const v4=new Uint8Array(4)
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,v4)
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL state '+mode+' '+key)
      t[key]=[...v4.slice(0,3)]
    }
    for(const map of Object.keys(maps))sample(map,{map})
    sample('day',{sun:.8})
    sample('far',{x:-69})
    sample('above',{y:62})
    sample('back',{y:14,n:[-1,0,0]})
    sample('face',{y:14,n:[1,0,0]})
    sample('fromShop',{y:14,n:[1,0,0],map:'shop'})
    sample('reflect',{y:14,n:[1,0,0],rough:.06,metal:.89})
    sample('glancing',{y:14,n:[1,0,0],rough:.06,metal:.89,v:[.3,0,.954]})
    sample('covered',{ao:.16})
    sample('snow',{climate:1})
    sample('copper',{climate:2})
    sample('closer',{x:10})
    if(mode==='skyline'){
      sample('reducedFacade',{map:'blank',distant:true})
      sample('reducedDay',{map:'blank',distant:true,sun:.8})
    }
  }
  return tables
 },{code:cityDefinitions,apply:cityApply,noise:siteNoise,maps,w})
 for(const [mode,t] of Object.entries(results)){
  console.log(mode,JSON.stringify(t))
  const e=name=>t[name].reduce((a,b)=>a+b,0)
  for(const name of ['day','blank','wall','above','back','far'])assert.equal(e(name),0,mode+' '+name)
  for(const name of ['open','face','shop','upper','reflect','snow','copper','west','north','south'])assert(e(name)>0,mode+' '+name)
  assert(e('closer')>e('open')&&e('open')>e('covered')&&e('open')>e('bridge'))
  assert(e('face')>e('fromShop')&&e('reflect')>e('glancing'))
  const chroma=v=>Math.max(...v)-Math.min(...v)
  assert(chroma(t.open)>0 && chroma(t.snow)<=chroma(t.open),'diffuse snow response')
  if(mode==='skyline')assert(e('reducedFacade')>e('reducedDay'))
 }
 console.log('Daylight invariance, visibility, source, distance, material, snow, LOD and night controls passed')
}finally{await browser.close()}
