import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, intake, jamb, legend, pad, screw, slab, weld } from '../../fabric/armour'
import { inland, returnWall } from '../reveal'
import { paint } from '../sill'
import type { LocalPad } from './locations'
import { legs, power } from './turbine'

const graphite=metal.carbon(0x33383a)
const brush=metal.satin(0x8f969a)
const smoke=metal.glass(0x192831)
const nickel=metal.turned(0xabaca0)
const hot=metal.optic(0xf1bd78)
const caution=metal.amber(0xb77a39)
const canvas=metal.cord(0x696158)
const amber=metal.stripe(0xc29754)
const step=metal.grate(0x4d5456)
const way=metal.stripe(0xd4d6bc)

// Airstairs and a low boarding lift are part of the parked tender. Both
// stay inside its registered +/-18 m envelope in plan. Their guides are
// outside the hatch clear width and well between the two fan cassettes.
function airstairs(d:Yard,p:LocalPad) {
  const {x,y,z}=p,{box,t,mid,fine}=d
  const sill=4.39,run=.315,rise=sill/25,head=x+8.726,toe=head+24*run
  const landing=x+7.881
  box(graphite,landing,y+sill-.193,z,1.692,.363,3.39,.088)
  box(step,landing,y+sill-.039,z,1.657,.054,3.232)
  box(rib,toe+.739,y+.049,z,1.488,.114,3.707,.031)
  for(let j=0;j<24;j++){
    const u=head+(j+.5)*run,h=(24-j)*rise
    box(step,u,y+h-.088,z,run-.003,.176,2.893)
    box(j%6===5?amber:way,u+.117,y+h-.008,z,.069,.03,2.862)
    if(mid&&j%3===0)for(const s of sides)
      box(d.fire,u+.155,y+h-.093,z+s*1.143,.037,.041,.331)
  }
  for(const s of sides) {
    const q=z+s*1.421
    t.beam(graphite,[head-.432,y+4.271,q],[toe-.179,y+.151,q],.267,.352)
    t.pipe(brush,[x+7.243,y+5.477,q],[head+.081,y+5.477,q],.055,fine?10:6)
    t.pipe(brush,[head,y+5.477,q],[toe+.157,y+1.175,q],.059,fine?10:6)
    box(d.lip,landing,y+4.857,q,.124,1.213,.115)
    box(ink,toe-.085,y+.632,q,.261,1.283,.318,.039)
    box(d.light,toe-.068,y+1.257,q,.219,.161,.241)
    for(let i=0;i<=4;i++){
      const u=head+run*6*i
      const h=5.477-(u-head)*4.302/(toe+.157-head)
      box(i%2?d.lip:d.service,u,y+h-.649,q,.133,1.339,.114)
      if(fine)t.pipe(nickel,[u,y+h-1.252,q],[u,y+h-1.252,q+s*.221],.064,8)
    }
    if(mid){
      t.beam(d.service,[head,y+4.709,q],[toe,y+.478,q],.097,.116)
      t.pipe(nickel,[head,y+5.023,q],[toe+.064,y+.783,q],.037,8)
    }
  }
}

function boardingLift(d:Yard,p:LocalPad) {
  const {x,y,z}=p,{box,t,mid,fine}=d
  const centre=x-9.189
  pad(d,x-9.951,z,2.694,3.52,y-.021,y+.149,.249,step,.029)
  box(amber,x-11.158,y+.155,z,.128,.029,2.953)
  box(graphite,x-7.675,y+4.159,z,1.797,.418,3.718,.124)
  box(weld,x-7.92,y+4.363,z,1.362,.051,3.414)
  for(const s of sides) {
    const q=z+s*1.702, a=x-8.883
    box(rib,a,y+3.674,q,.863,7.363,.559,.075)
    box(d.feature,a-.371,y+2.877,q,.237,5.423,.367)
    box(ink,a-.481,y+2.869,q,.213,5.122,.204)
    box(d.fire,a-.521,y+5.123,q,.275,.306,.246)
    box(brush,a-.072,y+.792,q,.973,1.447,.842,.091)
    box(d.service,centre-.894,y+.367,q-s*.167,2.482,.619,.154)
    box(weld,x-11.072,y+.737,q-s*.166,.166,1.237,.133)
    t.pipe(nickel,[x-11.137,y+1.229,q-s*.166],[a,y+1.229,q-s*.166],.053,fine?12:6)
    t.beam(d.lip,[x-6.334,y+3.783,q],[a,y+3.174,q],.309,.323)
    if(mid){
      t.pipe(brush,[a-.552,y+.849,q],[a-.552,y+5.141,q],.112,10)
      t.pipe(rib,[a-.552,y+.851,q],[a-.552,y+1.965,q],.157,10)
      box(amber,centre-.943,y+.587,q-s*.238,1.286,.085,.086)
    }
    if(fine)for(let j=0;j<4;j++)
      box(nickel,a-.183,y+1.856+j*.903,q+s*.277,.277,.135,.124,.022)
  }
  const wall=returnWall(d,x-8.572,z,-1)
  // Header bottom 2.63 m above the bridge floor, with the lift parked
  // at deck level. The side guides are outside the clear opening.
  slab(wall,[0,y+7.544,3.836,1.047,.116],-.092,.311,graphite,.057)
  wall.box(d.light,0,y+7.82,.311,2.871,.117,.087)
  legend(wall,'LIFT',0,y+7.436,.326,2.126,.423,d.alum)
}

// Both pedestrian paths turn behind the nozzles before crossing in to
// the doors. All guidance outside the tender is below the 160 mm datum.
function approach(d:Yard,p:LocalPad) {
  const {x,y,z}=p
  for(const s of sides){
    const u=x+s*19.679
    const lead=s>0?way:amber
    paint(d,lead,u,y+.144,z-21.607,.397,43.214)
    paint(d,lead,x+s*11.421,y+.144,z-43.017,16.117,.397)
    paint(d,lead,x+s*3.361,y+.145,z-48.429,.397,10.798)
    paint(d,lead,x+s*(s>0?18.755:15.49),y+.145,z,s>0?2.205:8.748,.397)
    for(let j=0;j<7;j++){
      const k=z-3.17-j*5.621
      paint(d,j%3?lead:d.fire,u+s*.753,y+.152,k,.264,j%3?1.71:2.17)
    }
    if(!d.mid)continue
    for(let j=0;j<5;j++)paint(d,way,u,y+.156,z-1.26-j*.379,2.881,.178)
  }
}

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
  for(const s of sides){
    box(rib,s*1.547,y+5.719,.401,.31,.857,.129,.031)
    box(d.fire,s*1.551,y+5.902,.473,.174,.173,.047)
    if(!mid)continue
    box(nickel,s*.143,y+5.658,.487,.071,.791,.184)
    if(fine)for(const q of sides)
      box(brush,s*.146,y+5.658+q*.318,.416,.143,.059,.166)
  }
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
  // A heated centre mullion and separate rangefinder cassette above
  // the wiper arc. The brow cheeks cover the glass edges only.
  slab(d,[x,y+7.667,.391,3.673,.083],nose+.241,nose+.731,rib,.041)
  slab(d,[x,y+9.861,3.137,.847,.196],nose-.962,nose+.453,d.service,.094)
  slab(d,[x,y+9.856,2.491,.575,.117],nose+.431,nose+.559,graphite,.046)
  box(smoke,x,y+9.844,nose+.564,1.028,.246,.117)
  for(const s of sides){
    const a=x+s*2.37
    slab(d,[a,y+7.631,4.394,2.913,.452],nose+.163,nose+.449,smoke,.071)
    jamb(d,[a,y+7.631,4.671,3.054,.494],nose+.202,.427,.179,brush)
    slab(d,[a,y+4.959,3.427,1.026,.244],nose-.211,nose+.274,graphite,.105)
    box(d.fire,a,y+5.059,nose+.319,2.86,.241,.138)
    box(d.feature,a,y+4.726,nose+.292,1.482,.182,.089)
    box(d.fire,x+s*.962,y+9.823,nose+.561,.287,.139,.107)
    if(!mid)continue
    t.pipe(brush,[x+s*.729,y+9.895,nose+.543],[x+s*.729,y+9.895,nose+.721],.145,14)
    t.pipe(smoke,[x+s*.729,y+9.895,nose+.678],[x+s*.729,y+9.895,nose+.743],.111,14)
    t.beam(nickel,[a-s*1.823,y+6.51,nose+.542],[a+s*.166,y+8.35,nose+.542],.075,.146)
    t.beam(rib,[a-s*1.68,y+6.271,nose+.51],[a-s*1.823,y+6.51,nose+.528],.167,.21)
    box(d.lip,a,y+9.459,nose+.337,4.366,.194,1.13,.077)
    if(fine)for(const k of sides){
      screw(d,a+k*1.137,y+5.335,nose+.27,.074)
      box(weld,a+k*1.532,y+9.489,nose+.895,.199,.153,.089)
      screw(d,a+k*1.533,y+9.486,nose+.944,.047)
    }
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
      // Recessed hoist plate, gasket and twin lifting dogs. The code
      // plate and lock are on the outside edge of the pressure rack.
      pad(d,a,b,3.666,3.062,y+12.964,y+13.137,.421,graphite,.07)
      pad(d,a,b,3.387,2.832,y+13.071,y+13.239,.351,j?d.service:d.lip,.071)
      if(mid){
        box(weld,a+s*2.224,y+11.834,b,.189,.862,1.822,.061)
        box(brush,a+s*2.319,y+11.843,b,.077,.434,1.507)
        box(ink,a+s*2.361,y+11.847,b,.047,.241,.631)
      }
      for(const k of sides) {
        box(rib,a,y+13.096,b+2.164*k,4.421,.323,.628)
        if(!mid)continue
        box(ink,a+k*.987,y+13.249,b,.571,.106,1.472,.039)
        t.pipe(nickel,[a+k*.982,y+13.304,b-.518],[a+k*.982,y+13.304,b+.518],.089,fine?10:6)
        box(zinc,a+s*2.152,y+11.944,b+2.172*k,.356,2.57,.59)
        if(fine) {
          box(caution,a,y+13.276,b+2.167*k,1.783,.161,.551)
          for(const q of sides)
            box(brush,a+k*.982,y+13.309,b+q*.497,.349,.168,.21,.048)
        }
      }
    }
  } else if (d.ice) {
    pad(d,x,z,10.72,21.34,y+10.12,y+11.07,1.97,d.service,.241)
    for(const s of sides) {
      const u=x+s*2.81
      pad(d,u,z,4.73,24.61,y+10.79,y+12.14,1.39,d.alum,.28)
      t.pipe(brush,[u,y+12.19,z-10.33],[u,y+12.19,z+10.33],.689,mid?14:8)
      // Hot glycol return along the outside of each thermal blanket.
      // The inboard manifold is protected from debris between housings.
      t.pipe(nickel,[u+s*1.43,y+12.487,z-9.311],[u+s*1.43,y+12.487,z+9.311],.248,mid?12:6)
      if(mid)t.pipe(rib,[u-s*1.083,y+12.361,z-9.503],[u-s*1.083,y+12.361,z+9.503],.182,fine?12:8)
      for(let i=-2;i<=2;i++){
        const b=z+i*4.31
        box(d.service,u,y+12.669,b,4.19,1.59,1.962,.237)
        pad(d,u,b,3.781,1.621,y+13.373,y+13.559,.216,ink,.049)
        pad(d,u-s*.357,b,2.761,1.341,y+13.54,y+13.672,.183,i===0?d.feature:d.hull,.047)
        box(weld,u+s*1.403,y+13.599,b,.572,.123,1.228)
        if(!mid)continue
        box(hot,u+s*1.433,y+13.661,b,.186,.044,.731)
        for(const k of sides){
          box(rib,u-s*.319,y+13.683,b+k*.461,2.184,.071,.113)
          if(i<2) {
            const r=b+2.155+k*.753
            t.pipe(weld,[u+s*1.43,y+12.487,r-.121],[u+s*1.43,y+12.487,r+.121],.337,10)
            box(d.service,u+s*1.43,y+12.222,r,.523,.383,.311,.062)
          }
          if(fine)for(const q of sides)
            t.pipe(zinc,[u-s*.319+q*1.02,y+13.699,b+k*.461],[u-s*.319+q*1.02,y+13.745,b+k*.461],.048,6)
        }
      }
    }
  } else {
    // Valley line observation roof with a stepped drip rail.
    pad(d,x,z,10.7,23.94,y+10.248,y+11.11,1.21,ink,.183)
    for(const s of sides){
      const u=x+s*5.007
      box(d.hull,u,y+11.158,z,.442,.331,21.808,.058)
      if(mid)t.pipe(brush,[u,y+11.366,z-10.562],[u,y+11.366,z+10.562],.077,fine?12:6)
    }
    for(let i=-2;i<=2;i++){
      const b=z+4.192*i
      pad(d,x,b,9.811,3.947,y+10.966,y+11.326,.611,d.sheen,.107)
      if(mid)for(const s of sides){
        box(d.lip,x+s*1.861,y+11.338,b,.371,.214,3.811)
        box(graphite,x+s*4.963,y+11.327,b,.519,.287,.471,.059)
        if(fine){
          box(zinc,x+s*4.964,y+11.48,b,.377,.116,.251,.042)
          box(d.alum,x+s*3.382,y+11.353,b,2.692,.081,.097)
        }
      }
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
  if(!d.ice)stores(d,p)
  d.g.heatedFloor(()=>{
    if(d.ice)stores(d,p)
    airstairs(d,p)
    boardingLift(d,p)
    approach(d,p)
  })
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
