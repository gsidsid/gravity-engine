import {readFileSync,writeFileSync} from 'node:fs'
import {serialize,deserialize} from 'node:v8'
import {library,root} from '../terrace/load.mjs'
const {address,building}=await library('../urban/chart.ts')
const {elevation}=process.argv.includes('math')?{}:await library('../simulation/relief.ts')
const {motorwayBoxes}=await library('../urban/motorways/section.ts')
const {connectorBoxes}=await library('connectors/survey.ts')
const {cableBoxes,line}=await library('../urban/viaducts/cableway.ts')
const {section}=await library('../urban/galleries/section.ts')
const {projectors}=await library('projectors/survey.ts')
export const name=process.argv[2]??'dustport'
const globe=process.argv.includes('globe')
const source=process.argv.includes('live')?'wasm':'atlas'
function layout(){
 if(process.env.OFFICES)return {city:JSON.parse(readFileSync(process.env.OFFICES)).capital}
 if(source==='wasm'){
   return
 }
 let text=readFileSync(new URL('../../harbor/atlas11-'+name+'.json',import.meta.url),'utf8')
 const first=text.indexOf('"capital":'),start=text.indexOf('{',first)
 let i=start,d=0
 do{if(text[i]==='{')d++;if(text[i]==='}')d--;i++}while(d&&i<text.length)
 const city=JSON.parse(text.slice(start,i))
 if(process.argv.includes('math'))return {city}
 const a=text.lastIndexOf('"axis":[')
 const {axis,heights}=JSON.parse('{'+text.slice(a)),n=axis.length
 const vertices=new Float32Array(n*n*4)
 for(let k=0;k<heights.length;k++)vertices[4*k]=heights[k]
 const map={east:axis,south:axis,vertices}
 return {city,map}
}
async function live(){
 const {initSync,site_plan,landscape}=await import(new URL('../pkg/gravity.js',root))
 const {worldFor,siteFor}=await library('../simulation/worlds.ts')
 const {unpack}=await library('../simulation/survey.ts')
 initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
 const key=JSON.stringify(worldFor(globe?{mission:name,...siteFor(name)}:{mission:name}))
 console.log('terrain and worker key',key)
 const city=JSON.parse(site_plan(key)).capital
 const map=unpack(landscape(key,false,0,0))
 return {city,map}
}
const snap=new URL('flight-'+name+(globe?'-globe':'')+'.dat',import.meta.url)
export const {city,map}=source==='wasm'?await live():process.argv.includes('saved')?deserialize(readFileSync(snap)):layout()
if(source==='wasm'){
 writeFileSync(snap,serialize({city,map}))
 if(process.argv.includes('json'))writeFileSync(globe?'live.json':'atlas.json',JSON.stringify({capital:city}))
}
export const ground=(x,z)=>elevation(map,x,z)
export const step=285
const grid=new Map(),key=(i,j)=>i*8192+j
export const roads=city.motorways,w=city.wards
export function put(box,kind='structure',src=null) {
 const [x,z,u,v,y,h,c,s]=box
 const dx=Math.abs(c)*u+Math.abs(s)*v,dz=Math.abs(s)*u+Math.abs(c)*v
 const item={x,z,u,v,y,h,c,s,top:y+h,dx,dz,kind,src}
 for(let i=Math.floor((x-dx)/step);i<=Math.floor((x+dx)/step);i++)
 for(let j=Math.floor((z-dz)/step);j<=Math.floor((z+dz)/step);j++){
  let id=key(i,j),bin=grid.get(id)
  if(!bin)grid.set(id,bin=[])
  bin.push(item)
 }
}
export function each(x,z,r,fn){
 for(let i=Math.floor((x-r)/step);i<=Math.floor((x+r)/step);i++)for(let j=Math.floor((z-r)/step);j<=Math.floor((z+r)/step);j++){
   const bin=grid.get(key(i,j))
   if(!bin)continue
   for(const q of bin) {
    const dx=x-q.x,dz=z-q.z
    if(Math.abs(dx)>q.dx+r||Math.abs(dz)>q.dz+r)continue
    const a=Math.max(0,Math.abs(dx*q.c-dz*q.s)-q.u),b=Math.max(0,Math.abs(dx*q.s+dz*q.c)-q.v)
    if(a*a+b*b<=r*r)fn(q)
   }
 }
}
export function init(){
 for(const [i,b] of w.entries()){
   const [x,z,u,v,y,h,c,s,start,n]=b
   const R=Math.hypot(x,z)
   if(R<4300||R>27000)continue
   put([x,z,u,v,y-h,h+34,c,s],'ward',i)
   for(let k=start;k<start+n;k++){
     const home=building(b,address(city,k))
     home[5]+=9
     put(home,'house',i)
   }
 }
 for(const [x,z,y,h,c,s,id,a,b] of city.basins??[])put([x,z,a+56,b+56,y-h,h+140,c,s],'basin')
 for(const [x,z,y,h,c,s] of city.quays??[])put([x+100*s,z+100*c,255,220,y-h,h+360,c,s],'quay')
 for(const p of projectors(city))put([p.x,p.z,p.width/2+11,p.width/2+11,p.base,p.y+p.height-p.base,p.c,p.s],'projection')
 for(const [i,j] of city.galleries??[]){
   const pair=section(w[i],w[j])
   if(pair)put([pair.x,pair.z,pair.u,pair.v,pair.bottom,pair.level-pair.bottom+22,pair.c,pair.s],'gallery')
 }
 for(const {box} of connectorBoxes(city))put(box,'bridge')
 for(const {box} of motorwayBoxes(city))put(box,'road')
 for(const row of city.walks) {
  const [x,y,z,a,b,k,u,role]=row
  if(Math.hypot(x,z)>27100)continue
  if(role===4){for(const box of cableBoxes(line(row)))put(box,'wire');continue}
  const l=Math.hypot(x-a,z-k)
  if(l>0)put([(x+a)/2,(z+k)/2,l/2+u,u+3,Math.min(y,b)-30,Math.abs(y-b)+52,(a-x)/l,(z-k)/l],'walk')
 }
}
export function crest(x,z,r=11,skip=null){
 let top=ground(x,z)+40,kind='soil'
 each(x,z,r,q=>{
   if(skip&&skip(q))return
   if(q.top>top){top=q.top;kind=q.kind}
 })
 return {top,kind}
}
if(import.meta.url.endsWith('/map.mjs')&&process.argv[1]?.endsWith('/map.mjs')){
 init()
 console.log(name,source,w.length,roads.length,w[0],Object.keys(city),grid.size,ground(5000,2500),crest(12000,4000))
}
