// Hosted camera forensics, using the original 1360 x 765 eye and lens.
// THEMES=ice node tools/capital/dispatch/pierSites.mjs seatplan/live.json
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {address,building}=await library('../urban/chart.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {interchanges}=await library('mobility/interchanges.ts')
const {sub,cross,unit}=await library('../vessel/geometry.ts')
const signed=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=signed.capital??signed.site.capital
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




const {addressModel}=await library('../urban/models.ts')
const {address:retail}=await library('../urban/fronts/site.ts')
const {arcade}=await library('fitout/supports.ts')
const [from,at]=[
  [[-3472.12342,361.65,2582.94615],[-3466.350703503078,364.17,2602.580592804576]],
  [[1072.8922,361.65,5514.84349],[1091.427048645826,364.17,5506.166221669683]],
  [[-1590.25115,481.65,-3794.69196],[-1600.8983846993012,484.17,-3812.169717100326]],
][code]
const f=unit(sub(at,from)),r=unit(cross(f,[0,1,0])),u=cross(r,f)
const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
const pitch=382.5/tan(.509)
const project=q=>{
  const p=sub(q,from),d=dot(p,f)
  return [680+dot(p,r)*pitch/d,382.5-dot(p,u)*pitch/d,d]
}
const samples=[]
for(const x of [86,176,242,270,295,329,354,402,476,498,520,546])for(const y of [281,355,430,489,532,569]){
  const d=f.map((k,i)=>k+(x-680)*r[i]/pitch+(382.5-y)*u[i]/pitch)
  samples.push({x,y,end:from.map((k,i)=>k+d[i]*38),t:1})
}
function trace(label,lot,make){
  const visible=samples.filter(q=>inBox(lot,from,q.end,.34))
  if(!visible.length)return
  const g=new Works()
  make(g)
  const {idx,pos,finish}=g.g
  const origin=local(lot,from)
  for(const q of visible){
    const d=sub(local(lot,q.end),origin)
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
      const x=pos[a],y=pos[a+1],z=pos[a+2]
      if(min(y,pos[b+1],pos[c+1])>9.5)continue
      const ab=[pos[b]-x,pos[b+1]-y,pos[b+2]-z],ac=[pos[c]-x,pos[c+1]-y,pos[c+2]-z]
      const l=sub(origin,[x,y,z]),h=cross(d,ac),det=dot(ab,h)
      if(abs(det)<1e-10)continue
      const m=dot(l,h)/det
      if(m<0||m>1)continue
      const a2=cross(l,ab),n=dot(d,a2)/det
      if(n<0||n+m>1)continue
      const t=dot(ac,a2)/det
      if(t<0||t>q.t+1e-9)continue
      const hit=round(origin.map((o,i)=>o+t*d[i]))
      q.t=t
      const data={label,hit,range:+(38*t).toFixed(3),stock:finish[2*idx[j]+1]}
      if(label.includes(' pier '))q.pier=data
      else {q.surface=data;delete q.pier}
    }
  }
}

const plots=[],locations=[]
for(const [ward,w] of street.wards.entries()){
  if(abs(w[4]-from[1]+1.65)>.06||w[10]<4)continue
  const [x,,z]=local(w,from)
  if(abs(x)>w[2]+8||abs(z)>w[3]+8)continue
  console.log(theme,'cinema ward',ward,'eye',round(local(w,from)),'at',round(local(w,at)))
  for(let j=w[8];j<w[8]+w[9];j++){
    const addr=address(street,j),lot=building(w,addr),[,,,,height,id,k]=addr
    if(height<=0||!samples.some(q=>inBox(lot,from,q.end,.34)))continue
    const label='ward '+ward+' f'+id+' k'+k+' #'+j
    console.log(label,addr,'eye in address',round(local(lot,from)))
    trace(label,lot,g=>addressModel(g,theme,id,k,2))
    if(id>=90&&id<=98)plots.push({label,ward,addr,lot,id})
  }
  for(const item of furnish(w,street,kit)){
    if(item.y>7)continue
    const {lot,piece,id}=fixture(w,item)
    trace('fixture '+id,lot,g=>piece.build(g,true))
  }
}
for(const plot of plots){
  const {label,lot,id}=plot
  for(const s of [-1,1])for(const corner of [false,true]){
    const g=new Works(),b=retail(g,theme,id-90,2)
    const x=(corner?b.edge-.706:b.side+.821)*s,z=b.front+b.plan.porch*(corner?.693:.634)
    const centre=world(lot,[x,1.65,z])
    const mark=label+' pier '+(corner?'corner ':'aisle ')+s
    const [px,py,depth]=project(centre)
    if(depth<0||depth>40||px< -140||px>1500)continue
    const item={mark,x,z,eye:round(local(lot,from)),world:round(centre),screen:round([px,py,depth])}
    locations.push(item)
    console.log(mark,round([x,z]),'world',item.world,'screen',item.screen)
    trace(mark,lot,w=>arcade(retail(w,theme,id-90,2),s,corner))
  }
}
const counts={}
for(const q of samples){
  const a=q.pier??q.surface
  const id=a?.label??'open'
  counts[id]=(counts[id]??0)+1
  if([270,295,498].includes(q.x)&&q.y>=355)console.log(q.x,q.y,id,a?.hit)
}
console.log(counts)
writeFileSync('pierSites.json',JSON.stringify({theme,from,at,samples,plots,locations,counts},null,2))
assert(plots.length>0,'No candidate frontage')
