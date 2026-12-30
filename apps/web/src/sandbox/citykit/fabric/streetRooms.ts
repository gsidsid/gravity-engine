import { merchant } from '../merchants/shops'
import { signature,impression } from '../merchants/lettering'
import { finishes } from '../merchants/paint'
import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Yard, sides, front, ink, rib, zinc } from '../../urban/admiralty/works'
import { slab, weld, cast, identity, lamp, legend } from './armour'
import { booth } from './streetRoomsCounters'

// The curtain stops at the two lift slots and the three entrance lobbies.
// These four counters line up with gaps between the shelter piers at
// ±29, ±124 and ±151. The narrow eastern desk clears the CONNECT board.
const services = {
  0: { delta: 6.21,  width: 11.81, titles: ['PARCEL','GEAR','BONDED'] },
  3: { delta:-1.92,  width: 10.18, titles: ['ROAST','BROTH','WATER'] },
  5: { delta:-.612,  width:  7.46, titles: ['FARES','WEATHER','RADIO'] },
  8: { delta:-6.21,  width: 11.81, titles: ['CLINIC','MED BAY','MEDIC'] },
}
const copper = metal.satin(0x886247)
const marine = metal.enamel(0x3b555b)
const sterile = metal.enamel(0x376362)
const enamel = metal.enamel(0x764636)

// Room openings have the same surveyed sill and head at every distance.
// The 1.5 m reveal leaves space for real furniture and a luminous reveal
// below the exterior shade. Both ends of the pane meet a physical post.
function room(d:Yard,l:number,r:number,b:number,t:number,high=false) {
  const z=high?138.872:138.719
  const tint=high?(d.ice?0x738493:0x607176):(d.dry?0x746659:d.ice?0x84776d:0x687976)
  d.g.sheet(high?tile.offices:tile.glazing,tint,[
    [l,t,z],[r,t,z],[r,b,z],[l,b,z]
  ],front)
}

// A warm high-level inspection room leaves the return plenum to the
// outboard end. Polar return pipes, copper dust collectors and rain
// shades require different dimensions in the supporting steelwork.
function clerestory(d:Yard,x:number,s:number) {
  const { box, mid, fine, ice, dry }=d
  const w=ice?6.48:dry?9.24:3.03
  const a=x+s*(13.37-w*.5)
  const c=x-s*w*.5, v=13.41-w*.5
  room(d,c-v,c+v,5.751,9.412,true)
  box(d.spine,x,9.489,139.332,27.08,.326,1.804)
  box(d.service,a,7.578,139.202,w+.16,3.787,1.577)
  if(ice){
    // Twin insulated water returns rise past the observation slit.
    for(const j of sides) {
      const q=a+j*1.035
      box(j<0?d.hull:marine,q,7.56,140.038,1.631,3.632,.537,.137)
      box(j<0?d.feature:d.lip,q,7.619,140.326,.397,2.97,.142)
      if(mid)for(const y of [6.392,8.72])
        box(weld,q,y,140.382,1.904,.218,.275)
    }
  }else if(dry){
    slab(d,[a,7.535,8.39,2.921,.393],139.958,140.167,ink)
    for(let i=0;i<5;i++)box(i?copper:d.feature,a,6.489+i*.532,140.308,7.331,.261,.373)
    if(mid)for(const j of sides)box(rib,a+j*2.188,7.571,140.464,.235,2.849,.257)
  }else{
    box(d.hull,a,7.576,140.069,2.474,3.511,.423)
    box(copper,a,7.564,140.278,.826,3.206,.236)
    box(d.feature,c,9.042,139.452,v*2+.071,.262,1.328)
  }
  const n=ice?4:dry?3:5
  for(let i=1;i<n;i++){
    const u=c-v+i*v*2/n
    box(d.lip,u,7.597,139.294,ice?.483:.224,3.942,1.183)
    if(mid)box(ice?identity:dry?copper:d.hull,u,7.585,139.992,.183,3.772,.337)
  }
  if(mid){
    box(ink,c,9.176,139.354,2*v-.19,.36,1.368)
    box(d.fire,c,9.019,139.908,2*v-1.37,.103,.153)
    if(fine)for(const j of sides)
      box(zinc,c+j*v*.866,9.045,139.887,.097,.203,.264)
  }
}

// The rear deck meets the existing wall at z=138.458. The two bearing
// stiles tie back to the steel piers of the original 28.83 m opening.
// No street fixture projects beyond the old 140.825 m frame.
export function streetRoom(d:Yard,x:number,j:keyof typeof services) {
  const {box,ice,dry,mid,fine}=d
  const {delta,width,titles}=services[j]
  const q=x+delta, s=j===0||j===5?-1:1
  const sign=titles[ice?1:dry?2:0]
  const enamelled=j===8?sterile:j===3?(ice?marine:enamel):j===5?d.service:d.lip
  box(cast,x,6.824,138.497,28.83,13.648,.241)
  box(d.p.frame,x,11.509,139.213,28.524,4.192,1.354)
  for(const t of sides){
    const a=x+t*13.765
    box(rib,a,4.789,139.314,1.198,9.578,1.812)
    if(mid)box(enamelled,a-t*.422,4.736,140.152,.27,9.089,.392)
  }
  box(d.lip,x,.129,139.442,27.563,.258,2.076)
  room(d,x-13.35,x+13.35,.231,4.453)
  box(d.service,x,5.069,139.421,27.257,1.483,2.084)
  clerestory(d,x,s)
  // A continuous lintel supports a shorter illuminated shutter fascia.
  box(j===8?d.fire:lamp,q,4.251,139.753,width-.251,.217,1.153)
  if(j===8||j===3){
    const m=merchant(ice?'ice':dry?'badlands':'alpine',sign)
    const {field,wall,bead}=finishes(m)
    const mode=j===8?'signature':'name'
    const run=impression(m,width-1.174,1.059,mode).width
    const u=q+s*(width-run-1.111)*.253
    box(wall,u,5.081,140.407,run+1.137,1.382,.383)
    box(field,u,5.081,140.602,run+.834,1.266,.163)
    if(j===8){
      for(const side of sides)box(bead,u+side*(run*.5+.493),5.082,140.589,.144,1.451,.184)
    }else{
      box(bead,u,5.778,140.517,run+1.542,.111,.398)
      if(mid)box(ink,u,4.453,140.636,run+.789,.096,.131)
    }
    signature(d.g,m,[u,5.078,140.73],width-1.174,1.059,.053,mid?1:0,mode)
  }else{
    const h=width+.611
    slab(d,[q,5.031,h,1.711,ice?.332:dry?.257:.101],140.234,140.613,enamelled,mid?.061:0,d.lip)
    box(ink,q,5.058,140.615,h-.437,1.334,.169)
    legend(d,sign,q,5.052,140.73,h-1.014,1.067,d.light)
  }
  for(const t of sides){
    const a=q+t*(width*.5+.162)
    box(enamelled,a,2.382,139.547,.484,4.397,1.833)
    if(mid) {
      box(d.hull,a,2.414,140.431,.331,4.202,.237)
      box(d.feature,a,3.878,140.551,.272,.549,.081)
      if(fine)box(weld,a,.427,140.117,.609,.478,.956)
    }
  }
  // Shallow side screens frame clear sightlines into the occupied rooms.
  if(mid)for(const t of sides){
    const e=q+t*(width*.5+.34)
    const span=(x+13.31*t-e)*t
    if(span<1.29)continue
    const a=e+t*span*.5
    box(d.lip,a,1.034,139.221,span+.214,.119,.157)
    box(enamelled,a,.464,139.154,span+.109,.558,1.317)
    const n=Math.ceil(span/3.85)
    for(let i=1;i<=n;i++){
      const u=e+t*span*(i-.5)/n
      box(weld,u,2.411,139.034,.12,4.121,.696)
      if(fine)box(zinc,u,2.413,139.383,.064,4.018,.084)
    }
  }
  booth(d,q,width,j,enamelled)
}
