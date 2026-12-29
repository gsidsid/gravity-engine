// Hosted Node. Physical checks use the final stock sent by streetModels.worker.
// THEMES=ice node .../salesHeat.mjs seatplan/live.json seatplan/alternate.json
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { Works, library, root } from '../terrace/load.mjs'
const { streetPlan } = await library('projectors/plan.ts')
const { registerWinterSeats, winterLots } = await library('access/frostSites.ts')
const { servicesAt } = await library('access/directory.ts')
const { accessLots, circulation } = await library('access/routes.ts')
const { address, building } = await library('../urban/chart.ts')
const { sills, paving } = await library('../urban/terraces.ts')
const { furnish, inventory } = await library('../urban/fittings.ts')
const { addressModel } = await library('../urban/models.ts')
const { postOffice } = await library('courtyards/postOffice.ts')
const { salesPlan } = await library('garages/plan.ts')
const { salesLayout } = await library('garages/salesPlan.ts')
const { prepareWorks } = await library('../port/prepared.ts')
const { setback } = await library('../urban/pavement/survey.ts')
const { heatedCells, Lines } = await library('../urban/pavement/lines.ts')
const { area } = await library('../frontage/inlay.ts')
const issues = new Map()
const flag = (reason,info) => {
  const a = issues.get(reason) ?? {count:0,examples:[]}
  if(a.count++ < 7) a.examples.push(info)
  issues.set(reason,a)
}
const chart = ([a,b,,,y,,c,s],[x,h,z]) => [(x-a)*c-(z-b)*s,h-y,(z-b)*c+(x-a)*s]
const round = p => p.map(x=>+x.toFixed(5))
const ready = gen => { let r=gen.next();while(!r.done)r=gen.next();return r.value }
const read = p => readFileSync(new URL(p,root),'utf8')
assert.match(read('light/port.ts'),/deiced=fitted.x<-.5/)
assert.match(read('light/rain.ts'),/settled=fall.z>0.&&kind!=3&&!deiced/)
assert.match(read('view/streetModels.worker.ts'),/paving\(works, \.\.\.design\.paving\)/)
let vertices=0,draws=0,rays=0,plans=0,approaches=0

// Ensure cuts preserve the material areas of intersecting tactile strips,
// diagonal drainage and a socket bored through the host before heating.
const d=new Lines([[0,0],[12,0],[12,8],[0,8]],0)
d.stroke([.113,4.73],[11,3.2],.189,1)
d.stroke([4,0],[4,8],.18,2)
d.cut([[7,.91],[9,.91],[9,1.31],[7,1.31]],null)
const split=heatedCells(d,[[1.97,8.37,.712,5.301],[2.4,9.71,2.3,6.73],[3.94,4.073,1.33,8]])
for(const color of [0,1,2]){
  const sum=a=>a.reduce((q,c)=>q+(c.color===color?area(c.points):0),0)
  assert.ok(Math.abs(sum(d.cells)-sum(split.warm)-sum(split.rest))<1e-7)
}

// Query the highest upward triangle at each point of the actual approach.
function survey(work,id){
  const built=ready(prepareWorks(work,false,true))
  const {data:{position:p,normal:n,indices:ix},panel}=built
  const faces=[]
  vertices+=p.length/3
  draws++
  for(let j=0;j<ix.length;j+=3){
    const i=ix[j], k=ix[j+1], m=ix[j+2], A=3*i,B=3*k,C=3*m
    if(n[A+1]<.7||n[B+1]<.7||n[C+1]<.7)continue
    const x=p[A],z=p[A+2],h=p[A+1]
    if(Math.min(h,p[B+1],p[C+1])>.205||Math.max(h,p[B+1],p[C+1])<-.08)continue
    const a=p[B]-x,b=p[B+2]-z,u=p[C]-x,v=p[C+2]-z
    const den=a*v-b*u
    if(!Number.isFinite(den))throw Error('invalid geometry '+id)
    if(Math.abs(den)<1e-12)continue
    const mask=[i,k,m].map(index=>panel?.[index*4]<-.5)
    const heated=mask.every(Boolean)
    if(!heated&&mask.some(Boolean))flag('interpolating heat across a face',[id,j])
    faces.push({x,z,h,a,b,u,v,den,dy:p[B+1]-h,ey:p[C+1]-h,heated,
      l:Math.min(x,p[B],p[C])-.00004,r:Math.max(x,p[B],p[C])+.00004,
      t:Math.min(z,p[B+2],p[C+2])-.00004,f:Math.max(z,p[B+2],p[C+2])+.00004})
  }
  return {
    area:faces.reduce((a,f)=>a+Math.abs(f.den)*.5,0),
    warm:faces.reduce((a,f)=>a+(f.heated?Math.abs(f.den)*.5:0),0),
    at(x,z){
      let y=-Infinity, hot=false
      for(const f of faces){
        if(x<f.l||x>f.r||z<f.t||z>f.f)continue
        const X=x-f.x,Z=z-f.z
        const q=(X*f.v-Z*f.u)/f.den,r=(Z*f.a-X*f.b)/f.den
        if(q<-.00003||r<-.00003||q+r>1.00003)continue
        const h=f.h+f.dy*q+f.ey*r
        if(h>y+.00003){y=h;hot=f.heated}
        else if(h>=y-.00003)hot ||= f.heated
      }
      return [y,hot]
    },
  }
}
const rooms=new Map()
function tenant(f,lod,edition=1){
  const key=f+'/'+lod+'/'+edition
  if(!rooms.has(key)){
    const work=new Works()
    if(f===86)postOffice(work,'ice',lod)
    else addressModel(work,'ice',f,edition,lod)
    rooms.set(key,survey(work,key))
  }
  return rooms.get(key)
}
for(const file of process.argv.slice(2).filter(s=>s.endsWith('.json'))){
  const raw=JSON.parse(readFileSync(file,'utf8')), city=raw.capital??raw.site?.capital
  if(city.gate[6]!==2)continue
  plans++
  const street=streetPlan(city), obj={}, kit=inventory('ice'), masks=sills(city)
  const showrooms=salesPlan(city),sampled=new Set()
  let seats,ward=-1,calls=0
  registerWinterSeats(obj,i=>{assert.equal(i,ward);calls++;return seats})
  const cases=new Map(),types={},families=new Set()
  let area=0,warm=0,paths=0
  for(let wi=0;wi<street.wards.length;wi++){
    const w=street.wards[wi], [,,u,v,,,,,,count,use,seed]=w
    if(use<4||use>=12||!count)continue
    seats=furnish(w,street,kit)
    const rows=servicesAt(street,w,'ice',seats)
    const active=rows.some(row=>{
      const a=row.address===undefined?null:address(city,row.address)
      const hand=row.front[2]*w[6]+row.front[0]*w[7]
      const key=row.kind+'/'+(a?.[5]??0)+'/'+Math.round(hand)
      const n=(cases.get(key)??0)+1
      cases.set(key,n)
      return showrooms.has(row.address)||row.kind==='bank'||row.kind==='postal'||n<=(row.kind==='ev'?2:3)
    })
    if(!active)continue
    ward=wi
    const lots=accessLots(city,w), before=calls
    const drawing=winterLots(obj,city,wi,lots)
    assert.equal(calls,before,'off-screen walks invoked furniture')
    const order=structuredClone(['ice',u,v,masks[wi],false,use-4,drawing,seed])
    assert.equal(calls,before+1,'worker did not receive actual seats')
    const work=new Works()
    paving(work,...order)
    const pavement=survey(work,'court '+wi)
    warm+=pavement.warm
    area+=pavement.area
    if(pavement.warm>pavement.area*.68)flag('whole court heated',[wi,pavement.warm,pavement.area])
    const {street:depth}=setback(lots)
    // Check the public walk on both sides away from any named doorway.
    for(const k of [-1,1])for(let x=-u+2;x<u-2;x+=4.038){
      if(depth<7)continue
      const z=(depth-.68)*k
      const [h,hot]=pavement.at(x,z)
      if(!hot||Math.abs(h)>.025)flag('cold through walk',[wi,x,z,h])
    }
    for(const path of circulation(city,w).paths){
      if(path.kind==='drive')continue
      for(let j=1;j<path.steps.length;j++){
        const [x,z]=path.steps[j-1], [a,b]=path.steps[j]
        const steps=Math.ceil(Math.hypot(x-a,z-b)/.32)
        for(let k=0;k<=steps;k++){
          const X=x+(a-x)*k/steps,Z=z+(b-z)*k/steps
          const [h,hot]=pavement.at(X,Z)
          if(!hot||Math.abs(h)>.025)flag('cold access',[wi,path.source,path.address,X,Z,h])
          paths++
        }
      }
    }
    for(const row of rows){
      const a=row.address===undefined?null:address(city,row.address)
      const frame=a&&building(w,a)
      const type=row.kind==='bank'?row.name:row.kind
      types[type]=(types[type]??0)+1
      if(a)families.add(a[5])
      for(const lod of frame?[1,2]:[1]){
        const shop=showrooms.get(row.address)
        const host=frame&&tenant(a[5],lod,shop?.variant??1)
        function sample(q){
          const [x,y,z]=chart(w,q)
          let [floor,hot]=pavement.at(x,z)
          if(host){
            const [r,,t]=chart(frame,q)
            const [top,heated]=host.at(r,t)
            if(top>floor+.00004){floor=top;hot=heated}
            else if(top>=floor-.00004)hot ||= heated
          }
          if(!hot||Math.abs(floor-y)>.026)flag('unserved '+type,[wi,row.id,lod,round(q),round([x,y,z]),floor,hot])
          rays++
        }
        const walks=[...row.walks]
        if(shop){
          const plan=salesLayout(shop.family)
          sampled.add(shop.i)
          const [X,Z,,,H,,C,S]=frame
          const at=([x,y,z])=>[X+C*x+S*z,H+y,Z-S*x+C*z]
          walks.push(shop.walk,plan.payment.map(at),plan.through.map(at),...plan.viewing.map(p=>p.map(at)))
        }
        for(const walk of walks){
          for(let j=1;j<walk.length;j++){
            const a=walk[j-1],b=walk[j],X=b[0]-a[0],Z=b[2]-a[2]
            const L=Math.hypot(X,Z),n=Math.ceil(L/.093)
            if(!L)continue
            for(let k=0;k<=n;k++)for(const r of [-.33,0,.33]){
              sample([a[0]+k*X/n+r*Z/L,a[1]+(b[1]-a[1])*k/n,a[2]+k*Z/n-r*X/L])
            }
          }
          approaches++
        }
        if(row.kind==='bank'){
          const door=row.points.find(p=>p.action==='door').target
          for(let k=0;k<=23;k++)for(const r of [-1,0,1]){
            const offset=.021+.031*k
            sample([door[0]+offset*row.front[0]+r*row.front[2],
              door[1]-Math.max(0,Math.min(.024,(offset-.019)/18)),
              door[2]+offset*row.front[2]-r*row.front[0]])
          }
        }
      }
    }
  }
  for(const key of ['Darley','Lorca','postal','ev','deposit','cabinet','courier'])
    if(!types[key])flag('missing customer case',[file,key])
  for(const f of [35,37,86,99,100,101])if(!families.has(f))flag('missing host',[file,f])
  if(sampled.size!==showrooms.size||!sampled.size)flag('showroom coverage',[file,sampled.size,showrooms.size])
  console.log('sales addresses',sampled.size)
  console.log(file,{calls,types,paths,courtyardM2:Math.round(area),heatedShare:+(warm/area).toFixed(4)})
}
assert.ok(plans,'supply an ice seatplan')
for(const [reason,detail] of issues)console.log(reason,JSON.stringify(detail))
console.log({plans,draws,vertices,approaches,rays,issues:issues.size})
if(issues.size)process.exitCode=1
