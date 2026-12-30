import { formedTube, metal } from '../../port/metalwork'
import { ash, both, brass, concrete, flax, gun, lamp, nickel, running, seal, steel,
  type Equipment } from './portEquipment'
import { strip } from './plantKit'
import { opening, serviceFlights, type ServiceFlight } from './plantStairPlan'

const oxide=metal.enamel(0xa55232),amber=metal.enamel(0xe5b349)
const walk=metal.footway(0x797a70),grip=metal.tactile(0x5c5f59)

function flight(b:Equipment,f:ServiceFlight){
  const {box,t,dye,mid,fine,ice,dust}=b
  const {x,level,front,back,half,count,tread}=f
  const rise=level/count,top=front-(count-1)*tread
  const base=ice?dye:dust?concrete:ash
  for(const [l,r] of [[-half,x-opening],[x+opening,half]]){
    box(base,(l+r)/2,level*.5,(front+back)/2,r-l,level,front-back,.077)
  }
  // A flush replaceable nosing occupies the first 72 mm of each tread.
  // Adjacent plates meet edge to edge, including at detail zero.
  const treads=()=>{
    for(let j=0;j<count;j++){
      const y=rise*(j+1),near=front-j*tread,far=j===count-1?back:near-tread
      box(base,x,(y-.031)*.5,(near+far)*.5,opening*2,y-.031,near-far)
      box(j===0||j===count-1?amber:ice?flax:nickel,x,y-.0155,near-.036,opening*2,.031,.072)
      box(dust?grip:walk,x,y-.0155,(near+far-.072)*.5,opening*2,.031,near-far-.072)
    }
  }
  if(ice)b.g.heatedFloor(treads)
  else treads()
  const finish=dust?amber:ice?nickel:brass
  for(const s of both){
    const q=x+.813*s
    formedTube(t,finish,[[q,rise-.033,front-.112],[q,rise+.972,front-.112],
      [q,level+.972,top-.112],[q,level+.972,top-.728],[q,level-.033,top-.728]],
      .036,.102,fine?11:6)
    if(!mid)continue
    const j=Math.floor(count/2)
    const y=(j+1)*rise,z=front-.112-j*tread
    t.pipe(steel,[q,y-.027,z],[q,y+.981,z],.032,fine?9:6)
    for(const [a,h] of [[front-.112,rise],[top-.728,level],[z,y]]){
      box(gun,q,h+.021,a,.151,.06,.164,.019)
      if(fine)t.pipe(nickel,[q,h+.043,a],[q,h+.127,a],.047,9)
    }
    if(fine)for(const j of [0,count-1])
      box(lamp,q,(j+.5)*rise,front-j*tread+.006,.099,.043,.019,.009)
  }
}

/** A recessed pressure door at the back of the walk. The equipment
 * shutter stays at loading height beside it, on the uncut plinth. */
function vestibule(b:Equipment,f:ServiceFlight){
  const {box,panel,dye,coat,fine,mid,ice,dust}=b
  const {x,level,end,frame:[l,r,d,z,h,u]}=f,ceiling=level+2.91
  const lining=ice?dye:dust?ash:concrete
  // The metal lining returns 27 mm over the saw cut. Its vertical face
  // stays clear of the concrete cheek, even on the unbevelled model.
  const throat=opening-.027
  for(const [a,k] of [[l,x-throat],[x+throat,r]])
    box(lining,(a+k)*.5,(h+u)*.5,(d+z)*.5,k-a,u-h,z-d,.056)
  box(lining,x,(ceiling+u)*.5,(d+z)*.5,throat*2,u-ceiling,z-d)
  const y=level+1.271
  panel(gun,x,y,end-.236,1.948,2.648,.485)
  panel(coat,x,y,end-.183,1.634,2.47,.118,.077)
  panel(seal,x,y+.491,end-.139,1.037,.663,.079,.065)
  panel(ice?lamp:nickel,x,y+.491,end-.125,.813,.429,.042,.052)
  box(steel,x,ceiling-.082,z-.073,1.987,.254,.382,.031)
  for(const side of both){
    const a=x+side*.912
    box(gun,a,(h+ceiling)*.5,z-.091,.129,ceiling-h+.061,.224,.018)
    if(mid){
      const p=side*.901
      box(coat,x+p,level+1.627,(z+end)*.5,.137,1.584,z-end-.174,.047)
      box(steel,x+p,level+1.236,(z+end)*.5,.16,.145,z-end-.408,.036)
    }
  }
  if(!mid)return
  strip(b,x,ceiling+.014,z-.901,1.556,!dust)
  panel(gun,x-.573,y-.14,end-.128,.133,.391,.083,.023)
  panel(nickel,x-.497,y-.08,end-.061,.339,.051,.111,.014)
  panel(steel,x,y-.882,end-.146,1.528,.458,.074,.047)
  panel(ice?running:lamp,x,ceiling-.079,z+.134,1.451,.053,.036)
  if(!fine)return
  const metalFace=dust?oxide:dye
  panel(metalFace,x+.472,y-.106,end-.118,.337,.373,.079,.039)
  panel(seal,x+.47,y-.061,end-.099,.238,.148,.038)
  panel(running,x+.47,y-.217,end-.087,.136,.044,.054)
  for(const s of both){
    const a=x+.652*s
    b.nut(a,y-.881,end-.146,.066)
    panel(steel,x+.763*s,y+.522,end-.126,.071,.917,.143)
  }
}

export function plantStair(b:Equipment){
  const f=serviceFlights[b.ice?'ice':b.dust?'badlands':'alpine']
  flight(b,f)
  vestibule(b,f)
}
