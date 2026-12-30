import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { horizonEdge, type Edge, airGap, clamp, lead, joint } from './horizonEdge'

const dull=metal.satin(0x716f65)
const seals=metal.elastic(0x302c27)
const oxide=metal.grit(0x78604e)

// These bearings are seen in profile during the first frame and for
// the entire approach to a moving lift. The stock drawing retains the
// twin rails, the instrument pocket, the bottom shoe and its shadow.
function fore(e:Edge,lod:number) {
  const {box,at,g,hot,frost,cover,paint,alloy,edge,fine}=e
  const service=hot?oxide:frost?alloy:cover
  box(airGap,0,4.318,2.821,3.897,9.824,.742)
  box(lead,0,.182,3.054,4.329,1.163,.254)
  for(const sign of [-1,1])
    box(service,sign*1.445,4.543,3.079,.691,8.089,.547)
  if(!lod) {
    box(cover,0,2.582,3.183,1.808,3.003,.167)
    return
  }
  // A bent steel shoulder carries lateral load into a splashproof
  // compartment. The continuous zinc shoe abuts the tracking beam.
  box(lead,0,9.313,2.826,3.763,.469,.409)
  box(cover,0,9.569,2.793,3.084,.263,.514)
  box(airGap,0,9.574,3.045,2.531,.136,.108)
  box(lead,0,8.841,3.083,3.443,.366,.377)
  box(edge,0,8.729,3.281,3.244,.09,.067)
  box(cover,.019,2.573,3.184,1.914,3.038,.154,.043)
  box(joint,0,4.268,3.228,2.083,.241,.102)
  box(alloy,0,4.214,3.309,2.134,.137,.109)
  box(paint,0,6.542,3.193,2.029,3.324,.134)
  // Cold air is admitted through a deep, downturned grille. Copper
  // has three replaceable sand filters with a wider blind below them.
  const n=hot?3:frost?6:4
  for(let i=0;i<n;i++)
    box(i===0?edge:service,.018,5.458+i*2.434/(n-1),3.268,1.738,hot?.369:.211,.184)
  if(!fine)return
  const low=hot?5.299:5.173
  box(lead,0,low-.107,3.265,1.911,.143,.197)
  box(joint,-.091,2.47,3.26,.041,2.876,.071)
  box(edge,-.514,3.617,3.269,.471,.169,.043)
  box(lead,.514,2.493,3.29,.246,.761,.087)
  box(clamp,.538,2.487,3.347,.081,.471,.053)
  box(seals,.417,1.54,3.258,.78,.251,.049)
  for(const sign of [-1,1]){
    const x=sign*1.656
    box(lead,x,4.622,3.343,.115,7.683,.094)
    box(paint,sign*.931,4.203,3.148,.098,.653,.18)
    for(const y of [1.086,4.427,8.112]) {
      box(lead,sign*1.382,y,3.34,.417,.238,.086)
      g.g.pipe(clamp,at(sign*1.382,y,3.365),at(sign*1.382,y,3.397),.069,8)
    }
    for(const y of [1.54,3.211]){
      box(lead,sign*.89,y,3.239,.176,.321,.125)
      box(clamp,sign*.907,y,3.304,.084,.213,.048)
    }
  }
}

// Inboard faces stay below the sign bracket. Tie the wet and dry runs
// to their drain shoes; the two lashing eyes flank the main lift slit.
function transverse(e:Edge,lod:number) {
  const {box,fine,paint,edge,cover,hot}=e
  box(airGap,0,2.463,2.827,3.851,3.614,.504)
  if(!lod){
    box(cover,-.481,2.551,3.092,2.329,3.13,.118)
    return
  }
  box(cover,-.701,2.574,3.048,2.063,3.11,.196)
  box(lead,.619,2.518,3.08,.344,3.229,.155)
  box(paint,1.219,2.432,3.052,.519,3.119,.134)
  box(lead,.026,4.357,2.867,4.061,.361,.579)
  box(edge,-.68,3.978,3.143,1.737,.114,.096)
  box(lead,-.653,2.416,3.136,.089,2.622,.103)
  if(!fine)return
  box(joint,-1.094,3.578,3.154,.626,.33,.062)
  box(dull,-1.109,3.631,3.189,.468,.065,.02)
  box(airGap,-.154,1.842,3.113,.418,.741,.121)
  box(edge,-.172,1.933,3.175,.247,.061,.037)
  for(const v of [1.238,2.563,3.713]){
    box(hot?oxide:lead,1.149,v,3.112,.749,.267,.118)
    box(clamp,1.157,v,3.177,.103,.089,.043)
  }
}

export function horizonMount(g:Works,theme:PortTheme,lod:number) {
  for(const a of [-1,1]) {
    fore(horizonEdge(g,theme,lod,[0,0,0],[a,0,0]),lod)
    transverse(horizonEdge(g,theme,lod,[0,0,0],[0,0,a]),lod)
  }
}

// At pavement level both ends of the plinth are visible. The service
// covers open sideways, clear of the original lift gate and guide shoes.
export function horizonSill(g:Works,theme:PortTheme,lod:number) {
  const front=horizonEdge(g,theme,lod,[0,0,0],[0,0,1])
  if(!lod) {
    front.box(airGap,0,2.117,2.341,4.902,4.226,.534)
    front.box(front.cover,0,4.78,3.092,5.528,.692,.181)
  }
  for(const a of [-1,1]){
    const side=horizonEdge(g,theme,lod,[0,0,0],[a,0,0])
    const {box,fine,edge,cover,alloy,paint}=side
    const x=.072*a
    box(airGap,x,2.233,3.009,3.929,3.733,.331)
    box(cover,x-.705*a,2.24,3.182,1.949,3.297,.144)
    if(!lod)continue
    box(lead,x,3.86,3.157,4.531,.333,.374)
    box(paint,x+.68*a,2.111,3.21,.784,2.748,.203)
    box(lead,x+1.492*a,2.414,3.116,.431,3.104,.334)
    box(edge,x-.61*a,1.115,3.262,1.711,.166,.122)
    box(lead,x-.686*a,2.613,3.271,1.486,1.721,.126)
    box(joint,x-.732*a,2.587,3.319,1.184,1.293,.064)
    for(let i=0;i<(fine?5:3);i++)
      box(alloy,x-.726*a,2.126+i*(fine?.225:.451),3.354,1.049,.112,.067)
    if(!fine)continue
    for(const s of [-1,1]){
      const y=2.126+s*1.079
      box(airGap,x+.696*a,y,3.306,.519,.257,.093)
      box(clamp,x+.701*a,y,3.358,.342,.076,.06)
    }
    box(dull,x+1.447*a,2.193,3.297,.146,2.514,.095)
    box(paint,x-.514*a,.675,3.193,.239,.365,.163)
    box(oxide,x-.908*a,.689,3.184,.117,.448,.174)
  }
}

// Unoccupied shaft. Only long continuous chords are scaled between
// abutments; all latches and regular fittings sit in fixed-scale pieces.
export function horizonPad(g:Works,theme:PortTheme,lod:number) {
  for(const a of [-1,1]){
    const {box,cover,alloy,fine}=horizonEdge(g,theme,lod,[0,0,0],[a,0,0])
    box(airGap,0,-94.626,3.096,4.187,7.473,.397)
    box(cover,0,-94.584,3.241,3.828,4.146,.181)
    if(fine)box(alloy,0,-93.487,3.338,3.36,.736,.09)
  }
}
