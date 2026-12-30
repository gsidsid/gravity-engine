import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { Y } from '../../vessel/geometry'
import { cast, lamp, pad, slab, weld } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { arrow, lineOne } from '../transfers/approachMarks'
import { blue, frost, jade, shade } from '../transfers/finishes'
import { cladding } from './landingOuter'
import { deice, rail } from './landingDeck'
import { lift, routeLegend as legend } from './portalFixtures'
import { a1 } from './motorpostMarks'
import { hands, ochre, steel } from './section'

// These lifts serve the street and the underside of the transfer.
// Their three door positions are independent of the road platens.
// A pair of landing locks straddles every door on both floors.
function doors(d:Yard,x:number,y:number,down:boolean){
  const {box,mid,fine}=d
  deice(d,()=>{
    for(const u of [-4.161,0,4.161])lift(d,x+u,y,-47.9,down)
  })
  const h=y+(down?4.368:4.137)
  // Distinguish the lift landing from its cross-passage. Both banks
  // are square cassettes with an isolated left-hand service handle.
  box(down?blue:shade,x,h,-47.805,12.437,down?1.381:1.022,.536,d.ice?.068:0)
  box(down?steel:rib,x-3.816,h,-47.578,.104,down?1.179:.848,.211)
  if(mid)for(const s of hands)
    box(d.lip,x+s*6.036,h,-47.65,.198,down?1.262:.945,.341)
  if(down)lineOne(d,x-4.703,h,-47.537,.866,jade)
  else a1(d,x-4.703,h,-47.537,.738,lamp)
  arrow(d,x+4.707,h,-47.537,.857,down?0:2,down?jade:lamp)
  legend(d,down?'METRO LIFTS':'MOTORWAY',x,h,-47.523,6.248,.667,frost)
  if(!mid)return
  if(!down){
    box(lamp,x,y+4.671,-47.339,10.921,.091,.172)
    return
  }
  box(rib,x,y+5.172,-47.561,12.281,.272,.722)
  for(const u of [-4.12,0,4.12]){
    box(lamp,x+u,y+5.081,-47.255,3.411,.078,.212)
    if(fine)for(const s of hands)
      d.t.pipe(zinc,[x+u+s*1.829,y+5.17,-47.367],[x+u+s*1.829,y+5.17,-47.178],.062,6)
  }
}

// Exposed counterweight guides in the valley. Frost jackets the hoist;
// the mill route has horizontal gravel traps and a replaceable filter.
function hoist(d:Yard,ground:number){
  const {box,t,mid,fine}=d
  const low=ground+5.18,high=79.061,h=high-low,m=(low+high)*.5
  const n=Math.ceil(h/(d.ice?24:d.dry?16:32)),pitch=h/n
  box(ink,0,m,.091,5.122,h,.713)
  for(const s of hands)box(d.lip,2.273*s,m,.686,.572,h+.477,1.527)
  for(let i=0;i<n;i++){
    const y=low+pitch*(i+.5)
    if(d.ice){
      slab(d,[0,y,5.461,pitch-1.141,1.118],.327,1.856,d.hull,.295)
      if(mid)for(const s of hands)box(s<0?d.lip:jade,s*1.826,y,1.862,.379,pitch-4.819,.332)
    }else if(d.dry){
      box(d.hull,0,y,.573,4.318,pitch-1.385,.816,.229)
      if(mid)for(let k=0;k<4;k++)box(k===3?ochre:rib,0,y+(k-1.5)*.917,1.421,4.077,.46,1.214,.103)
    }else{
      box(d.feature,0,y+.471,1.399,5.349,1.771,.762,.191)
      if(mid)for(const s of hands)box(weld,s*1.517,y+.496,1.774,.514,1.186,.29)
    }
    box(i%6===0?d.feature:d.service,0,y-pitch*.5,1.117,6.113,1.263,2.579,.228)
    if(fine)for(const s of hands)t.pipe(zinc,[2.59*s,y-pitch*.5,2.204],[2.59*s,y-pitch*.5,2.535],.241,8)
  }
  if(!d.dry&&!d.ice){
    const y=ground+h*.671
    for(const q of [-1.113,0,1.113])t.pipe(steel,[q,low-.117,1.053],[q,high,1.053],.159,mid?10:6)
    slab(d,[0,y,4.421,10.252,.636],.427,1.984,d.hull,.151)
    if(mid)for(let i=-2;i<=2;i++)box(cast,0,y+i*1.55,2.008,3.491,.676,.551)
  }
}

// P1's south booking hall stops ten metres short of the transverse
// canopy. A lower roof tucks under its existing WAY OUT transom.
function link(d:Yard,ground:number){
  const {box,mid,fine}=d
  pad(d,0,35.042,10.851,16.32,ground+4.732,ground+5.751,.856,d.hull,.217)
  for(const k of hands){
    const x=4.36*k
    for(const z of [32.587,40.816]){
      pad(d,x,z,.457,.671,ground,ground+4.93,.096,steel)
      box(d.service,x,ground+.59,z,.544,1.153,.921,.068)
      if(mid)box(jade,x-k*.211,ground+2.682,z,.128,2.231,.242)
    }
    box(d.service,k*3.364,ground+4.702,35.593,.522,.513,14.912)
    if(mid)box(lamp,k*3.364,ground+4.452,35.61,.301,.116,13.812)
    if(fine)for(const j of [-1,0,1])
      box(weld,k*3.364,ground+4.455,35.623+4.883*j,.48,.162,.176)
  }
}

// Cover both turns all the way to the portal's original north and south
// pavement seams. The front edge of the outer posts is beyond |Z|=48.
function passage(d:Yard,ground:number,s:-1|1){
  const {box,t,mid,fine}=d
  const paving=(l:number,r:number,a:number,b:number) =>
    t.face([[l,ground,s*a],[r,ground,s*a],[r,ground,s*b],[l,ground,s*b]],d.lip,Y)
  deice(d,()=>{
    paving(-54.559,4.638,42.391,48.512)
    paving(-4.638,4.638,s>0?32:42,42.391)
  })
  pad(d,-24.864,s*45.539,58.377,7.352,ground+4.689,ground+5.628,.914,d.service,.172)
  for(const x of [-37.944,-23.468,-8.992]){
    for(const v of [42.72,48.202]){
      pad(d,x,s*v,.738,.657,ground,ground+4.893,.122,d.hull)
      box(steel,x,ground+.556,s*v,.886,1.091,.845,.084)
      if(!mid)continue
      box(x<-30?lamp:jade,x,ground+2.866,s*(v+(v>45?-.316:.316)),.275,2.302,.143)
    }
    box(d.lip,x,ground+4.871,s*45.387,1.116,.558,6.71,.078)
  }
  const sign=s===1?d:inland(d,0,0)
  const y=ground+4.048
  const c=-23.468*s
  if(d.ice){
    sign.box(blue,c,y,43.117,11.249,.974,.328,.066)
    if(mid)for(const k of hands)sign.box(steel,c+k*5.562,y,43.122,.112,.902,.381)
  }else if(d.dry){
    sign.box(blue,c,y,43.117,11.249,.922,.328)
    sign.box(d.lip,c,y+.431,43.214,11.107,.084,.24)
  }else slab(sign,[c,y,11.249,.974,[.062,.062,.227,.062]],42.953,43.281,blue,.041)
  lineOne(sign,-23.468*s-4.587,y,43.281,.717,jade)
  legend(sign,'PLATFORMS',-23.468*s,y,43.292,6.163,.59,frost)
  arrow(sign,-23.468*s+4.489,y,43.281,.717,s>0?1:3,jade)
  for(const u of hands)box(rib,-23.468+u*4.853,ground+4.586,s*43.078,.218,.632,.187)
  if(s>0)link(d,ground)
  // Walk lanes turn toward the existing P1 doors at X=0. Clear the
  // crosswalk at the foot of the bank and the tactile landing locks.
  deice(d,()=>{
    box(ochre,-24.239,ground+.011,s*44.553,48.326,.022,.263)
    box(ochre,.092,ground+.012,s*(s>0?38.344:43.315),.294,.024,s>0?12.581:2.564)
  })
  if(!mid)return
  for(let i=0;i<3;i++){
    const x=-30.736+i*14.476
    box(ink,x,ground+4.604,s*45.27,10.479,.276,.642,.061)
    box(jade,x,ground+4.477,s*45.27,9.759,.118,.436)
    if(fine)for(let j=-2;j<=2;j++)
      box(weld,x+j*1.861,ground+4.461,s*45.27,.121,.122,.565)
  }
}

export function bank(d:Yard,ground:number,s:-1|1){
  const {box,mid}=d
  const wall=s<0?d:inland(d,-48,0)
  pad(d,-48,s*51.74,14.491,7.68,ground,81.82,1.028,d.spine,.31)
  pad(d,-48,s*51.634,14.879,8.356,80.982,82.309,.939,d.hull,.261)
  hoist(returnWall(d,-40.7545,s*51.74),ground)
  cladding(s>0?d:inland(d,-48,0),s>0?-48:0,ground)
  for(const y of [74,ground])doors(wall,s<0?-48:0,y,y===74)
  passage(d,ground,s)
  deice(d,()=>box(d.hull,-48,73.155,s*45.54,13.24,1.69,5.08))
  for(const x of [-53.254,-42.746]){
    box(rib,x,71.897,s*45.125,1.971,1.548,6.613,.239)
    if(mid)box(steel,x,71.174,s*45.494,1.275,.369,6.489)
  }
  rail(d,-54.485,s*43.081,-54.485,s*47.813,74)
  if(s<0)rail(d,-41.564,s*43.142,-41.564,s*47.759,74)
  deice(d,()=>{
    for(const x of [-51.341,-44.659])box(ochre,x,74.014,s*45.119,.211,.028,3.861)
  })
}
