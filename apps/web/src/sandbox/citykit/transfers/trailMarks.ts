import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, Y } from '../../vessel/geometry'
import { inscription } from '../../urban/estates/front'
import { doorStation, sillHeight } from '../rail/expressDoors'
import { commandYard } from '../fabric/command'
import { slab, weld } from '../fabric/armour'
import { lineOne } from './approachMarks'

export type TrailKind = 'along' | 'turn' | 'gate'
const rubber=metal.elastic(0x23282a)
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
  const back=d.ice?1.173:z-.122
  slab(d,[0,y,2.205,d.ice?.216:.248,.049],back,z,rubber,.013,weld)
  const words=through?'PORT EXPRESS':'PORT TRANSFER'
  inscription(g,words,[through?.083:0,y,z+.022],through?1.506:1.734,.163,ivory,true,true)
  if(through)lineOne(d,-.844,y,z,.157,bright)
  for(const a of [-1,1]) {
    d.box(bright,a*1.003,y,z+.006,.027,.129,.024)
    d.box(studs,a*.947,y,z+.005,.026,.119,.021)
  }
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
