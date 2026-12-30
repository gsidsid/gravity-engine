import { finish } from '../../frontage/stock'
import type { Plan } from '../../frontage/inlay'
import { metal } from '../../port/metalwork'
import { course } from '../../urban/pavement/finish'
import type { Lines } from '../../urban/pavement/lines'
import { mix, palette, way, type Paint } from '../../urban/pavement/surface'
import type { Coating } from '../../vessel/geometry'
import type { Driveway } from '../garages/plan'

const heel = way + .129

// The long edge of the stone stays seated at both ends. A truck turning
// short rubs the bevel on a much smaller part of the returning nose.
type Press = (x: number, y: number, material: Coating[], wear?: number) => void
export function kerbReturn(
  press: Press, p: Paint, seed: number, l: number, r: number, lift: number,
  rising: boolean, base: Coating[],
) {
  const ice = p === palette('ice'), dry = p === palette('badlands')
  const height = (a: number) => lift*a*(.51 + .49*a*(3-2*a))
  const run = r-l
  const scar = .468 + .013*((seed >>> 8)%16)
  const cut = (ice ? .003 : dry ? .011 : .006) + .00047*(seed%10)
  const tread = mix(p.walk,p.asphalt,dry ? .39 : .57)
  const stain = metal.footway(mix(tread,dry ? 0x92654a : 0x535049,.38))
  const grain = mix(p.walk,dry ? 0xbe9975 : ice ? 0x9dabb0 : 0x807f6e,.67)
  const exposed = ice ? metal.satin(0x7d8586) : metal.footway(grain)
  const scuff = [stain,exposed,metal.footway(mix(tread,p.walk,.34)),base[3]]
  const bed = [stain,metal.footway(mix(grain,p.paver,.6)),base[2],base[3]]
  const change = (a: number, side: Coating[], wear: number) =>
    press(rising ? l+a*run : r-a*run,height(a),side,wear)

  // Share the same section on both hands. Press owns the *preceding*
  // interval even when the profile runs downhill.
  const toe = .193 + .008*((seed >>> 5)%7)
  const cap = scar + .066 + .011*((seed >>> 13)%6)
  change(rising ? toe : cap,rising ? bed : base,rising ? 0 : cut*.22)
  change(scar,rising ? bed : scuff,cut)
  change(rising ? cap : toe,rising ? scuff : bed,rising ? cut*.22 : 0)
  press(r,rising ? lift : 0,rising ? base : bed)
}

// A section removed for a new lateral drain is reinstated with a single
// pour. Its edge keys against one side of the removable lid. Reserve the
// through-walk's 57 mm channel at the far edge and all live thresholds.
export function reinstate(
  d: Lines, p: Paint, l: number, r: number, street: number,
  dx: number, dz: number, key: number, openings: readonly Driveway[],
) {
  if (l<34 || street<11) return
  const ice = p === palette('ice'), dry = p === palette('badlands')
  // A return next to a motor crossing has a much harder life than the
  // stretch beside a house. Leave most uninterrupted stone in place.
  let side = key&16 ? 1 : -1, space = Infinity
  for (const gate of openings) {
    if (gate.side!==dz) continue
    const x=gate.x*dx
    const gap=(x>r ? x-r : l-x)-gate.half
    if (gap<space) {
      side=x>r ? 1 : -1
      space=gap
    }
  }
  const drive=space<7.15
  if (!drive && key%3!==0) return
  const pivot=side>0 ? r : l
  const seat = heel+.007
  const rear = heel+(street-heel)*.57-.0285
  const width = (drive ? 2.43 : 1.04) + .123*((key >>> 3)%8)
  let a=.024, b=Math.min(space-.182,width), end=rear

  // Do not paint through a saw cut, guide, prior slot or drive. Clip
  // the scope conservatively before inserting the first cut. This also
  // leaves the charged walks in the normal heatedCells partition.
  for (const cell of d.cells) {
    if (cell.treatment===finish.nonslip || cell.treatment===finish.plate) continue
    const [x,y,z,v]=cell.bounds
    const u=side>0 ? x-pivot : pivot-y, t=side>0 ? y-pivot : pivot-x
    if (t<=a || u>=b || v<=seat || z>=end) continue
    if (t<=.48) a=t+.026
    else if (u>=1.276) b=u-.026
    else end=z-.026
  }
  if (b-a<.927 || end-seat<1.15) return
  const span=b-a
  const work = (u: number, z: number): Plan => [pivot+side*u,seat+z]
  const bar = (x: number, y: number, low: number, high: number, color: number,
               stock: number = course.patch) =>
    d.cut([work(x,low),work(y,low),work(y,high),work(x,high)],color,stock)
  const slab = mix(p.walk,p.shade,(drive ? .26 : .196)+((key >>> 19)%9)*.019)
  const tail = Math.min(end-seat,drive ? 3.22 + ((key>>>24)%5)*.245 : 1.46 + ((key>>>24)%7)*.158)
  const tar = mix(p.seam,p.asphalt,.47)
  const top = ice ? .023 : .015
  bar(a,b,0,tail,slab)
  bar(b-top,b,0,tail,tar,course.mastic)
  if (seat+tail<rear-.00001) bar(a,b-top,tail-top,tail,tar,course.mastic)

  // Fines collect in a fan behind the battered corner. The innermost
  // edges share their endpoints, so a grazing view sees one surface.
  const wash = ice ? 0xb7bdb9 : dry ? 0xa17451 : 0x373f38
  const silt = mix(slab,wash,ice ? .18 : dry ? .36 : .279)
  const soaked = mix(silt,ice ? p.shade : dry ? 0x724733 : 0x252e2c,.33)
  const stain = (w: number, h: number, color: number) =>
    d.cut([work(a,0),work(a+w,0),work(a+w*.61,h*.53),work(a+w*.24,h*.876),work(a,h)],color,course.patch)
  const fan=Math.min(span*.834,(dry ? 1.414 : .81)+.058*((key >>> 17)%11))
  const depth=(dry ? .281 : ice ? .399 : .543)+.021*((key >>> 9)%10)
  stain(fan,depth,silt)
  stain(fan*(ice ? .34 : .52),depth*.315,soaked)

  // Water creeps up the cut edge, interrupted where the mastic has
  // pulled away. Salt pales it near the heating tray. Traffic scours
  // through the mortar further down a drier, heavily worked return.
  const age = (key ^ Math.imul(Math.round(pivot*47), 0x459a18d)) >>> 0
  if (!drive && age%3!==1) return
  const limit = b-top
  const scab = mix(slab,ice ? 0xbac3bc : dry ? 0x68473a : 0x29312c,.46)
  const chalk = mix(slab,p.walk,ice ? .77 : .47)
  const reach = (ice ? .097 : dry ? .053 : .079) + .006*(age%9)
  const chip = Math.min(tail*.61,.384+.045*((age>>>8)%12))
  const endOfCut = chip + .136 + ((age>>>11)%16)*.014
  const lower = age&32 ? .037 : .256
  const u=work(limit-reach*.395,lower+(chip-lower)*.235)
  const v=work(limit-reach,chip)
  const breakLine=work(limit-reach*(ice ? .613 : .214),chip+.068)
  const wall=work(limit,chip), corner=work(limit,chip+.068)
  d.cut([work(limit,lower),wall,v,u],scab,course.patch)
  d.cut([wall,corner,breakLine,v],ice ? chalk : mix(tar,scab,.38),course.patch)
  d.cut([corner,work(limit,endOfCut),breakLine],mix(slab,scab,.49),course.patch)
  if (!ice && (age&8)) {
    d.cut([v,breakLine,work(limit-reach*1.53,chip+.109)],chalk,course.patch)
  }
}
