// Hosted only. THEMES=badlands node tools/capital/dispatch/watchmakerWalk.mjs seatplan/live.json
// PLAN consumes watchmakerWalk.json. Every pose is fixed at walking height
// and measures occupied room depth through the installed glass.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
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
const {abs,min,max,hypot,atan}=Math
const plans=[],diagnostic=[],poses=new Set(),failures={}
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



const {address:sitePlan}=await library('../urban/fronts/site.ts')
const {merchant}=await library('merchants/shops.ts')
const {addressModel}=await library('../urban/models.ts')
const assets=Array.from({length:12},(_,i)=>sitePlan(new Works(),theme,i,2))
const wards=[]
for(const [i,w] of street.wards.entries()){
  if(!w[9])continue
  const lots=[],tenants=[]
  for(let j=w[8];j<w[8]+w[9];j++){
    const a=address(street,j)
    if(!a[4])continue
    const f=a[5],k=a[6],index=f-90
    const item={lot:building(w,a),f,k,id:'address '+j+' '+f}
    lots.push(item)
    if(index<0||index>=12)continue
    const b=assets[index]
    for(const hand of [-1,1])for(const inside of [false,true]){
      const unit=b.plan[inside?'hall':'street'][hand<0?0:1],maker=merchant(theme,...unit)
      const length=inside?b.front-b.back:b.edge-b.side,wide=min(length*.396,11.81)
      const x=inside?b.side*hand:hand*.5*(b.edge+b.side),z=inside?(b.front+b.back)/2:b.front
      const s=inside?-hand:0,c=inside?0:1
      const store=-hand*length*.174
      const xy=(u,y,d)=>[x+(u+store)*c+s*d,y,z+c*d-s*(u+store)]
      tenants.push({item,index,hand,inside,unit,maker,wide,xy,store})
    }
  }
  const rank=min(w[9],16)*.62+min(210,w[2],w[3])*.051-min(15,hypot(w[0]-gx,w[1]-gz)/1620)
  wards.push({i,w,lots,tenants,rank})
}
wards.sort((a,b)=>b.rank-a.rank)
function surroundings(row){
  if(!row.all){
    row.fixtures=furnish(row.w,street,kit).filter(x=>x.y<17).map(s=>fixture(row.w,s))
    row.all=row.lots.concat(row.fixtures)
  }
  return row.all
}

const districts={},available={},inventoryCounts={}
for(const row of wards)for(const item of row.tenants){
 const key=item.unit[0],tag=item.inside?'hall':'street'
 ;(districts[key]??=[]).push({...item,row,tag})
 inventoryCounts[key]=(inventoryCounts[key]??0)+1
}
const target=['SLIPWARE','FIRING','PANTRY','DINING','COFFEE','BAKEHOUSE','APRICOT','INTERVAL','SPRING','DAILIES','CLAY','BINDING','RILL BATHS','GROCER','CRESS','VALVES','FOLIO','SILK','CARGO','PHARMACY','RECOVERY','CHAIN FERRY','SEEDS','SPINDLE','LINEN','MENDING','STILL LAB','HERBS','ORDERS','PARCELS','WATER LAB','FITTING','DYES','COATS','STUDIO','PROGRAMMES','SAMPLES','RUE CLINIC','EDIT','FREIGHT','KEYS','TOOLS','PRESS','CANVAS','BOOKS','LOCKERS','THERAPY','BLUE RUN','WEIR STUDIOS','CODA','TREADLE']
function camera({row,item,inside,xy,wide,store,index,unit,hand,maker},wideAngle) {
 const {lot}=item
 const {w,i:ward}=row
 const key=unit[0].toLowerCase().replaceAll(' ','')+(wideAngle?'-door':'')
 const name=town+'-passage-'+key
 const span=wideAngle?wide:wide*.67
 const z=wideAngle?max(wide*.841,6.917):min(inside?4.19:5.03,wide*.51)
 const y=wideAngle?2.253:1.452
 const near=surroundings(row).filter(a=>a!==item&&a.lot[4]<lot[4]+5.4&&a.lot[4]+a.lot[5]>lot[4]+.2&&
    hypot(lot[0]-a.lot[0],lot[1]-a.lot[1])<hypot(lot[2],lot[3])+hypot(a.lot[2],a.lot[3])+24)
 for(const d of [z,1.108*z,.929*z])for(const angle of [hand*.183,-hand*.187,.031]){
   const pt=xy(0,y,wideAngle?.835:-.747)
   const eye=xy(angle*d,1.65,d)
   const from=world(lot,eye),at=world(lot,pt),here=local(w,from)
   if(inside&&d>=6.65||abs(here[0])>w[2]-.49||abs(here[2])>w[3]-.49||abs(here[1]-1.65)>.091)continue
   const f=unitVector(sub(pt,eye)),right=unitVector(cross([0,1,0],f)),up=cross(f,right)
   let fov=wideAngle?.643:.502
   let bad=false
   for(const u of [-span*.5,0,span*.5])for(const a of wideAngle?[.18,1.611,4.96]:[.511,1.478,3.095]){
     const target=xy(u,a,wideAngle?.5:0)
     const v=sub(target,eye)
     fov=max(fov,2*atan(1.045*max(abs(dot(up,v)),abs(dot(right,v))/1.733)/dot(f,v)))
     if(near.some(q=>inBox(q.lot,from,world(lot,target),.027)))bad=true
   }
   if(bad||fov>1.23)continue
   return {pose:{name,from:round(from),at:round(at),fov:+fov.toFixed(6),metric:true,wait:166},
     detail:{name,ward,index,key:unit[0],inside,hand,wide,store,maker:maker.name,lot:round(lot),eye:round(eye)}}
 }
}
const unitVector=unit
for(const key of new Set([...target,...Object.keys(districts)])){
 const lots=districts[key]
 if(!lots)continue
 let site
 for(const door of lots[0].inside?[false]:[false,true]){
  const views=site?[site,...lots.filter(t=>t!==site)]:lots
  for(const q of views){
   const pose=camera(q,door)
   if(!pose)continue
   plans.push(pose.pose);diagnostic.push(pose.detail)
   site=q
   break
  }
 }
}
console.log('sites',wards.length,'paired frontages',Object.values(inventoryCounts).reduce((a,b)=>a+b,0),'photos',plans.length)
console.log('street',diagnostic.filter(o=>!o.inside&&!o.name.endsWith('-door')).map(o=>o.key+' '+o.maker+' ('+inventoryCounts[o.key]+')').join(', '))
console.log('hall',diagnostic.filter(o=>o.inside).map(o=>o.key+' '+o.maker+' ('+inventoryCounts[o.key]+')').join(', '))
console.log('no views',Object.keys(districts).filter(k=>!diagnostic.some(o=>o.key===k)))
writeFileSync('crossing.json',JSON.stringify(plans,null,2)+'\n')
writeFileSync('passage-survey.json',JSON.stringify({inventoryCounts,diagnostic},null,2)+'\n')
assert(plans.length>0)
