import {library,root} from './terrace/load.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const {initSync,site_plan,landscape}=await import(new URL('../pkg/gravity.js',root))
const {worldFor,siteFor}=await library('../simulation/worlds.ts')
const {unpack}=await library('../simulation/survey.ts')
const {elevation}=await library('../simulation/relief.ts')
const {structures}=await library('../simulation/sites.ts')
initSync({module:readFileSync(new URL('../pkg/gravity_bg.wasm',root))})
const mission=process.argv[2],region=process.argv[3]==='regional',key=JSON.stringify(worldFor(region?{mission}:{mission,...siteFor(mission)}))
const site=JSON.parse(site_plan(key)),city=site.capital
console.log('Live globe',key,'wards',city.wards.length)
writeFileSync(region?'alternate.json':'live.json',JSON.stringify({capital:city}))
const map=unpack(landscape(key,false,0,0))
const [x,z,y,l,c,s]=city.gate
const range={x,z,radius:5520}
const local=(a,b)=>[(a-x)*c-(b-z)*s,(a-x)*s+(b-z)*c]
const heights=(a,b)=>Math.round(elevation(map,x+a*c+b*s,z-a*s+b*c)-y)
const mass=[],streets=[],pads=[],profile=[]
if(region&&mission==='snowport')for(const k of city.wards){
 const [a,b]=local(k[0],k[1]);if(Math.abs(a+1230)<780&&Math.abs(b+1830)<225) console.log('ward',a,b,k.join(','),city.houses.length)
}
const round=q=>Math.round(q*100)/100
for(const {base,block:[a,b,u,v,h]} of structures(site,range)){
 const [p,q]=local(a,b)
 if(Math.abs(p)-v>4050||q-u>1240||q+u< -4330)continue
 mass.push([p,q,v,u,base-y,base+h-y].map(round))
}
for(const {a,b,deck,half,endHalf} of site.roads){
 const [x1,z1]=local(...a),[x2,z2]=local(...b)
 if(Math.abs(x1+x2)/2>4700||Math.abs(z1+z2)/2>4700)continue
 streets.push([x1,z1,x2,z2,Math.max(half,endHalf),...deck].map(round))
}
for(const [a,b,r] of site.pads??[]){
 const [p,q]=local(a,b)
 if(Math.abs(p)>4560||Math.abs(q)>4560)continue
 pads.push([p,q,r].map(round))
}
for(let q=-4200;q<=1200;q+=24){
 let row=[]
 for(let p=-3960;p<=3960;p+=24)row.push(heights(p,q))
 profile.push(row)
}
const box=(a,b,u,v)=>mass.filter(([p,q,r,t])=>Math.abs(p-a)<u+r&&Math.abs(q-b)<v+t).reduce((l,k)=>Math.max(l,k[5]),-2500)
console.log(mission,city.gate,'mass',mass.length,'roads',streets.length,'pads',pads.slice(0,16))
for(let q=-3200;q<=800;q+=200){
 let line=''
 for(let a=-3000;a<=3000;a+=200)line+=String(Math.round(Math.max(box(a,q,100,100),heights(a,q))/100)).padStart(3)
 console.log(q,line)
}
const destination=region?'regional':'surveys'
mkdirSync(destination,{recursive:true})
writeFileSync(destination+'/'+mission+'.json',JSON.stringify({gate:city.gate,mass,streets,pads,profile}))
