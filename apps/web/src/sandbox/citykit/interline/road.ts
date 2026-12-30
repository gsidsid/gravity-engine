import type { Trace } from '../mobility/abrasion/places'
import { resurface } from '../mobility/abrasion/course'
import type { Works } from '../../port/kit'
import { crashRail } from './crashRail'
import type { GateCut } from '../garages/portPlan'
import { outside, sideRuns } from '../garages/portShoulder'
import { course } from './roadbed'
import { metal } from '../../port/metalwork'
import { type Drawing, ash, boot, ochre, reflector, rim, span, steel, tar, tie } from './section'

const slag = metal.asphalt(0x514740)
const fines = metal.wheelpath(0x403b38)
const patina = metal.enamel(0x745444)
const scale = metal.elastic(0x352f2d)
const pale = metal.stripe(0xb3a78d)

// Wheel paths continue through the transverse cut. Only the affected
// bay receives the worn surface, including on the two-lane ore road.
function wearing(d: Drawing, narrow: boolean, wear: number,event?:Trace,gap?:GateCut) {
  const { top, fine } = d
  const road = narrow ? slag : tar
  const toe = narrow ? 6.81 : 14.2
  let edge = narrow ? 0 : 1.24
  const band = (to: number, coat = road) => {
    top(edge, to, coat)
    edge = to
  }
  if (narrow) {
    band(.082, scale)
    band(.194, ochre)
  } else {
    band(1.576)
    band(1.768, ochre)
  }
  if (narrow) {
    if(event){
      resurface(d.t,event,fine,3.35,-span,span,edge,toe-.888,road,fines,.867,.271,d.dry)
      edge=toe-.888
    }else{
      if(fine)for(const u of [3.35-.867,3.35+.867]){
        band(u-.271)
        band(u+.271,fines)
      }
      band(toe-.888)
    }
  }else{
    course(d,wear,0,event)
    let x=-span
    for(const c of [-24,-8,8,24]){
      top(7.116,7.284,road,x,c-2.548)
      top(7.116,7.284,ash,c-2.548,c+2.548)
      x=c+2.548
    }
    top(7.116,7.284,road,x,span)
    course(d,wear,1,event)
    edge=12.562
  }
  if(gap){
    const a=Math.max(-span,gap.a),b=Math.min(span,gap.b)
    if(a>-span+1e-6)top(edge,edge+.197,ash,-span,a)
    if(b<span-1e-6)top(edge,edge+.197,ash,b,span)
    top(edge,edge+.197,road,a,b)
    edge+=.197
  }else band(edge + .197, narrow ? pale : ash)
  if (fine) {
    band(toe - .463)
    let x = -span
    for (const c of [-24, -8, 8, 24]) {
      top(edge, toe - .154, boot, x, c - .78)
      const blades = d.cold ? 2 : d.dry ? 4 : 6
      for (let i = 0; i < blades; i++) {
        const end = c - .78 + 1.56 * (i + 1) / blades
        top(edge, toe - .154, steel, end - 1.56 / blades, end - .083)
        top(edge, toe - .154, tie, end - .083, end)
      }
      x = c + .78
    }
    top(edge, toe - .154, boot, x, span)
    edge = toe - .154
  }
  band(toe)
}

export function road(g: Works, d: Drawing, narrow: boolean, hanging: boolean, wear=0,event?:Trace,gap?:GateCut) {
  const { t, run, p, mid, fine, side, dry, cold } = d
  const toe = narrow ? 6.81 : 14.2
  const wall = narrow ? 7.912 : 15.636
  const height = narrow ? 1.21 : cold ? 1.924 : dry ? 1.552 : 1.687
  const finish = narrow ? patina : p.frame
  const edge=gap?sideRuns(d,gap):run
  g.heatedFloor(() => {
    if (!narrow)
      run(0, 1.213, [.715, 1.213, steel], [.881, 1.047, p.frame],
        [1.094, .146, p.rib], [1.24, 0, p.frame])
    wearing(d, narrow, wear,event,gap)
    if(gap)d.top(toe,wall,tar,Math.max(-span,gap.a),Math.min(span,gap.b))
    // A steel crash shoe, deep vertical face and replaceable top coping.
    edge(toe, 0, [toe + .257, .257, finish], [toe + .427, .748, p.rib],
      [toe + .427, height - .134, narrow ? patina : p.flank],
      [toe + .561, height, steel], [wall - .176, height, finish],
      [wall, height - .176, p.rib], [wall, -1.387, finish])
  })
  // The spine of the combined section bears on the metro roof. The
  // freestanding trunks have deeper torsion cells and inspection rebates.
  if (hanging) {
    run(wall, -1.387, [wall, -2.08, tie], [15.328, -2.388, steel],
      [10.126, -2.388, p.frame], [8.79, -3.724, p.rib], [3.213, -3.724, p.dark],
      [1.561, -5.376, p.frame], [0, -5.376, tie])
  } else if (narrow) {
    run(wall, -1.387, [7.285, -2.014, tie], [5.672, -2.014, steel],
      [4.38, -3.306, patina], [4.38, -4.957, tie], [3.631, -5.706, p.rib],
      [0, -5.706, p.dark])
  } else {
    run(wall, -1.387, [14.36, -2.663, tie], [11.977, -2.663, steel],
      [9.93, -4.71, p.frame], [9.93, -6.901, p.rib], [9.247, -7.584, steel],
      [5.815, -7.584, p.dark], [4.678, -6.447, p.frame], [0, -6.447, tie])
  }
  crashRail(gap?{...d,run:edge}:d, wall, height, narrow,event,gap)
  if (!mid) return
  // An open-backed service rail sits in the shadow of the edge girder.
  // The passive shoulder reflectors stay visible in the headlights.
  edge(wall - .063, -.326, [wall + .142, -.326, steel],
    [wall + .198, -.382, p.frame], [wall + .198, -.769, narrow ? patina : p.trim],
    [wall + .141, -.826, tie], [wall - .074, -.826, p.dark])
  for (const x of [-24, -8, 8, 24]) {
    if(gap&&!outside(gap,x,1.32))continue
    d.cheek(boot, [x, .947, (toe + .381) * side], [1.721, .293, .219], fine ? .061 : 0)
    t.box(reflector, [x, .963, (toe + .265) * side], [1.371, .123, .069])
    if (!fine) continue
    // Replaceable bolted scuff plates are flush to the impact face.
    for (const end of [-1, 1]) {
      const u = x + end * 1.183
      d.cheek(steel, [u, .938, (toe + .408) * side], [.213, .381, .144], .036)
      t.pipe(rim, [u, .947, (toe + .364) * side], [u, .947, (toe + .298) * side], .053, 6)
    }
  }
  if (!hanging) ribs(d, narrow)
  if (!fine) return
  for (const x of [-28, -20, -12, -4, 4, 12, 20, 28]) {
    if(!gap||outside(gap,x,.137)){
      d.cheek(tie, [x, .052, (wall + .053) * side], [.27, height + .81, .254], .051)
      t.box(steel, [x, .306, (wall + .176) * side], [.181, .742, .113])
    }
    if (!narrow) {
      t.box(boot, [x, .79, .935 * side], [.39, .203, .131])
      t.box(ash, [x, .789, 1.006 * side], [.296, .105, .051])
    }
  }
}

function ribs(d: Drawing, narrow: boolean) {
  const { run, side, t, p, fine, cold, dry } = d
  const z = narrow ? 4.38 : 9.93
  const y = narrow ? -4.395 : -6.228
  run(z - .075, y + .107, [z + .437, y + .107, steel],
    [z + .524, y + .02, p.frame], [z + .524, y - .363, cold ? p.rib : tie],
    [z - .091, y - .363, p.dark])
  for (const x of [-24, -8, 8, 24]) {
    // Transverse bracket connects the girder flange to the pipe tray.
    const rise = narrow ? 2.508 : 3.772
    t.beam(narrow ? patina : p.frame, [x, y, side * (z - .087)],
      [x, y + rise, side * (z - .087 + rise)], .529, .578, fine ? .083 : 0)
    if (fine) {
      t.box(tie, [x, y, side * (z + .145)], [.767, .951, .968], .099)
      t.box(p.rib, [x, y - .059, side * (z + .606)], [.604, .57, .131], .043)
      for (const k of [-1, 1])
        t.pipe(rim, [x + k * .186, y, side * (z + .643)],
          [x + k * .186, y, side * (z + .736)], .076, 6)
    }
  }
  if (!fine) return
  // Quarry spans carry two exposed return lines. The polar outer pipe
  // has one encapsulated chase with a raised welded lip.
  const h = y + .744
  const width = cold && !narrow ? .522 : .256
  for (const u of dry || narrow ? [0, .488] : [0]) {
    const a = z + .131 + u
    run(a, h, [a + width, h, p.flank], [a + width + .081, h - .081, rim],
      [a + width + .081, h - .294, p.frame], [a, h - .294, p.dark], [a, h, tie])
  }
  for (const x of [-28, -20, -12, -4, 4, 12, 20, 28])
    t.box(steel, [x, y + .473, side * (z + .38)], [.147, .734, 1.086])
}
