import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, legend, pad, rooms, screw, slab, weld } from '../fabric/armour'
import { returnWall } from './reveal'
import { lining, pilaster } from './tracery'
import { paint } from './sill'

const trachyte=metal.grit(0x78847f)
const copper=metal.turned(0xaf8050)
const enamel=metal.enamel(0x31574c)
const signal=metal.optic(0xfdb278)
const glass=metal.glass(0x183339)
const blackout=metal.elastic(0x0e1619)
const stone=metal.ceramic(0xc4c3ab)
const dark=metal.grit(0x414b4d)
const grip=metal.asphalt(0x3a3f43)

// The free end of the baggage bridge doubles as a pressure dock. The
// umbilical retracts flush with the local railhead and leaves two return
// walls either side of the opening. View from +X along the girder.
export function headshunt(d:Yard){
  pad(d,1994,-668,33,307,189,349.83,13,d.spine,1.01)
  const end=returnWall(d,2010.5,-668)
  const {mid,fine,box,t}=end
  slab(end,[0,267,265,145,[13,13,22,22]],-1.5,3.4,trachyte,1.26,weld)
  slab(end,[0,265,207,136,[16,16,24,24]],3.13,7.15,blackout,1.06)
  jamb(end,[0,265,204,132,[15,15,23,23]],6.65,22.57,9.5,d.hull)
  jamb(end,[0,265,184,112,[11,11,18,18]],6.81,15.83,5.74,cast)
  // Seal, then a pair of side-travelling doors. A guide light is sunk in
  // the interlocking edges, well behind the hot face of the torus.
  for(const s of sides){
    const x=s*40.11
    slab(end,[x,259.8,78.84,81,7.4],6.79,11.45,d.spine,1.82)
    slab(end,[x,258,70.59,65.62,5.88],11.18,13.75,rib,.78)
    for(let j=-2;j<=2;j++){
      const y=258+j*11.28
      box(j===1?enamel:ink,x,y,13.79,62,8.44,1.34,.38)
      box(j===1?d.dim:weld,x,y+2.23,14.41,54,1.25,1.1)
      if(mid)for(let k=-2;k<=2;k++)
        box(d.lip,x+k*10.91,y-1.45,14.65,2.34,3.86,1.29,.25)
    }
    box(blackout,s*2.43,259.27,15,4.5,78.71,11.23,.71)
    box(s>0?signal:d.light,s*2.43,259.45,20.52,1.67,49.28,.96)
    const u=114.67*s
    pilaster(end,u,2.84,209,330,21.71,16.48,d.service,1,true)
    for(const k of sides){
      const h=267+k*40.13
      slab(end,[u,h,23.45,20.94,4.4],17.84,31.35,copper,1.67)
      box(ink,u,h,31.49,13.29,12.27,1.15)
      t.pipe(weld,[u,h,31.74],[u,h,34.3],4.61,mid?16:8)
      t.pipe(gasket,[u,h,34.27],[u,h,35.06],2.89,mid?16:8)
      if(fine)for(const a of sides)for(const e of sides)screw(end,u+a*8,h+e*6.4,31.41,.86)
    }
    end.g.lamp([s*79,274,28.5],s>0?lamp[0]:d.light[0],6.3,1.31)
    box(ink,s*88,265,22.65,3.22,62,1.16)
    box(d.light,s*88,266,23.22,1.79,48.51,.68)
    if(mid)for(let k=-3;k<=3;k++){
      const q=94.4*s,y=265+12.55*k
      box(rib,q,y,29,7.54,3.94,1.65)
      if(fine)for(const a of sides)screw(end,q+2.11*a,y,29.8,.82)
    }
  }
  slab(end,[0,308,121.7,11.63,2.31],6.76,12.44,glass,1.52)
  rooms(end,0,308.32,12.88,112,6.87,145)
  box(d.lip,0,303,12.88,127.45,1.84,8.14)
  slab(end,[0,325.62,105,13.46,2.68],25.23,30.56,enamel,.74)
  legend(end,'FREIGHT',0,325.87,30.584,84,10.82,stone)
  box(ink,0,223.18,10.65,140,11.44,8.33)
  if(mid)for(let i=-5;i<=5;i++)box(i%4?blackout:signal,i*11.57,222,14.79,8.63,3.22,1.44)
  // Segmented floor return beneath the landing lip.
  const sill=returnWall(d,2074,-684)
  lining(sill,0,134.5,-.34,300,41,6,d.spine,2)
  for(const s of sides){
    intake(sill,101*s,158,-.23,83,11.26,6)
    sill.box(d.dim,s*51,162,-.17,29,1.02,1.23)
  }
}

const gasket=metal.elastic(0x262c2e)

// Two widely separated tracks under a single bridge. Heavy equipment
// rides the rear track. The near track has two blue baggage tractors
// coupled to sealed bins. The door hardware registers with the curb.
export function baggage(d:Yard){
  const {mid,box,t,fine}=d
  for(const s of sides){
    const z=-692+s*66
    box(dark,1616,196,z,717,11.2,41,1.44)
    for(const k of sides){
      box(ink,1616,201.68,z+k*13,713,3.21,7.32,.67)
      box(zinc,1616,203.46,z+k*13,710,1.98,4.29,.27)
    }
    for(let i=0;i<18;i++){
      const x=1277+i*40
      box(d.service,x,198,z+s*20,34.85,7.59,2.53)
      if(i%3===1)box(d.light,x,198,z+s*21.24,20.6,1.44,.78)
    }
    // Suspended power lines with paired ceramic isolators and stanchions.
    for(let i=0;i<5;i++){
      const x=1317+155*i
      box(d.lip,x,334,z,7.21,26,68,1.16)
      for(const e of sides)box(ink,x,321,z+e*14,10,8.41,7.62,.71)
    }
    for(const e of sides){
      const a=z+e*14
      t.pipe(copper,[1272,318.43,a],[1987,318.43,a],2.31,mid?12:7)
      if(mid)for(let i=0;i<13;i++){
        const x=1281+i*57
        t.pipe(zinc,[x-2,318.43,a],[x+2,318.43,a],2.94,12)
      }
    }
    // Keep the trestle transparent. Open rail is visible between consignments.
    for(let j=0;j<(s>0?4:2);j++){
      const x=(s>0?1413:1728)+j*66,h=j===0?29:37
      box(ink,x,207.31,z,64,7.14,38,1.31)
      box(j>0?dark:enamel,x,210+h*.5,z,60,h,43,4.11)
      for(const e of sides){
        const a=z+21.12*e
        box(j?d.lip:stone,x,212+h*.54,a,51,h*.61,2.41,.78)
        if(!j){
          box(glass,x,230,a+e*1.47,49,9.44,2.28)
          box(lamp,x+e*15,222,a+e*1.74,14,1.29,1.5)
        }else if(mid)for(let k=-3;k<=3;k++)
          box(k===-2?enamel:cast,x+k*7,230,a+e*1.07,3.82,18,2.1)
        if(fine)for(let k=-2;k<=2;k++)
          box(weld,x+k*11,209.21,z+e*18.72,3.01,5.17,2.34)
      }
    }
  }
  for(let i=0;i<8;i++){
    const x=1295+i*89
    paint(d,grip,x,191.29,-692,87.62,43.7)
    paint(d,stone,x,191.32,-692,44.58,2.14)
  }
}
