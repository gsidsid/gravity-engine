import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { intake, legend, pad, slab, weld } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { bronze, frost, jade, ribbon, shade } from '../transfers/finishes'
import { hands, ochre, steel, tie } from './section'

// Control occupies the front of the galleries. The operator's cladding
// faces the incoming ramp, with a separate door into the pedestrian hall.
function booth(d:Yard,s:number) {
  const {box,mid,fine}=d
  const z=s*26.445
  pad(d,27.437,z,12.666,16.443,-.413,7.232,1.676,d.spine,.272)
  pad(d,27.531,z,14.281,17.66,6.837,8.328,1.895,d.service,.273)
  const front=returnWall(d,33.77,z), back=returnWall(d,21.104,z,-1)
  ribbon(front,0,3.929,0,12.431,3.498)
  ribbon(back,2.841,3.724,0,5.772,2.941)
  slab(back,[-3.046,1.572,3.814,3.14,.329],-.066,.297,shade,.071)
  back.box(d.hull,-3.041,1.461,.327,2.833,2.882,.326)
  back.box(d.sheen,-3.023,2.093,.516,2.149,.773,.208)
  back.box(jade,-3.059,3.121,.337,2.646,.136,.193)
  legend(back,s<0?'CONTROL':'SERVICE',-2.971,4.443,.032,5.498,.689,frost)
  const side=s===1?d:inland(d,54.874,0)
  intake(side,27.437,3.763,34.6665,8.291,4.021,7)
  if (!mid)return
  for(const q of hands) {
    const a=z+q*6.536
    box(steel,20.719,3.162,a,.784,6.453,.921,.086)
    box(jade,20.319,4.696,a,.123,2.461,.341)
    if(fine)for(let j=0;j<3;j++)box(weld,20.296,.626+j*.421,a,.37,.131,.722)
  }
}

// Range keeps both sides open below the wind screen, where the upkeep
// carts can reach the beam bearings. The control desk bridges a pair
// of deep cross-pieces, leaving daylight between the truss and the deck.
function alpine(d:Yard,s:number) {
  const {box,t,mid,fine}=d
  const z=30.718*s
  const wall=s>0?d:inland(d,-11.4,0)
  for(const q of hands){
    const v=z+7.614*q
    box(d.service,-5.7,7.731,v,56.624,1.524,2.257,.271)
    for(let i=0;i<5;i++){
      const x=-30.813+i*12.081
      box(d.spine,x,4.176,v,1.601,8.946,1.728,.218)
      if(mid)t.beam(weld,[x,4.488,v],[x+3.318,7.806,v],.776,.794,.098)
    }
  }
  pad(d,-6.216,z,55.631,18.613,7.289,9.118,2.18,d.hull,.251)
  pad(d,-5.7,z,44.284,13.719,8.824,14.873,1.212,d.spine,.234)
  pad(d,-5.78,z,45.783,15.174,14.526,15.844,1.445,d.hull,.237)
  for(const a of [-20.021,-5.7,8.621]) ribbon(wall,a,11.913,37.5775,12.103,2.782)
  if(!mid)return
  for(let i=-2;i<=2;i++){
    const x=-5.77+i*7.8
    box(d.service,x,16.053,z,5.348,.788,8.791,.167)
    if(fine)for(let j=-2;j<=2;j++)box(j===0?d.feature:weld,x,16.462,z+j*1.507,4.442,.131,.675)
  }
}

// Frost has a sealed outer wall and high individual snow dams. The deep
// lower rebate leaves an uninterrupted passage at Z=±22.7, linking
// controls to the heated lobby. Only the returns carry insulating fins.
function ice(d:Yard,s:number) {
  const {box,mid,fine}=d
  const z=s*33.684,wall=s>0?d:inland(d,-12,0)
  pad(d,-6,z,54.991,12.318,-2.55,11.422,1.824,d.hull,.343)
  pad(d,-6,s*29.271,56.616,21.941,7.673,12.657,2.783,d.spine,.326)
  pad(d,-6,s*29.137,54.192,20.843,12.322,20.145,2.254,d.service,.527)
  pad(d,-6,s*29.35,56.51,22.266,19.825,21.791,2.597,d.hull,.287)
  for(const i of [-2,-1,0,1,2]) {
    const a=-6+i*9.681
    slab(wall,[a,5.971,8.651,9.493,[.721,.721,1.343,1.343]],39.439,40.61,d.spine,.266)
    ribbon(wall,a,6.032,40.61,6.331,3.842)
    ribbon(wall,a,16.067,39.5585,7.183,3.366)
    box(frost,a,22.164,s*29.137,8.523,1.117,16.789,.269)
    if(!mid)continue
    box(ink,a,22.703,s*27.26,5.777,.581,9.281,.125)
    for(const j of hands){
      box(d.lip,a+j*3.772,22.967,s*29.238,.612,1.103,16.444,.156)
      if(fine)for(let k=-2;k<=2;k++)
        box(steel,a+j*3.772,23.506,s*(29.238+k*3.384),.271,.098,.813)
    }
    wall.box(jade,a,2.36,40.649,3.781,.356,.38)
  }
}

// The downwind wall at Copper is an accessible cast filter bank. Heavy
// intake frames divide the two enclosed valve rooms from their ductwork.
function copper(d:Yard,s:number) {
  const {box,t,mid,fine}=d
  const z=33.526*s,wall=s>0?d:inland(d,-11.6,0)
  for(const i of [-1,1]) {
    const a=-5.8+i*13.517
    pad(d,a,z,22.813,13.171,-.358,16.266,1.947,d.spine,.334)
    pad(d,a,z,24.138,14.242,15.669,17.814,2.24,d.service,.356)
    intake(wall,a,6.977,40.1115,17.916,9.934,8,d.hull)
    ribbon(wall,a,13.882,40.1115,16.224,1.964)
    const m=a+2.388*i
    pad(d,m,z,11.196,10.613,17.528,21.621,1.237,d.hull,.21)
    box(shade,m,21.752,z,8.919,.657,7.443,.187)
    if(mid) for(let j=-2;j<=2;j++)box(j===1?bronze:weld,m+1.613*j,22.125,z,.744,.4,6.384)
    if(fine)for(const q of hands){
      const u=a+9.363*q
      t.pipe(rib,[u,17.486,z],[u,21.166,z],.711,16)
      t.pipe(zinc,[u,20.906,z],[u,21.407,z],.927,12)
    }
  }
  box(d.lip,-5.8,12.391,z,14,4.163,8.94,.526)
  box(tie,-5.7,8.209,21.818*s,55.612,1.326,4.342,.272)
  for(const x of [-29.27,-5.7,17.87]) {
    box(weld,x,4.457,s*25.994,1.687,9.448,1.615,.217)
    t.beam(d.hull,[x,5.193,s*25.994],[x,8.81,s*22.377],1.24,1.579,.195)
    if(mid)box(ochre,x,1.116,s*25.39,1.754,.763,.711)
  }
}

export function control(d:Yard) {
  for(const s of hands){
    booth(d,s)
    if(d.ice)ice(d,s)
    else if(d.dry)copper(d,s)
    else alpine(d,s)
  }
}
