import { metal } from '../../port/metalwork'
import { fins, flue } from '../crown/machine.ts'
import { hatch } from '../crown/service.ts'
import { fans, filters, gallery, returnDuct } from './bank.ts'
import { pair, lead, iron, copper, chalk, sill, lamp, boot, type Rig, trunk } from './service.ts'

const steel=metal.turned(0x797a73)
const water=metal.glass(0x263838)
const ceramic=metal.ceramic(0x97a6a3)

function back(d:Rig,x0:number,x1:number,z:number,w:number){
  trunk(d,d.pipe,[[x0,z+w],[x0,z+.74],[x0+.74,z],[x1-.74,z],[x1,z+.74],[x1,z+w]],.35,.456,.474)
  if(d.mid)for(const x of [x0+.93,x1-.93])d.block(sill,x,.075,z,.147,.15,.698)
}

// Low wet basin. Intake wells and the removable screen face the aisle.
// A sealed exchange jacket replaces exposed water in freezing climates.
function basin(d:Rig,x:number,z:number,w:number,b:number,h:number){
  const {hot,cold,shop,casework,block,mid,near,shell}=d
  const c=Math.min(w,b)*.087
  const deck=h*.789
  casework(iron,x,z,w,b,0,deck,c,.069)
  if(hot){
    // Water loss is prevented by a run of overlapping metal covers.
    const n=Math.max(3,Math.ceil(w/2.08))
    for(let i=0;i<n;i++){
      const step=.886*w/n
      const u=x+(i-.5*(n-1))*step
      casework(i%3?lead:copper,u,z,step-.061,.833*b,deck-.12,.894*h,.14)
    }
  }else if(cold){
    casework(chalk,x,z,w*.971,b*.942,deck-.078,.876*h,c*.944,.046)
    if(mid)hatch(shop,x-w*.236,z,h*.862,w*.273,b*.65,lead,.077)
  }else{
    casework(water,x,z,w*.961,b*.872,deck-.07,.854*h,.711*c)
    if(mid)for(const s of pair){
      block(sill,x+w*.376*s,.857*h,z,.118,h*.127,b*.919)
      if(near)for(let i=0;i<5;i++)block(boot,x+w*.376*s,.914*h,z+(i-2)*b*.142,.328,.042,.067)
    }
  }
  for(const s of pair){
    block(shell,x,h*.866,z+s*b*.461,w-c*1.43,.268*h,b*.095)
    if(mid)fins(shop,x,deck*.491,z+s*(.5*b-.012),.661*w,.519*deck,s,cold?ceramic:sill,6)
  }
}

// Clean-room trains run independently. Each fan can be serviced with
// the other pressure path live. Their tall manifold is upstream of the
// lower hatch bank, leaving a full-width walk along the front edge.
function laboratory(d:Rig){
  const {h,length:l,width:w,hot,cold,mid,casework,block,shop}=d
  const span=l*.233
  const width=l*.376
  const level=h*.684
  const z=-w*.201
  for(const s of pair){
    const x=s*span
    fans(d,x,z,width,w*.363,level,hot?3:2)
    filters(d,x,w*.17,width*.83,w*.228,h*.348)
    const side=x+.32*width*s
    trunk(d,lead,[[side,z+.14*w],[side,w*.121]],.729,.619,.472)
    if(mid)block(lamp,x,.556,w*.285,4.12,.112,.13)
  }
  const depth=w*.624
  casework(lead,0,0,2.31,depth,0,.283*h,.34,.068)
  casework(cold?chalk:ceramic,0,z,1.976,4.19,.257*h,.752*h,.292,.119)
  for(const s of pair)flue(shop,0,h*.729,z+1.02*s,cold?.68:.542,h*.271,s>0?d.shell:d.caution)
  back(d,-.302*l,.294*l,-.423*w,w*.147)
  gallery(d,-.424*l,.424*l,w*.394,2.113)
}

export function machinery(d:Rig){
  const {h,length:l,width:w,s:{lease:{name}},hot,cold,mid,casework,block,shop,near}=d
  if(name==='Cumberland')return laboratory(d)
  if(name==='Lockside'){
    // Low pumps either side of a broad lock-water reserve.
    for(const s of pair){
      const x=l*.293*s
      fans(d,x,-w*.201,l*.228,.293*w,h,2)
      filters(d,x,.137*w,l*.181,.208*w,.873*h)
      trunk(d,d.pipe,[[x,-w*.096],[x,.05*w]],.569,.546,.682)
    }
    basin(d,0,-.084*w,l*.291,w*.551,h*.87)
    returnDuct(d,-l*.277,l*.277,w*.346,w*.157)
    gallery(d,-.411*l,.411*l,-w*.427,1.71)
    return
  }
  if(name==='Porters'){
    // The six metre service strip has no room for a transverse intake.
    // A duct in the clear between the cassettes feeds the common stack.
    const n=hot?4:3
    const step=l*.671/n
    for(let j=0;j<n;j++){
      const x=-l*.427+step*(j+.5)
      fans(d,x,-w*.111,step*.927,w*.544,h*.811,2)
    }
    const x=l*.356
    casework(lead,x,-w*.079,l*.137,w*.614,0,.63*h,.327,.086)
    flue(shop,x,h*.593,-w*.079,cold?.968:hot?.893:.753,h*.407,d.shell)
    trunk(d,iron,[[-l*.363,-w*.035],[x,-w*.035]],.714,.613,.728)
    gallery(d,-l*.426,l*.391,w*.366,1.232)
    return
  }
  if(name==='Tide House'){
    basin(d,l*.143,w*.012,l*.509,w*.577,h*.72)
    fans(d,-.279*l,.052*w,.242*l,w*.47,h,1)
    trunk(d,lead,[[-.24*l,.087*w],[-.087*l,.087*w]],.718,.727,.551)
    gallery(d,-.39*l,.399*l,w*.39,2.013)
    if(mid){
      const n=near?12:6
      for(let j=0;j<n;j++){
        const x=l*(.137+.414*((j+.5)/n-.5))
        block(steel,x,.2165,-w*.372,.212,.433,w*.103)
      }
      block(cold?ceramic:copper,.137*l,.456,-w*.372,l*.455,.243,w*.071)
    }
    return
  }
  // Canal Lock. Two coolant circuits with accessible valve boxes and
  // short transverse return ducts under a protected inspection path.
  for(const s of pair){
    const x=l*.202*s
    const depth=w*(cold?.306:hot?.351:.298)
    fans(d,x,-w*.181,l*.366,depth,h,hot?2:3)
    filters(d,x+.057*l*s,.189*w,.181*l,.196*w,.796*h)
    trunk(d,d.pipe,[[x,-w*.136],[x,0],[x+s*.613,.613],[x+s*.613,.183*w]],.481,.397,.374)
  }
  if(mid)back(d,-.264*l,.264*l,-.417*w,w*.173)
  gallery(d,-.411*l,.412*l,w*.401,w*.117)
}
