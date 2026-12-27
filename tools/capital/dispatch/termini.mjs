import {Works, library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {entrance, transfer}=await library('transfers/index.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const at=(a,i)=>a.slice(3*i,3*i+3)
const xyz=p=>p.map(k=>+k.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((x,i)=>(x+p.high[i])*.5))+')'
function through(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((y>=0)!==(x>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
}
let seen=0,problem=0
for (const theme of ['alpine','ice','badlands']) for (const type of [0,1,2,3,4,5,6,7]) for (const detail of [0,1,2]) {
 const w=new Works(), end=capture(w)
 if(type===0)entrance(w,theme,detail)
 else transfer(w,theme,detail,type)
 const pieces=end(),{idx,pos,norm}=w.g
 const [X,Y,Z]=type?[42,42,23]:[4.5,4.8,1.65]
 const box=type?[[-2.5,2.5],[.16,4.8],[-7.8,23]]:[[-1.09,1.09],[.14,2.3],[-.72,1.65]]
 const high=[-1e6,-1e6,-1e6],low=high.map(a=>-a)
 const outside=new Set(),blocked=new Set(),winding=new Set()
 if(!idx.length || !pos.every(Number.isFinite)||!norm.every(Number.isFinite)) throw Error('geometry')
 let j=0
 for(const part of pieces) for(let a=0;a<3;a++) {
   low[a]=Math.min(low[a],part.low[a]);high[a]=Math.max(high[a],part.high[a])
   if(part.low[a]<[-X,0,-Z][a]-.0002||part.high[a]>[X,Y,Z][a]+.0002)outside.add(ref(part)+' '+xyz(part.low)+' '+xyz(part.high))
 }
 for(let i=0;i<idx.length;i+=3){
   while(j+1<pieces.length&&idx[i]>=pieces[j].end)j++
   const ids=idx.slice(i,i+3),[a,b,c]=ids.map(n=>at(pos,n)),m=cross(sub(b,a),sub(c,a)),area=Math.hypot(...m)
   if(!(area>1e-10)||ids.some(k=>dot(at(norm,k),m)>-area*.69))winding.add(ref(pieces[j]))
   if(through([a,b,c],box))blocked.add(ref(pieces[j]))
 }
 const overlap=skins(w.g,pieces)
 const loose=islands(w.g,pieces).filter(a=>!a.some(x=>x.low[1]<.003))
 const n=outside.size+blocked.size+overlap.length+loose.length+winding.size
 const name=[theme,type,detail].join('/')
 console.log(name,idx.length/3,'triangles',xyz(low),xyz(high),'issues',n)
 for(const [kind,list]of Object.entries({outside,blocked,winding,overlap,loose:loose.map(a=>a.length+' '+a.slice(0,4).map(ref).join(' '))}))for(const s of [...list].slice(0,32))console.log(name,kind,s)
 seen++;problem+=+(n>0)
}
console.log('surveyed',seen,'problems',problem)
if(problem&&process.env.STRICT==='1')process.exitCode=1
