import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { pad, slab, beacon, legend, screw, weld } from '../../fabric/armour'
import { basalt, chalk, marine, cold, trench, pier, sodium } from '../../summits/section'
import { type Book, interval } from '../plan'
import { returnWall } from '../reveal'
import { pilaster, lining } from '../tracery'
import { coil, gallery, shutter, walk } from './works'

// Route datum for the east line. The track enters along -X at 230 m
// above the runway. These dimensions include the unbroken channel all
// the way to the inner cross-wall. The upper transfer floor is 810 m up.
export const frostMetro = { x:4180, y:-580, z:-1660, width:184, height:64, depth:200 }

export function metro(book:Book) {
  const {x,y,z,width,height,depth}=frostMetro
  const tail=x-depth
  book('Frost east line',[
    interval(3820,x,z-193,z+193,-945,y),
    interval(3821,tail,z-191,z+191,y-7,-381),
    interval(tail-6,x,z-193,z-width/2,y-5,-412),
    interval(tail-6,x,z+width/2,z+193,y-5,-412),
    interval(tail-4,x,z-192,z+192,y+height,-374),
  ],d=>station(returnWall(d,x,z)))
  book('Frost lift house',[
    interval(3828,4173,-1837,-1483,-410,214),
    interval(3758,4169,-1876,-1444,183,232),
    interval(3782,4142,-1849,-1471,226,304),
    interval(3824,4126,-1819,-1501,296,372),
    interval(3900,4069,-1760,-1559,364,432),
  ],d=>hoist(returnWall(d,x,z)))
  book('Frost high passage',[
    interval(2698,3808,-1753,-1567,184,279),
    interval(2954,3098,-1810,-1484,-166,322),
    interval(3378,3534,-1775,-1524,-190,278),
  ],passage)
}

function station(d:Yard) {
  const {box,t,mid,fine}=d
  // Local +Z is global +X. The two cheek blocks flank a real volume of
  // air. They end outside both platform edges and have no common floor
  // or overhead collision box through the aperture.
  pad(d,0,-181,385,358,-945,-729,34,basalt,2.7)
  d.g.heatedFloor(()=>pad(d,0,-178,379,356,-733,-583,19,d.spine,1.75))
  box(trench,0,-491,-281.1,377,218,146,6.4)
  for(const s of sides) {
    const u=143*s
    slab(d,[u,-499.38,98,169.34,[8,8,15,15]],-204,-3,d.spine,3,d.lip)
    pilaster(d,u,-13,-576,-442,46,11,d.hull,1,true)
    if(mid) {
      const q=96.2*s
      box(marine,q,-571,-104,6.2,21,174)
      for(let i=0;i<7;i++){
        const z=-22-i*25
        box(weld,s*97,-545,z,7.6,68,7.2,.96)
        box(cold,s*93.5,-536,z,.85,28,2.2)
        box(d.light,s*93.16,-566,z,1.41,.64,17.9)
      }
    }
  }
  slab(d,[0,-445,380,138,18],-202,-5,marine,2.75,d.spine)
  box(rib,0,-455,-5,243,45,7.67,1.12)
  legend(d,'FROST',0,-455,-1.2,189,30,chalk)
  box(cold,0,-490,-5,186,2.8,3.4)
  // Rear doors and the cut walk sit entirely behind X=3980.
  for(const x of [-57,0,57]){
    shutter(d,x,-557,-209.01,47,38)
    if(mid)box(d.dim,x,-532,-206.5,33,1.34,4.11)
  }
  box(basalt,0,-582.37,-102,99,3.78,203.46)
  // Twin running ways land flush at the X=4180 transfer. The stop
  // beams are behind the swept clearance and the platforms to the side.
  for(const s of sides){
    box(ink,8*s,-580.49,-101.75,11.33,.54,203.32)
    for(const a of sides)box(zinc,8*s+2.68*a,-580.17,-101.51,.71,.34,203.02)
    box(rib,8*s,-576.68,-203.32,12.11,7.52,5.47,.77)
    box(sodium,8*s,-575.73,-200.61,8.62,.71,.39)
  }
  for (const u of [-72,72]) {
    box(marine,u,-582.13,-102,45,3.21,204,.59)
    box(zinc,u,-580.48,-102,42,.74,204)
    box(sodium,u-Math.sign(u)*19,-580.1,-98,.62,.15,188)
    if(fine)for(let i=0;i<20;i++) {
      const v=-10.73-9.07*i
      box(weld,u,-580.08,v,35.12,.14,.37)
    }
  }
  for(let i=0;i<6;i++){
    const v=-18-31*i
    box(ink,0,-513.91,v,188,3.92,9.71)
    box(i%3?cold:d.light,0,-515.76,v,143,.46,3.7)
    if(fine)for(const s of sides)t.pipe(zinc,[s*79,-515.42,v-5.1],[s*79,-515.42,v+5.1],.44,8)
  }
  d.g.lamp([0,-514,-18],cold[0],33,16)
}

function hoist(d:Yard) {
  const {box,t,mid,fine}=d
  pad(d,0,-207,329,285,-406,202,23,basalt,2.75)
  for (const s of sides) {
    const u=s*121
    pad(d,u,-100,91,149,-398,207,12,d.spine,1.8)
    pilaster(d,u,-25.76,-373,186,63,10,d.hull,1,s===1)
    box(rib,s*60,-88,-66,25,584,31,2.31)
    t.pipe(zinc,[s*60,-381,-43],[s*60,193,-43],8.37,fine?20:10)
  }
  // Two counterweight slots frame the passenger capsule. Repeating
  // horizontal rails are actual stops aligned to the protected walks.
  for (const y of [-344,-184,-24,136]) {
    box(d.service,0,y,-52,244,23.6,45.9,2.73)
    box(ink,0,y,-28.46,152,11.6,3.46)
    box(cold,0,y+1,-26.72,98,2.24,.73)
    if(fine)walk(d,-89,89,y-9,-28.37)
  }
  if(mid){
    for(const u of [-33,-16,16,33])
      t.pipe(weld,[u,-379,-46],[u,198,-46],1.7,8)
    slab(d,[0,-81,115,71,10],-82,-23,d.hull,3,marine)
    gallery(d,0,-77,-23.3,89,27.7,31)
  }
  pad(d,0,-217,427,404,186,230,32,d.lip,2.8)
  pier(d,d.hull,[-187,187,228,301,-386,-55],21,2.63,{
    front:[[240,258,'view',11],[266,283,'office',26]],
    rear:[[242,267,'view',16]],east:[[242,269,'view',16]],
    west:[[242,269,'view',16]],
  })
  pad(d,0,-218,312,270,299,362,27,marine,3.81)
  for(const s of sides)coil(d,s*68,-83.31,303,361,91,1)
  pad(d,0,-201,190,148,359,404,17,d.spine,2.26)
  gallery(d,0,384,-127.25,134,21,46)
  for(const s of sides)beacon(d,s*60,403.86,-199,5.1)
}

// A level, sealed route across the heat trench. The lower transfer stop
// at the west shaft connects with the gallery under the freight apron.
function passage(d:Yard) {
  const {box,mid,fine}=d
  pad(d,3026,-1658,139,291,-161,288,19,d.spine,2.17)
  pad(d,3456,-1660,149,216,-186,269,21,basalt,2.32)
  for(const x of [3026,3456]) {
    const z=x===3026?-1513:-1552
    pilaster(d,x,z-.84,-44,264,99,5,d.hull,1,true)
    if(mid)for(const s of sides)coil(d,x+s*41,z-.21,13,181,32,7)
  }
  pad(d,3026,-1658,113,257,285,312,13,d.lip,1.43)
  pad(d,3253,-1660,1104,170,187,229.76,17,trench,1.65)
  pier(d,marine,[2706,3801,227,274,-1735,-1584],16,1.87,{
    rear:[[235,262,'view',15]],
  })
  for(const [l,r] of [[2728,2940],[3105,3370],[3539,3776]]){
    const x=(l+r)/2
    gallery(d,x,252,-1584.37,r-l,27,Math.round(x))
    box(d.lip,x,215,-1577,r-l+7,13.57,9.71,1.32)
    if(mid)lining(d,x,214,-1572.47,r-l-8,11,7,d.spine,5)
    if(fine){
      walk(d,l,r,232,-1583.82)
      for(let i=0;i<6;i++)screw(d,l+(i+.5)*(r-l)/6,221.1,-1572.07,.88)
    }
  }
}
