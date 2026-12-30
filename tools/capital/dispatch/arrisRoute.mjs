// Hosted GL and profile checks for off-camera reflection on occupied city streets.
import { library } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { readFileSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { StreetFaces,streetFacing,reflectionSurvey }=await library('roadlights/streetscape.ts')
const { streetOutlook }=await library('tenants/returnsOutlook.ts')
const { streetPlan }=await library('projectors/plan.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')), city=streetPlan(raw.capital??raw)
const theme=['alpine','badlands','ice'][city.gate[6]]
const survey=streetOutlook(city)
const sheet=new StreetFaces()
const {RailSurvey}=await library('roadlights/railSurvey.ts')
const rails=new RailSurvey(city)
const car=[
  [9842.6674379,553.014,7697.1969828],
  [8635.2633087,360.014,6454.1953415],
  [-10450.0128613,828.014,-1585.6638562]
][city.gate[6]]
const {mastSchedule}=await library('roadlights/survey.ts')
const [a0,h0,b0]=car
rails.update({x:a0,y:h0+1.35,z:b0})
const oldRows=rails.count
// Choose the nearest current full-crossing A1 seat on a clear bay.
// Use the running survey, not formerly-valid points in retired wards.
let station,rank=Infinity
for(const line of mastSchedule(city).values())for(const section of line)for(const seat of section){
 if(seat.low||seat.repair||seat.stretch<.985)continue
 const r=(a0-seat.x)**2+(b0-seat.z)**2+(h0-seat.y)**2
 if(r<rank){rank=r;station=seat}
}
assert(station)
const {x:x0,z:z0,c,s,stretch}=station
const X=x0+2.42*s*stretch,Z=z0+2.42*c*stretch,Y=station.y+.014
rails.update({x:X,y:Y+1.35,z:Z})
assert(rails.count>0)
let tracked=false
for(let p=0;p<rails.count*12;p+=12){
 const q=rails.rows,dx=q[p+4]-q[p],dz=q[p+6]-q[p+2],d=Math.hypot(dx,dz)
 if(q[p+9]<0)continue
 const t=q[p+9]/d
 if(Math.hypot(q[p]+dx*t-x0,q[p+2]+dz*t-z0,q[p+1]-station.y)<.014)tracked=true
}
assert(tracked,'mast is absent in actual lane survey')
console.log('reference chords',oldRows,'nearest full mast',station,'updated vehicle',X,Y,Z,'rows',rails.count)
const specimen={x:X,y:Y+.686,z:Z,n:0,field:Array(112).fill(0),run:rails.count,rails:Array.from(rails.rows)}
const sights={
 alpine:[[-3472,361.65,2583],[-3594.76,337.65,940.8],[-4631.36,361.72,-382.15]],
 ice:[[-1603.04,481.65,-3859.35],[-3699.38,361.65,2319.93]],
 badlands:[[8190.17578,361.32686,6690.95117],[8273.97833,361.53861,6634.9815],[8940.1768,361.09,6282.7951]]
}
const directions=Array.from({length:240},(_,j)=>{const t=j*Math.PI/24;return [Math.cos(t),.064+.16*Math.floor(j/48),Math.sin(t)]})
const sites=sights[theme].map(([x,y,z])=>{
 sheet.update({x,y,z},survey.nearby)
 assert(sheet.count<=14)
 return {x,y,z,n:sheet.count,field:Array.from(sheet.rows)}
})
assert(sites.some(q=>q.n>0))
const fixtures=[]
for(let a of [0,.64,Math.PI/2,-1.236]){
 const c=Math.cos(a),s=Math.sin(a),x=-4651.22,z=1593,y=360
 const m=new StreetFaces()
 const walls=[[x+18*s,z+18*c,7,4,355,24,c,s],[x,z,4,5,302,90,c,s]]
 for(let j=0;j<24;j++)walls.push([x+96*c+j*s,z-96*s+j*c,4,5,361,8,c,s])
 m.update({x,y,z},()=>walls.reverse())
 assert.equal(m.count,14)
 assert.equal(m.rows[6],302)
 const current=Array.from(m.rows)
 m.update({x:x+.1,y,z},()=>{throw Error('repacked from a sub-metre eye change')})
 assert.deepEqual(current,Array.from(m.rows))
 m.update({x,y,z})
 assert.equal(m.count,0)
 fixtures.push({x,y,z,c,s,n:14,field:current})
}
// garden31 for a byte-for-byte control on all non-wall rays.
const previous=String.raw`
uniform vec3 blockField; // count, curvature, oxidation
uniform vec4 blockRow[28];
float windowInterval(float p,float width,float blur){
  return 1.-smoothstep(max(.0,width-blur),width+blur,abs(fract(p)-.5));
}
vec4 reflectedWall(vec3 survey,vec3 ray,float rough,float limit,out vec3 normal,out float nearest){
  normal=vec3(0.);
  nearest=min(123.,limit+.65);
  if(blockField.x<.5)return vec4(0.);
  vec4 wall=vec4(0.);
  for(int j=0;j<14;j++){
    if(float(j)>=blockField.x)break;
    vec4 axis=blockRow[j*2],box=blockRow[j*2+1];
    vec2 dx=vec2(axis.z,-axis.w),dz=axis.wz;
    vec2 offset=survey.xz-axis.xy;
    vec3 local=vec3(dot(offset,dx),survey.y,dot(offset,dz));
    vec3 along=vec3(dot(ray.xz,dx),ray.y,dot(ray.xz,dz));
    vec3 inv=mix(vec3(-1.),vec3(1.),step(vec3(0.),along))/max(abs(along),vec3(.00001));
    vec3 l=(vec3(-box.x,box.z,-box.y)-local)*inv;
    vec3 h=(vec3(box.x,box.w,box.y)-local)*inv;
    vec3 lo=min(l,h),hi=max(l,h);
    float t=max(lo.x,max(lo.z,lo.y)),exitM=min(hi.x,min(hi.y,hi.z));
    if(t<.32||t>=nearest||exitM<t||t==lo.y)continue;
    // Do not reflect a tower underneath the road through its deck.
    vec3 q=local+along*t;
    if(q.y<survey.y-3.6)continue;
    bool side=lo.x>lo.z;
    vec2 outward=side?-dx*sign(along.x):-dz*sign(along.z);
    normal=vec3(outward.x,0.,outward.y);
    nearest=t;
    wall=vec4(side?q.z:q.x,q.y-box.z,side?box.y:box.x,box.w-box.z);
  }
  if(wall.w==0.)return vec4(0.);
  // Four metres per floor with a continuous spandrel and recessed
  // louvres. At distance preserve the average window area instead of
  // aliasing a train of bright strips across a moving door.
  float footprint=.025+.47*rough*rough*nearest;
  float pitch=wall.w/max(1.,floor(wall.w*.245+.5));
  vec2 bay=vec2((wall.x+wall.z)/3.26,wall.y/pitch);
  float variety=fract(dot(wall.zw,vec2(.1307,.053)));
  float a=windowInterval(bay.x,.419,footprint*.24);
  float b=windowInterval(bay.y-.047,.25+.085*variety,footprint/pitch);
  float glass=mix(a*b,.42+.13*variety,smoothstep(.42,1.98,footprint));
  float lit=fract(dot(floor(bay),vec2(.31137,.6951))+variety);
  float pane=mix(smoothstep(.527,.77,lit),.36,smoothstep(.32,1.31,footprint));
  float fade=(1.-smoothstep(88.,123.,nearest))*smoothstep(.012,.18,-dot(normal,ray));
  return vec4(glass,pane,variety,fade);
}
`
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const trace=({sites,fixtures,directions,code,specimen})=>{
  const e=document.createElement('canvas')
  e.width=48;e.height=5
  const g=e.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
  const p=g.createProgram()
  const v='void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}'
  const f=`
  const float skyGain=2.9,skyMips=4.;
  const vec3 sunward=vec3(.1,.622,.776),sunLight=vec3(3.,2.915,2.7);
  vec3 skyward(vec3 axis,float res){return vec3(.179,.218,.293)*(.83+.17*axis.y);}
  uniform vec4 urbanNight;
  `+code+`
  uniform vec3 start,checkRay;
  uniform float stopAt;
  out vec4 pixel;
  void main(){
    float a=floor(gl_FragCoord.x)*3.14159265/24.;
    vec3 dir=length(checkRay)>.1?checkRay:vec3(cos(a),.064+.16*floor(gl_FragCoord.y),sin(a));
    vec3 q=start-vec3(0.,dot(start.xz,start.xz)*blockField.y,0.);
    pixel=streetElevation(q,normalize(dir),.151,stopAt);
  }`
  for(const [mode,s]of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
    let m=g.createShader(mode);g.shaderSource(m,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(m)
    if(!g.getShaderParameter(m,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(m))
    g.attachShader(p,m)
  }
  g.linkProgram(p)
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  g.useProgram(p);g.disable(g.DITHER)
  const at=n=>g.getUniformLocation(p,n)
  function sample({x,y,z,n,field,run=0,rails=Array(96).fill(0)},limits=160,ray=[0,0,0],light=0){
    g.uniform3f(at('start'),x,y,z)
    g.uniform3fv(at('checkRay'),ray)
    g.uniformMatrix4fv(at('blockFrame'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    g.uniform3f(at('blockField'),n,.5/530000,.82)
    g.uniform4fv(at('blockRow'),field)
    g.uniform4f(at('urbanNight'),light,0,0,0)
    g.uniform1f(at('railCount'),run)
    g.uniform4fv(at('railRow[0]'),rails)
    g.uniform1f(at('stopAt'),limits)
    g.drawArrays(g.TRIANGLES,0,3)
    const d=new Uint8Array(4*48*5)
    g.readPixels(0,0,48,5,g.RGBA,g.UNSIGNED_BYTE,d)
    if(g.getError()!==0)throw Error('GL error')
    return d
  }
  for(let m of fixtures){
    const {c,s}=m
    for(const [l,r,a]of [[16,[s,0,c],255],[12,[s,0,c],0],[79,[-s,0,-c],0],[82,[s,2,c],0],[19,[s,-.44,c],0]]){
      let d=sample(m,l,r);if(d[3]!==a)throw Error('azimuth '+JSON.stringify([m.c,m.s,l,r,d.slice(0,4),a]))
    }
    if(sample({...m,n:0},38,[s,0,c])[3])throw Error('stale rows')
  }
  const dummy={x:18,y:.63,z:2.42,run:1,n:0,field:Array(112).fill(0),rails:[0,0,0,12.38,36,0,0,0,0,18,0,1,...Array(84).fill(0)]}
  const ray=(opts={},dir=[0,0,-1],stop=160,night=0)=>Array.from(sample({...dummy,...opts},stop,dir,night).slice(0,4))
  const opening={rails:dummy.rails.slice()};opening.rails[8]=1
  const low={rails:dummy.rails.slice()};low.rails[11]=-1
  const moving=Array.from(sample(specimen))
  let wide=0,tones=new Set()
  for(let j=0;j<moving.length;j+=4)if(moving[j+3]>0){
    wide++;tones.add(moving[j]*65536+moving[j+1]*256+moving[j+2])
  }
  const frames={
    median:ray(),short:ray({},[0,0,-1],1.46),rail:ray({z:10},[0,0,1]),open:ray({...opening,z:10},[0,0,1]),
    between:ray({x:17,z:10,y:1.06},[0,0,1]),above:ray({x:17,z:10,y:1.267},[0,0,1]),under:ray({y:-1.2}),
    stale:ray({run:0}),exit:ray({x:36.8}),post:ray({y:1.832}),
// A 9.2m-high target must be seen *from* a car. A camera at that height
    // lies above deckImage's 4.65m receiver ceiling. The line passes in
    // front of a low crosshead at x=14.71, then reaches the y=9.2m post.
    high:ray({x:8,y:1.6},[10,7.6,-2.201]),pass:ray({...low,x:8,y:1.6},[10,7.6,-2.201]),
    aboveDeck:ray({y:9.2}),highLow:ray({...low,y:9.2}),
    actual:ray(specimen,[0,1,0]),power:ray(specimen,[0,1,0],160,1),
    sky:ray({x:12},[0,1,0]),off:ray({},[0,1,0]),on:ray({},[0,1,0],160,1),
    golden:ray({z:.68},[0,-1,0]),white:ray({z:4.3},[0,-1,0]),grey:ray({z:4.3,x:11},[0,-1,0]),
    below:ray({z:9.94},[0,-1,0]),other:ray({z:-2.42},[0,0,1])
  }
  return {frames,wide,tones:tones.size,checks:sites.map(m=>{
    let day=sample(m),night=sample(m,160,[0,0,0],1)
    const gains=directions.map((_,i)=>day[4*i+3])
    const hits=gains.filter(x=>x>10).length
    let energy=0,detail=new Set()
    for(let i=0;i<day.length;i+=4){
      if(day[i+3]<10)continue
      energy+=night[i]-day[i]
      detail.add(day[i]+256*day[i+2])
    }
    return {x:m.x,z:m.z,faces:m.n,hits,tones:detail.size,light:energy,gains}
  })}
 }
 const sample=code=>page.evaluate(trace,{code,sites,directions,fixtures,specimen})
 assert(streetFacing.includes(reflectionSurvey))
 const rows=await sample(streetFacing)
 // Before comparing lobe transmission, visit the old six-argument
 // survey and the present one independently. A hit is geometric. A
 // narrow edge is allowed to return less light, not gain a new hit.
 const baseCode=streetFacing.replace('data.w*authority*','data.w*')
 const geometry=await sample(baseCode)
 const baseline=await sample(baseCode.replace(reflectionSurvey,previous)
   .replace('reflectedWall(survey,dir,rough,limit,normal,nearest,authority,corner);',
            'reflectedWall(survey,dir,rough,limit,normal,nearest);'))
 assert.deepEqual(rows.frames,baseline.frames,'unexpected change to road projection')
 assert.equal(rows.wide,baseline.wide)
 assert.equal(rows.tones,baseline.tones)
 assert.deepEqual(geometry.checks.map(m=>m.hits),baseline.checks.map(m=>m.hits),'facade visibility drift')
 let edgeRays=0,wholeRays=0,misses=0
 for(const [j,m] of geometry.checks.entries()){
   const old=baseline.checks[j],q=rows.checks[j]
   assert.deepEqual(m.gains,old.gains,'changed entrance cone '+j)
   for(const [i,x] of m.gains.entries()){
     const y=q.gains[i]
     assert(y<=x,'returned light behind edge '+[j,i,x,y])
     if(!x)misses++
     else if(y===x)wholeRays++
     else edgeRays++
   }
   delete m.gains;delete old.gains;delete q.gains
 }
 assert(wholeRays>0&&misses>0)
 console.log('original exposure',baseline.checks,{edgeRays,wholeRays,misses})
 console.log(theme,rows,'rotated gate, occluder, inside, below-deck, empty, sky passed')
 assert(rows.checks.some(q=>q.hits>4&&q.tones>2&&q.light>0))
 const f=rows.frames
 for(const id of ['median','rail','above','post','high','off','on','golden','white','grey','below','other','actual','power'])assert(f[id][3]>145,id+' hit')
 for(const id of ['short','open','between','under','stale','exit','pass','sky','aboveDeck','highLow'])assert.equal(f[id][3],0,id+' miss')
 assert(f.white[1]>f.grey[1]+42 && f.golden[0]>f.golden[2]+26)
 assert(f.on[1]>f.off[1]+23&&f.power[1]>f.actual[1]+23)
 assert(rows.wide>2&&rows.tones>=2)
 writeFileSync('arrisRoute-'+theme+'.json',JSON.stringify({sites,rows},null,1))
}finally{await browser.close()}
