// Hosted only. THEMES=badlands node tools/capital/dispatch/merchantGoods.mjs seatplan/live.json
// PLAN consumes merchantGoods.json. Every pose is fixed at walking height
// and targets the first two bays of an installed cabinet, behind the film.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {forecourt}=await library('layers/forecourt.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {sub,dot,cross,unit}=await library('../vessel/geometry.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
const [gx,gz,,,,,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
interchanges(street)
const {abs,min,max,hypot,tan,atan}=Math
const plans=[],diagnostic=[],poses=new Set(),failures={}
const keys=new Map([['TOOL HIRE','drives'],['BATHS','thermal'],['STEAM PRESS','platen']])
const round=p=>p.map(v=>+v.toFixed(5))
const failure=k=>{failures[k]=(failures[k]??0)+1;return false}
function world([a,b,,,floor,,c,s],[x,y,z]){return [a+x*c+z*s,floor+y,b-x*s+z*c]}
function local([x,z,,,y,,c,s],[u,a,v]){return [(u-x)*c-(v-z)*s,a-y,(u-x)*s+(v-z)*c]}
function fixture(w,{piece:p,x,y,z,turn}){
  const a=turns[turn],b=turns[(turn+3)%4],c=w[6],s=w[7]
  const [X,Y,Z]=world(w,[x,y,z])
  return {lot:[X,Z,p.width*.5,p.depth*.5,Y,p.height,c*a-s*b,c*b+s*a],piece:p,id:p.model??p.id}
}
function inBox(lot,a,b,pad=.08){
  const [,,w,h,,height]=lot
  const x=local(lot,a),q=local(lot,b)
  let l=0,r=1
  for(let i=0;i<3;i++){
    const low=i===1?-pad:-(i===0?w:h)-pad,high=(i===0?w:i===1?height:h)+pad
    const d=q[i]-x[i]
    if(abs(d)<1e-7){if(x[i]<low||x[i]>high)return false;continue}
    const p=(low-x[i])/d,e=(high-x[i])/d
    l=max(l,min(p,e));r=min(r,max(p,e))
    if(l>r)return false
  }
  return true
}

// First sample along the glass normal, onto real cupboard contents. The
// foreground checks then measure how many of those points can still be
// seen from each candidate shoulder, including opaque internal fittings.
function inventoryRays(g,q,left,right){
  const tri=[],{pos,idx}=g
  const v=p=>pos.slice(p*3,p*3+3)
  for(let i=0;i<idx.length;i+=3){
    const a=v(idx[i]),b=v(idx[i+1]),c=v(idx[i+2])
    if(min(a[2],b[2],c[2])>q.liner+.004||max(a[0],b[0],c[0])<left-.34||
      min(a[0],b[0],c[0])>right+.34||max(a[1],b[1],c[1])<q.sill-.08||
      min(a[1],b[1],c[1])>q.head+.09)continue
    const u=sub(b,a),v1=sub(c,a),n=cross(u,v1)
    tri.push({a,u,v:v1,n})
  }
  function clear(eye,p){
    const d=sub(p,eye)
    for(const {a,u,v,n} of tri){
      const det=dot(d,n)
      if(abs(det)<1e-10)continue
      const f=sub(a,eye),t=dot(f,n)/det
      if(t<.000001||t>=.99994)continue
      const h=cross(f,d)
      const r=dot(v,h)/det,s=-dot(u,h)/det
      if(r>=0&&s>=0&&r+s<=1)return false
    }
    return true
  }
  const groups=[[],[]]
  for(let side=0;side<2;side++){
    for(let i=0;i<7;i++)for(let j=0;j<9;j++){
      const width=q.bars[side+1]-q.bars[side]
      const x=q.span*(.5-q.bars[side]-width*(.123+.125*i))
      const y=q.sill+(q.head-q.sill)*(.12+.095*j)
      let first=Infinity
      for(const {a,u,v,n} of tri){
        if(abs(n[2])<1e-9)continue
        const dx=x-a[0],dy=y-a[1]
        const r=(dx*v[1]-dy*v[0])/n[2],s=(dy*u[0]-dx*u[1])/n[2]
        if(r<0||s<0||r+s>1)continue
        first=min(first,a[2]+r*u[2]+s*v[2])
      }
      if(first>q.glass+.001&&first<q.liner-.061)groups[side].push([x,y,first])
    }
  }
  return {clear,groups,triangles:tri.length}
}

function lens(k,item,w,ward,others){
  const {piece,lot}=item,q=piece.window
  const left=q.span*(.5-q.bars[2]),right=q.span*.5
  const t=new Works()
  piece.build(t,true)
  forecourt(t,theme,piece,true)
  const {clear,groups,triangles}=inventoryRays(t.g,q,left,right)
  if(groups.some(g=>g.length<8))return failure(k+' empty')
  const focus=[(left+right)*.5,(q.sill+q.head)*.5,q.glass+.19]
  const span=max((right-left)/1.54,(q.head-q.sill)*1.214)
  const margin=[left+.061,right-.061].flatMap(x=>[q.sill+.063,q.head-.085].map(y=>[x,y,q.glass]))
  const active=others.filter(o=>o!==item&&o.lot[4]<lot[4]+q.head+.2&&o.lot[4]+o.lot[5]>lot[4]+.81&&
    hypot(lot[0]-o.lot[0],lot[1]-o.lot[1])<hypot(o.lot[2],o.lot[3])+12)
  for(const [z,s] of [[2.53,.19],[2.61,-.213],[2.96,.099],[2.94,-.11],[3.32,0],[2.35,.017]]){
    const eye=[focus[0]+s*z,1.65,q.glass-z],from=world(lot,eye),at=world(lot,focus)
    const here=local(w,from)
    if(abs(here[0])>w[2]-.49||abs(here[2])>w[3]-.49||abs(here[1]-1.65)>.087){failure(k+' off street');continue}
    const f=unit(sub(focus,eye)),r=unit(cross([0,1,0],f)),up=cross(f,r)
    const fov=max(.64,min(1.158,2*atan(span*.53/z)))
    if(margin.some(p=>{
      const d=sub(p,eye),extent=dot(f,d)*tan(fov*.5)
      return abs(dot(d,up))>.98*extent||abs(dot(d,r))>1.698*extent
    })){failure(k+' crops');continue}
    if(active.some(o=>inBox(o.lot,from,from,.329)||margin.some(p=>inBox(o.lot,from,world(lot,p)))))
      {failure(k+' street obstruction');continue}
    const visible=groups.map(g=>g.filter(p=>clear(eye,p)).length)
    if(visible.some((n,i)=>n<groups[i].length*.62)){failure(k+' case obstruction');continue}
    const name=town+'-goods-'+k
    plans.push({name,from:round(from),at:round(at),fov:+fov.toFixed(5),metric:true,wait:144})
    diagnostic.push({name,owner:item.id,ward,checked:groups.map(g=>g.length),visible,triangles,
      lot:round(lot),eye:round(eye),span:+span.toFixed(3),height:here[1]})
    poses.add(k)
    return true
  }
  return false
}

const wards=[]
for(const [i,w] of street.wards.entries())if(w[9]){
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
for(const {i,w}of wards){
  const seats=furnish(w,street,kit).map(p=>fixture(w,p))
  const targets=seats.filter(({piece})=>keys.has(piece.window?.name)&&!poses.has(keys.get(piece.window.name)))
  if(!targets.length)continue
  const others=[...seats]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(a[4])others.push({lot:building(w,a)})
  }
  for(const item of targets){
    const k=keys.get(item.piece.window.name)
    if(!poses.has(k))lens(k,item,w,i,others)
  }
  if(poses.size===keys.size)break
}
const missing=[...keys.values()].filter(k=>!poses.has(k))
console.log(JSON.stringify({theme,missing,rejected:failures,diagnostic},null,2))
writeFileSync('merchantGoods.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('merchantGoods-survey.json',JSON.stringify(diagnostic,null,2)+'\n')
assert.equal(missing.length,0)
