import { address, type Capital, type Ward } from '../../urban/chart'
import { plans } from '../../urban/stacks/plans'
import { clients, estateIndex } from '../../urban/estates/ledger'
import { flankBays } from '../../urban/promenade/openings'
import { reservePiers } from '../../urban/motorways/section'
import { curbWalk } from './frostWalks'
import type { Rect } from './routes'

// The door network runs to the signed front of each lease. Two types
// have working shopfronts on the short end as well, usually facing a
// bare parapet return. Trace them only if the service strip is open.
type Landing = Rect & { arcade: 'walk' | 'sill' | 'goods' }
export function arcadeLinks(city:Capital,w:Ward,street:number,lots:readonly Rect[]) {
  const pads:Landing[]=[]
  let piers:Rect[]|undefined
  for(let j=w[8];j<w[8]+w[9];j++){
    const [x,z,a,b,,family,,turn]=address(city,j)
    const stack=family===54
    if((!stack&&family!==126)||turn%2||!x||!z) continue
    const ct=turn===0?1:-1,dx=Math.sign(x),dz=Math.sign(z)
    const edge=Math.abs(x)+a,room=w[2]-edge
    if(ct*dz!==-1||room<7||room>26||Math.abs(Math.abs(z)-b-street)>.04)continue
    // A two-way walk directly beyond the sheltered shop shoulder.
    // Leave the outer service margin available for carts and stalls.
    const stop=edge+3.857
    const low=curbWalk-.144,high=Math.abs(z)+b
    if(!piers) {
      piers=[]
      reservePiers(city,w,piers)
    }
    const blocked=(s:Rect)=>dx*s.x+s.u>edge+.003&&dx*s.x-s.u<stop+.11
      &&dz*s.z+s.v>low&&dz*s.z-s.v<high
    if(lots.some(blocked)||piers.some(blocked))continue

    // Identical signed returns to urban/flanks, with the actual local
    // hinge at 2.539 m from its splayed shop reveal. The receiving
    // shutter instead uses the centre of the bay and both wheel lanes.
    const name=stack?plans[family-52].name:clients[estateIndex(family)].name
    const back=-b+(stack?.284:.514),front=b-(stack?4.337:2.85)
    const {pier,end,runs}=flankBays(name,dx*ct,front-back)
    const wall=edge-(stack?.398:.6)-.064
    let at=-(front-back)*.5+end,last=low
    for(const [k,[type,width]] of runs.entries()){
      const goods=type==='dock'
      if(type!=='plant'){
        const bevel=type==='garden'?.655:.531
        const gate=goods||type==='steps'?at+width*.5:k===0?at+bevel+2.539:at+width-bevel-2.539
        const centre=z+ct*(front+back)*.5-dx*gate
        const radius=goods?Math.min(5.11,width*.395):1.387
        last=Math.max(last,dz*centre+radius)
        pads.push({x:dx*(wall+stop)*.5,z:centre,u:(stop-wall)*.5,v:radius,arcade:goods?'goods':'sill'})
      }
      at+=width+pier
    }
    if(last>low)pads.push({x:dx*(stop-1.074),z:dz*(last+low)*.5,u:1.074,v:(last-low)*.5,arcade:'walk'})
  }
  return pads
}
