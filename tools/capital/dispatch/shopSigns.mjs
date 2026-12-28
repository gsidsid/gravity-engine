// Hosted fit, attachment and road/passage text rays. Test the actual
// installed passage as well as each case on the bench.
import {Works,library} from '../terrace/load.mjs'
import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands} from '../infrastructure/contact.mjs'
const {nameCase}=await library('fitout/supportsCase.ts')
const {address,warm}=await library('../urban/fronts/site.ts')
const {passage}=await library('../urban/fronts/passage.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {cross,dot,sub}=await library('../vessel/geometry.ts')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const levels=process.env.DETAIL??'12'
const at=(a,i)=>a.slice(3*i,3*i+3)
const flags=new Set(),counts=new Map(),seen=new Set()
let rays=0,cases=0,type=0
const fmt=p=>p.map(v=>+v.toFixed(4)).join(',')
const ref=p=>p.method+'('+fmt(p.low.map((v,i)=>(v+p.high[i])*.5))+')'
function line(tag,g,targets,eyes,normal){
  if(!targets.length){flags.add(tag+' missing caps');return}
  const front=dot(targets[0],normal),obstacles=[]
  for(let j=0;j<g.idx.length;j+=3){
    const [a,b,c]=g.idx.slice(j,j+3).map(i=>at(g.pos,i))
    if(Math.max(dot(a,normal),dot(b,normal),dot(c,normal))<front+.00001)continue
    obstacles.push([a,sub(b,a),sub(c,a)])
  }
  for(const eye of eyes){
    const from=obstacles.map(([a,u,v])=>{const h=sub(eye,a),m=cross(h,u);return [a,u,v,h,m,dot(v,m)]})
    outer:for(const t of targets){
      rays++
      const d=sub(t,eye)
      for(const [a,u,v,h,m,r] of from){
        const q=cross(d,v),p=dot(u,q)
        if(Math.abs(p)<1e-9)continue
        const k=r/p
        if(k<1e-5||k>.99999)continue
        const x=dot(h,q)/p,y=dot(d,m)/p
        if(x<0||y<0||x+y>1)continue
        flags.add(tag+' eye '+fmt(eye)+' obscured by '+fmt(a)+' toward '+fmt(t))
        continue outer
      }
    }
  }
}
for(const theme of themes)for(const detail of levels)for(let i=0;i<12;i++){
  const d=+detail,street=new Works(),world=address(buildingWorks(street,theme),theme,i,d)
  passage(world)
  for(const inside of [false,true])for(const s of [-1,1]){
    const w=new Works(),record=capture(w),b=address(buildingWorks(w,theme),theme,i,d)
    const {edge,front,back,side,ceiling}=b
    const width=inside?front-back:edge-side,wide=Math.min(11.81,width*.396)
    const entry=(inside?b.plan.hall:b.plan.street)[s<0?0:1]
    const trim=['clinic','garden'].includes(entry[1])?b.p.trim:b.ink
    const sign=inside||['repair','parts'].includes(entry[1])?b.light:warm
    const plan=nameCase(b,0,wide,s,entry,inside,trim,sign)
    const {name,kind,z,reach}=plan
    const g=w.g,parts=record(),tag=theme+'/'+(90+i)+'/'+d+'/'+name
    const key=[theme,d,inside?'indoor':'street',kind].join('/')
    seen.add(kind)
    cases++
    const list=counts.get(key)??[]
    list.push(g.idx.length/3);counts.set(key,list)
    if(!g.idx.length||![g.pos,g.norm,g.uv,g.finish].every(v=>v.every(Number.isFinite)))flags.add(tag+' buffer')
    for(const p of parts)if(Math.max(-p.low[0],p.high[0])>wide/2+.426||p.low[1]<(inside?3.389:3.49)||
        p.high[1]>ceiling+.041||p.low[2]<-.459||p.high[2]>reach+.319)
      flags.add(tag+' outside '+ref(p)+' '+fmt(p.low)+' '+fmt(p.high))
    for(const hit of skins(g,parts))flags.add(tag+' overlap '+hit)
    const face=z+(d===2?.027:.014)
    // A printed sign at middle distance is a zero-thickness decal. At
    // pedestrian distance every single metal letter must touch its case.
    for(const group of islands(g,parts)){
      const print=!inside&&d===1&&group.every(p=>p.method==='face'&&
        Math.abs(p.low[2]-face)<1e-5&&Math.abs(p.high[2]-face)<1e-5&&g.finish[2*p.start+1]===70)
      if(!print)flags.add(tag+' loose '+group.length+' '+group.slice(0,4).map(ref).join(' '))
    }
    const letters=[]
    for(let j=0;j<g.idx.length;j+=3){
      const ids=g.idx.slice(j,j+3),[a,b,c]=ids.map(k=>at(g.pos,k))
      const n=cross(sub(b,a),sub(c,a)),area=Math.hypot(...n)
      if(!(area>1e-10)||ids.some(k=>dot(n,at(g.norm,k))>-.63*area))flags.add(tag+' winding '+fmt(a))
      if(g.finish[2*ids[0]+1]===70&&[a,b,c].every(v=>Math.abs(v[2]-face)<.00001))
        letters.push(a.map((x,k)=>(x+b[k]+c[k])/3))
    }
    if(inside&&d===1)continue
    type+=letters.length
    const base=-s*width*.174
    const locate=([x,y,z])=>inside?[s*(side-z),y,(front+back)*.5+s*(base+x)]:
      [s*(edge+side)*.5+base+x,y,front+z]
    const eyes=(inside?[-4.8,0,4.8]:[-7.6,-3.6,0,3.6,7.6]).map(u=>locate([u+plan.x,1.65,face+(inside?3.85:7.8)]))
    line(tag,street.g,letters.map(locate),eyes,inside?[-s,0,0]:[0,0,1])
  }
}
for(const [name,list] of counts)console.log(name,list.length,'tri',Math.min(...list),Math.max(...list))
console.log({cases,styles:seen.size,type,rays,flags:flags.size})
for(const item of [...flags].slice(0,+(process.env.LIMIT??100)))console.log(item)
if((!rays||flags.size)&&process.env.STRICT!=='0')process.exitCode=1
