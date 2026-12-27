import { type Yard, sides, rib } from '../../urban/admiralty/works'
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

export function snowWatch(d:Yard){
  const {box,mid,fine}=d,x=centre
  // A single dark cut, flanked by two plumb caissons. Large horizontal
  // courses stay legible from the approach across the city.
  slab(d,[x,470,323.4,132.1,[17,17,7,7]],-1347,-1155,basalt,2.8,concrete)
  slab(d,[x,466.5,304,116.3,[18,18,4,4]],-1161,-1110.6,blue,2.25,nickel)
  slab(d,[x,424.54,282.1,31.65,[12.5,12.5,2.3,2.3]],-1157,-1070.6,trench,1.4,concrete)
  slab(d,[x,433.41,297,9.31,1.8],-1130,-1057.2,concrete,1.09,nickel)
  slab(d,[x,507.23,311.64,21.38,[7.2,7.2,2,2]],-1187,-1026.12,concrete,1.68,d.spine)
  pad(d,x,-1090.2,305.8,144,516.51,529.6,12.9,chalk,1.73)
  box(gutter,x,506.78,-1026.74,289,5.27,5.71)
  box(nickel,x,503.83,-1024.21,287,.93,2.47)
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
    box(blue,u,518.61,-1028.86,3.31,5.28,12.91)
    if(fine)for(const sign of sides)locknut(d,u+.741*sign,510.66,-1021.18,.39)
  }
  // Two horizontal optical benches share a clear line over the approach.
  // The receiver has a hood and the opposite transmitter a recessed baffle.
  for(const s of sides){
    const u=x+93.27*s
    slab(d,[u,422.94,32.21,16.19,2.86],-1073,-1058.32,blue,.94,concrete)
    box(nickel,u,429.38,-1057.94,26.53,2.19,8.06)
    slab(d,[u,422.47,24.78,9.09,1.54],-1064,-1052.94,seal,.57,marine)
    for(const h of sides){
      const k=u+5.72*h
      box(rib,k,422.62,-1053.34,10.93,6.98,1.64)
      box(s>0?cold:d.sheen,k,422.62,-1052.6,8.66,s>0?1.06:4.48,1.46)
      if(fine)for(const r of sides)
        box(blue,k+r*4.19,422.74,-1051.47,.51,5.33,1.33)
    }
  }
}
