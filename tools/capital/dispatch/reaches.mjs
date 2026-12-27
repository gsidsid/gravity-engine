import fs from "node:fs"
const {capital:c}=JSON.parse(fs.readFileSync(process.argv[2]))
const districts=c.districts??[],trunks=c.trunks??[]
const hub=new Set(),map=w=>districts.find(([,a,n])=>w>=a&&w<a+n)?.[0]??0
const fmt=n=>Math.round(n*10)/10
let km=0,legs=0,max=0,peak=0,rails=0,delta=0,missing=0
const chain=new Map()
for (const [from,to,mode,kind,h] of trunks) {
 const a=c.wards[from],b=c.wards[to]
 if(hub.has(from)||hub.has(to)||Math.min(a[2],b[2])<112||Math.min(a[3],b[3])<102) throw Error("plot conflict")
 hub.add(from);hub.add(to);chain.set(map(from),map(to))
 const target=([x,z,u,v,y,k,c,s])=>[x+59*c-58*s,z-59*s-58*c]
 const [x,z]=target(a),[e,r]=target(b),d=Math.hypot(x-e,z-r),t=d/(h.length-1)
 let g=0,wing=0,k=0,grade=0
 for(const [i,[head,base,open]] of h.entries()){
  if(i)grade=Math.max(grade,Math.abs(head-h[i-1][0])/t)
  if(open||i+1===h.length){wing=Math.max(wing,(i-k)*t);k=i}
  g=Math.max(g,head-base)
 }
 km+=d/1000;max=Math.max(max,wing);peak=Math.max(peak,g);delta=Math.max(delta,grade);legs++
 if(mode===2)rails++
 console.log('line',map(from),'to',map(to),'mode',mode,'distance',fmt(d/1000),'lifts',h[0][0]-a[4],h.at(-1)[0]-b[4],'head',g,'maxSpan',Math.round(wing),'grade',fmt(grade*100),'%')
}
for(const [id] of districts){
 let s=id,steps=0
 while(s>0&&chain.has(s)&&steps<30){s=chain.get(s);steps++}
 if(s!==0)missing++
}
console.log(JSON.stringify({km:fmt(km),districts:districts.length,legs,rails,max:fmt(max),peak,grade:fmt(delta*100),missing}))
if(missing||trunks.length!==districts.length||delta>.058)process.exitCode=1
