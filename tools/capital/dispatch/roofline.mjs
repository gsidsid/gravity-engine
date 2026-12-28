// Hosted Node 24. Prove both saloon and cab in the car shop frame.
// Separately moving plug leaves must each be a single connected assembly.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { metroCar }=await library('../urban/fleet/metro.ts')
const { cross,sub,dot }=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const fmt=p=>p.map(x=>Math.round(x*1e4)*.0001).map(x=>x.toFixed(4)).join('/')
const ref=q=>q.method+' '+fmt(q.low.map((x,i)=>(x+q.high[i])*.5))
const xyz=(v,i)=>v.slice(i*3,i*3+3)
let count=0,bad=0
for (const theme of themes)for (const lod of [0,1,2])for(const cab of [true,false]){
  const w=new Works(),record=capture(w)
  metroCar(w,theme,lod,cab)
  const G=w.g, parts=record()
  const {pos,idx,norm}=G
  const moving=new Float32Array(pos.length/3*4)
  w.chartStock(pos,moving)
  const key=[theme,lod,cab?'cab':'saloon'].join('/')
  const problems=new Set(),leaves=new Set()
  const low=[Infinity,Infinity,Infinity],high=low.map(v=>-v)
  const roof={alpine:5.461,ice:5.671,badlands:5.6465}[theme]
  for(const p of parts)for(let j=0;j<3;j++){
    low[j]=Math.min(low[j],p.low[j])
    high[j]=Math.max(high[j],p.high[j])
    if(p.low[j]<[-11,0,-2.7225][j]-.00001||p.high[j]>[11,roof,2.7225][j]+.00001)
      problems.add('bounds '+ref(p))
  }
  if(Math.abs(low[0]+11)>.00001||Math.abs(high[0]-11)>.00001||Math.abs(low[1])>.00001)
    problems.add('coupling or rail')
  for(let k=0,j=0;j<idx.length;j+=3){
    while(k+1<parts.length&&parts[k].end<=idx[j])k++
    const tri=idx.slice(j,j+3),[a,b,c]=tri.map(i=>xyz(pos,i))
    const n=cross(sub(b,a),sub(c,a)),r=Math.hypot(...n)
    if(!(r>1.e-11)||tri.some(i=>!(dot(n,xyz(norm,i))<-.5*r)))problems.add('winding '+ref(parts[k]))
  }
  const overlaps=skins(G,parts)
  for(const issue of overlaps)problems.add('overlap '+issue)
  for(const group of islands(G,parts)){
    // A mobile shell has to carry both its backing and the outer skin.
    // The whole offset component stays inside the surveyed leaf box.
    const a=group[0].start
    const mark=moving[4*a+1]
    if(mark&&group.every(part=>moving[4*part.start+1]===mark)){
      const leaf=[Math.sign(pos[a*3]),Math.sign(pos[a*3+2]),mark].join('/')
      if(!leaves.has(leaf)&&group.some(p=>p.high[1]-p.low[1]>2.56)){
        leaves.add(leaf)
        continue
      }
    }
    problems.add('unattached '+group.length+' '+group.slice(0,3).map(ref).join(' '))
  }
  console.log(key,'bounds',fmt(low),fmt(high),'tri',idx.length/3,'movable',leaves.size,'flags',problems.size)
  for(const issue of [...problems].slice(0,24))console.log(key,issue)
  count++;bad+=+(problems.size>0)
}
console.log('rolling stock',count,'flagged',bad)
if(bad)process.exitCode=1
