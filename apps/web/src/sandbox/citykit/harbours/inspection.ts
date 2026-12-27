import { type Yard, ink, sides, zinc, rib } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { beacon, cast, jamb, lamp, legend, pad, rooms, slab, weld, intake, screw } from '../fabric/armour'
import { returnWall } from './reveal'
import { lining, stack, pilaster } from './tracery'

const stone=metal.grit(0x83908b)
const patina=metal.enamel(0x2e5551)
const gasket=metal.elastic(0x171c1c)
const brass=metal.turned(0xaf8856)
const enamel=metal.ceramic(0xc0bda5)
const signal=metal.optic(0xffbc6f)

// Control section of the freeport. The public lifts arrive at the copper
// canopy, then the quarantine floors start above the dry air plenum.
// The centre face ends at z=17. Nothing covers the inspection glazing.
export function inspection(d:Yard){
  const {box,mid,fine,t}=d
  pad(d,1095,-182,264,398,318,562,39,d.spine,3.34)
  pad(d,1095,-184,253,416,559,581,36,stone,2.29)
  slab(d,[1095,426,181,176,[29,29,12,12]],14,22,cast,2.71)
  jamb(d,[1095,426,175,165,[27,27,10,10]],21.4,11.14,10.4,stone)
  jamb(d,[1095,426,152,142,[22,22,7,7]],21.91,6.75,3.16,patina)
  stack(d,1095,21.85,394,477,134,4,3)
  intake(d,1095,374,22.08,88,18.21,12)
  box(d.lip,1095,383.6,24.31,125,1.6,5.1)
  for(const s of sides){
    const x=1095+s*108.5
    pad(d,x,-8,40.3,58,321,561.42,7.1,rib,1.41)
    pilaster(d,x,20,335,551,37,12.77,d.hull,1,true)
    const cheek=1095+s*59.4
    box(patina,cheek,374.32,23,19.83,13.8,3.75,1.28)
    box(signal,cheek,374.29,24.78,12.41,1.34,.54)
    if(mid)for(const e of sides){
      screw(d,cheek+e*7.1,376.78,24.91,.616)
      box(ink,x+e*9.1,533,32.48,5.46,13.11,2.21)
      box(d.lip,x+e*9.1,533.94,33.42,4.1,10.76,.72)
    }
  }
  slab(d,[1095,487.18,133,17.48,3.1],21.84,25.37,gasket,.77,brass)
  legend(d,'CUSTOMS',1095,487.36,25.398,105,14.23,d.light)
  // Prefix and suffix are the two illuminated holding marks. They bracket
  // the word even when lettering is below the distant geometric threshold.
  for(const s of sides)for(let i=0;i<2;i++){
    box(i?signal:brass,1095+(48.6+i*4.5)*s,487,25.37,2.16,8.66,1.15)
  }
  slab(d,[1095,533,173.52,35,5.51],15.68,25.15,ink,1.04)
  lining(d,1095,540.4,24.88,168,14.6,4,d.hull,3)
  rooms(d,1095,526.19,25.65,144,11.2,61,false)
  box(d.lip,1095,519.65,26.43,163,2.84,7.97)
  box(d.fire,1095,518.12,28,104,1.15,1.88)
  if(mid)for(let k=-3;k<=3;k++)
    box(d.spine,1095+19*k,526.6,26.58,1.73,13.65,6.35,.23)
  // Door and projecting weather screen over the customs landing.
  slab(d,[1095,330.21,131,19,[1,1,6,6]],15.6,25.75,brass,1.04)
  slab(d,[1095,328.8,116,15.34,1.67],25.42,26.68,gasket)
  for(const s of sides){
    const x=1095+s*28
    box(d.glass,x,327.24,27.1,51,10.9,1.21)
    box(d.dim,x,332.97,27.46,47,1.42,1.33)
    if(fine)for(let k=-2;k<=2;k++)box(zinc,x+k*8,327.52,27.91,.6,11.57,.93)
  }
  // Cellular returns on both long walls. The centre course exposes
  // the lift hall. The flanking shafts have continuous drain trenches.
  for(const s of [1,-1] as const){
    const side=returnWall(d,1095+131.75*s,-181,s)
    for(let i=0;i<6;i++){
      const u=(i-2.5)*52.6
      const office=(i===2||i===3)
      side.box(ink,u,440,.23,49.7,215,2.74)
      side.box(office?d.glass:i===0?patina:d.hull,u,441,1.6,42.55,203,1.99,.63)
      if(office){
        for(let j=0;j<6;j++){
          const y=354+j*33.41
          side.box(d.spine,u,y-7.04,2.43,42.78,10.67,1.35)
          side.box(j%3?d.dim:lamp,u,y+9.5,2.65,30.67,1.41,.79)
          if(mid)rooms(side,u,y+3,2.82,38.2,10.91,17+j+i*7)
        }
      }else{
        const p=u+(i<2?-9:9)
        side.box(rib,p,444,2.43,14.73,175,1.22)
        if(mid){
          for(let j=0;j<9;j++)side.box(j===7?d.light:d.lip,p,370.11+j*18,2.81,11.64,7.1,.72)
          side.box(brass,u+(i<2?9:-9),413.7,2.62,4.83,105.26,.93)
        }
      }
    }
  }
  // Tethered service mast. Feed and return lines are clamped in pairs,
  // kept well below the registered 653 m obstruction light.
  pad(d,1081,-236,202,244,578,620,25,stone,2.13)
  intake(d,1081,601.86,-113.97,142,25.41,12)
  for(let i=-3;i<=3;i++){
    const x=1084+i*16.25
    box(cast,x,620.21,-238,13.16,5.41,160.34)
    if(mid)for(let j=-3;j<=3;j++)box(weld,x,622.34,-238+j*21,14.76,3.23,8.09)
  }
  pad(d,1021,-178,52,96,619.59,627.47,10,patina,1.07)
  box(cast,1021,634,-155,19.37,21.47,22,1.3)
  beacon(d,1021,644.36,-155,2.03,1.497)
  for(const s of sides){
    const z=-234+s*63
    box(enamel,1155,625,z,13.22,13.72,33,.91)
    box(weld,1155,639,z,3.93,16.66,3.12,.33)
    if(mid)for(const x of [1150,1160])
      t.pipe(brass,[x,628,z],[x,647.71,z],.78,8)
    for(let i=0;i<3;i++){
      const y=623.41+i*3.46
      t.pipe(i===1?brass:gasket,[1155,y,z],[1155,y,-233],1.54,mid?12:7)
    }
  }
  box(ink,1155.2,625,-233,17.2,12.61,17.39,1.39)
}
