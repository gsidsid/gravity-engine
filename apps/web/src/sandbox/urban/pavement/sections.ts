import { millCourse } from '../../citykit/mobility/ordinary/millCourse.ts'
import { curbWalk } from '../../citykit/access/frostWalks'
import { leadIn, stencil } from '../../citykit/kerbs/approachWear'
import { median } from '../../citykit/kerbs/median'
import { stopPlate } from '../../citykit/kerbs/stopPlate'
import { finish } from '../../frontage/stock'
import { Lines } from './lines'
import { course, lay } from './finish'
import { ladderProfile } from '../../citykit/kerbs/ladder'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { across, way, stop, hands, mix, type Paint, fill, strip, boundary, streetStone } from './surface'

// For the touring altitude keep *widths* in metres, fit only the run.
// The crossing, both bridge sills and the end pockets stay fixed size.
export function intersection(g: Works, p: Paint, long=true) {
  const first = g.g.pos.length / 3
  g.heatedFloor(() => {
    ladderProfile(g, p)
    const edge=long?leadIn:stop
    // A taper, stop marking and approach arrow are one measured unit.
    // Fit only the strip BETWEEN this stencil and the bridge or lift.
    const d=new Lines([[across,-way],[edge,-way],[edge,way],[across,way]],p.asphalt)
    d.cells[0].treatment=course.traffic
    for(const side of hands){
      d.stroke([across,side*5.92],[edge,side*5.92],.3,p.seam,finish.drainage)
      d.stroke([across,side*5.57],[edge,side*5.57],.169,p.paint)
    }
    stopPlate(d,p,false)
    if(long){
      median(d,p,edge,false)
      stencil(d,p,22.38,-1,false)
    }
    for (const dir of hands) lay(g,d,dir,dir)
  })
  millCourse(g, first)
}

export function carriage(g: Works, p: Paint) {
  const first = g.g.pos.length / 3
  g.heatedFloor(() => {
    strip(g,0,100,-.066,.066,p.asphalt,metal.asphalt)
    for(const s of hands){
      strip(g,0,100,s*.066,s*.2,p.trim,metal.stripe)
      // The shared road widens only at its tip. It retains a surveyed
      // 142 mm outer stripe and stops the grating at the crash barrier.
      const tone = (_: number, z: number) => Math.abs(z) < 1 ? p.asphalt : p.track
      const x = 86
      fill(g, [[0, .2*s], [100, .2*s], [100, 5.78*s], [x, 5.4855*s], [0, 5.4855*s]], tone, metal.asphalt)
      strip(g, 0, x, s*5.4855, s*5.6545, p.paint, metal.stripe)
      strip(g, 0, x, s*5.6545, s*5.77, p.asphalt, metal.asphalt)
      if (s < 0) strip(g, 0, x, s*5.77, s*way, p.seam, metal.grate)
      else {
        const cut = 32.5
        strip(g, 0, cut, s*5.77, s*way, p.seam, metal.grate)
        strip(g, cut, cut+1.27, s*5.77, s*way, p.lamp, metal.optic)
        strip(g, cut+1.27, x, s*5.77, s*way, p.seam, metal.grate)
      }
      fill(g, [[x, 5.4855*s], [100, 5.78*s], [100, 5.922*s], [x, 5.6545*s]], p.paint, metal.stripe)
      fill(g, [[x, 5.6545*s], [100, 5.922*s], [100, 5.957*s], [x, 5.77*s]], p.asphalt, metal.asphalt)
      fill(g, [[x, 5.77*s], [100, 5.957*s], [100, way*s], [x, way*s]], p.seam, metal.grate)
    }
  })
  millCourse(g, first)
}

export const pocket = (link: number) => (link === 2 ? 0 : link === 1 ? 32 : 20)

export function doors(g: Works, p: Paint, link: number) {
  // On the pedestrian bridge the road terminates before its approach.
  // Loading stalls have a contrasting threshold and painted stop.
  const length = pocket(link)
  g.heatedFloor(() => {
    strip(g, 0, 0.74, -way, way, p.trim, metal.stripe)
    strip(g, 0.74, length - 1.48, -way, way, link ? p.paver : p.track)
    strip(g, length - 1.48, length, -way, way, p.seam, metal.carbon)
  })
}

// One low-cost, metric section for each side of the winter street.
// Plate, jointed concrete, tactile leading edge and outer drain are
// inlaid in one surface. Wheelchair crossings and drives remain flush.
export function winterApron(g: Works, p: Paint, s: number) {
  const paving = streetStone(p)
  g.heatedFloor(() => {
    strip(g, 0, 100, 0, .129*s, mix(p.paver, p.seam, .44), metal.satin)
    // End the ribbed lead where the furniture starts. It is never
    // a direction to walk through a bus shelter or charging cabinet.
    strip(g, 0, 90, .129*s, (8.674-way)*s, p.walk, paving)
    strip(g, 90, 100, .129*s, (7.183-way)*s, p.paver, paving)
    strip(g, 90, 100, (7.183-way)*s, (7.415-way)*s, mix(p.trim, p.walk, .32), metal.tactile)
    strip(g, 90, 100, (7.415-way)*s, (8.674-way)*s, p.walk, paving)
    strip(g, 0, 100, (8.674-way)*s, (curbWalk-way)*s, p.shade, metal.grate)
  })
}

export function promenade(g: Works, p: Paint) {
  g.heatedFloor(() => {
    const course = streetStone(p)
    strip(g, -3.98, 3.98, 0, 100, mix(p.walk, p.shade, 0.35), course)
    for (const s of hands) strip(g, 3.98 * s, across * s, 0, 100, p.dye[2], course)
  })
}

// Split the quarter into the two street frontages, the occupied island
// and the clipped parapet return. This lets us fit the *exact* building
// line and asymmetric clipped corners without a unique mesh per plot.
export function forecourt(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (_, z) => (z ? p.shade : p.walk),
    metal.footway,
  )
}
export function apron(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (x, z) => (x && z ? p.shade : p.paver),
    metal.footway,
  )
}
export function bank(g: Works, p: Paint, side: number, use: number) {
  const dye = mix(p.paver, p.dye[use], 0.67)
  const q = side > 0 ? 18 : 29
  // A covered walkway on the inner edge and a back lane gradually
  // exposed to daylight. Mute the last few metres under the safety wall.
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, q * side],
      [0, q * side],
    ],
    (x, z) => (x && z ? dye : p.shade),
  )
  fill(
    g,
    [
      [0, q * side],
      [100, q * side],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (x, z) => (Math.abs(z) === q ? (x ? dye : p.shade) : p.paver),
  )
}
export function border(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [100, 100 * side],
      [0, 100 * side],
    ],
    (_, z) => (z ? p.shade : p.paver),
  )
}
export function corner(g: Works, p: Paint, side: number) {
  fill(
    g,
    [
      [0, 0],
      [100, 0],
      [0, 100 * side],
    ],
    (x, z) => (x || z ? p.shade : p.paver),
  )
}

// Altitude view beyond the range of individual street lamps. The small
// split in the still visible lane traces the boulevard through the city.
export function skyline(g: Works, p: Paint, use: number, plaza: boolean) {
  if (plaza) {
    fill(g, boundary(168, 102), (x, z) => (x * z > 0 ? p.paver : p.dye[1]))
    return
  }
  const dye = mix(p.paver, p.dye[use], 0.52)
  const first = g.g.pos.length / 3
  g.heatedFloor(() => {
    strip(g, -168, 168, -.066, .066, p.asphalt, metal.asphalt)
    for (const s of hands) {
      strip(g, -168, 168, .066 * s, .2 * s, p.trim, metal.stripe)
      strip(g, -168, 168, .2 * s, 5.22 * s, p.asphalt, metal.asphalt)
      strip(g, -168, 168, 5.22 * s, 5.9 * s, p.track, metal.asphalt)
      strip(g, -4.41, 4.41, s * 5.9, s * 102, p.walk, metal.footway)
    }
  })
  for (const s of hands)
    for (const k of hands) {
      fill(
        g,
        [
          [4.41 * k, 5.9 * s],
          [168 * k, 5.9 * s],
          [168 * k, 14 * s],
          [4.41 * k, 14 * s],
        ],
        (_, z) => (Math.abs(z) < 10 ? p.walk : p.shade),
      )
      fill(
        g,
        [
          [4.41 * k, 14 * s],
          [168 * k, 14 * s],
          [168 * k, 96 * s],
          [162 * k, 102 * s],
          [4.41 * k, 102 * s],
        ],
        (x, z) => (Math.abs(z) < 20 ? p.shade : Math.abs(x) > 100 ? dye : p.paver),
      )
    }
  millCourse(g, first)
}
