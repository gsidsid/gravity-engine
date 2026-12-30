import { dot, sub, type Coating, type V } from '../../vessel/geometry'
import { type Yard, up, down, mix, distance } from '../../urban/admiralty/works'
import { type Program, type Rise, plan, courses, transfer } from './plan'
import { bay, type Bay } from './bays'
import { gallery } from './gallery'
import { intake } from './intake'
import { caisson, castStock } from './caisson'
import { machineRoom } from './machinery'
import { plating, riser } from './risers'

/** Each collar is a real structural landing with a folded sole, a
 * recessed wall, a shadow under the slab and a continuous fascia.
 * The weather datum and all neighbouring deck bearings survive LOD. */
export function commandSpine(d: Yard,rows: Rise[],use: Program,seed: number,insert?:(panel:Bay)=>boolean) {
  const {t,lip,alum,hull,spine,p}=d
  const core=use==='core',duct=use==='duct',armour=use==='armour'
  const stations=courses(d,rows,use)
  // The two protected load paths run past the slabs instead of stopping
  // on every storey. Their positions correspond to the process gantry,
  // the sheltered lift pair or the external harness of the shield wall.
  const port=d.dry?5:d.ice?3:1
  const starboard=d.dry?3:d.ice?7:5
  const through=(j: number)=>!duct && (j===port||((core||armour)&&j===starboard))
  const outlines=stations.map(v=>plan(v))
  // The tall carrier picks up several engineering floors on one
  // bearing. Join only collinear edges between original survey datums.
  // Keep the opposite landing stack independent to resist torsion.
  const endOfRun=(i: number)=>{
    let end=i
    while(end<stations.length-1&&!rows.includes(stations[end]))end++
    const lo=stations[i-1][0],hi=stations[end][0]
    for(let k=i;k<end;k++) {
      const u=(stations[k][0]-lo)/(hi-lo)
      for(const j of [port,(port+1)%8]) {
        if(distance(outlines[k][j],mix(outlines[i-1][j],outlines[end][j],u))>.0001)return i
      }
    }
    return end
  }
  let landing=0
  let foot=outlines[0]
  if(stations[0][0]>.0001)t.face(foot,p.dark,down)
  const side=core?hull:armour?spine:duct?lip:alum
  const plate: Coating[]=[spine,lip,side,p.frame,side,spine,side,lip]
  for(let i=1;i<stations.length;i++) {
    const station=stations[i],roof=outlines[i]
    const {sole,crown,shoulder}=transfer(d,stations[i-1],station)
    for(let j=0;j<8;j++) {
      const k=(j+1)%8,key=i+seed+j
      if(through(j)) {
        const rail=bay(d,foot[j],foot[k],roof[k],roof[j],j,seed+j,use,plate[j])
        if(j!==port)caisson(rail,i,stations.length-1)
        else if(i>landing){
          landing=endOfRun(i)
          const high=outlines[landing]
          const load=landing===i?rail:bay(d,foot[j],foot[k],high[k],high[j],j,seed+j,use,plate[j])
          caisson(load,landing,stations.length-1)
        }
        // Two triangular knees and a closed web return each armoured
        // riser into the deeply set wall on its left and right.
        for(const index of [j,k]) {
          const a=foot[index],b=roof[index]
          const at=(y: number)=>mix(a,b,(y-a[1])/(b[1]-a[1]))
          const u=at(sole[index][1]),v=at(crown[index][1])
          const hint=index===j?rail.opposite:rail.tangent
          t.face([a,u,sole[index]],lip,hint)
          d.quad(index===j?p.frame:d.service,u,v,crown[index],sole[index],hint)
          t.face([v,shoulder[index],crown[index]],p.dark,hint)
        }
        continue
      }
      const f=bay(d,sole[j],sole[k],crown[k],crown[j],j,key,use,plate[j])
      const strip=(a: V[],b: V[],m: Coating)=>d.quad(m,a[j],a[k],b[k],b[j],f.n)
      strip(foot,sole,j%2===0?lip:d.spine)
      const principal=j===0||j===4
      const flank=(j===2||j===6)&&!armour
      const clear=f.right-f.left
      const transferLevel=i===stations.length-1||i===1||(i+seed)%3===1
      const occupied=armour?j===4&&transferLevel:
        j===4?(d.ice||i%4!==2):j===0?(core?i%3!==0:transferLevel):
        flank&&(d.dry?j===6||i%2===0:d.ice?j===2||transferLevel:j===6||transferLevel)
      const inhabited=!duct && f.h>16 && clear>(armour?19:16) && occupied
      const relief=!duct && clear>11.5 && f.h>19 &&
        ((j===4 && !transferLevel) || (j===2 && (!armour||key%3===0)) ||
          (j===(d.dry?1:d.ice?5:7) && (key%2===0 || i===2)))
      // A through-loading bay can replace the infill only. Keep all
      // of the parent collars, bearings and vertical load paths intact.
      if (insert?.(f)) { /* framed by the transfer shop */ }
      else if (inhabited) {
        const a=foot[j],b=roof[j]
        const clearance=(p: V)=>dot(f.n,sub(mix(a,b,(p[1]-a[1])/(b[1]-a[1])),p))
        gallery(f,Math.min(clearance(sole[j]),clearance(crown[j])))
      }
      else if (!duct&&f.w>12&&f.h>27&&(
        (j===4&&armour)||(j===0&&key%2===0)||
        (j===6&&armour)||(j===7&&core&&i%2===1))) {
        const kind=j===4?2:d.ice?1:(i+seed)%3
        machineRoom(f,kind,castStock(f).rock)
      }
      else if (relief)intake(f)
      else if (f.w>=4.37 && f.h>=14 && (principal || j===3 || j===7 ||
        (d.mid && (j%2===0 || key%3===2))))riser(f)
      else plating(f)
      strip(crown,shoulder,j%2===0?p.dark:p.frame)
      strip(shoulder,roof,j===4&&i%3===0?d.service:j%2===0?spine:lip)
    }
    foot=roof
  }
  t.face(foot,spine,up)
}
