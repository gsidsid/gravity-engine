// Node 24, against the actual buildingWorks material wrapper. No GPU.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {address}=await library('../urban/fronts/site.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {arcade}=await library('fitout/supports.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'012'
const flags=new Set(),cost=new Map()
const xyz=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+xyz(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
const at=(a,i)=>a.slice(3*i,3*i+3)
let count=0,through=0,faces=0
function clips(path,box){
  for(const [i,[min,max]] of box.entries())for(const sign of [1,-1]){
    const out=[],edge=sign===1?min:max
    for(let r=0;r<path.length;r++){
      const p=path[r],q=path[(r+1)%path.length],x=sign*(p[i]-edge),y=sign*(q[i]-edge)
      if(x>=0)out.push(p)
      if((x>=0)!==(y>=0))out.push(p.map((v,k)=>v+(q[k]-v)*x/(x-y)))
    }
    if(!out.length)return false
    path=out
  }
  return !!path.length
}
// Contact and coplanarity are evaluated on the built piece, separate
// from the surrounding shop signs and trademark decals. Exercise both
// hands, intermediate variants and all individual corner treatments.
function probe(id,kind,w,parts,bounds,seat,walk,budget){
  count++
  const g=w.g,{pos,norm,idx}=g
  const {finish,uv}=g.content()
  const add=msg=>flags.add(id+' '+msg)
  if(!pos.length||![pos,norm,finish,uv].every(l=>l.every(Number.isFinite)))add('buffer')
  const low=[1e6,1e6,1e6],top=low.map(x=>-x)
  for(let i=0;i<pos.length;i++){
    const k=i%3
    low[k]=Math.min(low[k],pos[i]);top[k]=Math.max(top[k],pos[i])
  }
  if(bounds.some(([a,b],i)=>low[i]<a-.0001||top[i]>b+.0001))add('bounds '+xyz(low)+' / '+xyz(top))
  if(seat!==null&&(low[1]>.0001||top[1]<seat-.0001))add('unseated '+low[1]+' / '+top[1])
  let k=0
  for(let j=0;j<idx.length;j+=3){
    const ids=idx.slice(j,j+3),[a,b,c]=ids.map(i=>at(pos,i))
    if(parts){
      while(k+1<parts.length&&parts[k].end<=ids[0])k++
      const n=cross(sub(b,a),sub(c,a)),ar=Math.hypot(...n)
      if(!(ar>1e-10)||ids.some(i=>dot(n,at(norm,i))>-.62*ar))add('winding '+ref(parts[k]))
    }
    if(walk&&Math.min(a[1],b[1],c[1])<=walk[1][1]&&clips([a,b,c],walk))add('walk '+xyz(a))
  }
  if(walk)through++
  if(parts){
    for(const hit of skins(g,parts))add('overlap '+hit)
    for(const group of islands(g,parts))add('loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
  }
  const n=idx.length/3
  faces+=n
  if(n>budget)add('budget '+n+' > '+budget)
  const c=cost.get(kind)??{draws:0,lo:Infinity,hi:0,total:0,peakVertices:0}
  c.draws++;c.lo=Math.min(c.lo,n);c.hi=Math.max(c.hi,n);c.total+=n
  c.peakVertices=Math.max(c.peakVertices,pos.length/3)
  cost.set(kind,c)
}
for(const theme of themes)for(const level of levels)for(let i=0;i<12;i++){
  const d=+level,id=theme+'/'+(90+i)+'/'+level,key=theme+'/'+level
  const w=new Works(),b=address(buildingWorks(w,theme),theme,i,d)
  passage(b)
  const {u,v,base,ceiling}=b
  probe(id,key+' passage',w,null,[[-u,u],[0,base+.08],[-v,v]],null,[[-3.2,3.2],[.04,2.48],[-v,v]],Infinity)
  if(!d)continue
  for(const s of [-1,1])for(const end of [true,false]){
    const w=new Works(),done=capture(w),b=address(buildingWorks(w,theme),theme,i,d)
    arcade(b,s,end)
    const kind=end?' corner':' aisle',axis=s<0?[-u,-3.2]:[3.2,u]
    probe(id+kind+s,key+kind,w,done(),[axis,[0,ceiling+.081],[b.front,v]],ceiling,null,d===1?275:1290)
  }
}
for(const [name,c] of cost)console.log(name,{...c,mean:Math.round(c.total/c.draws)})
for(const f of [...flags].slice(0,+(process.env.LIMIT??110)))console.log(f)
console.log({count,through,faces,flags:flags.size})
if(process.env.STRICT!=='0'&&flags.size)process.exitCode=1
