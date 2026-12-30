import { formedTube, metal } from '../../port/metalwork'
import { station, type Station } from '../fitout/ballastKit'
import { type Yard, iron, steel, seal, nickel, sides } from './yard'

const washed=metal.enamel(0x56716b),ceramic=metal.ceramic(0x8a9caa)
const bonnet=metal.satin(0x968971),brick=metal.grit(0x90624d)
const bushing=metal.turned(0x898075),edge=metal.satin(0x707779)

// The removable chill water liner has two independent vertical feeds.
// A slotted return sits just below the expansion gaps in the enamel.
function thaw(b:Yard,{block,fold,nut}:Station){
  for(const s of sides){
    const x=s*1.547
    block(b.frame,x,3.071,1.244,2.991,-.019,.034)
    fold(ceramic,x,2.981,[[1.693,.014],[1.693,.068],[1.746,.121],[2.741,.121],[2.815,.047],[2.815,.014]],true)
    block(iron,x,2.821,1.373,1.633,.022,.054)
    if(!b.fine)continue
    for(let n=0;n<3;n++){
      const y=1.427+.076*n
      block(steel,x,2.736,y-.016,y+.017,.044,.096)
    }
    for(const j of sides){
      const u=x+j*1.229
      block(nickel,u,.046,1.756,2.728,.109,.127)
      nut(iron,u,1.896,.127,.017,.009)
    }
  }
  if(!b.fine)return
  block(iron,.006,.177,1.291,2.959,.011,.097)
  block(b.paint,.006,.124,2.542,2.898,.074,.142)
  // The purge valves are accessed through flush, keyed sockets.
  for(const x of [-2.179,.911]){
    block(iron,x,.382,1.913,2.199,.107,.133)
    block(edge,x-.079,.159,1.943,2.168,.124,.146)
    nut(nickel,x+.066,2.059,.133,.063,.017)
    block(seal,x+.069,.076,2.051,2.066,.143,.155)
  }
}

// An extractor connected to the upper channel pulls dusty air through
// a replaceable filter. Flat interlocking panels seal the remaining bay.
function extract(b:Yard,{block,fold,nut}:Station){
  block(brick,-1.135,3.937,1.191,2.952,-.024,.051)
  block(iron,1.992,2.169,1.245,2.919,-.033,.079)
  block(seal,1.988,1.899,1.514,2.773,.057,.091)
  for(let i=0;i<6;i++){
    const y=1.631+.191*i
    fold(bonnet,1.99,1.802,[[y-.056,.082],[y-.056,.144],[y+.007,.144],[y+.069,.082]],true)
  }
  if(!b.fine)return
  for(const x of [-2.784,-.78,.654]){
    block(b.frame,x,.108,1.296,2.889,.026,.105)
    for(const y of [1.486,2.692])nut(nickel,x,y,.105,.029)
  }
  block(b.paint,1.776,1.581,1.338,1.449,.048,.116)
  block(steel,2.723,.273,1.324,1.46,.057,.112)
  block(iron,2.719,.188,1.365,1.416,.098,.127)
  block(edge,-1.827,1.601,1.476,1.527,.02,.083)
}

// Range uses a long wet return. Wide removable trays run over a
// continuous drain. The last bay contains the inspection door.
function wash(b:Yard,{block,nut,fold}:Station){
  block(iron,-.042,6.193,1.311,2.937,-.021,.032)
  for(const [u,w] of [[-1.919,2.354],[.518,2.463],[2.423,1.297]])
    block(b.skin,u,w,1.589,2.811,.011,.071)
  block(washed,2.453,1.087,1.705,2.695,.055,.112)
  block(b.frame,2.632,.098,2.032,2.376,.093,.145)
  fold(steel,-.043,6.131,[[1.21,-.023],[1.21,.075],[1.257,.122],[1.323,.122],[1.323,-.023]],true)
  if(!b.fine)return
  for(const x of [-.727,1.763])block(nickel,x,.046,1.562,2.843,.025,.115)
  for(const y of [1.812,2.578]){
    block(edge,1.91,.119,y-.061,y+.061,.083,.137)
    nut(iron,1.921,y,.137,.023)
  }
  block(iron,2.237,.539,2.392,2.537,.098,.122)
  for(const y of [2.431,2.492])block(steel,2.236,.487,y-.011,y+.011,.103,.149)
  for(const u of [-1.931,.48,2.461])nut(bushing,u,1.47,.032,.031)
}

// The gallery shell keeps 235 mm of solid wall behind this recess.
// The two cheeks and the entire stainless grasp remain behind X=3.38.
// Pairs of independent stop sockets carry the rail between demountable
// service bays. Leave room around the bar for a gloved hand.
export function revealLine(b:Yard){
  const a=station(b.t,[3.544,0,b.v-11.372],[-1,0,0])
  const {block,point,t,nosing}=a
  for(const s of sides)block(b.frame,s*3.234,.179,.086,3.251,-.048,.154)
  block(iron,.006,6.428,.127,.449,-.042,.097)
  block(edge,0,6.347,2.923,3.152,-.073,.089)
  if(b.ice)thaw(b,a)
  else if(b.dry)extract(b,a)
  else wash(b,a)
  t.pipe(b.dry?bonnet:nickel,point(-3.183,1.008,.111),point(3.178,1.008,.111),.031,b.fine?12:7)
  for(const x of [-2.894,-.957,.892,2.844])
    block(iron,x,.097,.911,.995,-.019,.123)
  if(!b.fine)return
  for(const x of [-2.894,-.957,.892,2.844]){
    block(steel,x,.127,.832,.966,-.038,.044)
    a.nut(iron,x,.873,.044,.022)
    if(Math.abs(x)<1)t.pipe(iron,point(x-.027,1.008,.111),point(x+.027,1.008,.111),.041,10)
  }
  // The existing run past the expansion joint terminates at d15.458.
  // Sweep its free end into the wall. Stay over the existing service
  // strip, never in the side door or the signed central passage.
  const v=b.v
  formedTube(t,nickel,[[3.325,1.008,v-15.507],[3.325,1.008,v-15.391],
    [3.417,1.008,v-15.391]],.031,.053,8)
  for(const j of [-1,0,1]){
    const x=j*2.086
    nosing(b.ice?edge:b.dry?b.frame:washed,x,.283,2.059,.067,.146,j===0?1:0)
    block(nickel,x,2.018,3.037,3.089,.065,.122)
  }
}
