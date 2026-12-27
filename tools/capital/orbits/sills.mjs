import {city,map,name,ground} from './map.mjs'
import {library} from '../terrace/load.mjs'
const {bank,groundEnd,stroke}=await library('lifts/survey.ts')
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
for (const [key,g] of Object.entries(report))
 console.log(key,g.sampled,g.under,g.seen.size,g.clipped.size,v(g.margin),g.spot.join(','),[...g.clipped].slice(0,12).join(' '))
