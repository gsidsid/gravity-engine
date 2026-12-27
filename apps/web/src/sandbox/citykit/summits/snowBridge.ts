import { type Yard, sides } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { slab, intake } from '../fabric/armour'
import { basalt, marine, chalk, nickel, rescue, trench, seal, sodium } from './section'

/** The rock survey is stepped. These are three separate cuts, each in
 * the corresponding front interval above a hangar. No tie reaches
 * through the mountain and no anchor enters a ship's clear aperture. */
export function snowBridge(d:Yard) {
  retainingWall(d)
  driftFence(d)
  returnMain(d)
  d.g.heatedFloor(()=>walk(d))
}

// Six flats and a turned lip on the crown. A smooth interpolated
// normal on a fastener this large reads as a cylinder on approach.
export function locknut(d:Yard,x:number,y:number,z:number,r:number) {
  d.t.turn(nickel,[x,y,z],[
    [-.36*r,0],[-.36*r,r],[.49*r,r],[.67*r,.82*r],[.67*r,0]
  ],6,[Z,X,Y],0,2*Math.PI,true)
}

// Sawn directly into the western scar. Two tensioned cables run through
// the slotted cheeks of the buttresses above deep weep courses.
function retainingWall(d:Yard) {
  const {box,t,mid,fine}=d
  const piles=[-1624,-1571,-1518,-1465,-1419]
  slab(d,[-1521,250.3,221,27.2,[7,7,2,2]],-1228,-1075,basalt,1.23,d.spine)
  for(let i=1;i<piles.length;i++){
    const a=piles[i-1],b=piles[i],x=(a+b)*.5,w=b-a-5.8
    slab(d,[x,258.6,w,11.2,[2.6,2.6,.57,.57]],-1077,-1071.3,d.spine,.74,basalt)
    box(trench,x,248.7,-1075.4,w+.61,6.53,4.2)
    box(nickel,x,245.79,-1072.7,w+.92,.97,3.58)
    box(chalk,x,264.96,-1076,w+.44,2.57,14.32,.53)
    if(!mid)continue
    for(let k=-2;k<=2;k++){
      const q=x+k*w*.173
      box(marine,q,248.46,-1072.8,1.09,5.74,2.27)
      box(d.lip,q,249.67,-1071.57,1.44,3.5,1.63)
      if(fine)for(const r of sides)locknut(d,q,249.61+r,-1070.79,.316)
    }
    for(const s of sides){
      const b=x+w*.273*s
      box(seal,b,258.48,-1071.29,5.54,1.96,.78)
      box(d.lip,b,257.52,-1070.57,5.85,.49,1.95)
      if(fine)for(const v of sides)box(basalt,b+v*.73,258.57,-1070.81,.24,1.59,.66)
    }
  }
  for(let i=0;i<piles.length;i++){
    const x=piles[i],end=!i||i===piles.length-1
    const h=end?53.16:42.84
    slab(d,[x,246.65,13.54,h,[4.63,4.63,1.37,1.37]],-1211,-1064.46,d.spine,1.15,nickel)
    slab(d,[x,251,10.7,34.1,[3.74,3.74,.8,.8]],-1065.1,-1061,marine,.78,d.lip)
    slab(d,[x,264.47,13.7,10.15,1.37],-1065.85,-1058.83,end?rescue:basalt,.61,nickel)
    box(trench,x,270.71,-1066,11.85,4.516,10.43,.53)
    if(!mid)continue
    box(seal,x,249.98,-1061,4.44,13.41,2.12)
    box(end?nickel:d.spine,x,251.22,-1059.88,2.31,9.09,1.034)
    t.pipe(trench,[x,264.74,-1060],[x,264.74,-1056.47],3.67,12)
    t.pipe(nickel,[x,264.74,-1057.3],[x,264.74,-1055.34],2.34,12)
    if(!fine)continue
    locknut(d,x,264.74,-1055.32,1.45)
    for(const s of sides)for(const r of sides)
      locknut(d,x+4.93*s,264.36+r*2.98,-1058.77,.57)
  }
  for(const y of [268.965,272.18]){
    if(!mid&&y>270)continue
    for(let i=1;i<piles.length;i++){
      const a=piles[i-1],b=piles[i],m=.5*(a+b)
      const sag=y-1.97
      // A short two-piece catenary with a swage at the low point.
      t.pipe(trench,[a,y,-1063.57],[m,sag,-1063.57],.567,12)
      t.pipe(trench,[m,sag,-1063.57],[b,y,-1063.57],.567,12)
      box(d.lip,m,sag,-1063.57,3.87,1.53,1.61)
    }
  }
}

// The steep eastern face is open. Independent steel rakes intercept
// moving snow above the cryogenic dock. A deep socket and a short
// compression strut carry each frame back into the rock.
function driftFence(d:Yard) {
  const {box,t,mid,fine}=d
  const first=-795,last=-573,pitch=37
  const x=(first+last)/2,w=last-first+9.7
  slab(d,[x,206.17,w,9.62,[3.81,3.81,.48,.48]],-1241,-1107,d.spine,.81,basalt)
  for(const y of [213.27,220.65,228.15,235.6]){
    box(marine,x,y,-1101.1,w+3.4,3.39,4.51,mid?.47:0)
    if(mid)box(nickel,x,y+1.33,-1098.8,w+2.73,.677,1.88)
  }
  for(let j=0;j<=6;j++){
    const u=first+j*pitch,end=!j||j===6
    slab(d,[u,205.8,12.71,22.4,[5.17,5.17,1.12,1.12]],-1167.4,-1097.47,basalt,1.02,d.spine)
    box(trench,u,223.06,-1100.07,6.11,34.08,11.68,1.27)
    t.beam(basalt,[u,206.4,-1132.3],[u,236.73,-1101.97],5.38,4.21,mid?.57:0)
    slab(d,[u,223.97,4.38,29.14,.67],-1094.74,-1092.78,end?rescue:marine,.28,nickel)
    box(chalk,u,240.25,-1099.39,7.36,2.11,10.56,.47)
    if(!mid)continue
    slab(d,[u,210.58,7.76,7.03,1.45],-1098.53,-1090.6,marine,.44,rescue)
    t.pipe(nickel,[u,210.69,-1091.8],[u,210.69,-1088.95],2.11,12)
    if(end)box(d.dim,u,236.31,-1092.39,2.65,1.25,1.31)
    if(!fine)continue
    for(const v of [220.65,228.15,235.6]){
      box(d.lip,u,v,-1092.74,4.91,1.77,.97)
      for(const s of sides)locknut(d,u+s*1.57,v,-1092.15,.48)
    }
  }
}

// The two return ducts carry heat from the flight hall into the
// recessed recovery unit. The valley hides their feet. The brake in
// each run is a pair of 45 degree bends between guide cradles.
function returnMain(d:Yard) {
  const {t,box,mid,fine}=d
  const x=-1114
  // The lower wall runs into both sides of the fault. Carry it far
  // enough down the rake to bury the pipe ends even where the snow
  // has blown clear. The drains sit just ahead of the joint below.
  slab(d,[x,354.38,101.5,39.43,[13.8,13.8,2.26,2.26]],-1253.84,-1113.63,basalt,1.55,d.spine)
  slab(d,[x,343.64,95.2,24.25,[9.72,9.72,1.37,1.37]],-1192.34,-1089.43,d.spine,1.29,nickel)
  slab(d,[x,353.66,96.94,5.33,[2.11,2.11,.55,.55]],-1137.3,-1086.86,marine,.57,d.lip)
  slab(d,[x,365,23.18,18.71,1.48],-1115.86,-1102.71,marine,.71,d.lip)
  if(mid){
    intake({...d,fine:false},x,365.8,-1102.76,18.12,11.87,6)
    for(const q of sides){
      const u=x+q*35.72
      slab(d,[u,345.71,15.87,10.47,[3,3,.49,.49]],-1091.2,-1087.4,basalt,.68,trench)
      for(let j=-1;j<=1;j++)box(seal,u+j*3.59,346.54,-1087.45,1.48,5.09,1.63)
      if(fine)for(const k of sides){
        locknut(d,u+5.86*k,349.23,-1087.41,.48)
        locknut(d,x+q*10.17,365+k*6.02,-1102.68,.49)
      }
    }
  }
  slab(d,[x,408.72,72.34,41.96,[14.38,14.38,1.42,1.42]],-1258,-1158.3,basalt,1.31,d.spine)
  slab(d,[x,405.96,27.64,43.33,[7.6,7.6,1.64,1.64]],-1170.4,-1148.51,marine,1.1,nickel)
  for(const s of sides){
    const a=x+s*22.7
    slab(d,[a,374.88,18.74,66.2,3.4],-1198,-1118.74,d.spine,1.69,basalt)
    box(trench,a,365,-1119.54,12.51,42.2,7.18,.95)
    // Use a square wind jacket over the expansion joint. The orange
    // straps identify the replaceable ends of the flexible seal.
    t.pipe(d.lip,[a,320,-1110.43],[a,377.89,-1110.43],6.11,12)
    t.beam(marine,[a,377.49,-1110.43],[a,418.62,-1151.56],14.63,14.24,2.34)
    slab(d,[a,379.47,17.52,15.76,2.92],-1125.36,-1100.97,marine,.91,d.lip)
    slab(d,[a,420.37,18.92,16.78,3.54],-1163.68,-1137.85,marine,1.04,d.lip)
    for(const y of [358.39,369.15]){
      box(basalt,a,y,-1117.4,15.83,3.68,12.49,.59)
      t.pipe(rescue,[a,y-1.486,-1110.43],[a,y+1.486,-1110.43],7.37,12)
    }
    if(!mid)continue
    for(const h of [386.74,410.7]){
      const z=-1110.43-h+377.49
      t.beam(rescue,[a,h-1.24,z+1.24],[a,h+1.24,z-1.24],16.13,16.22,1.06)
    }
    // The vent seats on the duct's four large bolts.
    intake({...d,fine:false},a,379.22,-1100.98,11.13,8.16,5,nickel)
    box(seal,a,420.32,-1137.91,9.08,3.87,1.31)
    box(d.dim,a,420.43,-1137.37,6.21,1.13,1.06)
    if(fine)for(const k of sides)for(const i of sides){
      locknut(d,a+7.54*k,420.27+4.61*i,-1137.84,.61)
      locknut(d,a+6.74*k,379.55+4.72*i,-1100.96,.54)
    }
  }
  if(mid)intake({...d,fine:false},x,407.81,-1148.63,16.7,23.81,7)
  if(fine)for(const s of sides)for(const k of sides)
    locknut(d,x+s*9.84,407.7+9.08*k,-1148.5,.673)
}

// Insulated crown, extraction baffles and a continuous grated gallery
// for access to both damper banks. Railing posts double as snow stakes.
function walk(d:Yard){
  const {box,t,mid,fine}=d
  const x=-1114
  slab(d,[x,487.3,82.38,10.68,[3.85,3.85,.72,.72]],-1216,-1153.91,marine,.76,d.lip)
  box(rescue,x,489.95,-1153.48,77.1,2.94,3.81,.43)
  box(seal,x,485.6,-1154.13,68.37,2.45,2.33)
  slab(d,[x,440.25,78.63,5.4,[2.39,2.39,.36,.36]],-1160,-1141.43,trench,.43,nickel)
  box(d.lip,x,442.89,-1146,75.44,.85,10.27,.11)
  for(const s of sides) {
    const a=x+s*34.69
    slab(d,[a,462.04,9.33,46.1,2.04],-1170.7,-1151.49,basalt,.88,nickel)
    slab(d,[a,464.18,5.48,29.83,1.41],-1151.89,-1149.74,seal,.54,marine)
    box(sodium,a,465.2,-1149.58,1.87,14.3,1.1)
    t.beam(marine,[a,472.7,-1160.53],[a,484.9,-1148.33],5.82,5.63,1.41)
    const b=x+s*15.5
    slab(d,[b,480.41,28.14,5.3,[2.34,2.34,.5,.5]],-1178.44,-1157.52,d.spine,.44,nickel)
    if(!mid)continue
    for(const i of sides){
      const u=b+11.11*i
      t.beam(basalt,[u,430.84,-1154.06],[u,440.3,-1144.6],2.64,2.45,.412)
      box(nickel,u,463.57,-1166.81,1.17,31.79,2.57)
      if(fine)for(const h of [451.31,456.47,462.2,467.74,473.11])
        locknut(d,u,h,-1165.53,.415)
    }
    box(rescue,a,454.07,-1149.63,3.78,2.43,.881)
    box(trench,b,489.98,-1151.54,20.71,1.8,.69)
    for(const y of [449.27,479.02])
      box(nickel,a,y,-1151.61,8.6,1.25,1.18)
    if(fine)for(const k of sides)for(const n of sides)
      locknut(d,a+k*3.1,462.26+n*17.8,-1151.49,.37)
  }
  // The visor above the gallery continues along the side walls. The
  // collector trough actually returns to the cut, avoiding a bare box
  // on the visible flank in the turn towards the cold freight lane.
  for(const s of sides){
    const u=x+s*40.07
    box(trench,u,463.77,-1233.4,1.82,39.83,95.49)
    for(let k=0;k<6;k++){
      const z=-1194.82-k*15.33
      box(k===2?d.spine:marine,u+s*1.09,462.65,z,1.52,34.57,13.92,.57)
      if(mid)box(nickel,u+s*1.17,480.61,z,1.06,1.93,13.65)
    }
  }
  if(!mid)return
  for(const y of [443.93,444.9])
    box(y>444?nickel:marine,x,y,-1141.47,73.61,.19,.29)
  for(let i=0;i<=20;i++){
    const u=x+(i-10)*3.659
    box(i%5?basalt:rescue,u,444.13,-1141.47,.247,2.07,.354)
    if(fine)box(d.spine,u,443.35,-1141.49,.84,.38,.79,.088)
  }
  if(fine)for(let i=-4;i<=4;i++){
    const u=x+i*7.122
    slab(d,[u,485.64,5.12,.72,.21],-1153.16,-1152.34,i%4===0?sodium:d.lip,.063)
  }
}
