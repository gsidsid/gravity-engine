import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { both, iron, nickel, porcelain, seal } from './stock.ts'
import type { Seat } from './outworksSeat.ts'

const ceramic=metal.ceramic(0xb7c3c2), blue=metal.enamel(0x2f5667)

// Isolated extraction towers. The twin vertical strips between the
// insulated doors are heat exchangers. The caps break up wind-driven
// snow ahead of the intake and discharge through a high inner grille.
export function winter(q:Seat):V {
  const {h,end,rib,wall,lip,pad,block,pier,tube,lock,mid,fine}=q
  const r=h.roof,y=h.floor,k=h.soffit
  const exchange=[71.41,92.75]
  // Pressure tubes concealed in a nearly solid bridge. Two large
  // insulated panels sit flush underneath a stepped snow guard.
  block(rib,47.72,k+4.48,54.35,42.06,7.66,4.12,.286)
  block(porcelain,48.2,r-.17,54.42,45.33,1.95,6.49,.319)
  block(lip,48.18,r+.84,54.92,44.75,.41,6.113,.087)
  for(const b of both) {
    const x=47.93+b*10.43
    block(wall,x,k+4.66,56.48,20.42,5.94,1.82,.279)
    block(blue,x-.08,k+2.63,57.36,19.02,.754,.56,.089)
    if(mid)for(const a of both) {
      block(iron,x+a*8.36,k+5.75,57.41,.83,2.01,.46,.141)
      if(fine)for(const s of both)lock(x+a*8.36,k+5.75+s*.63,57.63,.172)
    }
  }
  // A pair of heavy service cheeks. Each seats on a different shaft
  // rather than closing off the panoramic corner with a solid wall.
  pier(wall,100.69,55.19,y+.89,r+2.31,7.33,5.81,.84)
  pier(rib,100.74,58.25,y+2.68,k-1.09,2.88,1.38,.38)
  pier(lip,100.73,58.89,y+4.53,k-3.28,1.04,.56,.092)
  for(const a of [y+3.43,k-2.36]){
    block(blue,100.65,a,58.28,6.98,1.81,2.11,.208)
    if(mid)for(const b of both) {
      block(porcelain,100.74+b*1.86,a,59.32,1.4,1.13,.52,.185)
      if(fine)lock(100.74+b*1.86,a,59.57,.198)
    }
  }
  if(end<0){
    for(const x of exchange) {
      // Sink 50 mm into the upper bearing face, clear of its underside.
      pier(rib,x,55.31,y+2.42,k+.44,3.57,3.92,.142)
      for(const b of both)tube(lip,[x+b*.736,y+2.29,57.27],[x+b*.736,k+.38,57.27],.507)
      for(let i=0;i<(mid?11:6);i++){
        const a=y+4.14+i*(mid?3.14:6.28)
        block(lip,x,a,57.52,3.91,.47,1.51,.041)
      }
    }
    // Three thick removable blankets over the return filter. Split
    // the doors vertically for access without removing a whole storey.
    block(blue,82.05,y+20.6,54.63,17.62,36.43,2.25,.191)
    for(const b of both)for(let i=0;i<3;i++) {
      const x=82.05+b*4.26,a=y+8.64+i*11.96
      block(i===1?wall:ceramic,x,a,56.28,8.25,11.43,2.64,.28)
      block(blue,x-b*3.23,a-.13,57.76,.71,8.74,.74,.119)
      if(mid)for(const side of both) {
        block(lip,x+b*2.99,a+side*3.87,57.68,1.34,1.52,.761,.112)
        if(fine)lock(x+b*2.99,a+side*3.87,58.04,.269)
      }
    }
    block(porcelain,82.06,k-1.77,57.46,26.2,1.23,5.92,.318)
    block(rib,82.02,k-2.36,59.92,25.24,.49,1.61,.088)
  }

  // Flat, stepped plenum. Both the lower return and the raised outlet
  // are visible above the room's roof line on a distant approach.
  block(rib,86.34,k+5.45,54.59,39.21,10.64,5.44,.32)
  block(wall,86.65,k+6.3,57.54,37.71,7.64,2.58,.364)
  block(blue,86.68,k+3.49,58.93,36.23,.983,.56,.157)
  block(wall,86.63,r+2.64,50.84,39.86,5.97,18.77,.83)
  block(lip,86.64,r+5.48,51.71,40.48,.69,17.925,.164)
  block(rib,91.81,r+8.45,51.25,28.74,6.03,13.93,.661)
  block(pad,91.51,r+8.32,58.39,25.96,4.18,1.08,.22)
  for(const b of both) {
    block(wall,91.78+b*12.85,r+8.53,58.72,3.42,6.32,3.65,.33)
    if(mid)block(nickel,91.72+b*12.85,r+8.64,60.56,1.12,4.89,.44,.137)
  }
  for(let j=0;j<3;j++)block(lip,91.6,r+7.28+j*1.18,59.14,22.89,.317,1.04,.052)
  block(ceramic,91.89,r+11.7,51.35,30.61,2.19,18.12,.47)
  block(seal,91.77,r+12.78,51.36,29.22,.386,16.61,.13)
  return [103.77,r+12.973,53.12]
}
