import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { both, iron, nickel, seal } from './stock.ts'
import type { Seat } from './outworksSeat.ts'

const ceramic=metal.ceramic(0xad9776), scale=metal.enamel(0x6f4634)

// A porous second skin. Vertical folded vanes turn coarse dust into
// the trough at the base. The huge hollow eave carries two staggered
// screens, leaving the return slot in shadow even with a low sun.
export function dry(q:Seat):V {
  const {h,end,rib,wall,lip,pad,block,pier,blade,lock,mid,fine}=q
  const y=h.floor,k=h.soffit,r=h.roof
  // Socketed fork over the outer bearing. Daylight passes through the
  // slot between the fingers. No glass or diagonal occupied floors.
  for(const b of both) {
    const x=100.09+b*2.11
    pier(wall,x,56.21,y+1.16,r+4.08,2.09,b>0?9.19:7.73,.32)
    pier(lip,x,b>0?60.83:60.09,y+3.02,k-.55,1.23,.54,.091)
    if(mid)for(const a of [y+3.26,y+19.11,k-1.78]){
      const z=b>0?60.89:60.16
      block(rib,x,a,z,2.47,1.73,.94,.16)
      if(fine)for(const s of both)lock(x+.565*s,a,z+.455,.201)
    }
  }
  block(rib,100.11,y+2.17,57.73,8.67,1.62,6.57,.17)
  block(ceramic,100.17,k-1.03,58.53,8.36,3.37,6.36,.2)

  if(end<0){
    // There is a full passage between the hollow filter and the back of
    // the vanes. Horizontal tracks allow one element to slide out at a
    // time, fully supported between the head and the drawer below.
    for(const offset of [3.37,21.16,35.72]){
      block(rib,82.08,y+offset,56.02,26.71,1.72,5.96,.127)
      block(lip,82.11,y+offset-.03,59.04,25.92,.471,.32,.069)
    }
    for(let j=0;j<6;j++) {
      const x=72.32+j*4.195
      blade(j===1||j===4?ceramic:wall,x,y+20.25,56.34,33.85,5.09,1.15,1.27,true)
      if(mid)pier(scale,x-1.25,61.43,y+4.03,k-2.61,.59,.374,.081)
      if(fine)for(const a of [y+4.91,y+20.77,k-4.23]){
        block(iron,x-1.25,a,61.54,.697,.975,.327,.077)
        lock(x-1.25,a,61.69,.135)
      }
    }
    block(scale,82.17,y+1.4,58.13,25.93,2.7,6.94,.197)
    block(lip,82.07,y+2.73,60.49,26.32,.44,2.91,.114)
    for(const s of both)block(pad,82.11+s*6.33,y+1.38,61.61,11.73,1.39,.39,.073)
  }

  block(pad,64.51,k+4.59,53.44,74.18,7.58,1.84,.102)
  for(let j=0;j<3;j++) {
    const high=k+2.29+j*2.26
    blade(j===1?scale:wall,64.36,high,54.16,73.72,3.92,.592,.77)
    if(mid)block(lip,64.32,high-.769,58.09,73.12,.173,.246,.039)
  }
  for(const x of [28.16,48.15,68.12,88.08]){
    pier(rib,x,56.03,k+.7,r+2.84,1.17,4.43,.127)
    if(mid)block(iron,x,k+3.26,58.25,1.52,1.74,.47,.08)
  }

  // The long inboard beam is keyed to the massive roof. The projecting
  // edge stands on deep webs aligned to the four collector straps.
  block(rib,68.19,r+.74,52.82,80.67,1.94,9.42,.264)
  block(wall,68.24,r+1.93,55.67,83.45,1.01,15.23,.169)
  block(scale,68.19,r+1.61,62.92,84.56,1.71,1.22,.139)
  for(const x of [28.16,48.15,68.12,88.08,105.45]){
    block(rib,x,r+3.67,54.89,1.91,3.08,15.31,.153)
    if(mid)block(ceramic,x,r+3.7,62.59,2.42,2.03,.492,.063)
    if(fine)for(const b of both)lock(x+.72*b,r+3.66,62.81,.211)
  }
  block(iron,67.84,r+5.31,54.71,83.83,.824,17.59,.104)
  block(ceramic,67.89,r+5.49,63.28,84.71,1.07,1.138,.17)
  block(iron,100.15,r+5.41,53.17,18.51,2.42,10.37,.268)
  // A pair of square wind cowls in line with the outboard bearing.
  for(const b of both) {
    const x=100.18+b*4.19
    block(wall,x,r+7.61,53.24,7.65,3.41,8.13,.396)
    block(seal,x,r+7.82,57.31,6.43,1.86,.307,.101)
    block(lip,x,r+9.47,53.21,8.03,.61,9.16,.083)
    if(mid)for(const a of both)block(nickel,x,r+7.77+a*.33,57.48,6.27,.11,.4)
  }
  return [104.32,r+9.775,53.21]
}
