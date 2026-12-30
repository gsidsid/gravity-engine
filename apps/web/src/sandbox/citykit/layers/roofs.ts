import type { PortTheme } from '../../berths/reserve'
import type { Ward } from '../../urban/chart'
import type { Seat } from '../../urban/fittings'
import type { Run } from '../../urban/promenade/equipment'

// Pairs here keep separate maintenance spaces. The two true flange
// pairs are already made by equipment() and must remain inseparable.
const neighbours=[
  ['induction-bank','bus-disconnect'],
  ['reserve-stack','obstruction-beacon'],
  ['acoustic-splitter','heat-recovery-core'],
  ['wind-station','strike-interceptor'],
  ['smoke-hatch','fire-riser'],
  ['ladder-head','lifeline-shuttle'],
  ['band-repeater','reserve-stack'],
  ['detention-cistern','fire-riser'],
] as const

export function mix(seed:number) {
  let x=Math.imul(seed^(seed>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}
export function salt(id:string){
  let x=17
  for(let i=0;i<id.length;i++)x=(Math.imul(x,31)+id.charCodeAt(i))|0
  return x>>>0
}

function circuit(plant:Run[],theme:PortTheme){
  const runs=plant.slice(),items=new Map(plant.map(p=>[p.id,p]))
  for(const [left,right] of neighbours){
    const a=items.get('rooftop-plant-'+left),b=items.get('rooftop-plant-'+right)
    if(!a||!b||a.seats.length!==1||b.seats.length!==1)continue
    const l=a.seats[0],r=b.seats[0]
    // The repeater and battery already reserve 1.677 m for access
    // between them. Use a 104 mm joint there to stay inside an 8 m pad.
    const joint=left==='band-repeater'?.052:.097
    runs.push({
      id:left+' / '+right,u:a.u+b.u+joint,v:Math.max(a.v,b.v),
      height:Math.max(a.height,b.height),
      seats:[{...l,x:l.x-b.u-joint},{...r,x:r.x+a.u+joint}],
    })
  }
  const weather=theme==='ice'?/heat-recovery|smoke-hatch|reserve-stack|strike-interceptor|fire-riser/:
    theme==='badlands'?/cyclone|wind-station|heliostat|bus-disconnect|reclaimer/:
    /condenser|catchment|detention|reclaimer|pressure-booster/
  const zone=[
    /smoke-hatch|fire-riser|heat-recovery|catchment|detention|pressure-booster/,
    /acoustic|ladder|reclaimer|condenser|pressure-booster|heliostat/,
    /traction-drive|band-repeater|beacon|reserve-stack|bus-disconnect|lifeline/,
    /chimney|traction-drive|wind-station|cyclone|induction|strike-interceptor/,
  ]
  return runs.map(run=>{
    const id=run.id
    const bonus=(weather.test(id)?1.38:1)*(run.seats.length>1?1.42:1)
    return {run,seed:salt(id),weights:zone.map(pattern=>bonus*(pattern.test(id)?1.66:1))}
  })
}

export function roofSurvey(theme:PortTheme){
  let items:ReturnType<typeof circuit>|undefined
  // A ward is furnished in address order. The marks expire along with
  // its original seat list, so revisiting a streamed ward is repeatable.
  const wards=new WeakMap<Seat[],{index:number,prior:Set<string>,seen:Set<string>}>()
  return (plant:Run[],w:Ward,j:number,half:number,deep:number,head:number,key:number,seats:Seat[])=>{
    items??=circuit(plant,theme)
    let record=wards.get(seats)
    if(!record){
      record={index:j,prior:new Set(),seen:new Set()}
      wards.set(seats,record)
    }
    if(record.index!==j){
      record.index=j
      record.prior.clear()
    }
    const zone=w[10]===12?1:w[10]-4
    const seed=mix(key^Math.imul(j-w[8]+1,0x468229))
    let best:Run|undefined,score=-Infinity
    for(const {run,weights,seed:id} of items){
      // The signed address height is the flight obstruction. roofPlan
      // also guarantees open sky above the entire service rectangle.
      if(run.u>half||run.v>deep||run.height>head)continue
      // Bias the odds without capping the score of a specialist below
      // that of every common item. All suitable components can win.
      let rank=(weights[zone]??1)/(1+mix(seed^id))
      for(const {piece:p} of run.seats){
        if(record.prior.has(p.id)){rank=-1;break}
        if(record.seen.has(p.id))rank*=.73
      }
      if(rank>=0&&rank>score){best=run;score=rank}
    }
    if(best)for(const {piece:p} of best.seats){
      record.prior.add(p.id)
      record.seen.add(p.id)
    }
    return best
  }
}
