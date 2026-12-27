import {Works,library} from '../terrace/load.mjs'
import {tri} from '../infrastructure/contact.mjs'
import {capture} from '../terrace/check.mjs'
const {commandYard}=await library('fabric/command.ts')
const {rockBoxes,bedrock}=await library('summits/glacierRock.ts')
const w=new Works(),done=capture(w)
bedrock(commandYard(w,'ice',1))
const pieces=done(),boxes=[...rockBoxes()]
// Ray of sight through actual deformed triangles on first approach.
const g=w.g,v=i=>g.pos.slice(3*g.idx[i],3*g.idx[i]+3)
const front=Array.from({length:g.idx.length/3},(_,k)=>tri(v(k*3),v(k*3+1),v(k*3+2))).filter(t=>t.high[1]>125&&Math.abs(t.n[2])>1e-6)
function hit(x,y){
 let z=-Infinity
 for(const {a,b,c,n,low,high} of front){
   if(x<low[0]||x>high[0]||y<low[1]||y>high[1])continue
   const side=(u,v)=>((x-u[0])*(v[1]-u[1])-(y-u[1])*(v[0]-u[0]))
   const sides=[side(a,b),side(b,c),side(c,a)]
   if(Math.max(...sides)>1e-5&&Math.min(...sides)<-1e-5)continue
   z=Math.max(z,a[2]-(n[0]*(x-a[0])+n[1]*(y-a[1]))/n[2])
 }
 return z
}
for(let i=0;i<boxes.length-1;i+=6){
 const [x,z,u,v]=boxes[i]
 if(x<-1900||x>-360)continue
 const bounds=boxes.slice(i,i+6).map(([x,z,u,v,y,h])=>[Math.round(y),Math.round(h),Math.round(z+v)])
 console.log('x',i,(x-u).toFixed(1),(x+u).toFixed(1),JSON.stringify(bounds))
 const samples=Array.from({length:6},(_,j)=>x+(j/5-.5)*u*1.96)
 for(const y of [152,179,207,238,263,295,327,361,389,416,449,483,511]){
   const cover=boxes.slice(i,i+6).filter(b=>b[4]<y&&b[5]>y).map(b=>b[1]+b[3])
   const zs=samples.map(x=>hit(x,y))
   if(!cover.length||Math.min(...zs)===-Infinity)continue
   const ref=Math.max(...cover),incl=zs.map(z=>Math.round(ref-z))
   if(Math.max(...incl)<20)continue
   console.log(y,Math.floor(ref),' | ',...incl.map(z=>z.toString().padStart(3)))
 }
}
