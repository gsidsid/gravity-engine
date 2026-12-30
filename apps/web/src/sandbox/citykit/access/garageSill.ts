import type { Plan } from '../../frontage/inlay'
import { finish } from '../../frontage/stock'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { course } from '../../urban/pavement/finish'
import type { Lines } from '../../urban/pavement/lines'
import { hands, mix, palette, way, type Paint } from '../../urban/pavement/surface'
import sizes from '../../urban/fronts/sizes.json' with { type: 'json' }
import { garageAxis, garageEV, rampHalf, rampX } from '../garages/plan'
import type { GroundLot, Path } from './routes'

type Point = (x: number, depth: number) => Plan
const centre = rampX - garageAxis
const full = 5.843
const head = .142

// Each cover is removable at a captive cross-key. The drain and both
// arms of its rolled lip belong below the surface. The shallow slots
// are closed at their ends and have no overlay across the opening.
function channel(g: Works, p: Paint, dx: number, dz: number, place: Point, at: number) {
  const ice = p === palette('ice'), dry = p === palette('badlands')
  const heel = metal.elastic(mix(p.seam, 0x141a1c, .62))
  const dark = metal.carbon(0x192122)
  const cast = metal.satin(ice ? 0x667780 : dry ? 0x644b39 : 0x595f57)
  const rail = metal.turned(ice ? 0x9fa9ac : dry ? 0x907454 : 0x868679)
  const tread = metal.grate(ice ? 0x4d6067 : dry ? 0x594c41 : 0x48504c)
  const tooth = metal.satin(ice ? 0x96572b : dry ? 0x965336 : 0x4b6a5f)
  const invert = ice ? -.0024 : -.0037
  const slot = ice ? .007 : .0085
  const u = ice ? .049 : .066
  const point = (a: number, b: number, y = 0): V => {
    const [x, z] = place(a, at + b)
    return [dx * x, y, dz * z]
  }
  const strip = (l: number, r: number, lo: number, hi: number, m: Coating, y = 0, h = y) => {
    g.g.face([point(l,lo,y),point(r,lo,y),point(r,hi,h),point(l,hi,h)], m,
      [0, hi - lo, dz * (h - y)])
  }
  // Continuous back seal and steel edge. Two throws of the trace in
  // Frost lie on either side of the covered feed, within the same bed.
  strip(-full,full,-head,-.118,heel)
  strip(-full,full,-.118,-.101,rail)
  strip(-full,full,.101,.124,cast)
  strip(-full,full,.124,head,heel)
  const key = (x: number, w: number, m: Coating) => {
    strip(x-w,x+w,-.101,.101,m)
  }
  const seat = (l: number, r: number, b: number) => {
    const k = slot - .004
    strip(l,r,b-slot,b-k,cast,0,invert)
    strip(l,r,b-k,b+k,dark,invert)
    strip(l,r,b+k,b+slot,rail,invert,0)
    for (const end of [l, r]) {
      const points = [point(end,b-slot),point(end,b-k,invert),
        point(end,b+k,invert),point(end,b+slot)]
      g.g.face(points, cast, [end === l ? -dz : dz, 0, 0])
    }
  }
  // The keys sit outside the loaded tracks. The wide part over the
  // inter-bay pier has a contrasting removable feed cover.
  const joints = [-full+.042, -4.664, -3.183, centre, .319, 1.947, 2.612, 3.987, full-.042]
  key(joints[0],.042,tooth)
  key(joints[joints.length-1],.042,tooth)
  for (let j=1; j<joints.length; ++j) {
    const l = joints[j-1]+.042, r = joints[j]-.042
    for (const b of [-u,u]) seat(l,r,b)
    strip(l,r,-.101,-u-slot,cast)
    strip(l,r,-u+slot,u-slot,j===6 ? tooth : ice ? cast : tread)
    strip(l,r,u+slot,.101,dry ? tread : cast)
    if (j===joints.length-1) continue
    const x = joints[j]
    key(x-.032,.01,heel)
    strip(x-.022,x+.022,-.101,-.036,rail)
    strip(x-.022,x+.022,-.036,.036,dark)
    strip(x-.022,x+.022,.036,.101,j===3 ? tooth : rail)
    key(x+.032,.01,heel)
  }
}

// The entry, outbound wheel paths and charging lane are in the garage
// frame. The apron is in a mirrored quadrant. Match the doors first,
// then turn the marks towards the adjacent lane at the rolled kerb.
export function garageSill(
  d: Lines, p: Paint, lot: GroundLot, path: Path, dx: number, dz: number, g?: Works,
) {
  const x = path.steps[0][0] * dx, edge = path.steps[0][1] * dz
  const length = edge - way, r = path.half, hand = dx * dz
  const ice = p === palette('ice'), dry = p === palette('badlands')
  const at: Point = (a,b) => [x-hand*a,edge-b]
  const asphalt = mix(p.asphalt,p.paver,dry ? .32 : ice ? .21 : .28)
  const sealed = mix(asphalt,p.seam,.75)
  const ivory = mix(p.paint,asphalt,ice ? .27 : dry ? .34 : .18)
  const amber = mix(p.caution,p.asphalt,dry ? .29 : .22)
  const paint = finish.paint, road = course.traffic
  const patch = (l: number, a: number, b: number, c: number, h: number, e: number,
                 color: number, treatment: number = road) => {
    d.cut([at(l,h),at(a,h),at(c,e),at(b,e)],color,treatment)
  }
  const strip = (l: number, r: number, h: number, e: number, color: number, treatment: number = paint) =>
    patch(l,r,l,r,h,e,color,treatment)

  // Widen the outer edge in two sweeps. Retain a 90 mm heel before
  // the surveyed end of each kerb. The walk remains on one level.
  const lift = length - 2.23, mid = length - .742
  strip(-r,r,0,lift,asphalt,road)
  patch(-r,r,-r-.183,r+.183,lift,mid,asphalt)
  patch(-r-.183,r+.183,-r-.72,r+.72,mid,length,asphalt)
  for (const side of hands) {
    const edge = (a: number, b: number, v: number, end: number) => {
      const x = side*a, y = side*b
      patch(x,x-side*.151,y,y-side*.151,v,end,sealed)
      patch(x-side*.085,x-side*.032,y-side*.085,y-side*.032,v,end,
        dry ? p.trim : p.shade,finish.extrusion)
    }
    edge(r,r,0,lift)
    edge(r,r+.183,lift,mid)
    edge(r+.183,r+.72,mid,length)
  }

  // The walking line continues straight across all three vehicle paths.
  // Each city has its own aggregate bed, two shallow tool marks on the
  // perimeter and paint rubbed away at the point of greatest contact.
  const walk = length - 1.97
  const bed = mix(asphalt,dry ? 0x87654f : p.walk,ice ? .294 : .162)
  strip(.18-r,r-.18,walk-.874,walk+.874,bed,road)
  for (const a of [-.867,.867])
    strip(.184-r,r-.184,walk+a-.019,walk+a+.019,sealed,road)
  const worn = mix(asphalt,p.seam,ice ? .451 : dry ? .68 : .54)
  const track = (a: number, b: number, from: number, to: number, left: number, right: number,
                 tint: number) => patch(a-left,a+left,b-right,b+right,from,to,tint,course.polish)
  for (const s of hands) {
    const axis = centre + s*1.656
    const drift = s<0 ? -.112 : .158
    const wide = (ice ? .137 : dry ? .205 : .169) + (s<0 ? .022 : 0)
    for (const tyre of hands) {
      const lead = axis + tyre*.777
      const toe = lead+drift, trail = lead+s*.069, throat = lead+s*.432
      track(toe,trail,0,lift,wide,wide*.92,worn)
      track(trail,throat,lift,length,wide*.92,wide*1.38,mix(bed,worn,.81))
      if (s<0) {
        const end = walk-1.104, brake = end-.913
        const q = lead+drift+tyre*.038
        patch(q-.039,q+.058,q-.073,q+.105,brake,end,mix(worn,p.seam,.61),course.polish)
      }
    }
  }
  // Follow the sampled physical turn, including the 6.10 m approach
  // and its returning flank. The two tracks coincide at the sill.
  const size = sizes.findIndex(([u,v],i) => i>=9 && u===lot.u && v===lot.v)
  // A plan-only survey may include just the path. The street-side
  // radii are common to all three depths. Use the actual plot when known.
  const ev = garageEV(size<0 ? 99 : size+90,edge)
  const depth = ev.approach[0][2]-length
  const lead = ev.approach[8][0] - garageAxis
  const sign = (Math.imul(path.address+17,0x45d9f3b)>>>4) & 1 ? 1 : -1
  for (const tyre of hands) {
    const a = lead + tyre*.791, broad = dry ? .198 : .159
    const end = ev.approach[8][2] - depth
    // The indexing table sits 1.62 m off the road tangent. Wear follows
    // its eased approach even on the shortest drive. Clip the broad outer
    // swath at the inset metal reveal instead of painting over it.
    let prev = a, start = end
    for (const j of [10,12,14,16]) {
      const [u,,v] = ev.approach[j]
      const roll = u - garageAxis + tyre*.791
      const far = j===16 ? 0 : v-depth
      patch(roll-broad,Math.min(roll+broad,r-.089),prev-broad,Math.min(prev+broad,r-.089),
        far,start,worn,course.polish)
      prev=roll
      start=far
    }
    for (const direction of hands) {
      let h=end, x=a
      for (const j of [5,2,0]) {
        const [u,,v] = ev.approach[j]
        const far = j===0 ? length : v-depth
        const roll = a+direction*(u-garageAxis-lead)
        const rubber = mix(bed,worn,direction===sign ? .81 : .61)
        track(x,roll,h,far,broad,broad,rubber)
        h=far
        x=roll
      }
    }
  }

  // Double white ramp line across the joint, following the original
  // 94 mm centre seal on the grade. Give way before the public walk.
  const halt = walk-1.078
  for (const h of hands) {
    const gutter = centre + h*.0955
    strip(gutter-.0485,gutter+.0485,0,halt+.154,ivory)
    const sill = centre+h*(rampHalf-.346)
    strip(sill-.056,sill+.056,0,halt-.064,amber)
  }
  const left = centre-rampHalf+.408, right = centre-.189
  const brake = centre-1.656
  for (const h of hands) {
    const z = halt+h*.091
    const foot = (x: number, y: number, c: number) => strip(x,y,z-.058,z+.058,c)
    const a = brake-.888, b=brake+.719
    foot(left,a,ivory)
    foot(a,a+.223,mix(asphalt,ivory,.58))
    foot(a+.223,b,ivory)
    foot(b,b+.218,mix(asphalt,ivory,.29))
    foot(b+.218,right,ivory)
  }

  // One-way walk warning on the outbound half and a weather break
  // before the charger. The stripes occupy the same plane as the concrete.
  const stripe = (a: number, width: number, run: number, skew: number, color: number) =>
    patch(a-width,a+width,a+skew-width,a+skew+width,walk-run,walk+run,color,paint)
  if (ice) {
    for (const s of hands) {
      const a = s*(r-.456)
      strip(a-.106,a+.106,walk-.77,walk+.77,p.trim,course.stud)
      for (const x of [1.838,2.413,4.489])
        stripe(s*x,.113,.692,-s*.218,mix(amber,p.trim,x>3?.38:.172))
    }
  } else if (dry) {
    const faded = mix(amber,asphalt,.47)
    for (const a of [-5.45,-4.77,-3.347,-2.03,-1.396,1.89,2.579,5.158])
      stripe(a,a===-3.347?.097:.151,.769,.397,a<0&&a>-4 ? faded : amber)
  } else {
    const fade = mix(amber,p.asphalt,.46)
    for (const a of [-5.145,-4.615,-3.031,-1.92,-1.39,1.846,2.376,5.145])
      stripe(a,.098,.793,.168,a===-3.031||a===5.145 ? fade : amber)
    strip(-.152,.528,walk+.674,walk+.76,ivory)
  }

  const back = length-.543
  const cut = [at(-full,back-head),at(full,back-head),at(full,back+head),at(-full,back+head)]
  // The plan-only evaluator has no shell. Retain the whole carrier
  // in that survey. The worker cuts a seat for the fitted channel.
  if (!g) d.cut(cut,p.seam,finish.drainage)
  else {
    d.cut(cut,null)
    if (ice) g.heatedFloor(() => channel(g,p,dx,dz,at,back))
    else channel(g,p,dx,dz,at,back)
  }
}
