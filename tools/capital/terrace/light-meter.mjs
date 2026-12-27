// Exercise city optics with real addressing and synthetic pixel ramps. No
// rendering, Babylon scene, graphics or external network required.
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
const base=new URL('../../../apps/web/src/sandbox/',import.meta.url)
const read=p=>readFileSync(new URL(p+'.ts',base),'utf8')
const unit=(file,dependencies,which,from='',end='')=>{
  const src=read(file)
  const a=from?src.indexOf(from):0,b=end?src.indexOf(end,a):src.length
  if(a<0||b<=a)throw Error(file+' '+from+' '+end)
  const t=stripTypeScriptTypes(src.slice(a,b),{mode:'strip'}).replace(/^\s*import.+$/gm,'').replace(/\bexport\s+/g,'')
  return new Function(...Object.keys(dependencies),t+'\nreturn {'+which+'}')( ...Object.values(dependencies))
}
const check=(a,b,e=.0001)=>assert(Math.abs(a-b)<e,a+' / '+b)
const {luminous,printedLight}=unit('citykit/companies/phosphor',{},'luminous,printedLight')
const {airColumn,cityAir}=unit('citykit/glazing/air',{},'airColumn,cityAir')
const {house}=unit('citykit/companies/houses',{},'house')
const {hex}=unit('citykit/companies/layout',{},'hex','export const hex','export function logo')
const {EMBER}=unit('light/embers',{},'EMBER','export const EMBER','/** Luminance')
const {placeEmbers}=unit('light/embers',{EMBER},'placeEmbers','export function placeEmbers','type Node =')
const {campaignRows,posterWidth}=unit('citykit/companies/aperture',{},'campaignRows,posterWidth','export const campaignRows','const glass=')
const {posters}=unit('citykit/products/survey',{},'posters','export const posters','// Left and right')
const {panelDepth}=unit('citykit/products/housing',{},'panelDepth','export const panelDepth','// Rear service')
const {display,campaignRow}=unit('urban/media/screens',{campaignRows,panelDepth,posters},'display,campaignRow','function frame(')
const scene={}
const pipe={lamps:new Set(),haze:{local:new Set()}}
const pipelineOf=s=>s===scene?pipe:undefined
const {afterglow}=unit('citykit/companies/afterglow',{pipelineOf,EMBER,hex,house,luminous,printedLight},'afterglow')
const root=()=>{
 const disposals=[]
 return {getScene:()=>scene,on:true,isEnabled(){return this.on},onDisposeObservable:{addOnce:f=>disposals.push(f)},dispose:()=>disposals.forEach(f=>f())}
}
const a=root(),b=root(),one=airColumn(a,360),two=airColumn(b,0)
check(cityAir(scene),0)
for(const [x,y,amount] of [[0,0,1],[18500,1250,1],[22100,1250,.5],[22100,2575,.25],[25700,0,0],[0,3900,0]]){
 one.update({x,y:y+360,z:0});check(cityAir(scene),amount)
}
two.update({x:0,y:5,z:0});check(cityAir(scene),1)
b.on=false;check(cityAir(scene),0)
b.dispose();one.dispose();check(cityAir(scene),0)
const norm=([p,r,g,b])=>{
 assert(Number.isFinite(p)&&p>=0)
 check(.2126*r+.7152*g+.0722*b,1)
 return p
}
// Exercise two rows at all 4 placements, with no 24 MB pixel buffer.
let swatch=0,max=-1,min=Infinity
const plate={width:posterWidth,data:new Proxy({},{
 get(_,q){
  const i=Number(q),x=(i>>2)%posterWidth,y=Math.floor(i/4/posterWidth),v=y%256
  max=Math.max(i,max);min=Math.min(i,min)
  assert(i>=0&&i<4*posterWidth*campaignRows*256)
  assert((x>=8&&x<=567&&v>=8&&v<=247)||(x>=584&&x<=1527&&v>=8&&v<=247)||(x>=1544&&x<=2040&&v>=8&&v<=250))
  if(swatch==='tower')return x>1056?0:255
  if(swatch==='wall')return x>288?255:0
  return swatch
 }
})}
for(const row of [0,11])for(const [w,h] of [[75,2.09],[39,15],[22,88],[124,51]]){
 let last=-1
 for(const value of [0,56,124,200,255]){
  swatch=value
  let p=0
  for(let i=0;i<4;i++)p+=norm(printedLight(plate,row,w,h,i,4))
  assert(p>last&&p<4*144);last=p
 }
}
swatch='wall';assert(norm(printedLight(plate,1,124,51,0,2))===0);assert(norm(printedLight(plate,1,124,51,1,2))>140)
swatch='tower';assert(norm(printedLight(plate,1,22,88,0,2))===0);assert(norm(printedLight(plate,1,22,88,1,2))>140)
swatch=161
const batch={p:[],spec:[],index:[],axis:[],uv:[]}
let screens=0,strips=0
for(const n of [5,6,46,47,48,49,50,51])for(const phase of [.007,.51,.999999]){
 const c=Math.cos(n),s=Math.sin(n)
 const site={lot:[20,-80,100,88,508,587,c,s,n],phase,scale:n%2?0:1.9,row:4}
 display(batch,site,true)
 for(const k of [0,1])assert(campaignRow(site,k)<campaignRows)
}
for(let i=0;i<batch.spec.length;i+=32){
 const [w,h]=batch.spec.slice(i,i+2)
 strips+=Math.min(4,Math.ceil(Math.max(w,h)/32));screens++
}
const sites=['serevin','tenrib','vaulsh'].map((id,i)=>({id,x:i*600,y:300,z:30,width:284,height:474}))
const r=root(),air=afterglow(r,batch,sites,plate)
assert.equal(pipe.haze.local.size,1)
const set=[...pipe.haze.local][0]
const eye={x:0,y:450,z:0}
air.update(eye,0)
assert.equal(set.count,15+strips)
const first=set.data[3]
air.update(eye,1)
check(first/set.data[3],.83)
for(let j=0;j<set.count*EMBER;j+=EMBER) {
 const [x,y,z,power,red,green,blue,size,u,v,w]=set.data.slice(j,j+EMBER)
 assert(Number.isFinite(x+y+z+power+red+green+blue+size+u+v+w)&&power>0&&size>0)
 check(Math.hypot(u,v,w),j<15*EMBER?0:1)
 norm([power,red,green,blue])
}
for (const theme of ['ice','badlands']){
 const local=root()
 const other=afterglow(local,batch,sites,plate,theme)
 other.update(eye,1)
 const alt=[...pipe.haze.local].find(v=>v!==set)
 assert.equal(alt.count,set.count)
 for(let j=0;j<set.count;j++){
  const k=j*EMBER
  const ratio=theme==='ice' && j<15?(j<10?.68:.46):1
  check(alt.data[k+3]/set.data[k+3],ratio)
  for(let i=0;i<EMBER;i++)if(i!==3)check(set.data[k+i],alt.data[k+i])
 }
 other.dispose();local.dispose()
}
air.update({...eye,x:8100},1);assert.equal(set.count,0)
air.update({...eye,x:3650},1);assert.equal(set.count,15)
air.dispose();r.dispose();assert.equal(pipe.haze.local.size,0)
console.log({screens,strips,photometry:'pass',plazaSources:15,firstByte:min,lastByte:max})
class Vector3{
 set(x,y,z){Object.assign(this,{x,y,z})}
 copyFrom({x,y,z}){this.set(x,y,z)}
}
const {streetLighting}=unit('urban/illuminance',{pipelineOf,EMBER,Vector3,placeEmbers},'streetLighting','const limit=')
const {roadSwitch}=unit('citykit/roadlights/switch',{EMBER},'roadSwitch')
const {fall}=unit('land/curve',{RADIUS:1e6},'fall')
const road=read('urban/batches')
const methods=road.slice(road.indexOf('  begin(eye:Eye)'),road.indexOf('  light(sun:number)'))
const Frustum={GetPlanes:()=>[],GetPlanesToRef:()=>{}}
const Streets=new Function('Frustum','fall',stripTypeScriptTypes('class Streets{'+methods+'}')+'\nreturn Streets')(Frustum,fall)
const point={x:18,y:8,z:31}
let spin=0
for(const angle of [0,Math.PI/2,Math.PI,.934,-.822]){
 const c=Math.cos(angle),s=Math.sin(angle)
 const m=[c,0,-s,0,0,1,0,0,s,0,c,0,1200,26,-801,1]
 const r=root()
 r.computeWorldMatrix=()=>({m})
 scene.activeCamera={getViewMatrix(){},getProjectionMatrix(){},getTransformationMatrix(){return {m}}}
 scene.getEngine=()=>({isNDCHalfZRange:false})
 const streets=Object.assign(new Streets(),{root:r,last:{x:Infinity},models:new Map(),turn:new Float64Array(16),tick:0,backlog:[]})
 assert(streets.begin(point));assert(!streets.begin(point))
 const x=c*point.x+s*point.z+1200,z=-s*point.x+c*point.z-801
 const y=point.y+26-fall(Math.hypot(x,z))
 for(const [a,b,d,value] of [[1,0,0,x],[0,0,1,z],[0,1,0,y]]){
  streets.planes=[{normal:{x:a,y:b,z:d},d:-value-35+.01}]
  assert(streets.visible(point.x,point.y,point.z,0))
  streets.planes[0].d-=.02
  assert(!streets.visible(point.x,point.y,point.z,0))
 }
 const lighting=streetLighting(r)
 const lamp={sources:Float32Array.of(point.x,point.y,point.z,1200,1,1,1,.4,.11,-.96,0,0),
  count:16,data:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}
 lighting.survey([lamp],point)
 lighting.update(-.4)
 const [f,...rest]=[...pipe.lamps]
 assert(f.reach>0&&rest.every(v=>v.reach===0))
 check(f.from.x,x-.4*c);check(f.from.z,z+.4*s)
 check(f.to.x,x+.4*c);check(f.to.z,z-.4*s)
 const glow=f.color[0];lighting.update(.62)
 assert(f.color[0]<.1*glow)
 lighting.survey([],point);lighting.update(0)
 assert(!f.reach)
 r.dispose()
 assert.equal(pipe.haze.local.size+pipe.lamps.size,0);spin++
}
const control=roadSwitch()
let lit
const model={key:'Expressway street lantern span/2',sources:new Float32Array(2*EMBER),mesh:{
 getVerticesData(name){return name==='portFace'?Array(4).fill([0,0,70,1]).flat():Array(4).fill([0,-1,0]).flat()},
 setVerticesData(k,v){lit=v[2]===70},updateVerticesData(k,v){lit=v[2]===70},onDisposeObservable:{addOnce(){}}
}}
control.install(model)
let crossings=0
for(const [s,on] of [[.5,false],[-.01,false],[-.021,true],[-.006,true],[.001,false],[.61,false]]){
 control.update(s);assert.equal(lit,on);assert.equal(model.sources.length,EMBER*(on?2:1));crossings++
}
console.log({chartYaws:spin,dayNightSteps:crossings,atmosphere:'disposal and fades pass'})
