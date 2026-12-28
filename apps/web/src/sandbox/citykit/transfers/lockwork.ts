import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import { metal } from '../../port/metalwork'
import { label } from '../../port/legends'
import { type Coating } from '../../vessel/geometry'
import { cast, pad, screw, slab, weld } from '../fabric/armour'
import { call, doors, sign } from './finishes'

export const warm = metal.optic(0xffd89f)
export const amber = metal.optic(0xff9e4d)
export const slate = metal.carbon(0x222a2d)
export const salt = metal.grit(0x736c62)
export const oxide = metal.satin(0x725045)

// Brake folds abraded by luggage, dark channels where water collects.
// The drip edge is recessed from the outer face of the two end shoes.
export function shoe(d:Yard,x:number,z:number,w:number) {
  const {box,fine}=d
  slab(d,[x,.226,w,.397,[.032,.032,.088,.088]],z-.043,z+.054,weld,.013,d.lip)
  if(!d.mid)return
  box(ink,x,.128,z+.054,w-.087,.073,.023)
  for(const s of sides) {
    const a=x+s*(w*.5-.094)
    box(d.lip,a,.257,z+.073,.092,.271,.055)
    if(fine) screw(d,a,.328,z+.1,.021)
  }
  if(fine)for(let i=0;i<3;i++)
    box(i===2?oxide:salt,x+w*(i*.124-.141),.204+i*.042,z+.055,
      w*(i===1?.338:.165),i===1?.014:.008,.008)
}

// The two chamfered departures on a down arrow are a single folded
// acrylic diffuser. Black below the lens shields it from pavement glare.
export function downlight(d:Yard,x:number,y:number,z:number,w:number,m=warm) {
  d.t.loft(m,[
    [-.5*w,.092*w,.026,0,.205*w,0],
    [0,.092*w,.026,0,-.212*w,0],
    [.5*w,.092*w,.026,0,.205*w,0],
  ],[x,y,z+.017])
}

// Read at walking distance from the other side of the road. The bronze
// lettering returns 41 mm into the face. The sign can sit off-axis, but
// the descending arrows always register with the centre of the lift.
export function metro(d:Yard,x:number,y:number,z:number,w:number,h:number) {
  inscription(d.g,'METRO',[x,y,z+.031],w,h,warm,true,true)
}

export function reader(d:Yard,x:number,z:number) {
  const {box,fine}=d
  call(d,x,z)
  if(!d.mid)return
  box(slate,x,.851,z+.063,.452,.283,.154)
  box(weld,x,.896,z+.141,.296,.095,.079)
  box(ink,x,.904,z+.187,.231,.033,.018)
  box(amber,x,.774,z+.145,.038,.02,.015)
  if(!fine)return
  for(const s of sides)for(let i=0;i<4;i++)
    box(ink,x+s*.177,1.56+i*.068,z+.13,.027,.034,.018)
}

function guide(d:Yard,x:number,z:number) {
  const {mid,fine,box}=d
  const y=1.721
  slab(d,[x,y,.747,1.372,.061],z-.026,z+.067,d.lip,.018)
  slab(d,[x,y+.089,.668,1.083,.049],z+.058,z+.089,slate)
  box(warm,x,2.193,z+.096,.442,.034,.018)
  if(!mid)return
  // A line diagram ends above the call-for-assistance strip.
  const palette=[d.light,amber,warm]
  for(let i=0;i<3;i++) {
    const a=x-.211+i*.144,l=i===1?.526:.343
    box(palette[i],a,1.815,z+.096,.018,l,.024)
    for(const s of sides) {
      const b=1.815+l*.5*s
      d.t.pipe(palette[i],[a,b,z+.091],[a,b,z+.115],.033,fine?10:6)
      box(palette[i],a+.056,b,z+.103,.081,.013,.014)
    }
  }
  box(d.hull,x+.181,1.821,z+.091,.192,.508,.026)
  box(ink,x+.18,1.82,z+.107,.147,.464,.018)
  if(fine)for(let i=0;i<5;i++)box(warm,x+.163,1.959-i*.074,z+.116,.083,.013,.008)
  box(d.feature,x,1.154,z+.071,.61,.101,.026)
  box(ink,x,1.15,z+.087,.467,.054,.014)
}

// Common landside interface, independent of the machine and canopy.
// The doors use the airport lift's existing 2.28 m travel. All rebates
// remain outside the full 2.18 × 2.30 m passenger path from z=-.72 m.
export function lock(d:Yard,reach:number) {
  const {box,fine,mid}=d
  box(d.service,0,1.523,-1.346,3.429,3.046,.527)
  doors(d,0,-1.082)
  for(const s of sides) {
    const x=1.776*s
    box(rib,x,.013,(reach-1.551)*.5,.976,.026,reach+1.37)
    pad(d,x,(reach-1.551)*.5,1.036,reach+1.551,.018,2.923,.114,d.spine,.028)
    slab(d,[x,1.449,.926,2.841,[.06,.06,.127,.127]],reach-.054,reach+.084,d.hull,.025,d.lip)
    shoe(d,x,reach+.084,.86)
    if(mid) {
      box(rib,1.282*s,1.444,reach+.012,.084,2.67,.137)
      box(warm,1.28*s,1.851,reach+.084,.037,1.628,.032)
      box(ink,s*1.291,2.581,(reach-.658)*.5,.144,.148,reach+.776)
      for(const y of [.838,2.218])
        box(d.lip,s*1.249,y,(reach-.785)*.5,.048,.067,reach+.653)
    }
    if(fine) {
      for(let i=0;i<6;i++)box(rib,s*1.242,.368+.045*i,-.208,.049,.017,.582)
      for(const q of sides)screw(d,x+.344*q,2.731,reach+.084,.021)
    }
  }
  reader(d,1.774,reach+.084)
  guide(d,-1.772,reach+.084)
  pad(d,0,(reach-1.253)*.5,4.566,reach+1.801,2.765,3.107,.209,rib,.039)
  const edge=reach+.274
  box(cast,0,2.772,edge-.05,2.447,.189,.242)
  box(warm,0,2.679,edge-.026,2.199,.043,.148)
  if(mid) {
    box(ink,0,2.75,-.43,2.286,.14,.159)
    box(warm,0,2.685,-.426,1.839,.04,.09)
    // A sheltered downlight, 3 mm inside the lower face of the lens.
    // Negative mode selects a diffuse aperture in the street light survey.
    const nose=d.ice?1.308:edge-.026
    d.g.lamp([0,d.ice?2.612:2.661,nose],warm[0],.986,-1)
    sign(d,-1.758,.685,reach+.084,.689,label.transit)
  }
}

// Three inspection covers. The lower rail, fixed latch and captive
// bolts are anchored to the pressed face rather than the rear frame.
export function service(d:Yard,x:number,y:number,z:number,w:number,h:number,m:Coating=d.spine) {
  slab(d,[x,y,w,h,.104],z-.035,z+.034,rib,.012)
  slab(d,[x,y,w-.064,h-.069,.078],z+.015,z+.069,m,.017,d.lip)
  if(!d.mid)return
  const a=x+w*.313
  d.box(slate,a,y,z+.077,.084,.29,.03)
  d.box(zinc,a,y+.036,z+.092,.039,.148,.027)
  if(!d.fine)return
  for(const s of sides)for(const t of sides)
    screw(d,x+s*(w*.5-.112),y+t*(h*.5-.117),z+.067,.019)
}
