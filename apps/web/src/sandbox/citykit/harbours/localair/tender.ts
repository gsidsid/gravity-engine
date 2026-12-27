import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, intake, jamb, legend, pad, screw, slab, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import type { LocalPad } from './locations'
import { legs, power } from './turbine'

const graphite=metal.carbon(0x33383a)
const brush=metal.satin(0x8f969a)
const smoke=metal.glass(0x192831)
const nickel=metal.turned(0xabaca0)
const hot=metal.optic(0xf1bd78)
const caution=metal.amber(0xb77a39)
const canvas=metal.cord(0x696158)

function hatch(d:Yard,y:number) {
  const {box,mid,fine}=d
  slab(d,[0,y+6.61,4.21,5.31,.48],-.38,.28,cast,.097)
  jamb(d,[0,y+6.52,3.93,4.95,.48],.16,.34,.278,d.lip)
  for(const s of sides){
    slab(d,[s*.844,y+6.44,1.609,4.38,.27],.174,.39,d.alum,.083)
    slab(d,[s*.844,y+7.13,1.238,2.042,.184],.28,.431,smoke,.047)
    if(!mid)continue
    box(d.service,s*.842,y+5.78,.39,1.471,.18,.094)
    box(zinc,s*.842,y+4.91,.413,1.186,.44,.115)
    if(fine)for(const k of sides)screw(d,s*.842+k*.396,y+4.91,.47,.047)
  }
  box(d.light,0,y+8.991,.528,2.64,.161,.17)
  box(ink,0,y+4.13,.295,4.37,.52,1.422,.091)
  box(caution,0,y+4.173,.991,3.877,.194,.13)
}

// Vertical pressure windows sit between the door posts. Each inset
// returns into the elastomer gasket, including the upper rain cap.
function saloon(d:Yard,y:number) {
  const {box,mid,fine}=d
  hatch(d,y)
  for(const s of sides){
    box(d.service,s*7.379,y+7.734,.03,10.37,2.32,.33,.145)
    for(let j=0;j<4;j++){
      const a=s*(3.51+j*2.487)
      slab(d,[a,y+7.713,2.281,1.941,.29],.12,.271,ink,.044)
      slab(d,[a,y+7.692,1.99,1.611,.255],.22,.331,j===2 ? smoke : d.sheen,.047)
      if(mid)jamb(d,[a,y+7.702,2.137,1.82,.272],.197,.204,.096,brush)
      if(fine) {
        box(nickel,a,y+7.341,.35,2.053,.055,.117)
        for(const q of sides)screw(d,a+q*.818,y+8.54,.397,.041)
      }
    }
    box(d.hull,s*7.619,y+9.181,.16,11.248,.429,.76,.094)
    if(mid)for(let i=0;i<3;i++) {
      const a=s*(4.13+i*3.47)
      slab(d,[a,y+5.713,3.28,1.359,.22],-.086,.167,i===1?d.feature:d.service,.064)
      if(fine)box(ink,a,y+5.71,.193,2.71,.117,.131)
    }
  }
}

function bridge(d:Yard,p:LocalPad){
  const {x,y,z}=p
  const {box,t,mid,fine}=d
  const nose=z+16.51
  slab(d,[x,y+6.71,11.83,6.99,1.23],nose-3.73,nose,d.hull,.58,d.alum)
  slab(d,[x,y+7.633,10.69,3.57,.706],nose-.42,nose+.326,ink,.152)
  for(const s of sides){
    const a=x+s*2.37
    slab(d,[a,y+7.631,4.394,2.913,.452],nose+.163,nose+.449,smoke,.071)
    jamb(d,[a,y+7.631,4.671,3.054,.494],nose+.202,.427,.179,brush)
    slab(d,[a,y+4.959,3.427,1.026,.244],nose-.211,nose+.274,graphite,.105)
    box(d.fire,a,y+5.059,nose+.319,2.86,.241,.138)
    box(d.feature,a,y+4.726,nose+.292,1.482,.182,.089)
    if(!mid)continue
    t.beam(nickel,[a-s*1.823,y+6.51,nose+.542],[a+s*.166,y+8.35,nose+.542],.075,.146)
    t.beam(rib,[a-s*1.68,y+6.271,nose+.51],[a-s*1.823,y+6.51,nose+.528],.167,.21)
    box(d.lip,a,y+9.459,nose+.337,4.366,.194,1.13,.077)
    if(fine)for(const k of sides)screw(d,a+k*1.137,y+5.335,nose+.27,.074)
  }
  slab(d,[x,y+4.183,6.33,1.841,.41],nose-.73,nose+.482,d.service,.23)
  box(ink,x,y+4.11,nose+.509,3.812,.673,.26)
  legend(d,'AIR',x,y+4.12,nose+.652,2.07,.614,d.alum)
  box(graphite,x,y+2.879,nose-1.239,6.48,1.279,3.218,.244)
  box(d.feature,x,y+2.797,nose+.351,4.026,.368,.29)
}

function stores(d:Yard,p:LocalPad) {
  const {x,y,z}=p
  const {box,t,mid,fine}=d
  if(d.dry) {
    // Copper carries tooling cassettes in an external pressure rack.
    pad(d,x,z,10.38,22.32,y+10.218,y+10.893,.987,graphite,.141)
    for(const s of sides)for(let j=-1;j<=1;j++) {
      const a=x+s*2.37,b=z+j*6.817
      box(j<0 ? d.hull : canvas,a,y+11.887,b,4.39,2.37,6.217,.371)
      for(const k of sides) {
        box(rib,a,y+13.096,b+2.164*k,4.421,.323,.628)
        if(!mid)continue
        box(zinc,a+s*2.152,y+11.944,b+2.172*k,.356,2.57,.59)
        if(fine)box(caution,a,y+13.276,b+2.167*k,1.783,.161,.551)
      }
    }
  } else if (d.ice) {
    pad(d,x,z,10.72,21.34,y+10.12,y+11.07,1.97,d.service,.241)
    for(const s of sides) {
      const u=x+s*2.81
      pad(d,u,z,4.73,24.61,y+10.79,y+12.14,1.39,d.alum,.28)
      t.pipe(brush,[u,y+12.19,z-10.33],[u,y+12.19,z+10.33],.689,mid?14:8)
      for(let i=-2;i<=2;i++){
        box(d.service,u,y+12.669,z+i*4.31,4.19,1.59,1.962,.237)
        if(mid)box(d.feature,u,y+13.463,z+i*4.31,2.718,.131,.947)
      }
    }
  } else {
    // Valley line observation roof with a stepped drip rail.
    pad(d,x,z,10.7,23.94,y+10.248,y+11.11,1.21,ink,.183)
    for(let i=-2;i<=2;i++){
      const b=z+4.192*i
      pad(d,x,b,9.811,3.947,y+10.966,y+11.326,.611,d.sheen,.107)
      if(mid)for(const s of sides)box(d.lip,x+s*1.861,y+11.338,b,.371,.214,3.811)
    }
    box(d.service,x,y+10.866,z+12.39,7.88,1.21,2.049,.26)
    box(hot,x,y+11.443,z+12.513,4.218,.266,.52)
  }
}

export function tender(d:Yard,p:LocalPad) {
  const {x,y,z}=p
  const {box,mid,fine}=d
  legs(d,p)
  pad(d,x,z,10.17,30.21,y+2.433,y+3.913,1.81,graphite,.24)
  pad(d,x,z,12.87,31.12,y+3.51,y+5.182,2.24,d.lip,.31)
  pad(d,x,z,12.84,30.267,y+4.79,y+9.53,2.211,d.hull,.23)
  pad(d,x,z,13.4,31.577,y+9.26,y+10.38,2.657,d.service,.27)
  for(const s of [-1,1] as const)
    saloon(returnWall(d,x+s*6.42,z,s),y)
  bridge(d,p)
  power(d,p)
  stores(d,p)
  const rear=inland(d,x,z-14.82)
  slab(rear,[0,y+6.61,10.756,6.318,.996],-.643,1.114,d.lip,.312)
  intake(rear,0,y+7.62,1.116,7.811,2.71,6)
  if(mid)for(const s of sides){
    rear.box(ink,s*3.39,y+4.98,1.172,2.24,1.17,.38)
    rear.box(hot,s*3.39,y+5.13,1.34,1.671,.331,.286)
    if(fine)rear.box(weld,s*3.39,y+4.721,1.382,1.83,.147,.31)
  }
  box(ink,x,y+3.21,z-15.271,5.394,1.284,2.03,.32)
  box(brush,x,y+3.227,z-16.25,3.177,.727,.284)
}
