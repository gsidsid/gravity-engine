// Hosted only. THEMES=badlands node tools/capital/dispatch/kerbViews.mjs seatplan/live.json
// Survey unchanged street lighting seats closest to the two #337b cars
// and to the corresponding cinema streets in the other two cities.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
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
     if(item.id==='street lantern'&&q.y===0)candidates.set(i+'/'+q.x+'/'+q.z,{...item,i,q})
   }
   for(let j=w[8];j<w[8]+w[9];j++)clips.push({lot:building(w,address(street,j)),id:'frontage'})
   sets.set(i,clips)
 }
 return list.flatMap(i=>sets.get(i))
}
const blockers=[]
function rank(a){
 const blockers=nearby(a.eye),out=[]
 for(const candidate of candidates.values()){
   const {i,lot}=candidate
   if(abs(lot[4]-a.eye[1])>3)continue
   const pos=world(lot,a.pose??[0,h-.3,0])
   const distance=Math.hypot(...sub(pos,a.eye))
   if(distance>96)continue
   const projected=a.at?project(a,pos):undefined
   const shift=projected?Math.hypot(projected[0]-a.aim[0],projected[1]-a.aim[1]):0.
   const hidden=blockers.some(b=>b.lot!==lot&&inBox(b.lot,a.eye,pos,.015))
   const score=shift+(i!==a.ward ? .73:0)+(projected?.[2]<.25?2:0)+(hidden ? .27:0)+distance/(projected?1700:97)
   out.push({i,lot,score,projected,distance,hidden,q:candidate.q})
 }
 out.sort((a,b)=>a.score-b.score)
 assert(out.length,'no local fixtures on live ward '+a.ward)
 console.log(a.id,out.slice(0,4).map(({i,lot,projected,hidden,distance})=>
   [i,round(lot.slice(0,2)),round(projected??[]),hidden,+distance.toFixed(2)]))
 return out
}
const original=anchors.map(rank)
for(const list of sets.values())blockers.push(...list)
const kitData=new Works()
kit.lighting.build(kitData,true)
const {idx,pos}=kitData.g,rig=[],p=i=>pos.slice(i*3,i*3+3)
for(let j=0;j<idx.length;j+=3){
 const a=p(idx[j]),b=p(idx[j+1]),c=p(idx[j+2])
 rig.push({a,e:sub(b,a),f:sub(c,a),lamp:kitData.g.finish[2*idx[j]+1]===70})
}
function cast(eye,point){
 const v=sub(point,eye)
 let depth=1.002,lens=false
 for(const {a,e,f,lamp} of rig){
   const q=cross(v,f),det=dot(e,q)
   if(abs(det)<1e-10)continue
   const d=sub(eye,a),s=dot(d,q)/det
   if(s<0||s>1)continue
   const k=cross(d,e),t=dot(k,v)/det
   if(t<0||t+s>1)continue
   const r=dot(f,k)/det
   if(r>1e-5&&r<depth){depth=r;lens=lamp}
 }
 return lens&&abs(depth-1)<.0004
}
const photos=[],probes=[]
function frame(name,pool,wide,aim,fov,visible,nearLens=-1){
 for(const seat of pool.slice(0,18)){
  const {lot}=seat
  const close=blockers.filter(b=>Math.abs(b.lot[4]-lot[4])<12&&b.lot!==lot&&
    Math.hypot(lot[0]-b.lot[0],lot[1]-b.lot[1])<26+Math.hypot(b.lot[2],b.lot[3]))
  for(const test of wide){
    const from=world(lot,test),at=world(lot,aim)
    if(close.some(b=>inBox(b.lot,from,at,.07)))continue
    const view={eye:test,at:aim,fov},seen=[]
    for(const [i,v] of lamps.entries()){
      const [a,b,z]=project(view,v)
      if(z<.01||a<.01||b<.01||a>.99||b>.99||v[1]<=test[1])continue
      if(close.some(b=>inBox(b.lot,from,world(lot,v),.035)))continue
      if(cast(test,v))seen.push(i)
    }
    if(seen.length<visible||nearLens>=0&&!seen.includes(nearLens))continue
    const pose={name:town+'-kerb-'+name,from:round(from),at:round(at),metric:true,fov,wait:164}
    photos.push(pose)
    const rec={pose,ward:seat.i,station:round(lot),turn:seat.q.turn,lenses:seen,
      count:close.length,camera:test}
    probes.push(rec)
    console.log(name,'ward',seat.i,'local',test,'centre rays',seen)
    return
  }
 }
 assert.fail('blocked '+name)
}
function sides(...eyes){
 return eyes.flatMap(([x,y,z])=>[[x,y,z],[-x,y,z]])
}
const front=original[0],rear=original.at(-1)
frame('avenue',front,sides([-12.97,1.48,4.944],[-9.64,1.482,4.31],[-11.08,1.671,3.27]),
  [0,h*.587,1.11],.862,2)
frame('knee',front,sides([4.833,h-1.987,.994],[4.541,h-1.743,2.271],[4.524,h-1.332,1.64]),
  [0,h-.116,1.708],.684,1)
frame('head',front,sides([1.871,h-1.84,4.839],[1.396,h-1.762,4.171]),
  [0,h-.194,3.324],.731,1,1)
frame('backarm',rear,sides([-1.946,d-1.647,-1.788],[-2.879,d-1.519,.104],[-1.73,1.65,-.661]),
  [0,d-.164,-.912],.828,1,2)
frame('signal',rear,sides([3.673,1.65,1.99],[3.844,1.676,1.236],[-3.45,1.63,-.862]),
  [0,2.529,-.298],1.087,0)
frame('across',rear,sides([-6.072,1.65,8.526],[-5.1,1.49,9.47],[-4.124,1.558,10.068]),
  [0,h*.629,1.177],.969,2)
writeFileSync('kerbViews.json',JSON.stringify(photos,null,2))
writeFileSync('kerbLocations.json',JSON.stringify({probes,seeds:anchors},null,2))
console.log('views',photos.length,'checked original source meshes',rig.length)
