// Hosted street proof. Build both the actual installed residence
// and every kiosk's independent folded rail through the Works writer.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {islands} from '../infrastructure/contact.mjs'
import {skins} from '../terrace/skins.mjs'
const {housing}=await library('../urban/estates/front.ts')
const {clients,estateIndex}=await library('../urban/estates/ledger.ts')
const {yard}=await library('../urban/admiralty/works.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {marketBay,marketCase}=await library('fitout/supportsMarket.ts')
const {signature}=await library('merchants/lettering.ts')
const {setLine}=await library('letterpress/measure.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'12'
const legacy=[
  ['PARCELS','BAKERY'],['GROCER','PARCELS'],['FLORA','TEA'],['PARCELS','STUDIO'],
  ['POST','DINER'],['CAFE','PARCELS'],['PANTRY','FLORA'],['FERRY','POST']
]
const at=(a,i)=>a.slice(3*i,3*i+3)
const flags=new Set(),cost=new Map(),profiles=new Map()
let boards=0,rays=0,caps=0
const fmt=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
function mounted(tag,theme,detail,b){
  const w=new Works(),record=capture(w)
  marketCase(yard(buildingWorks(w,theme),theme,detail),b)
  const g=w.g,parts=record()
  const key=theme+'/'+detail+'/'+b.role,bill=cost.get(key)??[]
  bill.push(g.idx.length/3);cost.set(key,bill)
  if(!g.idx.length||![g.pos,g.norm,g.finish,g.uv].every(v=>v.every(Number.isFinite)))flags.add(tag+' buffer')
  const cuts=Array.from({length:23},()=>Array(7).fill(0))
  for(const p of parts)if(p.low[0]<b.x-b.w/2-.035||p.high[0]>b.x+b.w/2+.035||
    p.low[1]<3.184||p.high[1]>4.974||p.low[2]<-.173||p.high[2]>2.814)
    flags.add(tag+' envelope '+ref(p)+' '+fmt(p.low)+' '+fmt(p.high))
  for(const hit of skins(g,parts))flags.add(tag+' overlap '+hit)
  for(const group of islands(g,parts))flags.add(tag+' loose '+group.length+' '+group.slice(0,5).map(ref).join(' '))
  for(let j=0;j<g.idx.length;j+=3){
    const ids=g.idx.slice(j,j+3),[a,c,e]=ids.map(i=>at(g.pos,i))
    const n=cross(sub(c,a),sub(e,a)),area=Math.hypot(...n)
    if(!(area>1e-10)||ids.some(i=>dot(at(g.norm,i),n)>-area*.63))flags.add(tag+' wind '+fmt(a))
    // At 100 mm precision, compare the support section without type.
    if(Math.max(a[2],c[2],e[2])>=b.z+.025||n[2]>=-.5*area)continue
    const left=Math.min(a[0],c[0],e[0]),right=Math.max(a[0],c[0],e[0])
    for(let col=0;col<cuts.length;col++){
      const x=b.x+b.w*((col+.5)/cuts.length-.5)
      if(x<left||x>right)continue
      const points=[]
      for(const [p,q]of [[a,c],[c,e],[e,a]]){
        if((p[0]>x)===(q[0]>x))continue
        const k=(x-p[0])/(q[0]-p[0])
        points.push([p[1]+(q[1]-p[1])*k,p[2]+(q[2]-p[2])*k])
      }
      if(points.length!==2)continue
      const [p,q]=points
      for(let row=0;row<7;row++){
        const y=3.348+.227*row
        if((p[0]>y)===(q[0]>y))continue
        const depth=p[1]+(q[1]-p[1])*(p[0]-y)/(p[0]-q[0])
        cuts[col][row]=Math.max(cuts[col][row],Math.round(depth*10))
      }
    }
  }
  const sig=theme+'/'+detail+'/'+cuts.flat().join('.')
  const prior=profiles.get(sig)
  if(prior&&prior!==b.role)flags.add(tag+' same section as '+prior)
  profiles.set(sig,b.role)
}
function sight(tag,g,b,z,theme){
  const pz=z+b.z+.028,targets=[],ahead=[]
  const span=setLine(theme,b.word,b.length-.842,b.cap,true)
  const proof=new Works()
  if(!b.civic)signature(proof,b.maker,[0,0,0],b.length-.842,b.cap,.034,1,b.cut)
  let expected=b.civic?span.sorts.reduce((n,{form:[,,,lid]})=>n+lid.length/3,0):0
  for(let i=0;i<proof.g.idx.length;i+=3)if(proof.g.norm[3*proof.g.idx[i]+2]>.9999)expected++
  for(let j=0;j<g.idx.length;j+=3){
    const index=g.idx[j]
    const [a,c,d]=g.idx.slice(j,j+3).map(i=>at(g.pos,i))
    if(g.finish[2*index+1]===70&&g.norm[3*index+2]>.9999&&
       [a,c,d].every(p=>Math.abs(p[2]-pz)<.00001&&Math.abs(p[0]-b.q)<=b.length/2&&Math.abs(p[1]-b.y)<.466)){
      targets.push(a.map((v,i)=>(v+c[i]+d[i])/3),a,c,d)
    }
    if(Math.max(a[2],c[2],d[2])<=pz+.00001)continue
    ahead.push([a,sub(c,a),sub(d,a)])
  }
  if(!expected||targets.length!==4*expected)flags.add(tag+' missing text '+targets.length/4+'/'+expected)
  caps+=targets.length/4
  const unique=[...new Map(targets.map(v=>[v.join(),v])).values()]
  for(const offset of [-9,-5,0,5,9])for(const [h,reach] of [[1.65,8.02],[2.09,11.39]]){
    const eye=[b.q+offset,h,z+reach]
    for(const t of unique){
      rays++
      const d=sub(t,eye)
      for(const [a,u,v] of ahead){
        const q=cross(d,v),den=dot(u,q)
        if(Math.abs(den)<1e-10)continue
        const k=sub(eye,a),m=cross(k,u),s=dot(v,m)/den
        if(s<=1e-5||s>=.99999)continue
        const x=dot(k,q)/den,y=dot(m,d)/den
        if(x<0||y<0||x+y>1)continue
        flags.add(tag+' from '+fmt(eye)+' hidden by '+fmt(a))
        break
      }
    }
  }
}
for(const theme of themes)for(const ch of levels){
  const d=+ch
  for(const id of [16,17,18,19,20,21,22,23,124,125,126,127,128,129,130,131,132,133,134,135]){
    const i=estateIndex(id),lease=clients[i],words=lease.front??legacy[i]
    if(lease.use||!words)throw Error('housing '+id)
    const street=new Works(),z=lease.size[1]-2.85
    housing(buildingWorks(street,theme),theme,i,d)
    for(const s of [-1,1]){
      const name=words[s===lease.direction?0:1]
      const b=marketBay(theme,s,lease.size[0]-.6,name)
      const tag=[theme,id,d,b.role,name].join('/')
      mounted(tag,theme,d,b)
      sight(tag,street.g,b,z,theme)
      boards++
    }
  }
}
for(const [key,list] of cost)console.log(key,list.length,'tri',Math.min(...list),Math.max(...list))
console.log({boards,caps,rays,profiles:profiles.size,flags:flags.size})
for(const f of [...flags].slice(0,+(process.env.LIMIT??90)))console.log(f)
if((!rays||flags.size)&&process.env.STRICT!=='0')process.exitCode=1
