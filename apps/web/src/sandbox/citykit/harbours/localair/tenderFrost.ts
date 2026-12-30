import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { cast, intake, jamb, pad, slab, up, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import { amber, hands, pearl } from './airType'
import { alloy, boot, fore, hot, ivory, navigation, pane, pipe, register, seal } from './tenderStock'
import type { LocalPad } from './locations'
import { deicer } from './cowlings'
import { turbine } from './turbine'

// Curled shoes protect the seals when the craft settles on packed
// snow. Each runner's bearing strip follows both scuff targets.
function runner(d:Yard,x:number,y:number,z:number){
  const {t,box,mid,fine}=d
  t.loft(boot,[
    [-13.447,1.246,.174,.083,0,.978],[-11.834,1.632,.273,.104,0,.273],
    [11.834,1.632,.273,.104,0,.273],[13.447,1.246,.174,.083,0,.978],
  ],[x,y,z],fore)
  pad(d,x,z,3.079,24.535,y+.363,y+.867,.561,d.service,.137)
  pad(d,x,z,2.482,23.148,y+.774,y+1.141,.358,d.hull,.094)
  for(const q of hands){
    const b=z+q*8.56
    pad(d,x,b,2.236,4.027,y+.913,y+1.563,.437,seal,.17)
    pad(d,x,b,2.097,3.741,y+1.389,y+3.761,.517,d.lip)
    pad(d,x,b,2.734,4.983,y+2.179,y+4.011,.644,d.hull,.172)
    box(hot,x,y+.749,z+q*12.453,2.292,.361,.44)
    if(!mid)continue
    for(const s of hands){
      t.pipe(weld,[x+s*1.139,y+1.174,b-q*1.378],[x+s*1.139,y+3.196,b-q*3.4],.177,8)
      box(cast,x+s*1.072,y+1.883,b,.33,1.119,1.742)
      if(fine)for(const k of hands)box(zinc,x+s*1.238,y+1.824,b+k*.612,.124,.66,.139)
    }
  }
  if(mid)for(const k of hands)
    t.pipe(alloy,[x+k*1.498,y+.599,z-10.97],[x+k*1.498,y+.599,z+10.97],.159,10)
}

// A heated concentric lip and a deep square insulated plenum protect
// the compressor. Compressors are carried high to reduce snow ingestion.
function plenum(d:Yard,p:LocalPad,s:1|-1,q:1|-1){
  const {x,y,z}=p,{t,mid,fine}=d
  const u=x+s*12.054,v=z+q*10.416,h=y+.847
  pad(d,x+s*7.742,v,7.194,9.822,y+3.384,y+7.726,1.172,d.service,.317)
  pad(d,x+s*7.83,v,6.423,9.572,y+7.463,y+8.712,1.247,d.hull,.384)
  pad(d,u,v,9.713,10.859,h+3.285,h+6.47,1.147,d.service,.232)
  pad(d,u,v,10.633,11.096,h+4.961,h+7.731,1.324,d.hull,.411)
  pad(d,u,v,10.897,11.451,h+6.446,h+6.945,1.514,d.spine,.094)
  t.turn(ivory,[u,h,v],[
    [7.514,4.127],[7.641,4.911],[8.517,4.911],[8.883,4.565],[8.883,4.151],
    [8.541,4.091],[7.514,4.127],
  ],fine?32:mid?24:16,up)
  t.turn(d.feature,[u,h,v],[[8.184,4.871],[8.233,4.946],[8.417,4.946],[8.486,4.862]],mid?24:16,up)
  turbine(d,u,h,v,s,q,5.427)
  const face=q<0?inland(d,u,v):d,a=q<0?0:u,b=(q<0?0:v)+5.429
  slab(face,[a,h+5.441,7.781,4.417,.736],b-.496,b+.454,d.hull,.227)
  slab(face,[a,h+5.742,6.536,3.324,.611],b+.301,b+.766,d.service,.119)
  intake(face,a,h+5.971,b+.763,5.611,1.844,5,ivory)
  face.box(amber,a,h+4.648,b+.761,4.183,.243,.211)
  for(const k of hands){
    face.box(d.lip,a+k*3.619,h+5.691,b+.303,.769,4.266,1.397)
    face.box(ink,a+k*3.619,h+5.761,b+.981,.541,3.248,.19)
    face.box(pearl,a+k*3.619,h+6.587,b+1.093,.216,1.277,.116)
    if(mid)t.pipe(alloy,[u+s*5.116,h+6.631,v+k*2.684],[u+s*5.116,h+8.29,v+k*2.684],.216,10)
  }
  deicer(d,u,h,v,s,q)
  navigation(d,u+s*5.372,h+5.702,v,s)
}

// Maintenance access between the two dorsal heat recuperators. A
// sealed lower hatch carries the tail number clear of spray and grit.
function aft(d:Yard,p:LocalPad){
  const {x,y,z}=p,q=inland(d,x,z-15.096),{box,t,mid,fine}=q
  slab(q,[0,y+7.36,14.492,9.084,1.677],-1.774,1.241,d.hull,.376)
  slab(q,[0,y+6.016,6.697,6.115,.67],1.023,1.744,seal,.183)
  slab(q,[0,y+6.103,5.976,5.648,.539],1.637,1.925,d.spine,.122)
  register(q,p.id,0,y+6.28,1.936,1.176)
  box(ink,0,y+9.147,1.693,6.371,.739,1.271)
  box(amber,0,y+9.047,2.322,4.988,.203,.192)
  for(const s of hands){
    const u=s*4.984
    slab(q,[u,y+8.824,2.796,9.467,.723],-5.625,1.819,d.service,.365)
    slab(q,[u,y+10.437,3.472,4.658,.72],-.614,2.338,d.hull,.238)
    intake(q,u,y+10.76,2.328,2.814,3.122,7,alloy)
    box(d.feature,u,y+8.372,2.282,2.337,.282,.447)
    box(pearl,u,y+6.084,1.821,.482,2.364,.196)
    if(!mid)continue
    t.pipe(boot,[s*2.426,y+3.776,1.961],[s*2.426,y+8.288,1.961],.127,fine?10:7)
    for(const h of [4.181,7.958])box(zinc,s*2.43,y+h,2.029,.59,.253,.219)
    if(fine)for(const k of hands)
      box(pipe,u+k*1.041,y+6.383,1.782,.147,2.884,.201)
  }
}

export function frostTender(d:Yard,p:LocalPad){
  const {x,y,z}=p,{box,mid}=d
  pad(d,x,z,11.644,29.96,y+2.357,y+4.673,1.34,d.service,.22)
  pad(d,x,z,12.841,30.791,y+3.845,y+10.477,1.853,d.hull,.427)
  pad(d,x,z,13.941,29.584,y+8.853,y+10.133,1.364,d.spine,.32)
  aft(d,p)
  // Overhanging cockpit de-icing manifold and blade guards. The
  // forward glass and the pair of folded wipers stay unobstructed.
  pad(d,x,z+14.392,12.278,5.954,y+9.791,y+11.084,.987,d.hull,.302)
  box(d.service,x,y+10.284,z+17.272,9.788,.741,.529)
  register(d,p.id,x,y+10.274,z+17.545,.563)
  for(const s of hands){
    runner(d,x+s*4.65,y,z)
    const wall=returnWall(d,x+6.42*s,z,s)
    for(const k of hands){
      plenum(d,p,s,k)
      const u=k*4.06
      slab(wall,[u,y+7.111,3.753,3.571,.674],-.131,.263,d.spine,.167)
      pane(wall,u,y+7.283,.267,2.768,2.184,.653)
      if(mid)jamb(wall,[u,y+7.281,3.004,2.517,.652],.211,.295,.177,ivory)
    }
    const a=x+s*5.663
    slab(d,[a,y+7.302,2.043,6.667,.493],z+12.256,z+16.934,d.spine,.223)
    box(hot,a,y+6.13,z+16.939,1.01,3.811,.283)
    box(pearl,a,y+7.271,z+17.057,.756,.371,.136)
  }
}
