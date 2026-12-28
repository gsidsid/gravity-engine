import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { pad, up, cast, recess, weld } from '../fabric/armour'
import type { WorkOrder } from './closure'

const warm=metal.amber(0xc68f46),ceramic=metal.ceramic(0xd4d6ca)
const grit=metal.grit(0x625d54),slag=metal.grit(0x3e4243)
const brass=metal.turned(0x856549),clay=metal.enamel(0x97452e)
const sides=[-1,1] as const

// There is no excavation in the right of way. A raised collar bears on
// the paving and contains the void, access covers and service equipment.
function vault(d:Yard,heated:boolean) {
  const {t,box,mid,fine}=d,z=-.496
  pad(d,0,z,3.276,1.576,0,.089,.14,cast,.031)
  pad(d,0,z,2.758,1.217,.065,.103,.092,ink,.018)
  for(const k of sides){
    box(d.spine,0,.139,z+k*.682,2.978,.145,.125,.019)
    box(weld,k*1.441,.133,z,.172,.166,1.284,.019)
    // Valves enter the glands from underneath. The bleed line returns
    // to a tapped head rather than ending in the middle of the chamber.
    const a=z+.23*k
    t.pipe(heated?brass:d.lip,[-1.454,.245,a],[1.447,.245,a],.183,fine?16:8)
    for(const j of sides){
      const u=k*.431+j*.58
      t.pipe(ink,[u-.062,.245,a],[u+.062,.245,a],.209,fine?16:8)
      if(mid)t.pipe(zinc,[u-.029,.245,a],[u+.029,.245,a],.224,fine?16:9)
    }
    if(fine)for(const u of [-1.2,-.6,0,.6,1.2]){
      t.pipe(zinc,[u,.187,z+k*.681],[u,.239,z+k*.681],.041,6)
    }
  }
  if(heated){
    for(const k of sides){
      pad(d,-.55*k,z+.228*k,.528,.436,.234,.687,.113,d.hull,.069)
      t.pipe(weld,[-.55*k,.639,z+.228*k],[-.55*k,.923,z+.228*k],.102,10)
      t.band(k<0?clay:d.service,[-.55*k,0,z+.228*k],.897,.967,.239,.071,.015,fine?18:9,up)
    }
    return
  }
  // A removable frost or debris cover is propped upright behind
  // its opening, with two screw stays and individual drain slots.
  box(d.service,0,.782,z-.759,2.748,1.286,.105,.039)
  for(const k of sides){
    t.beam(weld,[k*1.288,.17,z+.007],[k*1.288,.936,z-.76],.067,.087)
    if(mid){
      box(d.alum,k*.64,.79,z-.692,1.119,1.057,.081,.023)
      for(let i=-2;i<=2;i++)box(rib,k*.627,.759+i*.153,z-.645,.841,.065,.043)
    }
  }
}

function repave(d:Yard){
  const {box,t,mid,fine}=d
  pad(d,.041,-.473,3.11,1.459,0,.034,.093,slag,.012)
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const x=.925*i-.94,z=-.807+j*.674
    const n=i===0?4:i===2?1:0
    for(let k=0;k<n;k++)pad(d,x+.02*k,z,.891,.618,.029+k*.128,.16+k*.128,.052,
      (i+k+j)%3===0?d.spine:grit,.019)
    if(n&&mid)for(const k of sides)
      box(weld,x+k*.296+.02*n,.159+Math.max(0,n-1)*.128,z,.042,.026,.549)
  }
  if(mid){
    for(let i=0;i<8;i++){
      const x=-.331+i*.099
      box(brass,x,.057,-.454,.054,.063,1.048)
    }
  }
  if(fine){
    for(let i=0;i<12;i++){
      const x=-.411+i*.068,z=-.602+.14*(i%3)
      t.pipe(i%2?grit:cast,[x,.027,z],[x,.107+.018*(i%3),z],.027,5)
    }
  }
}

function race(d:Yard,rail:boolean){
  const {box,mid,fine,t}=d
  for(const k of sides){
    box(d.dry?clay:rib,k*1.116,.154,-.501,.398,.308,1.422,.048)
    if(mid)box(weld,k*1.116,.292,-.501,.256,.048,1.296)
  }
  if(rail){
    for(const j of sides){
      const z=-.487+j*.334
      box(d.lip,0,.342,z,3.381,.128,.278,.022)
      box(cast,0,.598,z,3.276,.489,.103)
      box(d.alum,0,.83,z,3.387,.131,.216,.023)
      if(fine)for(const k of sides)for(let i=-2;i<3;i++)
        box(k>0?clay:d.feature,i*.56+.13,.581,z+.055*k,.139,.092,.023)
    }
  }else for(let i=0;i<4;i++){
    const z=-.974+i*.321
    const n=fine?14:8
    t.band(i===1?warm:rib,[0,.432,z],-1.669,1.637,.141,.097,.014,n)
    if(mid)for(const k of sides)
      t.band(zinc,[k*1.203,.432,z],-.071,.092,.158,.132,.009,n)
  }
}

export function cutting(d:Yard,task:WorkOrder) {
  if(task==='drain'||task==='mains')vault(d,task==='mains')
  else if(task==='paving')repave(d)
  else race(d,task==='rail')
}

// Short silhouettes keep the work lights and machine masses visible
// at 300 m without retaining full cutters on every distant street.
export function distantTools(d:Yard,task:WorkOrder){
  const {box,t}=d
  for(const j of sides){
    const x=j*3.088,z=-.425,deck:V=[x,0,z]
    const wide=j===1&&(task==='drain'||task==='feeder')
    pad(d,x,z,wide?1.94:1.06,.783,0,.211,.077,recess)
    if(wide&&task==='feeder'){
      for(const k of sides)box(d.lip,x+k*.761,.72,z,.109,1.24,.258)
      t.pipe(warm,[x-.733,.85,z],[x+.733,.85,z],.608,9)
    }else if(wide){
      pad(d,x,z,2.09,1.101,.173,1.244,.121,d.service)
      box(ceramic,x,1.289,z,1.83,.188,1)
    }else if(task==='rail'||task==='paving'){
      box(d.lip,x,.287,z,.882,.311,.664)
      t.beam(rib,[x,.371,z],[x+.414*j,1.026,z],.102,.084)
      box(warm,x+.409*j,1.06,z,.091,.132,.619)
    }else{
      t.band(d.spine,deck,.157,1.12,.376,0,.052,8,up)
      t.band(brass,deck,1.087,1.387,.209,0,.032,8,up)
    }
  }
}
