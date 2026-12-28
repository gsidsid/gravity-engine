import { type Yard, ink, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, pad, slab, weld } from '../../fabric/armour'
import { inland } from '../reveal'
import { amber, cyan, hands, placard } from './airType'
import type { LocalPad } from './locations'

const hide=metal.elastic(0x344449),piping=metal.enamel(0x956c41)
const porcelain=metal.ceramic(0xcacbbe)

// Linked folding seats with a clear spot between banks for a chair
// or a case. Individual metal legs meet the floor under the crossbar.
export function bank(d:Yard,x:number,y:number,z:number,n:number){
  const {box,mid,fine}=d,pitch=1.138,w=n*pitch
  for(const s of hands)box(cast,x+s*(w*.5-.423),y+.202,z,.24,.515,.774)
  box(weld,x,y+.368,z,w,.196,.498)
  box(d.service,x,y+.944,z-.341,w+.143,1.164,.246)
  if(!mid){
    box(hide,x,y+.536,z,w-.094,.264,.868)
    return
  }
  for(let i=0;i<n;i++){
    const q=x+(i+.5-n*.5)*pitch
    box(hide,q,y+.537,z+.043,1.006,.197,.872)
    box(d.ice?d.lip:hide,q,y+1.116,z-.196,.979,.982,.269)
    box(d.dry?piping:porcelain,q,y+1.473,z-.048,.676,.107,.119)
    if(fine)box(zinc,q,y+.482,z+.471,.807,.069,.113)
  }
  if(fine)for(let i=0;i<=n;i++){
    const q=x+(i-n*.5)*pitch
    box(weld,q,y+.747,z-.12,.104,.649,.115)
    box(ink,q,y+.872,z+.058,.126,.132,.773)
  }
}

type Lounge=(wall:Yard,y:number,n:number)=>void

// Opposite the working bays the wall steps out beneath the two
// central plant rooms. The viewing benches face the aisle.
export function lounges(d:Yard,pads:LocalPad[],e:number,draw:Lounge){
  const {x,y}=pads[1],half=(pads[2].x-x)*.5
  for(const [i,p] of pads.entries())for(const s of hands){
    const wall=inland(d,p.x+s*30.518,e-14.89)
    draw(wall,y,i)
  }
  for(const s of hands){
    const a=x+s*half,q=inland(d,a,e-16)
    const word=s<0?'LOCKERS':'BAG REPAIR'
    slab(q,[0,y+5.841,21.046,11.812,1.347],-.776,1.078,d.service,.23)
    placard(q,word,0,y+5.724,1.112,13.818,1.67,s<0?cyan:amber)
    for(const k of hands){
      pad(q,7.97*k,1.714,2.917,3.413,y-.14,y+10.678,.57,d.lip,.32)
      q.box(d.fire,7.97*k,y+4.872,3.414,.49,7.413,.162)
      bank(q,3.418*k,y,2.487,4)
      const panel=inland(d,a+k*(half-47.53)*.55,e-14.89)
      const width=half-59.183
      slab(panel,[0,y+6.928,width,14.217,1.296],-.453,.869,d.lip,.313)
      slab(panel,[0,y+6.992,width-.914,12.894,1.087],.649,1.143,d.service,.282)
      for(const j of [-1,0,1]){
        const b=j*(width-.863)/3
        panel.box(d.ice?d.hull:d.sheen,b,y+8.781,1.121,(width-1.928)/3,7.118,.544)
        panel.box(d.dry?d.feature:d.alum,b,y+3.099,1.174,(width-1.468)/3,3.383,.793)
        panel.box(ink,b,y+2.52,1.552,(width-3.223)/3,.31,.17)
      }
      panel.box(d.light,0,y+4.93,1.453,width-1.116,.252,.773)
      if(d.mid)for(const u of hands){
        panel.box(weld,u*width*.43,y+7.108,1.627,.435,12.73,.588)
        panel.box(zinc,u*width*.332,y+.794,1.456,width*.263,.272,.824)
      }
    }
  }
}
