import { Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Station, station } from '../fitout/ballastKit'
import { type Yard, iron, nickel, seal, sides, steel } from './yard'
import { transferStage } from './skyTransfer'
import { heatRecovery } from './skyReceiver'

const bronze=metal.satin(0x94784d),tin=metal.satin(0x8a998f)
const enamel=metal.ceramic(0xa6b0a6),glazing=metal.glass(0x243e43)
const counter=metal.optic(0xc3d8ce)

// The west tower has a covered external inspection walk. It stops
// one structural bay short of the company flag, leaving the full
// sightline to its bracket. The short lift return opposite it hangs
// between the two towers, directly over the central throughway.
function weatherWalk(b:Yard,{block,fold,point,nut,t}:Station){
  const {fine,mid,family}=b
  const left=family===99?-20.88:family===100?-25.23:-27.98
  const right=-12.334,full=right-left,x=.5*(left+right)
  const n=family===99?3:family===100?4:5,pitch=(full-.46)/n
  block(b.frame,x,full-.071,9.129,9.833,-1.734,-.212)
  block(b.skin,x,full+.136,11.904,12.277,-2.094,-.113)
  for(let j=0;j<=n;j++){
    if(!mid&&j&&j<n)continue
    const a=left+.23+j*pitch
    block(b.paint,a,.251,9.611,12.058,-1.961,-.516)
    if(!mid)continue
    block(tin,a,.19,9.581,10.322,-.687,-.277)
    block(iron,a,.376,11.723,11.965,-1.99,-.301)
    if(fine){
      block(b.frame,a,.331,9.653,9.764,-.623,-.239)
      block(steel,a,.116,10.27,10.719,-.562,-.329)
      nut(nickel,a,9.704,-.239,.032,.03)
    }
  }
  // The small lift head carries the rainwater leader down the left
  // cheek. Its receiving tank stops on the beam, behind the public lamp.
  block(b.paint,-2.577,2.032,8.667,13.937,-3.21,-.56)
  block(b.frame,.68,5.728,9.563,12.938,-3.149,-1.248)
  block(b.skin,.341,7.504,12.756,13.281,-3.334,-.227)
  block(b.frame,-2.401,1.052,5.394,8.811,-.98,-.541)
  if(!mid)return
  // Recessed worklights face straight down. A continuous steel dry
  // line behind the handrail keeps them clear of the drip edge.
  block(tin,x-.021,full-.174,9.746,9.931,-.523,-.163)
  block(steel,x+.015,full-.304,10.214,10.296,-.523,-.366)
  block(tin,x+.031,full-.287,10.607,10.729,-.579,-.288)
  block(iron,x-.017,full-.166,11.816,12.037,-1.519,-1.17)
  for(const i of [0,n-1])
    block(counter,left+.222+pitch*(i+.5),1.286,11.788,11.839,-1.438,-1.263)
  fold(b.paint,x+.008,full+.185,[[12.122,-.169],[12.122,-.092],[12.173,-.041],[12.304,-.041],[12.304,-.169]],true)
  block(iron,x,full+.03,8.638,9.186,-.63,-.274)
  block(steel,x-.033,full-.109,8.87,8.984,-.346,-.189)
  if(fine)for(let j=0;j<n;j++){
    const u=left+.23+pitch*(j+.5)
    block(steel,u,.113,9.831,10.678,-.469,-.328)
    const k=left+.286+pitch*j
    t.beam(iron,point(k,11.397,-.971),point(k+.452,11.849,-.971),.096,.208)
  }

  // Continuous head seals and deep vertical glazing bars. The lower
  // panel is an exterior rainwater separator, never an occupied room.
  block(b.earth,.486,5.977,9.292,10.283,-1.424,-.601)
  block(glazing,.803,5.165,10.164,12.804,-1.389,-1.027)
  for(const a of [-1.733,-.561,1.753,3.328]){
    block(enamel,a,.174,10.102,12.931,-1.334,-.716)
    if(fine)block(steel,a-.017,.054,10.226,12.671,-.827,-.661)
  }
  block(iron,.732,5.532,12.172,12.329,-1.296,-.815)
  block(counter,.538,1.979,12.139,12.213,-.961,-.837)
  block(b.skin,.303,7.551,10.011,10.216,-1.036,-.214)
  block(tin,.271,7.636,10.172,10.278,-.366,-.187)
  block(iron,-2.669,1.61,10.466,13.644,-.753,-.476)
  for(let j=0;j<(fine?7:4);j++){
    const h=10.796+j*(fine?.417:.835)
    block(b.skin,-2.656,1.519,h-.087,h+.076,-.58,-.219)
  }
  block(b.frame,-2.278,1.673,8.316,8.921,-.879,-.186)
  block(enamel,-2.408,.911,5.814,7.916,-.619,-.317)
  block(seal,-2.423,.697,6.401,7.748,-.459,-.267)
  for(let j=0;j<(fine?5:3);j++){
    const h=6.559+j*(fine?.253:.506)
    block(tin,-2.422,.643,h-.078,h+.047,-.406,-.201)
  }
  t.pipe(bronze,point(-1.802,5.401,-.631),point(-1.802,8.521,-.631),.124,fine?14:8)
  if(!fine)return
  for(const y of [5.744,7.924]){
    block(tin,-1.916,.573,y-.084,y+.084,-.723,-.516)
    t.pipe(iron,point(-1.802,y-.052,-.631),point(-1.802,y+.052,-.631),.145,10)
  }
  for(const a of [-2.701,-2.127]){
    block(b.paint,a,.117,5.722,6.183,-.609,-.258)
    nut(steel,a,5.923,-.258,.037,.018)
  }
  for(const j of [0,1,2,3]){
    const a=-1.952+1.684*j
    block(b.frame,a,.11,8.738,10.075,-1.271,-.44)
    block(tin,a,.214,9.017,9.407,-.555,-.346)
    nut(iron,a,9.198,-.346,.06,.026)
  }
}

export function skyDeck(b:Yard){
  const face=station(b.t,[0,0,b.v],Z)
  if(b.ice)heatRecovery(b,face)
  else if(b.dry)transferStage(b,face)
  else weatherWalk(b,face)
}
