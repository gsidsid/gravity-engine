import { metal } from '../../../port/metalwork'
import { Z } from '../../../vessel/geometry'
import { signature } from '../lettering'
import { type Rig, bronze, edge, gun, nickel, oil, pair, seal, steel, up } from './kit'
import type { Shop } from './plan'
import { aluminium, cream, marine, oxideRed, resin, safety } from './watchTask'

const rind=metal.cord(0x8e573e),duck=metal.cord(0x9c8962),web=metal.cord(0x474d44)
const teal=metal.cord(0x396364),sealant=metal.elastic(0x342d27)
const porcelain=metal.ceramic(0xdedcca),blue=metal.enamel(0x21435c)
const fibre=metal.grit(0x97683d),card=metal.grit(0xe9d9bf),ink=metal.carbon(0x303938)
const hilt=metal.turned(0x94644c)

export type Load='carrier'|'flask'|'case'
export function packing(p:Shop):readonly Load[]{
  const trip=(p.index+Number(p.side>0)+p.scheme+(p.theme==='ice'?1:p.theme==='badlands'?2:0))%3
  // From the incoming belt, outbound belt and consignment scale. Each
  // receives a different load even when two counters share one tenant.
  if(trip===1)return ['case','carrier','flask']
  if(trip===2)return ['flask','case','carrier']
  return ['carrier','flask','case']
}

// The impressed device matches the actual lease on the fascia. Its
// handedness is independent of which side of the entrance owns the bay.
function mark(b:Rig,x:number,y:number,z:number,width:number,light=false){
  signature(b.g,b.p.m,b.at(x,y,z+.0032),width,width,.0056,
    b.fine?1:0,'seal',Z,light?porcelain:blue)
}

// Folded dispatch satchel. Distinct front and back thickness taper into
// a canvas roll. A compression band takes the handle load into the foot.
function carrier(b:Rig,x:number,y:number,z:number,k:number){
  const {box,rod,at,t,ice,dry,fine}=b
  const skin=ice?teal:dry?duck:rind
  const atH=(h:number)=>y+k*h
  const u=(d:number)=>x+k*d
  const f=(d:number)=>z+k*d
  t.loft(skin,[[-.006*k,.139*k,.271*k,.048*k],[.041*k,.179*k,.346*k,.051*k],
    [.216*k,.168*k,.337*k,.046*k],[.317*k,.103*k,.293*k,.038*k,-.011*k],
    [.349*k,.047*k,.253*k,.023*k,-.016*k]],at(x,y,z),up)
  t.loft(dry?rind:web,[[.213*k,.009*k,.246*k,.004*k,.172*k],
    [.296*k,.014*k,.265*k,.006*k,.124*k],[.343*k,.015*k,.254*k,.006*k,.034*k]],
    at(x,y,z),up)
  box(sealant,x,atH(.341),f(-.019),.54*k,.046*k,.112*k)
  for(const s of pair){
    const a=u(s*.234)
    // Webbing runs over the changing slope of the canvas, under the
    // ferrule and back into the folded lip. A straight diagonal would
    // disappear into the middle of that fold and emerge above it.
    const half=.0155*k,gauge=.009*k
    t.loft(oil,[[.018*k,gauge,half,0,.161*k],[.041*k,gauge,half,0,.182*k],
      [.198*k,gauge,half,0,.173*k],[.222*k,gauge,half,0,.184*k],
      [.295*k,gauge,half,0,.142*k],[.339*k,gauge,half,0,.06*k],
      [.359*k,gauge,half,0,.023*k]],at(a,y,z),up)
    box(steel,a,atH(.18),f(.179),.064*k,.079*k,.027*k)
    box(dry?bronze:aluminium,a,atH(.196),f(.192),.046*k,.016*k,.012*k)
    if(fine)b.bolt(a,atH(.159),f(.1925),.008*k)
    rod(web,[u(s*.118),atH(.349),z],[u(s*.081),atH(.425),z],.017*k,8)
  }
  rod(sealant,[u(-.088),atH(.421),z],[u(.089),atH(.421),z],.023*k,11)
  box(rind,x,atH(.127),f(.173),.194*k,.137*k,.024*k)
  mark(b,x,atH(.127),f(.185),.09*k,true)
}

// Horizontal sample flask secured to a shipping skid. A neck sleeve
// protects the valve and two curved clamps hold the insulated shell.
function flask(b:Rig,x:number,y:number,z:number,k:number){
  const {rod,box,fine,ice,dry}=b
  const material=ice?marine:dry?oxideRed:blue
  const h=y+.211*k
  const u=(d:number)=>x+d*k,f=(d:number)=>z+d*k
  box(ice?aluminium:fibre,x,y+.026*k,z,.698*k,.071*k,.332*k)
  rod(material,[u(-.272),h,z],[u(.169),h,z],.15*k,18)
  rod(steel,[u(-.313),h,z],[u(-.253),h,z],.093*k,14,.151*k)
  rod(material,[u(.159),h,z],[u(.247),h,z],.151*k,15,.083*k)
  rod(nickel,[u(.226),h,z],[u(.283),h,z],.074*k,12)
  rod(ice?oxideRed:safety,[u(.273),h,z],[u(.331),h,z],.098*k,10,.079*k)
  for(const s of pair){
    const a=u(-.039+s*.158)
    box(sealant,a,y+.084*k,z,.122*k,.091*k,.297*k)
    rod(aluminium,[a-.026*k,h,z],[a+.025*k,h,z],.157*k,17)
    box(resin,a,h,f(.154),.057*k,.083*k,.032*k)
    if(fine){
      box(edge,a,h+.019*k,f(.17),.041*k,.016*k,.019*k)
      b.bolt(a,h-.017*k,f(.17),.008*k)
    }
  }
  // The insulated shell is intact under the flat consignment sleeve.
  box(card,u(-.04),h,f(.144),.198*k,.119*k,.032*k)
  mark(b,u(-.04),h,f(.16),.09*k)
  if(fine){
    rod(hilt,[u(.289),h,z],[u(.307),h,z],.094*k,12)
    box(ink,u(-.318),y+.051*k,f(.166),.041*k,.023*k,.012*k)
  }
}

// Gasketed return case. The lid, its catches and the phase indicator
// are all on different returns of the shell.
function pack(b:Rig,x:number,y:number,z:number,k:number){
  const {plate,box,rod,ice,dry,fine}=b
  const m=ice?porcelain:dry?safety:marine
  const f=(d:number)=>z+d*k,h=(d:number)=>y+d*k,u=(d:number)=>x+d*k
  plate(resin,x,h(.043),z,.661*k,.099*k,.334*k,.027*k)
  plate(m,x,h(.167),z,.683*k,.239*k,.341*k,.035*k)
  box(seal,x,h(.285),z,.666*k,.05*k,.348*k)
  plate(m,x,h(.333),z,.694*k,.082*k,.344*k,.017*k)
  for(const s of pair){
    const a=u(s*.249)
    box(steel,a,h(.237),f(.173),.071*k,.199*k,.038*k)
    box(nickel,a,h(.262),f(.195),.089*k,.049*k,.029*k)
    box(sealant,a,h(.288),f(.209),.042*k,.043*k,.021*k)
    if(fine)b.bolt(a,h(.187),f(.192),.01*k)
    box(resin,u(s*.074),h(.38),z,.047*k,.071*k,.064*k)
    if(fine)box(aluminium,u(s*.303),h(.071),f(.17),.082*k,.087*k,.047*k)
  }
  rod(gun,[u(-.082),h(.413),z],[u(.082),h(.413),z],.023*k,11)
  box(blue,u(-.053),h(.17),f(.171),.187*k,.142*k,.027*k)
  mark(b,u(-.053),h(.17),f(.1845),.111*k,true)
  rod(steel,[u(.12),h(.179),f(.164)],[u(.12),h(.179),f(.189)],.056*k,11)
  rod(cream,[u(.12),h(.179),f(.183)],[u(.12),h(.179),f(.201)],.04*k,10)
  if(fine)box(oxideRed,u(.127),h(.183),f(.203),.016*k,.051*k,.009*k)
}

export function consignment(b:Rig,kind:Load,x:number,y:number,z:number,k:number){
  if(kind==='carrier')carrier(b,x,y,z,k)
  else if(kind==='flask')flask(b,x,y,z,k)
  else pack(b,x,y,z,k)
}

// A flexible envelope lies below the scanning head. The seal is printed
// on the folded flap. The return edge is retained under the scanner.
export function mailer(b:Rig,x:number,y:number,z:number){
  b.box(fibre,x,y+.024,z,.416,.061,.272)
  b.box(card,x,y+.06,z+.009,.394,.024,.266)
  b.box(blue,x-.103,y+.028,z+.139,.077,.022,.011)
  if(!b.fine)return
  b.box(ink,x+.101,y+.073,z+.061,.086,.003,.033)
  b.box(oxideRed,x-.017,y+.067,z+.138,.262,.008,.012)
}
