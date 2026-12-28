import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, Y } from '../../vessel/geometry'
import { inscription } from '../../urban/estates/front'
import { doorStation, sillHeight } from '../rail/expressDoors'
import { commandYard } from '../fabric/command'
import { weld } from '../fabric/armour'
import { lineOne } from './approachMarks'

export type TrailKind = 'along' | 'turn' | 'gate'
const rubber=metal.elastic(0x23282a)
const inkGreen=metal.enamel(0x14322a)
const bright=metal.optic(0xffbd69)
const ivory=metal.optic(0xffe0ab)
const studs=metal.tactile(0xbc925b)
const edge=metal.turned(0xaaaba3)

// A press-fit guidance tile. Local +Z points along the walking route.
// A dark 4 mm nosing breaks through the paver, with a second 4 mm to
// the crown of the lens. The arrow is a single folded, sealed prism.
export function trailMark(g:Works,kind:TrailKind,x=0,y=0,z=0,dx=0,dz=1) {
  const right:V=[dz,0,-dx],forward:V=[dx,0,dz]
  const axes:Axes=[right,Y,forward]
  const pos=(a:number,h:number,b:number):V=>[x+a*dz+b*dx,y+h,z-a*dx+b*dz]
  const t=g.g
  const turn=kind==='turn',gate=kind==='gate'
  const s=turn?.211:.297
  t.loft(rubber,[[-.014,s,.221,.042],[.001,s,.221,.042],[.004,s-.006,.215,.038]],
    [x,y,z],[Y,forward,right])
  const inlay=(m:Coating,a:number,b:number,w:number,h:number)=>
    t.box(m,pos(a,.0047,b),[w,.0054,h],0,axes)
  if(turn) {
    for(const a of [-1,1]){
      inlay(bright,0,a*.077,.303,.072)
      for(const b of [-1,1])inlay(studs,.176*b,a*.077,.03,.069)
    }
    return
  }
  const chevron=(b:number,m:Coating)=>{
    t.loft(m,[
      [-.158,.003,.038,0,0,-.08],[0,.003,.038,0,0,.078],[.158,.003,.038,0,0,-.08]
    ],pos(0,.005,b),axes)
  }
  chevron(.106,gate?ivory:bright)
  if(gate)chevron(-.107,bright)
  else {
    inlay(studs,0,-.179,.321,.047)
    for(const k of [-1,1])inlay(edge,.089*k,-.08,.104,.04)
  }
}

// The badge is a separate prototype because the public timetable, not
// the building variant, determines whether this is a through P1 stop.
// The deep thermal air curtain projects beyond the lock at Frost.
export function portBadge(g:Works,theme:PortTheme,through:boolean) {
  const d=commandYard(g,theme,1)
  const y=d.ice?2.749:2.843
  const z=d.ice?1.561:d.dry?.571:.723
  // This route strip is replaceable from the side. The sleeve on
  // each door is fabricated with the local air curtain, not the lift.
  if(d.ice) {
    // Insulated plenum, two ceramic clips and a heated sight strip.
    d.box(d.service,0,y,1.362,2.208,.229,.371)
    d.box(rubber,0,y,1.545,1.923,.211,.032)
    for(const s of [-1,1]){
      d.box(d.alum,s*1.042,y,1.546,.146,.246,.079)
      d.box(weld,s*1.04,y,1.579,.087,.161,.041)
      d.box(bright,s*1.04,y,1.601,.036,.123,.021)
    }
  } else if(d.dry) {
    // Slotted bronze return recessed into the shaded header.
    d.box(weld,0,y,z-.071,2.173,.215,.136)
    d.box(metal.enamel(0x582c21),0,y,z-.022,2.198,.187,.044)
    d.box(studs,0,y+.109,z-.013,2.233,.023,.089)
    for(const s of [-1,1]){
      d.box(rubber,s*1.012,y,z-.003,.109,.131,.049)
      d.box(ivory,s*1.012,y-.028,z+.021,.081,.027,.018)
    }
  }else {
    // Numbered enamel slips drop into two open lugs in the rain tray.
    d.box(d.service,0,y,z-.071,2.101,.236,.142)
    for(const s of [-1,1]){
      d.box(edge,s*1.037,y,z-.038,.129,.255,.097)
      d.box(inkGreen,s*1.046,y,z+.009,.076,.172,.028)
      d.box(bright,s*1.046,y+.019,z+.022,.032,.085,.015)
    }
  }
  const words=through?'PORT EXPRESS':'PORT TRANSFER'
  // The route is a separate Works, so spell out the municipal master.
  // Only the wrapped yard inherits it automatically.
  inscription(d.g,words,[through?.083:0,y,z+.022],through?1.506:1.734,.163,ivory,true,true,0,theme)
  if(through)lineOne(d,-.844,y,z,.157,bright)
}

export type TrailHead = [kind:TrailKind,x:number,z:number,dx:number,dz:number]
// Car 2, the same vestibule used by mobility/platform.shuttle. On the
// island, clear the centre expander at x=68.94 and the two strip lights
// at |z|=1.235. On arrival the route turns inland of the tactile sill.
// The path never crosses a carriage. The coaches reverse on the spot.
export function platformWay(island:boolean):TrailHead[] {
  const a=island?64:-112
  const door=a+11-doorStation
  return island?[
    ['along',a+.75,0,1,0],
    ['along',a+2.383,0,1,0],
    ['turn',a+4.217,0,1,0],
    ['along',door,.61,0,1],
    ['gate',door,2.585,0,1],
  ]:[
    ['gate',door,12.769,0,1],
    ['along',door-.794,13.4,-1,0],
    ['along',a+2.724,13.4,-1,0],
    ['turn',a+.482,13.4,-1,0],
  ]
}

export function platformTrail(g:Works,island:boolean,x=0,y=0,z=0) {
  for(const [kind,a,b,dx,dz] of platformWay(island))
    trailMark(g,kind,x+a,y+sillHeight,z+b,dx,dz)
}
