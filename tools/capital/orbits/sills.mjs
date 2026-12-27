import {city,map,name,ground as base} from './map.mjs'
import {library} from '../terrace/load.mjs'
const {bank,groundEnd,stroke}=await library('lifts/survey.ts')
// A city's outer boroughs can continue beyond the first 41 km chart.
// Use the actual loaded level-zero tile for those points. A missing
// measurement must never count as above ground.
const {root}=await import('../terrace/load.mjs')
const {ground_tile,initSync}=await import(new URL('../pkg/gravity.js',root))
if(!process.argv.includes('live')){
 const {readFileSync}=await import('node:fs')
 initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
}
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
const globe=process.argv.includes('globe')
const key=JSON.stringify(worldFor(globe?{mission:name,...siteFor(name)}:{mission:name}))
const tiles=new Map(),grid=64
let beyond=0
function ground(x,z){
 const inside=base(x,z)
 if(Number.isFinite(inside))return inside
 beyond++
 const i=Math.floor(x/512),j=Math.floor(z/512),label=i+'/'+j
 let q=tiles.get(label)
 if(!q){
   const bytes=ground_tile(key,0,i,j)
   const size=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0,true)
   if(size!==(grid+1)**2)throw Error('bad tile header '+size)
   q=new Float32Array(bytes.buffer,bytes.byteOffset+12,size)
   tiles.set(label,q)
 }
 const a=x/8-grid*i,b=z/8-grid*j
 const A=Math.floor(a),B=Math.floor(b),u=a-A,v=b-B
 const k=A+(grid+1)*B
 return u+v<=1?q[k]*(1-u-v)+q[k+1]*u+q[k+65]*v:
   q[k+66]*(u+v-1)+q[k+1]*(1-v)+q[k+65]*(1-u)
}
const nearest=[...city.motorways].sort((a,b)=>Math.hypot(a[0][0],a[0][2])-Math.hypot(b[0][0],b[0][2]))[0]
const report={}
function sample(part,margin,id,place) {
 const group=report[part]??={margin:Infinity,sampled:0,under:0,seen:new Set(),clipped:new Set()}
 if(Number.isNaN(margin))throw Error('off chart '+place)
 group.sampled++
 group.seen.add(id)
 if(margin<0){group.under++;group.clipped.add(id)}
 if(margin<group.margin){
   group.margin=margin
   group.spot=[id,...place]
 }
}
const v=x=>+x.toFixed(3)
console.log(name,city.wards.length,'terraces','chart',map.east.length,map.south.length)
for(const [i,r]of city.motorways.entries()){
 for(const end of [1,-1]){
   const [x,y,z,id]=r[end>0?0:r.length-1],key=i+'/'+end
   const w=city.wards[id-1]
   const pos=(a,b)=>[x+end*a*w[6]+b*w[7],z-end*a*w[7]+b*w[6]]
   const earth=(a,b)=>ground(...pos(a,b))
   if(r===nearest && end>0) {
     console.log('nearest',i,x,y,z,w,'lifts',!!bank(city,r))
     for(const a of [-78,-44,-23,-14,-7,-4,0,3,7.26,11,18,25,33,48,81,126,220]){
       console.log('earth',a,[-42,-22,-12,0,12,22,42].map(b=>v(w[4]-earth(a,b))).join(' '))
     }
   }
   for(let k=-8;k<=43;k++)for(let b=-19;b<=19;b++){
     const g=earth(k,b)
     if(k>=0&&k<=groundEnd)sample('tower',w[4]-g,key,[k,b])
     if(k>=0)sample('upper',y-5.64-g,key,[k,b])
     if(!bank(city,r))continue
     if(k>=stroke-4.2&&k<=groundEnd&&Math.abs(b)>=7.8&&Math.abs(b)<=12.2)sample('carriage',w[4]-g,key,[k,b])
   }
 }
 for(let j=1;j<r.length;j++){
   const [x,y,z]=r[j-1],[a,h,b]=r[j]
   const l=Math.hypot(x-a,z-b),n=Math.ceil(l/4)
   for(let k=0;k<=n;k++)for(const w of [-14,-10,-6,0,6,10,14]) {
     const p=x+(a-x)*k/n+w*(z-b)/l,q=z+(b-z)*k/n+w*(a-x)/l
     sample('road',y+(h-y)*k/n-ground(p,q)-6.4,i,[j,k/n,w,p,q])
   }
 }
}
console.log('off overview',beyond,'points from',tiles.size,'flight tiles')
for (const [key,g] of Object.entries(report))
 console.log(key,g.sampled,g.under,g.seen.size,g.clipped.size,v(g.margin),g.spot.join(','),[...g.clipped].slice(0,12).join(' '))
if(Object.values(report).some(g=>g.under))process.exitCode=1
