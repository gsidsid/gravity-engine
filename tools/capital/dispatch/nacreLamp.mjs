// Hosted. THEMES=badlands SHEET=1 node tools/capital/dispatch/nacreLamp.mjs seatplan/live.json
// The third Nacre slot in #337b was drawn by a resident outline next
// to Vesper, but already streamed at the Nami cut. Check both.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library,root} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {sub,cross,unit}=await library('../vessel/geometry.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site?.capital??signed
const [,,,,,,code]=city.gate
const theme=['alpine','badlands','ice'][code],town=['range','copper','frost'][code]
if(process.env.THEMES)assert(process.env.THEMES.split(',').includes(theme),'seatplan climate mismatch')
const street=streetPlan(city),kit=inventory(theme),turns=[1,0,-1,0]
interchanges(street)
const {abs,min,max,tan}=Math

const round=p=>p.map(v=>+v.toFixed(5))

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




const {dot}=await library('../vessel/geometry.ts')
const [h,d,lamps]=[
 [8.46,4.35,[[-.093,8.13,2.44],[.061,8.2,3.83],[0,4.11,-1.33]]],
 [8.83,4.84,[[0,8.41,2.27],[0,8.54,3.84],[0,4.51,-1.26]]],
 [7.64,4.19,[[0,7.17,2.25],[0,7.30,3.77],[0,3.94,-1.22]]]
][code]
const cinema=code===0?[-3472.12342,361.65,2582.94615]:[-1590.25115,481.65,-3794.69197]
const anchors=code===1?[
 {id:'vesper',ward:931,eye:[869.39074,432.67846,-6017.71564],at:[865.52987,432.70424,-6014.94503],fov:.885372,
   pose:[0,h-1.66,0],aim:[.191,.167]},
 {id:'nami',ward:424,eye:[627.6574,361.38487,5722.55859],at:[628.07444,360.88436,5727.57894],fov:.821913,
   pose:[0,d-.059,-.213],aim:[.86,.084]},
]:[{id:'cinema',ward:code===0?202:298,eye:cinema}]
function project(a,p){
 const f=unit(sub(a.at,a.eye)),r=unit(cross(f,[0,1,0])),u=cross(r,f),v=sub(p,a.eye)
 const w=dot(f,v)
 const b=.5/tan(.5*a.fov)
 return [.5+dot(r,v)*b*9/(16*w),.5-dot(u,v)*b/w,w]
}
const candidates=new Map(),sets=new Map()
function nearby([u,y,v]){
 const list=[]
 for(let j=0;j<street.wards.length;j++){
   const w=street.wards[j]
   if(abs(w[4]-y)>3)continue
   const [x,,z]=local(w,[u,y,v])
   if(abs(x)>w[2]+43||abs(z)>w[3]+43)continue
   list.push(j)
 }
 for(const i of list){
   if(sets.has(i))continue
   const w=street.wards[i],clips=[],makers=furnish(w,street,kit)
   for(const q of makers)if(q.y<11){
     const item=fixture(w,q)
     clips.push(item)
     if(q.piece===kit.flags[3]&&q.y===0)candidates.set(i+'/'+q.x+'/'+q.z,{...item,i,q})
   }
   for(let j=w[8];j<w[8]+w[9];j++)clips.push({lot:building(w,address(street,j)),id:'frontage'})
   sets.set(i,clips)
 }
 return list.flatMap(i=>sets.get(i))
}

import {capture} from '../terrace/check.mjs'
import {skins} from '../terrace/skins.mjs'
import {islands,contact} from '../infrastructure/contact.mjs'
import {createRequire} from 'node:module'
const sharp=process.env.SHEET==='1'?createRequire(new URL('station.ts',root))('sharp'):null
const failures=new Map()
const check=(ok,tag,...args)=>{if(!ok&&!failures.has(tag))failures.set(tag,args)}
const W=744,H=420,gap=3
const series=(a,b,t)=>a+(b-a)*t
const at=(a,i)=>a.slice(3*i,3*i+3)
const shots=[]
function match(anchor){
 const clips=nearby(anchor.eye),best=anchor.id==='vesper'?[.6,.073]:[.49,.06]
 const matches=[]
 for(const {i,lot,q} of candidates.values()) {
   if(i!==anchor.ward)continue
   const at=world(lot,[0,4.978,0]),visible=project(anchor,at)
   const proj=(u,v,t)=>project(anchor,world(lot,[u,v,t])).slice(0,2)
   const arms=[proj(0,3.22,-.323),proj(0,3.22,.323)]
   const off=Math.hypot(visible[0]-best[0],visible[1]-best[1])
   const hidden=clips.some(b=>b.lot!==lot&&inBox(b.lot,anchor.eye,at,.031))
   matches.push({i,x:q.x,z:q.z,from:round(local(lot,anchor.eye)),lot:round(lot),projection:round(visible),
     bottom:round(proj(0,4.63,0)),top:round(proj(0,5.32,0)),arms:arms.map(round),off,hidden})
 }
 matches.sort((a,b)=>a.off-b.off)
 console.log(anchor.id,matches[0])
 if(!matches.length){check(false,anchor.id+' real marquee missing');return}
 const placed=matches[0]
 const limit=anchor.id==='vesper'?.039:.171
 check(placed.off<limit&&!placed.hidden&&placed.projection[2]>0,anchor.id+' projection',placed)
 const lot=placed.lot
 for(const [i,eye] of [[0,[1.27,1.65,5.987]],[1,[2.89,4.2,1.36]]]){
    const from=world(lot,eye),at=world(lot,[0,4.894,0])
    const blockers=clips.filter(b=>Math.hypot(b.lot[0]-lot[0],b.lot[1]-lot[1])>.001)
    if(blockers.some(b=>inBox(b.lot,from,at,.021)))continue
    shots.push({name:'nacre-'+anchor.id+(i?'-pilot':'-ground'),from:round(from),at:round(at),metric:true,fov:i?.735:.903,wait:162})
 }
}
if(code===1)for(const a of anchors)match(a)
writeFileSync('nacreViews.json',JSON.stringify(shots,null,2))
function image(w,from,target,fov){
  const f=unit(sub(target,from)),r=unit(cross(f,[0,1,0])),u=unit(cross(r,f))
  const focal=(W*711/1264)*.5/Math.tan(.5*fov),clip=.15
  const projected=([a,b,c])=>[W*.5+focal*a/c,H*.5-focal*b/c,1/c]
  const depth=new Float64Array(W*H).fill(Infinity),features=new Uint8Array(depth.length)
  const data=Buffer.alloc(3*depth.length,170)
  function draw(a,b,c,rgb,feature){
    const u=sub(b,a),v=sub(c,a),D=u[0]*v[1]-u[1]*v[0]
    if(D<=1e-6)return
    const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(W,Math.ceil(Math.max(a[0],b[0],c[0])))
    const t=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),d=Math.min(H,Math.ceil(Math.max(a[1],b[1],c[1])))
    for(let y=t;y<d;y++)for(let x=l;x<r;x++){
      const dx=x+.5-a[0],dy=y+.5-a[1],i=(dx*v[1]-dy*v[0])/D,k=(u[0]*dy-u[1]*dx)/D
      if(i<0||k<0||i+k>1)continue
      const z=1/(a[2]+i*u[2]+k*v[2]),j=x+y*W
      if(z>=depth[j])continue
      depth[j]=z
      features[j]=feature
      for(let f=0;f<3;f++)data[j*3+f]=rgb[f]
    }
  }
  {
    const {g}=w,coords=[]
    for(let i=0;i<g.pos.length;i+=3){
      const q=sub(g.pos.slice(i,i+3),from)
      coords.push([dot(q,r),dot(q,u),dot(q,f)])
    }
    for(let k=0;k<g.idx.length;k+=3){
      const ids=[g.idx[k],g.idx[k+1],g.idx[k+2]]
      const v=ids.map(i=>coords[i])
      if(v.every(p=>p[2]<=clip))continue
      const poly=[]
      for(let j=0;j<3;j++){
        const a=v[j],b=v[(j+1)%3]
        if(a[2]>=clip)poly.push(projected(a))
        if((a[2]<clip)!==(b[2]<clip)){
          const t=(clip-a[2])/(b[2]-a[2])
          poly.push(projected([series(a[0],b[0],t),series(a[1],b[1],t),clip]))
        }
      }
      const n=at(g.norm,ids[0]),view=Math.max(0,-dot(n,f))
      const stock=g.finish[2*ids[0]+1],pole=g.pos[ids[0]*3+1]
      const flag=stock===70?3:pole>=4.312&&pole<=5.623?2:1
      const light=flag===3?1.57:.512+.52*Math.max(0,n[1])+.51*Math.max(0,.81*n[1]+.58*dot(n,r)-.56*dot(n,f))+.231*view
      const rgb=g.tint.slice(ids[0]*4,ids[0]*4+3).map(v=>Math.min(255,Math.round(255*v*light)))
      for(let j=1;j<poly.length-1;j++)draw(poly[0],poly[j],poly[j+1],rgb,flag)
    }
  }
  const count=[0,0,0,0]
  for(let j=0;j<depth.length;j++){
    count[features[j]]++
    if(!Number.isFinite(depth[j]))continue
    let ao=0
    for(const k of [-1,1,-W,W,-W-1,-W+1,W-1,W+1]){
      if(depth[j+k]<depth[j]-.014)ao+=.029
      if(depth[j+4*k]<depth[j]-.063)ao+=.019
      if(depth[j+17*k]<depth[j]-.25)ao+=.014
    }
    for(let k=0;k<3;k++)data[j*3+k]*=1-ao
  }
  return {data,count}
}




const views=[],marquee=kit.flags[3]
const position=p=>[p.method,...round(p.low.map((x,j)=>(x+p.high[j])*.5))]
const meet=(a,b)=>a.tris.some(x=>b.tris.some(y=>contact(x,y)))
for(const lod of [0,1,2]){
 const id=theme+'/'+lod
 const w=new Works(),g=w.g,end=capture(w)
 if(!lod)marquee.far(w)
 else marquee.build(w,lod===2)
 const parts=end()
 for(const p of parts){
   // The sign painter yaws every completed part into the street frame.
   const pts=Array.from({length:p.end-p.start},(_,i)=>at(g.pos,p.start+i))
   p.low=p.low.map((_,j)=>min(...pts.map(q=>q[j])))
   p.high=p.high.map((_,j)=>max(...pts.map(q=>q[j])))
 }
 const target=p=>p.high[1]>2.465&&p.low[1]<7.023
 const selected=parts.filter(target)
 const detached=islands(g,parts).filter(t=>t.some(target))
 check(!detached.length,id+' loose',detached.slice(0,15).map(t=>[t.length,...t.slice(0,4).map(position)]))
 const post=selected.filter(p=>p.low[1]<2.2&&p.high[1]>7.32)
 check(post.length===2,id+' stiles',post.map(position))
 for(const p of post){
    check(parts.some(q=>q!==p&&q.low[1]<2.15&&q.high[1]>2.143&&meet(p,q)),id+' base bearing',position(p))
    check(parts.some(q=>q!==p&&q.low[1]>=7&&q.low[1]<7.42&&meet(p,q)),id+' head bearing',position(p))
 }
 const touch=skins(g,parts)
 // Focus on the changed stem and pilot. Also report separate register
 // for old plate lettering beyond the handoff at y=7.436.
 const changed=touch.filter(l=>[...l.matchAll(/\((-?[\d.]+),(-?[\d.]+),/g)].some(q=>+q[2]>=2.143&&+q[2]<=7.436))
 check(!changed.length,id+' overlaps',changed.length,changed.slice(0,12))
 const triangles=g.idx.length/3
 let total=0,emit=0,area=0,bright=0,under=0
 for(const p of selected){
   check(p.low[0]>=-1.08&&p.high[0]<=1.08&&p.low[2]>=-2.1&&p.high[2]<=2.1,id+' width',position(p))
   for(const t of p.tris){
     const a=t.a,b=t.b,c=t.c,n=cross(sub(b,a),sub(c,a))
     const d=Math.hypot(...n)
     check(d>1e-10&&Number.isFinite(d)&&at(g.norm,p.start).every(Number.isFinite),id+' finite',position(p))
     total++
   }
 }
 for(let i=0;i<g.idx.length;i+=3){
   const tri=g.idx.slice(i,i+3),k=tri[0],verts=tri.map(j=>at(g.pos,j)),[a,b,c]=verts
   const n=cross(sub(b,a),sub(c,a)),d=Math.hypot(...n)
   if(max(...verts.map(q=>q[1]))<=2.465||min(...verts.map(q=>q[1]))>=7.023)continue
   check(tri.every(j=>dot(n,at(g.norm,j))<0),id+' winding',verts)
   if(g.finish[2*k+1]!==70)continue
   const rgb=g.tint.slice(4*k,4*k+3)
   const power=4.1*max(...rgb)**2.2
   check(rgb[0]>rgb[1]*1.6&&power<2.045,id+' raw white diffuser',rgb,power)
   if(g.norm[3*k+1]<-.52)under+=d*.5
   area+=d*.5
   bright+=power*d*.5
   emit++
 }
 check(under<1e-5&&bright>.296&&bright<.994&&area>.293&&area<.613,id+' spill budget',under,bright,area)
 check(total<=[267,1040,2890][lod],id+' stem cost',total)
 console.log(id,{triangles,total,emit,area,bright,under,detached:detached.length,overlaps:touch.length,changed:changed.length})
 if(!sharp)continue
 for(const [eye,at,fov] of [[[1.16,4.263,3.191],[0,4.873,0],.676],[[2.987,5.286,.805],[0,4.947,0],.793]]){
    const {data,count}=image(w,eye,at,fov)
    check(count[3]>368,id+' luminous inserts missed',count)
    const j=views.length
    views.push({input:data,raw:{width:W,height:H,channels:3},left:j%2*(W+gap),top:Math.floor(j/2)*(H+gap)})
 }
}
if(sharp)await sharp({create:{width:W*2+gap,height:H*3+gap*2,channels:3,background:'#242628'}})
    .composite(views).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('nacre-'+theme+'.jpg')
console.log(JSON.stringify({flags:failures.size,issues:[...failures]}))
if(failures.size)process.exitCode=1
