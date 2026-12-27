import {readFileSync} from 'node:fs'
const name=process.argv[2]
const plans=['legacy','contours'].map(root=>JSON.parse(readFileSync(root+'/'+name+'.json')))
const [theme,xs,w] = name==='spaceport'?['alpine',[
 [-1130,-886],[-271,-814],[229,-831],[964,-840],[1832,-868],[830,-395],[295,-492],[1724,-315],
 [-890,-373],[-1085,-655],[2050,-1246],[-873,-1187]],
 [-1510,2320,-1330,-268]]:name==='snowport'?['ice',[
 [-1850,-963],[-1547,-1412],[-853,-1340],[-138,-1460],[1044,-1571],[1430,-1260],
 [-1206,-728],[-546,-750],[1077,-820],[1400,-411],[-1280,-315],[1750,-1740]],
 [-2180,2080,-2070,-222]]:['badlands',[
 [-1642,185],[-1147,-144],[-1290,-557],[-1974,-712],[-1220,-1114],[-1434,-1468],[-2107,-1722],[1682,-181],
 [1235,-541],[1945,-1140],[1280,-1190],[-227,-489],[131,-605]],
 [-2234,2100,-1810,375]]
const [a,b,c,d]=w
const parcels=plans.flatMap(q=>q.mass).filter(([x,z,u,v])=>x+u>=a-200&&x-u<=b+200&&z+v>=c-200&&z-v<=d+200)
const pads=plans.flatMap(p=>p.pads).filter(([x,z,r])=>x+r>=a-140&&x-r<=b+140&&z+r>=c-140&&z-r<=d+140)
const roads=plans.flatMap(q=>q.streets).filter(([x,z,X,Z])=>Math.max(x,X)>=a-330&&Math.min(x,X)<=b+330&&Math.max(z,Z)>=c-330&&Math.min(z,Z)<=d+330)
const ground=(i,x,z)=>plans[i].profile[Math.round((z+4200)/24)][Math.round((x+3960)/24)]
function ceiling(x,z,u,v){
 let top=-900
 for(const [p,q,l,h,,t]of parcels)if(t>top&&Math.abs(x-p)<l+u&&Math.abs(z-q)<h+v)top=t
 return top
}
function aisle(x,z){
 let clear=260
 for(const [a,b,r] of pads)clear=Math.min(clear,Math.max(Math.abs(x-a),Math.abs(z-b))-r-38)
 for(const [a,b,c,d,r] of roads){
   const dx=c-a,dz=d-b
   const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/Math.max(.00001,dx*dx+dz*dz)))
   const gap=Math.hypot(x-a-t*dx,z-b-t*dz)
   clear=Math.min(clear,(gap-r-6)*.7071)
 }
 for(const [a,b,r,v]of parcels){
   clear=Math.min(clear,Math.max(Math.abs(x-a)-r,Math.abs(z-b)-v))
   if(clear<15)return 0
 }
 return Math.floor(clear)
}
console.log(theme,'pads',JSON.stringify(pads.filter((p,i)=>i===pads.findIndex(t=>t[0]===p[0]&&t[1]===p[1]))))
for (const [x,z]of xs){
 let list=[]
 for(let l=x-260;l<=x+260;l+=10)for(let t=z-260;t<=z+260;t+=10){
   const size=aisle(l,t)
   if(size>=15)list.push([l,t,size,ground(0,l,t),ground(1,l,t),Math.hypot(l-x,t-z)-Math.min(size,66)*3.85])
 }
 list.sort((a,b)=>a[5]-b[5])
 const picks=[]
 for(const [l,t,r,f,h]of list){
   if(picks.every(([i,j])=>Math.hypot(i-l,j-t)>112))picks.push([l,t,r,f,h])
   if(picks.length===3)break
 }
 console.log('seat',x,z,JSON.stringify(picks))
}
for(let z=Math.floor(c/120)*120;z<=d;z+=120){
 let line=''
 for(let x=-2160;x<=2160;x+=120)line+=String(Math.round(ceiling(x,z,60,60)/100)).padStart(3)
 console.log(z,line)
}
