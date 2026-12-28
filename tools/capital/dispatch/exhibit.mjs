// Node 24. THEMES=alpine node tools/capital/dispatch/exhibit.mjs
// Local hall coordinates from the published #95 hall glass and #107
// exterior poses. Only the signed room, its support and the ship are built.
import assert from 'node:assert/strict'
import { Works,library } from '../terrace/load.mjs'
import { capture,examine } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { tri,contact } from '../infrastructure/contact.mjs'
const {baseline:h}=await library('showrooms/survey.ts')
const {drawing}=await library('showrooms/stock.ts')
const {buildingWorks}=await library('fabric/surfaces.ts')
const {windows}=await library('showrooms/glass.ts')
const {casework}=await library('showrooms/frame.ts')
const {housing}=await library('showrooms/housing.ts')
const {outworks}=await library('showrooms/outworks.ts')
const {dais}=await library('showrooms/paving.ts')
const {station}=await library('fabric/local.ts')
const {explorer}=await library('products/explorers.ts')
const eyes={
  alpine:[[6669.083919599283,2755.7110757612645,408,-.073729363821621,-.9972782865932954],
    [6869.8951,625.5598,2869.1764],[6712.9999,582.758,2735.4145],[6720.9118,585.6395,2732.833]],
  ice:[[4134.8556343559,5425.980872560197,408,-.953696686755512,.30077006112902743],
    [3991.0353,630.393,5642.6992],[4144.5251,582.758,5473.3841],[4145.2208,585.6395,5481.6773]],
  badlands:[[797,-2755,456,1,0],
    [752.2134,678.393,-3004.9404],[773.5208,630.758,-2797.3],[770.3629,633.6395,-2805]]
}
const hall={width:2*h.u,height:h.height,depth:2*h.v,placement:{mount:'wall',underside:h.floor-9},
  draw(w,theme,lod){outworks(drawing(w,theme,h,lod))}}
const xyz=p=>p.map(v=>Number(v.toFixed(3))).join(',')
const describe=p=>p.method+'('+xyz(p.low.map((v,k)=>(v+p.high[k])*.5))+')'
const near=(a,b)=>a.low.every((v,k)=>v<=b.high[k]+.00012&&b.low[k]<=a.high[k]+.00012)
const outside=(a,b)=>Math.max(0,a,-b)
const at=(p,i)=>p.slice(3*i,3*i+3)
const partsOf=(g,ops,first)=>{
  const idx=[],active=[]
  for(const p of ops){
    p.fresh=p.start>=first
    if(p.fresh)p.method='outer-'+p.method
    p.take=p.fresh||p.high[1]>163.9&&(p.high[2]>48.8||p.low[2]<-48.8)
    if(p.take){p.faces=[];active.push(p)}
  }
  let op=0
  for(let i=0;i<g.idx.length;i+=3){
    const a=g.idx[i],b=g.idx[i+1],c=g.idx[i+2]
    while(a>=ops[op].end)op++
    const p=ops[op]
    if(!p.take)continue
    idx.push(a,b,c)
    p.faces.push(tri(at(g.pos,a),at(g.pos,b),at(g.pos,c)))
  }
  return {idx,active}
}

// Every new assembly needs a true narrow-phase path into the existing
// envelope. A floating sign or cap cannot pass on its AABB alone.
function attachment(active,issues) {
  const building={}
  building.parent=building
  for(const p of active)p.parent=p.fresh?p:building
  const root=p=>{while(p.parent!==p){p.parent=p.parent.parent;p=p.parent}return p}
  const sorted=[...active].sort((a,b)=>a.low[0]-b.low[0])
  for(let i=0;i<sorted.length;i++){
    const a=sorted[i]
    for(let j=i+1;j<sorted.length;j++){
      const b=sorted[j]
      if(b.low[0]>a.high[0]+.00012)break
      if(!a.fresh&&!b.fresh||root(a)===root(b)||!near(a,b))continue
      if(!a.faces.some(p=>near(p,b)&&b.faces.some(q=>contact(p,q))))continue
      if(root(b)===building)root(a).parent=building
      else root(b).parent=root(a)
    }
  }
  for(const p of new Set(active.map(root)))if(p!==building)issues.push('loose '+describe(p))
}

// Conservative segment versus every new member, so an unobstructed
// projection cannot rely on a hole between two tessellation samples.
function crosses(p,a,b){
  let lo=0,hi=1
  for(let i=0;i<3;i++){
    const d=b[i]-a[i]
    if(Math.abs(d)<1e-9){if(a[i]<p.low[i]||a[i]>p.high[i])return false;continue}
    const u=(p.low[i]-a[i])/d,v=(p.high[i]-a[i])/d
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))
    if(lo>hi)return false
  }
  return true
}

let jobs=0,flags=0
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const [[x,z,base,c,s],...views]=eyes[theme]
  const [external,inside,sight]=views.map(([u,a,v])=>[(u-x)*c-(v-z)*s,a-base,(u-x)*s+(v-z)*c])
  for(const lod of [0,1,2]){
    const proof=examine(hall,theme,lod,true),issues=new Set(proof.issues)
    const host=new Works(),g=host.g,finish=capture(host)
    const d=drawing(buildingWorks(host,theme),theme,h,lod)
    housing(d,0);casework(d)
    const first=g.pos.length/3-proof.vertices
    const ops=finish()
    assert(ops.some(p=>p.start===first),'missing frame hook')
    const {idx,active}=partsOf(g,ops,first)
    const frame=active.filter(p=>p.fresh)
    const n=frame.reduce((a,b)=>a+b.faces.length,0)
    assert.equal(n,proof.triangles)
    const expected=theme==='ice'?5:theme==='badlands'?6:4
    let charted=0
    for(let j=first*2;j<g.uv.length;j+=2){
      const v=g.uv[j+1]
      if(!Number.isFinite(v+g.uv[j]))issues.add('invalid UV')
      if(v===-1)continue
      if(Math.floor(v)!==expected)issues.add('wrong exposure zone '+v)
      charted++
    }
    if(!charted)issues.add('blank cladding')
    for(const conflict of skins({idx,pos:g.pos},ops))if(conflict.includes('outer-'))issues.add(conflict)
    const loose=[]
    attachment(active,loose)
    for(const m of loose)issues.add(m)
    let gap=Infinity
    const glass={p:[],axis:[],uv:[],spec:[],index:[]}
    windows(glass,{lot:[0,0,h.u,h.v,0,h.height,1,0],hall:h})
    assert.equal(glass.index.length,312,'Long Arc seal survey changed')
    for(const p of frame){
      if(p.high[1]<=h.floor||p.low[1]>=h.soffit)continue
      const u=outside(p.low[0],p.high[0]),v=outside(p.low[2],p.high[2])
      const clear=Math.max(u-h.x,v-h.z,(u+v-h.x-h.z+h.cut)/Math.SQRT2)
      if(clear<1.2)issues.add('room intrusion '+describe(p))
      gap=Math.min(gap,clear)
      if(u<67.7&&p.low[1]<h.soffit-1.3&&p.high[1]>h.floor+.44)
        issues.add('central aperture '+describe(p))
      if(p.high[2]>0&&u<95.5&&p.low[1]<h.soffit-1.3&&p.high[1]>h.floor+.44)
        issues.add('face aperture '+describe(p))
    }
    let seen=0,covered=0
    function visible(a,b,what){
      seen++
      const hit=frame.find(p=>crosses(p,a,b))
      if(hit)issues.add(what+' blocked by '+describe(hit))
    }
    for(const side of [-1,1]){
      // Positive contact to the header, base and both reveal seals.
      // Use the real rear casing, never the primary window behind it.
      for(const x of [69.6,73.2,81.9,91.3,94.5])for(const y of [173.03,179,193,206,211.96]){
        const a=[x*side,y,-51.2],b=[x*side,y,-64.81]
        const ray=tri(a,b,[a[0]+.0001,y+.0001,a[2]])
        if(frame.some(p=>near(p,ray)&&p.faces.some(t=>contact(t,ray))))covered++
        else issues.add('unsealed back '+xyz(a))
      }
      for(const x of [-24,-12,0,12,24])for(const y of [213.86,216.86,219.86]){
        const point=[x,y,side*52.802]
        visible([0,216.86,side*170],point,'lockup')
        if(side<0)visible(external,point,'#107 lettering')
      }
    }
    for(const dx of [-6,-3,0,3,6])for(const dy of [-1,0,5,9]){
      visible(inside,sight.map((v,j)=>inside[j]+4*(v-inside[j]+[dx,dy,0][j])),'#95 glass')
    }
    const ship=new Works()
    station(ship,0,h.floor+dais,0,h.turn,()=>explorer(ship,theme,h.id,lod))
    const p=ship.g.pos
    assert(p.length>0)
    const stride=3*Math.max(1,Math.floor(p.length/(3*210)))
    for(let j=0;j<p.length;j+=stride){
      const v=p.slice(j,j+3)
      visible(external,v,'#107 ship')
      visible([5,202,221],v,'public face')
    }
    console.log(theme,lod,{outer:n,parts:frame.length,charted,glassGap:+gap.toFixed(3),covered,seen,
      top:proof.high[1],front:proof.high[2],flags:issues.size})
    jobs++
    if(issues.size){flags++;console.log([...issues].slice(0,32))}
  }
}
console.log({jobs,flags})
if(flags)process.exitCode=1
