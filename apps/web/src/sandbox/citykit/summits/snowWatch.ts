import { type Yard, sides, rib } from '../../urban/admiralty/works'
import { flightLabel as inscription } from '../letterpress/cast'
import { X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { slab, jamb, intake, rooms, signal, pad } from '../fabric/armour'
import { box } from './glacierPlan'
import { locknut } from './snowBridge'
import { marine, chalk, basalt, nickel, rescue, trench, seal, cold, sodium } from './section'

// The west gallery looks over the entire freight approach. Both ends are
// section stations on the rock. Sill and roof bed into the excavated face.
// Above the windows the thicker plinth catches falling ice. Its underside
// is a dry, sheltered mounting plane for the runway visibility instruments.
export const weatherCut={left:-1744,right:-1408,lo:14,hi:20,base:408,top:536,wall:-1340}
const centre=(weatherCut.left+weatherCut.right)*.5
const concrete=metal.grit(0x69777c)
const blue=metal.enamel(0x344651)
const gutter=metal.carbon(0x242d30)

export function* weatherVolumes() {
  yield box(centre-163,centre+163,402,538,-1348,-1108)
  yield box(centre-157,centre+157,479,539,-1110,-1015)
  yield box(centre-151,centre+151,407,499,-1111,-1045)
}

// Four anchor lines continue the observation-room mullions into the
// mountain. The toes start below the excavation floor. Each breast has
// a plumb heel and head joined by one 45 degree bearing face.
function footings(d:Yard){
  const {box,t,mid,fine}=d, x=centre
  const row=(y:number,z:number):[number,number,number,number,number]=>
    [y,(z+1277)*.5,5.23,1.53,(z-1277)*.5]
  for(const i of [-3,-1,1,3]){
    const u=x+21.4*i
    t.loft(concrete,[row(407.45,-1073.44),row(411.28,-1073.44),
      row(424.16,-1060.56),row(428.36,-1060.56)],[u,0,0],[Y,Z,X])
    box(basalt,u,427.84,-1063.22,12.6,3.33,10.64,.68)
    // The rock bolt saddle and the bearing pad meet on the plumb head.
    t.beam(marine,[u,411.48,-1073.08],[u,424.36,-1060.2],1.32,4.07,.28)
    box(rib,u,425.11,-1060.7,7.27,3.49,3.18,.52)
    if(!mid)continue
    box(Math.abs(i)===3?rescue:nickel,u,425.19,-1059.19,4.72,1.41,1.21,.19)
    for(const sign of sides){
      box(d.lip,u+sign*3.88,412.21,-1073.31,1.83,5.63,4.17,.38)
      if(fine)locknut(d,u+sign*1.55,425.17,-1058.66,.53)
    }
  }
  // The matte field is set behind the steel liner and the light
  // ceramic letters project only partway up the return of the frame.
  slab(d,[x,418.35,30.96,16.45,2.96],-1099.71,-1065.42,marine,.83,concrete)
  slab(d,[x,418.07,28.17,12.23,1.75],-1066.85,-1064.17,trench,.32)
  inscription(d.g,'MET',[x,418.11,-1064.15],24.37,9.55,chalk,true,true,.29)
  if(!mid)return
  jamb(d,[x,418.07,28.5,12.74,1.96],-1065.69,2.22,.92,nickel)
  for(const s of sides){
    const u=x+s*42.8
    slab(d,[u,417.82,26.4,10.97,2.16],-1098.64,-1080.69,basalt,.72,concrete)
    intake({...d,fine:false},u,418.34,-1080.89,22.3,7.28,5,blue)
    if(fine)for(const v of sides)
      locknut(d,u+v*11.91,418.43,-1080.77,.48)
  }
}

// Stand the rail on a continuous kick plate. Painted posts identify
// the inspection points between the caissons.
function rail(d:Yard,half:number,level:number,z:number,back?:number){
  const {box,mid,fine}=d
  box(gutter,centre,level+.113,z,half*2,.318,.286)
  // The lower run terminates in the caissons. The narrower upper
  // balcony has two open edges, so turn both rails into the rear wall.
  // Stop each member on the inside face of its matching front rail.
  if(back!==undefined)for(const s of sides){
    const u=centre+s*(half-.16), span=z-back, count=fine?12:7
    box(gutter,u,level+.113,back+(span-.143)/2,.286,.318,span-.143)
    if(!mid)continue
    box(nickel,u,level+1.17,back+(span-.067)/2,.134,.121,span-.067)
    if(fine)box(d.lip,u,level+.636,back+(span-.058)/2,.116,.083,span-.058)
    for(let i=1;i<count;i++)box(blue,u,level+.716,z-span*i/count,.173,.906,.127)
  }
  if(!mid)return
  const count=Math.ceil(half/(fine?2.92:5.26))
  box(nickel,centre,level+1.17,z,half*2,.121,.134)
  if(fine)box(d.lip,centre,level+.636,z,half*2,.083,.116)
  for(let k=-count;k<=count;k++){
    const u=centre+(half-.16)*k/count
    box(k%5?blue:rescue,u,level+.716,z,.127,.906,.173)
    if(fine&&k%5===0)box(nickel,u,level+.286,z,.293,.246,.312)
  }
}

function serviceWalk(d:Yard){
  const {box,mid,fine}=d,x=centre
  // Bridge the 2.3 m drop at the lip with an insulated transfer beam.
  // A heated strip leaves the snow on the outer catch ledge undisturbed.
  box(basalt,x,438.79,-1070.64,235.3,1.92,5.77,.31)
  box(marine,x,440.1,-1070.41,235.11,.81,6.13,.14)
  rail(d,116.85,440.505,-1067.82)
  rail(d,107.64,467.935,-1064.94,-1097.47)
  for(const s of sides){
    const u=x+85.6*s
    // The access path comes straight out of the pressure lock, between
    // the uprights. Its two markers sit clear of the door travel.
    box(blue,u,440.391,-1088.37,5.21,.195,32.25)
    slab(d,[u,443.48,6.12,6.56,[.22,.22,1.17,1.17]],-1104.31,-1101.86,blue,.23,nickel)
    box(d.lip,u,446.71,-1101.6,6.46,.517,2.55)
    box(sodium,u,446.65,-1100.31,3.8,.196,.283)
    if(!mid)continue
    box(seal,u,442.99,-1101.63,4.57,5.06,.77)
    for(const k of sides){
      box(marine,u+1.063*k,442.94,-1101.21,2.02,4.83,.26)
      box(d.glass,u+1.054*k,443.38,-1101.05,1.17,1.27,.21)
      box(rescue,u+2.218*k,440.484,-1088.21,.154,.05,29.61)
      if(fine)box(nickel,u+1.064*k,441.29,-1101.11,1.68,.178,.19)
    }
    box(rib,u+3.24*s,442.17,-1102.09,.896,2.342,2.35,.13)
    box(rescue,u+3.24*s,442.27,-1100.96,.71,1.89,.23)
    box(d.dim,u+3.24*s,442.98,-1100.84,.59,.19,.147)
  }
  if(!mid)return
  for(let j=-2;j<=2;j++){
    const u=x+j*42.8
    box(blue,u,435.45,-1057.33,37.63,.849,.763)
    box(nickel,u,435.37,-1056.94,34.12,.241,.137)
    if(fine)for(const s of sides){
      box(rescue,u+s*17.94,435.53,-1056.87,1.16,.577,.25)
      box(rib,u+s*18.28,439.66,-1067.76,.547,1.51,.67)
    }
  }
}

// Ice slides over the louvres below the lip. The two outer banks feed
// air to raised intakes that remain clear after the first accumulation.
function roofPlant(d:Yard){
  const {box,mid,fine}=d
  for(const s of sides){
    const u=centre+s*99.875
    pad(d,u,-1066.19,38.11,35.27,528.71,531.72,3.23,basalt,.74)
    slab(d,[u,533.53,31.6,6.42,1.48],-1078.24,-1054.14,blue,.68,nickel)
    pad(d,u,-1064.42,33.6,26.92,536.18,538.13,2.74,d.spine,.52)
    // Even the shallow skyline grille must protrude from the blue face.
    intake({...d,fine:false},u,533.93,-1054.071,27.16,3.89,4,marine)
    intake({...d,fine:false},u,523.34,-1018.28,31.27,5.74,4,nickel)
    if(!mid)continue
    for(const h of sides){
      box(rescue,u+14.46*h,534.13,-1053.83,1.23,3.72,1.29)
      box(blue,u+9.14*h,524.51,-1017.94,.78,8.76,1.09)
    }
    // Standing seams mark the fall towards the continuous collector.
    for(let i=0;i<6;i++){
      const v=centre+s*(6.29+i*13.32)
      box(d.lip,v,529.56,-1061.38,fine?.37:.48,.637,74.16,.086)
    }
    for(let j=0;j<2;j++){
      const v=centre+s*(19.975+39.95*j)
      box(d.spine,v,520.71,-1018.14,34.99,1.49,.81)
      box(blue,v,520.97,-1017.89,31.47,.476,1.17)
      if(!fine)continue
      for(const k of sides){
        box(chalk,v+k*12.44,521.04,-1017.36,2.16,.63,.496)
        locknut(d,v+k*12.45,521.04,-1017.15,.206)
      }
    }
  }
}

// The transmitting bench uses two lit slits. A deeper wedge hood
// shades the receiving bench and leaves its lens heaters accessible.
function opticalBench(d:Yard,u:number,transmit:boolean){
  const {box,t,mid,fine}=d
  slab(d,[u,422.94,32.21,16.19,2.86],-1098.61,-1058.32,blue,.94,concrete)
  box(nickel,u,429.38,-1057.94,26.53,2.19,8.06)
  slab(d,[u,422.47,24.78,9.09,1.54],-1064,-1052.94,seal,.57,marine)
  const lip=transmit?-1049.62:-1046.55
  slab(d,[u,427.8,27.05,1.92,[.36,.36,.84,.84]],-1056.61,lip,basalt,.19,nickel)
  box(rescue,u,427.46,lip-.041,8.13,.42,.43)
  for(const h of sides){
    const k=u+5.72*h
    box(rib,k,422.62,-1053.34,10.93,6.98,1.64)
    box(marine,u+11.87*h,422.37,-1052.21,1.2,8.09,6.21,.32)
    if(transmit){
      box(cold,k,422.62,-1052.6,8.66,1.06,1.46)
      if(mid)for(const r of sides)
        box(nickel,k,422.62+r*1.32,-1052.26,9.21,.69,2.57)
    }else{
      // Turn the retaining ring and the inset glass about the sight
      // line. Faceted flats catch ice light at the edge of the seal.
      slab(d,[k,422.62,9.95,6.37,1.22],-1052.93,-1051.61,trench,.41,marine)
      const n=fine?24:16
      t.turn(nickel,[k,422.62,-1051.74],[
        [0,2.78],[.64,2.78],[.95,2.47],[.95,2.25],[.64,1.94],[0,1.94],[0,2.78]
      ],n,[Z,X,Y],0,2*Math.PI,true)
      t.turn(d.sheen,[k,422.62,-1051.74],[
        [.055,0],[.055,2.1],[.403,2.1],[.561,1.942],[.561,0]
      ],n,[Z,X,Y],0,2*Math.PI,true)
      if(mid){
        box(rescue,k+h*3.81,422.72,-1051.48,.61,3.98,.77)
        box(d.dim,k+h*3.81,423.84,-1051.08,.31,.41,.13)
        box(rib,k,419.8,-1052.05,7.14,.95,3.43)
        if(fine)for(const r of sides)locknut(d,k+r*2.87,419.87,-1050.39,.24)
      }
    }
    if(!mid)continue
    const start=transmit?425.07:422.39
    t.beam(d.lip,[u+11.87*h,start,-1051.79],[u+11.87*h,427.67,-1051.79+427.67-start],1.07,.77,.19)
    box(blue,u+12.13*h,427.42,lip-.37,1.87,1.42,1.58)
    box(seal,k,416.8,-1058.46,9.74,1.18,.81)
    if(fine){
      box(nickel,k,416.94,-1058.02,7.68,.21,.32)
      for(const r of sides)locknut(d,u+12.88*h,422.31+2.17*r,-1058.43,.46)
    }
  }
}

export function snowWatch(d:Yard){
  const {box,mid,fine}=d,x=centre
  // A single dark cut, flanked by two plumb caissons. Large horizontal
  // courses stay legible from the approach across the city.
  slab(d,[x,470,323.4,132.1,[17,17,7,7]],-1347,-1155,basalt,2.8,concrete)
  slab(d,[x,466.5,304,116.3,[18,18,4,4]],-1161,-1110.6,blue,2.25,nickel)
  // The reduced skirt leaves a shadow between the actual load lines.
  slab(d,[x,421.19,282.1,24.95,[12.5,12.5,2.3,2.3]],-1157,-1096.8,trench,1.4,concrete)
  slab(d,[x,433.715,281.1,13.3,[4.9,4.9,1.36,1.36]],-1104.24,-1070.6,trench,1.4,concrete)
  slab(d,[x,433.41,297,9.31,1.8],-1130,-1057.2,concrete,1.09,nickel)
  footings(d)
  slab(d,[x,507.23,311.64,21.38,[7.2,7.2,2,2]],-1187,-1026.12,concrete,1.68,d.spine)
  pad(d,x,-1090.2,305.8,144,516.51,529.6,12.9,chalk,1.73)
  box(gutter,x,506.78,-1026.74,289,5.27,5.71)
  box(nickel,x,503.83,-1024.21,287,.93,2.47)
  roofPlant(d)
  for(const s of sides){
    const u=x+133*s
    slab(d,[u,464.73,33,92.43,[9.4,9.4,2,2]],-1131,-1052.58,d.spine,2.18,nickel)
    slab(d,[u,467.87,20.08,61.02,3.1],-1057,-1050.65,marine,.97,d.lip)
    slab(d,[u,457.24,12.07,30.08,[2.2,2.2,.92,.92]],-1051,-1047.1,trench,.78,rib)
    box(s===1?rescue:d.alum,u,484.78,-1050.6,19.72,13.73,2.42)
    box(nickel,u,459.5,-1047.25,2.53,22.52,1.68)
    // Rectangular obstruction lamp in a four-post impact cage.
    box(blue,u,530.41,-1037,6.42,2.92,6.42,.58)
    box(signal,u,533.47,-1037,3.41,3.76,3.41,.44)
    box(nickel,u,535.68,-1037,4.69,.81,4.69,.22)
    d.g.lamp([u,533.61,-1037],signal[0],7.92,s===1?.8:1.6)
    if(mid)for(const a of sides)for(const b of sides)
      box(rib,u+2.02*a,533.44,-1037+2.02*b,.38,4.02,.38)
    // The diagonal knee locks the cantilever into the concrete return.
    d.t.beam(basalt,[u,473.6,-1062.1],[u,502.3,-1033.4],13.2,8.21,.75)
    if(mid){
      for(const side of sides){
        const j=u+side*7.64
        box(seal,j,466.54,-1050.73,1.19,47.38,.93)
        box(nickel,j,457.92,-1050.19,.586,29.88,.529)
        if(fine)for(let r=0;r<5;r++)locknut(d,j,446.34+5.55*r,-1049.97,.368)
      }
      box(blue,u,464.8,-1046.58,9.84,3.25,1.16)
      box(sodium,u,465.07,-1046.11,6.61,.726,.735)
    }
  }
  // A continuous recessed strip behind the five structural bays. The
  // glass plane has its own dark liner and a heated sill on both edges.
  slab(d,[x,468.54,234.09,61.87,[6,6,11,11]],-1113,-1103,seal,1.08,marine)
  slab(d,[x,470.22,224.98,39.68,6.4],-1107,-1097.2,trench,1.22,blue)
  jamb(d,[x,470.22,224.14,39.17,6.14],-1099.2,9.93,3.68,d.lip)
  rooms(d,x,474.45,-1095.7,212.1,13.72,421)
  box(blue,x,484.21,-1087.87,215.87,5.97,19.06)
  box(basalt,x,466.37,-1081.17,215.7,3.13,33.63)
  for(let j=-2;j<=2;j++){
    const u=x+j*42.8
    box(d.mid?blue:d.lip,u,459.4,-1096.53,40.1,8.39,2.27)
    if(mid)intake({...d,fine:false},u,459.34,-1095.45,36.7,5.46,6,marine)
    if(fine)for(const sign of sides)for(const v of sides)
      locknut(d,u+sign*17.94,459.34+v*2.18,-1094.77,.261)
    if(mid)for(const s of sides){
      const k=u+s*7.21
      box(blue,k,474.41,-1095.35,.762,14.31,2.78)
      if(fine)box(nickel,k,475.08,-1093.89,.473,12.91,.42)
    }
    box(gutter,u,493.92,-1061.2,39.52,6.98,38.63)
    box(cold,u,491.17,-1041.7,20.45,.881,1.07)
    if(fine)for(let k=0;k<7;k++)
      box(rib,u-14.6+k*4.9,493.72,-1041.84,2.21,2.52,1.66)
    if(j===2)continue
    const w=u+21.4
    slab(d,[w,469.21,5.47,65.19,[1,1,2.29,2.29]],-1106,-1073.04,concrete,.51,nickel)
    box(gutter,w,447.27,-1073.26,2.71,12.44,2.75)
    box(d.lip,w,453.66,-1071.83,3.18,1.37,2.21)
  }
  for(let i=-3;i<=3;i++){
    const u=x+i*39.95
    box(rib,u,505.63,-1023.71,4.23,14.38,5.11)
    box(d.lip,u,513.59,-1023.48,5.06,2.82,5.04)
    box(i===-3||i===3?rescue:nickel,u,505.15,-1020.93,2.86,6.75,1.63)
    if(!mid)continue
    box(blue,u,521.96,-1018.7,2.96,9.81,3.57,.28)
    if(fine)for(const sign of sides)locknut(d,u+.741*sign,510.66,-1021.18,.39)
  }
  d.g.heatedFloor(()=>{
    serviceWalk(d)
    for(const s of sides)opticalBench(d,x+93.27*s,s>0)
  })
}
