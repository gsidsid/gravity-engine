import type { Drawing,inscription as mark } from '../../urban/estates/front'
import { metal } from '../../port/metalwork'
import { coldLoop,flightMotor,intake } from './exhibits'

const seal=metal.elastic(0x212327)
const steel=metal.satin(0x656b6a),nick=metal.turned(0x9c9a8e)
const rim=metal.satin(0x494d50),plate=metal.enamel(0x223239)
const print=metal.ceramic(0xddd3b9)

// Folded weather seal over the projecting 1.138 m sill. All hardware
// remains inside the existing end piers and is fixed to the front wall.
function detail(b:Drawing,side:number,start:number,pitch:number,n:number){
  const {member,hot,cold}=b
  for(let i=0;i<n;i++){
    const x=side*(start+(i+.5)*pitch),w=pitch-.401
    if(w<.57)continue
    member(rim,x,.741,1.119,w,.132,.109)
    member(nick,x,.799,1.107,w-.026,.037,.159)
    if(cold){
      // Warm-air return in the plinth, an intake rather than a blank
      // length of stainless strip.
      member(seal,x,.394,.893,w*.734,.286,.09)
      for(let k=-1;k<=1;k++)
        member(steel,x,.403+k*.069,.953,w*.698,.03,.074)
      member(b.trim,x,.571,.922,w*.758,.084,.177)
    }else if(hot){
      // Outboard sun knife, with a gap to the lintel for exhaust air.
      member(b.trim,x,3.651,.811,w-.086,.098,1.234)
      member(rim,x,3.579,1.386,w-.051,.109,.128)
    }else{
      // Open drip just below the ledge. The loading shoes straddle the
      // returned lip at the actual joint between sheets of the flashing.
      member(seal,x,.631,1.126,w*.897,.041,.067)
      if(w>1.1)for(const s of [-1,1]){
        const q=x+s*(w*.5-.146)
        member(steel,q,.672,1.173,.115,.247,.114)
        member(b.trim,q,.681,1.226,.074,.109,.032)
      }
    }
  }
}

// One fully built exhibit per works gallery. Middle-distance drawings
// retain the cradle, identifying silhouette and head rail. Avoid a change
// of position as the more expensive cutaway replaces it on approach.
export function galleryFit(
  b:Drawing,side:number,start:number,width:number,bays:number,near:boolean,letter:typeof mark,
){
  const {member,g,face,works,hot,cold,lease}=b
  const pitch=width/bays
  if(near)detail(b,side,start,pitch,bays)
  if(!works||pitch<2.995||width<5.9)return
  const slot=Math.floor(bays/2)
  const x=side*(start+(slot+.5)*pitch)
  const a=Math.min(3.457,pitch-.428)
  const rig=side!==lease.direction?(hot?2:cold?1:0):(hot?1:cold?0:2)
  // The rear of the plinth engages the glass recess, and its base cuts
  // into the original sill even on the low-cost single-sheet drawing.
  member(b.frame,x,.923,.622,a,.416,.952)
  member(steel,x,1.092,.686,a-.064,.099,.862)
  member(plate,x,.956,1.094,a-.231,.223,.087)
  member(b.rib,x,3.573,.633,a,.183,.997)
  if(rig===0)flightMotor(b,x,near)
  else if(rig===1)coldLoop(b,x,near)
  else intake(b,x,near)
  if(!near)return
  // Two jamb-mounted access clips, one under-shelf light, shielded from
  // the street. Labels are raised over a dark anodised plate at eye level.
  member(seal,x,3.471,.841,a-.249,.09,.463)
  member(b.lamp,x,3.415,.818,a-.558,.046,.135)
  for(const s of [-1,1]){
    const q=x+s*(a/2-.122)
    member(seal,q,2.314,.321,.094,2.388,.252)
    member(b.lining,q,2.303,.455,.072,2.437,.139)
    for(const y of [1.275,3.288]){
      member(rim,q,y,.531,.169,.157,.108)
      g.g.pipe(nick,[q,y,face+.56],[q,y,face+.614],.044,6)
    }
    member(b.trim,x+s*(a*.5-.371),.964,1.142,.241,.083,.026)
  }
  letter(g,rig===0?'CORE':rig===1?'CHILLER':'FAN',[x,.955,face+1.141],1.36,.176,print,true)
}
