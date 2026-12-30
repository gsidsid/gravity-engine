import type { District } from '../../urban/strata/station'
import type { V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import { lineShop, type Shop, type Bay, shoe, iron, milled, zinc, gasket } from './broadcastShop'
import { serviceWalk, vanes } from './broadcastPlant'

const white = metal.ceramic(0xd0c8ab)
const face: V = [0,0,-1]

// Insulated water and compressed-air lines between the maintenance
// stations. Each saddle lands on the backplate, clear of the inlet vanes.
function utilities(s: Shop, bay: Bay) {
  const {x0:a,x1:b,base,cap,depth}=bay
  const {t,point,skin,strip,cold,dry,block,panel,fine}=s
  const height=cap-base
  panel(iron,a,b,base,cap,depth)
  const lines=cold?2:dry?3:2
  const span=height/lines
  const count=Math.max(2,Math.ceil((b-a)/6.294))
  for(let k=0;k<lines;k++){
    const y=base+span*(k+.5)
    const d=depth*.554+(k===1?.047:0), radius=cold?.312:dry?.178:k===0?.127:.285
    const m=k===1?cold?skin:dry?strip:zinc:cold?zinc:dry?milled:strip
    t.pipe(m,point(a-.036,y,d),point(b+.036,y,d),radius,fine?14:8)
    for(let j=1;j<count;j++) {
      const x=a+(b-a)*j/count
      t.pipe(shoe,point(x-.118,y,d),point(x+.118,y,d),radius+.037,fine?12:8)
      if(!fine)continue
      t.pipe(k===0?milled:zinc,point(x-.066,y,d),point(x+.018,y,d),radius+.053,14)
      block(milled,x,y,d-radius-.036,.247,.121,.102)
      s.keeper(x,y,d-radius-.087,.028)
    }
  }
  for(let j=1;j<count;j++){
    const x=a+(b-a)*j/count
    block(shoe,x,(base+cap)*.5,depth*.812,.112,height,depth*.417)
  }
}

function freight(s: Shop, a: number, b: number, y: number, cap: number) {
  const {base,x0,x1,cap:top,depth:d}=s.well(a,b,y,cap,.278,1.343)
  const {panel,block,cold,dry}=s
  const centre=(x0+x1)*.5
  const edges=[x0,x0+1.149,centre-.147,centre+.147,x1-1.149,x1]
  for(let i=0;i<5;i++){
    const l=edges[i],r=edges[i+1]
    if(i%2===0) {
      panel(iron,l,r,base,top,d)
      s.hat(i===2?shoe:s.skin,l+.037,r-.037,base,top,.432,d,.093)
      continue
    }
    const rise=top-base-.891
    const n=cold?5:dry?8:6
    for(let j=0;j<n;j++){
      const lo=base+j*rise/n,hi=base+(j+1)*rise/n
      const m=j===0?shoe:j===2?s.strip:cold?s.light:dry?zinc:s.skin
      panel(m,l,r,lo,hi-.057,d)
      panel(gasket,l,r,hi-.057,hi,d)
      if(j===2||j%2)s.block(iron,(l+r)*.5,hi-.046,d-.058,r-l,.091,.158)
    }
    panel(iron,l,r,base+rise,top,d)
    block(s.skin,(l+r)*.5,top-.461,d-.21,r-l-.189,.756,.493)
    block(shoe,(l+r)*.5,top-.613,d-.432,r-l-.538,.235,.194)
    block(s.lamp,(l+r)*.5,top-.632,d-.518,2.422,.077,.071)
    if(!s.fine)continue
    for(const k of [-1,1]){
      const x=(l+r)*.5+k*(r-l)*.32
      block(milled,x,base+.423,d-.083,.32,.393,.198,.032)
      block(iron,x,base+.461,d-.156,.151,.159,.09)
    }
  }
  if(s.fine)for (const x of [x0+.551,x1-.545]){
    block(s.strip,x,base+1.48,.349,.551,1.114,.259,.031)
    block(shoe,x,base+1.491,.231,.439,.581,.093)
    block(s.lamp,x,base+1.642,.178,.237,.059,.039)
  }
}

// The rear-facing service connection is in the same 10.307 m spandrel
// as the former corrugated sheet. Both directions of the ground passage,
// the surveyed civic entrances and the lift directly above remain clear.
export function slipWorks(b: District, half: number, rear: number) {
  if(b.id!==5||!b.mid)return false
  const point=(u: number,h: number,d=0):V=>[half-u,h,rear+d]
  const s=lineShop(b.g,point,face,b.theme,b.lod)
  const {panel,block,hat,cold,dry}=s
  const levels=[0,18.411,46.518,67.987,101.261,124.622,155.738,2*half]
  const floor=5.693,high=b.plinth
  for(let i=0;i<levels.length-1;i++){
    const left=levels[i],right=levels[i+1],a=left+.867,u=right-.712
    const centre=(a+u)*.5
    // Transfer beams are separated by a continuous dark movement joint.
    panel(b.bearing,left,a-.133,floor,high)
    panel(iron,a-.133,a,floor,high)
    panel(shoe,u,u+.109,floor,high)
    panel(b.concrete,u+.109,right,floor,high)
    panel(shoe,a,u,floor,6.118)
    if(i===1||i===4){
      freight(s,a,u,6.118,14.925)
      panel(b.bearing,a,u,14.925,high)
      continue
    }
    const trunk=s.well(a,u,6.118,8.921,.159,1.079)
    if(i===0||i===5||cold&&i===3)utilities(s,trunk)
    else {
      panel(iron,trunk.x0,trunk.x1,trunk.base,trunk.cap,trunk.depth)
      vanes(s,trunk,cold?17:5)
    }
    panel(b.iron,a,u,8.921,9.373)
    panel(b.bearing,a,u,9.373,9.536)
    const walk=s.well(a,u,9.536,13.861,.193,2.076)
    if(i===0||i===3||i===6) {
      serviceWalk(s,walk,true,i===6)
      if(i===0||i===6) {
        const x=i===0?centre+1.8:centre-1.818
        block(b.iron,x,13.795,.306,5.614,.922,.518,.053)
        block(s.strip,x-2.484,13.795,.041,.377,.671,.137)
        if(b.fine){
          castText(s.t,b.theme,i===0?'GRID 03':'PUMP 02',4.219,.509,white,face,
            (dx,dy,d)=>point(x+.146+dx,13.795+dy,.014-d),.044,zinc,true)
        }
      }
    } else {
      // Lift inverter cabinets share one raised vent sill. The charge
      // frontage at ground level stays open underneath the exhaust bank.
      const {x0,x1,base,cap,depth}=walk
      panel(iron,x0,x1,base,cap,depth)
      const n=i===2?4:5
      for(let k=0;k<n;k++){
        const left=x0+(x1-x0)*k/n,right=x0+(x1-x0)*(k+1)/n
        const mid=(left+right)*.5
        const w=right-left
        hat(k===1?s.strip:k%2?s.light:zinc,left+.112,right-.112,base+.094,cap-.281,.516,depth,.194,true)
        block(shoe,mid,cap-.806,.491,.639*w,.433,.146)
        if(!b.fine)continue
        for(const j of [-1,0,1]){
          block(j===1?b.band:milled,mid+j*.177*w,cap-.749,.411,.116*w,.067,.042)
          block(gasket,mid,base+.604+j*.143,.489,.676*w,.083,.086)
        }
      }
    }
    panel(b.iron,a,u,13.861,14.349)
    const header=s.well(a,u,14.349,high-.327,.118,.67)
    panel(shoe,header.x0,header.x1,header.base,header.cap,header.depth)
    const count=Math.ceil((u-a)/(dry?2.7:4.3))
    for(let j=0;j<count;j++){
      const x=header.x0+(header.x1-header.x0)*(j+.5)/count
      hat(j===0?s.strip:zinc,x-.095,x+.095,header.base,header.cap,.221,.67,.046)
    }
    panel(b.bearing,a,u,high-.327,high)
  }
  return true
}
