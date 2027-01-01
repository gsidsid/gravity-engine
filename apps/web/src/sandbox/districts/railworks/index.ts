import { reach } from '../../view/detail'
import { forms } from '../../view/forms'
import { coverage, stampCoverage } from '../coverage'
import { districtRows } from '../instances'
import { wallStreams } from '../distant'
// Static pier and receiver shells stay in the building catalogue. Articulated
// equipment uses metre-scale thin instances so a long-span crane never gains
// oversized wheels, crews or stencils. The district owns all mesh lifetimes.
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Shell, type V } from '../../vessel/geometry'
import { uploadShell } from '../../vessel/upload'
import { sides, type Region } from '../engineering'
import { markReturns } from '../materials/returns'
import type { Batch, Lot } from '../survey'
import { bridge, endTruck, haunch, saddle } from './bridge'
import { cabin } from './cab'
import { carrier } from './carrier'
import { boxHeight, cassette, head } from './load'
import { falls, spreader, trolley } from './rigging'
import { buffer, sleeper, track } from './rollers'
import { walk, stanchion, hanger, landing, ladder, climb } from './walkway'
import { aisle, stand, drain, socket, disconnect, conductor, elbows, cutoff } from './deck'
import { links, manifest, obstructions, transferRun, type Obstacle, type Bound } from './sites'
import { cabX, stations, chart, cycle, delivery, railHeight, type Rig } from './stroke'

type Drive = Rig & {
  origin: number
  sites: Bound[]
  onRail: boolean
  pose: ReturnType<typeof cycle>
  car: number
  distance: number
  across: number
  up: number
  along: number
}
type Part = {
  q: Drive
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  turn: number
}
type Offset = (p: Part) => void
type Gauge = (
  q: Drive,
  add: (x: number, y: number, z: number, sx?: number, sy?: number, sz?: number, turn?: number) => void,
) => void
type Tool = (g: Shell, region: Region, fine: boolean) => void
// Dimensions of the moving assemblies and the exposed ends of the tracks.
// The old drawing schedule uses distances on a 1080-line .8 rad lens at
// one-third sharpness. Express every secondary fitting on that same scale.
const nominal = 1080 / (12 * Math.tan(.4))
const girder = 12.8, carrierWidth = 2.76
const [fasteners, trackForm] = forms.rail.forms
const near = 2 * girder * nominal / fasteners.until,
  medium = 2 * girder * nominal / trackForm.until,
  far = girder * nominal
const scaleOfRail = () => reach(1) / nominal

function arrange(matrix: Float32Array, k: number, p: Part) {
  const { q, x, y, z, sx, sy, sz, turn } = p
  const c = turn ? Math.cos(q.lot.turn + turn) : q.c
  const s = turn ? Math.sin(q.lot.turn + turn) : q.s
  matrix[k] = c * sx
  matrix[k + 2] = -s * sx
  matrix[k + 5] = sy
  matrix[k + 8] = s * sz
  matrix[k + 10] = c * sz
  matrix[k + 12] = q.x + x * q.c + z * q.s
  matrix[k + 13] = q.y + y
  matrix[k + 14] = q.z - x * q.s + z * q.c
  matrix[k + 15] = 1
}

type Caster = (batch: Batch, mesh: Mesh, matrices: Float32Array) => void
export function railworks(
  root: TransformNode,
  material: ShaderMaterial,
  region: Region,
  cast?: Caster,
) {
  const yards: Drive[] = [],
    halls: Drive[] = []
  const jobs: { lot: Lot; alt: number; onRail: boolean }[] = []
  const access = new Map<number, Obstacle[]>()
  const groups: Array<(scale: number, advance: boolean) => void> = []
  let lastTime = NaN, lastScale = 0, lastX = 0, lastY = 0, lastZ = 0

  let paired = false
  function series(
    name: string,
    lots: Drive[],
    tool: Tool,
    fine: boolean,
    min: number,
    max: number,
    place: Gauge,
    move?: Offset,
    byPiece = false,
    staticShadow = false,
  ) {
    const items: Part[] = []
    const runs: { q: Drive; start: number; end: number; visible: boolean }[] = []
    for (const q of lots) {
      const start = items.length
      place(q, (x, y, z, sx = 1, sy = 1, sz = 1, turn = 0) =>
        items.push({ q, x, y, z, sx, sy, sz, turn }),
      )
      if (items.length > start) runs.push({ q, start, end: items.length, visible: false })
    }
    if (!items.length) return
    const g = new Shell(true)
    tool(g, region, fine)
    const mesh = uploadShell(
      g,
      'District • ' + name + (fine ? '' : ' • approach'),
      root,
      root.getScene(),
      material,
    )
    wallStreams(mesh)
    if (fine) markReturns(mesh)
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isPickable = false
    mesh.metadata = { skipRadiance: true }
    const mats = new Float32Array(items.length * 16)
    const stamps = new Float32Array(items.length * 4)
    const visible = new Uint32Array(items.length)
    // At a replacement boundary the two meshes share one screen mask.
    // The other thresholds are the last visible form of a detail.
    const joined = (paired && max === near) || max === 11 || max === 78
    const single = max === medium && paired ? carrierWidth * nominal : max
    const cut = (away: number, end: number, shared: boolean) => {
      const t = Math.min(1, Math.max(0, (end / Math.max(1e-5, away) - 1) * (shared ? 2 : 1)))
      return t * t * (3 - 2 * t)
    }
    const mask = (distance2: number, scale: number) => {
      const d = Math.sqrt(distance2) / scale
      return coverage(min ? cut(d, min, true) : 0, cut(d, single, joined))
    }
    if (cast && staticShadow) {
      // The distant proxy has just enough silhouette for the sun atlas.
      // Register all transforms before LOD compaction, never a moving part.
      const lots = items.map((p, i) => {
        arrange(mats, i * 16, p)
        return p.q.lot
      })
      cast({ family: 'yards', alt: 0, stage: 'fittings', lots }, mesh, mats)
    }
    mesh.thinInstanceSetBuffer('matrix', mats, 16, false)
    mesh.thinInstanceSetBuffer('stamp', stamps, 4, false)
    const publish = districtRows(mesh, mats, stamps)
    groups.push((scale, advance) => {
      let n = 0, poseFrom = move && advance ? 0 : Infinity, stampFrom = Infinity
      const range = single * scale
      // An installation owns a contiguous run of parts. On leaving
      // range, clear its masks once so later lots compact in order.
      for (const run of runs) {
        const { q, start, end } = run
        if (!(q.distance < range)) {
          if (run.visible) {
            visible.fill(0, start, end)
            poseFrom = Math.min(poseFrom, n)
            stampFrom = Math.min(stampFrom, n)
            run.visible = false
          }
          continue
        }
        // Part-specific fades still use their own position after motion.
        const common = byPiece ? 0 : mask(q.distance * q.distance, scale)
        const begin = n
        for (let i = start; i < end; i++) {
          const p = items[i]
          if (move) move(p)
          const active = byPiece
            ? mask((p.x - q.across) ** 2 + (p.y - q.up) ** 2 + (p.z - q.along) ** 2, scale)
            : common
          if (visible[i] !== active) {
            // A change in coverage alone need not move a stationary
            // fitting. Entering or leaving shifts all subsequent rows.
            if (!visible[i] || !active) poseFrom = Math.min(poseFrom, n)
            stampFrom = Math.min(stampFrom, n)
            visible[i] = active
          }
          if (!active) continue
          if (n >= poseFrom) arrange(mats, n * 16, p)
          if (n >= stampFrom) {
            stamps[4 * n] = stamps[4 * n + 1] = 0
            stampCoverage(stamps, n, active)
            stamps[4 * n + 2] = move
              ? p.q.lot.tint
              : (p.q.lot.tint + Math.abs(0.073 * p.x + 0.0421 * p.y + 0.0137 * p.z)) % 1
            stamps[4 * n + 3] = -21
          }
          n++
        }
        run.visible = n > begin
      }
      publish(n, poseFrom, stampFrom)
    })
  }

  function install() {
    lastTime = NaN
    for (const { lot, alt, onRail } of jobs) {
      const q = chart(lot, alt, region)
      const sites = obstructions(q, access.get(lot.tile) ?? [])
      const track = onRail ? transferRun(q, sites) : { origin: 0, length: 0 }
      if (
        onRail
          ? !q.usable || track.length < 16.38
          : q.width < 24 ||
            q.depth < 21 ||
            q.height < 14.5 ||
            q.depth * 0.023 + 1.07 + head + boxHeight > q.top - q.floor
      )
        continue
      const driver = {
        ...q,
        onRail,
        sites,
        ...track,
        pose: cycle(q, 0),
        car: 0,
        distance: Infinity,
        across: 0,
        up: 0,
        along: 0,
      }
      if (onRail) halls.push(driver)
      else yards.push(driver)
    }
    jobs.length = 0
    access.clear()
    const both = [...yards, ...halls]
    // Landing all wheel treads on the exact same profile also avoids
    // material seams where the runway joins its replacement segment.
    function rails(q: Drive, add: (x: number, y: number, z: number, l: number) => void) {
      if (q.onRail) add(q.origin, q.shuttleDeck + railHeight, q.rail, q.length)
      else for (const s of sides) add(0, q.top + railHeight, s * q.shoulder, q.width * 0.897)
    }
    series('Runway rail', both, track, true, 0, medium, rails)
    series(
      'Transfer kerb',
      halls,
      (g) => {
        // A cantilevered nose closes the slab edge under the fasteners.
        g.loft(
          [0x666963, 0.538, 21],
          [
            [-0.5, 0.151, 0.41, 0.043],
            [0.5, 0.151, 0.41, 0.043],
          ],
          [0, -0.151, 0.124],
        )
      },
      true,
      0,
      medium,
      (q, add) => add(q.origin, q.shuttleDeck, q.rail, q.length),
    )
    series(
      'Hydraulic stops',
      both,
      buffer,
      true,
      0,
      148,
      (q, add) =>
        rails(q, (x, y, z, l) => {
          for (const s of sides) add(x + (l * 0.5 - 0.436) * s, y, z, 1, 1, 1, s < 0 ? Math.PI : 0)
        }),
      undefined,
      true,
    )
    series(
      'Rail clips',
      both,
      sleeper,
      true,
      0,
      36,
      (q, add) =>
        rails(q, (x, y, z, l) => {
          const n = Math.min(320, Math.max(2, Math.floor((l - 1.21) / 1.428)))
          for (let j = 1; j < n; j++) add(x + l * (j / n - 0.5), y, z)
        }),
      undefined,
      true,
    )

    series(
      'Viaduct receivers',
      yards,
      socket,
      true,
      0,
      1274,
      (q, add) => {
        for (const link of links(q, q.sites)) {
          add(
            link.x,
            q.floor,
            link.z,
            link.width,
            link.height,
            link.depth,
            link.onEnd ? Math.PI * 0.5 : 0,
          )
        }
      },
      undefined,
      false,
      true,
    )
    series('Delivery points', yards, stand, true, 0, medium, (q, add) => {
      const { a, b, near, far } = stations(q)
      add(a, q.floor, near)
      add(b, q.floor, far)
    })
    series('Freight aisles', yards, aisle, true, 0, medium, (q, add) => {
      if (q.depth < 36) return
      const { near, far } = stations(q)
      add(0, q.floor, near, q.width * 0.84)
      add(0, q.floor, far, q.width * 0.84)
    })
    series('Lane ends', yards, cutoff, true, 0, 191, (q, add) => {
      if (q.depth < 36) return
      const { near, far } = stations(q)
      for (const s of sides)
        for (const z of [near, far]) {
          const x = s * (q.width * 0.42 - 1.047)
          if (!q.sites.some((b) => Math.abs(b.x - x) < b.u + 1.47 && Math.abs(b.z - z) < b.v + 3.687))
            add(x, q.floor, z, 1, 1, 1, s < 0 ? Math.PI : 0)
        }
    })
    series('Slot drains', yards, drain, true, 0, near, (q, add) => {
      if (q.depth < 36) return
      const n = Math.min(160, Math.floor((q.width * 0.723) / 3.314))
      for (let i = 0; i < n; i++) add((i + 0.5 - n * 0.5) * 3.314, q.floor, q.depth * 0.056 + 3.591)
    })
    const stored: Gauge = (q, add) => {
      for (const p of manifest(q, q.sites)) add(...p)
    }
    series('Bonded inventory', yards, cassette, false, 78, medium, stored, undefined, true, true)
    series(
      'Freight stacks',
      yards,
      (g, r) => cassette(g, r, false, true),
      true,
      11,
      78,
      stored,
      undefined,
      true,
    )
    series('Cassette locks', yards, cassette, true, 0, 11, stored, undefined, true)
    function cabinets(q: Drive, add: (x: number, y: number, z: number) => void) {
      for (const t of sides) {
        const x = 0.374 * q.width * t,
          z = -0.378 * q.depth + 1.341
        if (q.sites.some((b) => Math.abs(b.x - x) < b.u + 1 && Math.abs(b.z - z) < b.v + 1)) continue
        add(x, q.floor, z)
      }
    }
    series(
      'Isolators',
      yards,
      disconnect,
      true,
      0,
      near,
      (q, add) => cabinets(q, (x, y, z) => add(x, y, z, 1, 1, 1, Math.PI)),
      undefined,
      true,
    )
    series('Yard feeders', yards, conductor, true, 0, 275, (q, add) =>
      cabinets(q, (x, y, z) => add(x, y, z - 0.318, 1, q.top - y - 0.056 * q.height, 1, Math.PI)),
    )
    series('Feeder elbows', yards, elbows, true, 0, 275, (q, add) =>
      cabinets(q, (x, _, z) =>
        add(
          x,
          q.top - 0.056 * q.height,
          (z - 0.318 - q.shoulder) * 0.5,
          1,
          1,
          z - 0.318 + q.shoulder + 0.272,
        ),
      ),
    )
    // The visitor's side has one uninterrupted inspection route outside
    // the wheel envelope. Its access ladder starts on the crane plinth.
    const edge = (q: Drive) => q.shoulder + 0.0355 * q.depth + 0.724
    const level = (q: Drive) => q.top - 0.021 * q.height
    const long = yards.filter((q) => q.depth >= 34)
    series('Maintenance walk', long, walk, true, 0, 342, (q, add) =>
      add(0, level(q), edge(q), q.width * 0.903),
    )
    series('Walkway stays', long, hanger, true, 0, 204, (q, add) => {
      const n = Math.min(96, Math.ceil((q.width * 0.899) / 5.784)),
        z = edge(q)
      for (let i = 0; i <= n; i++) {
        const x = q.width * 0.899 * (i / n - 0.5)
        add(x, level(q), (q.shoulder + z) * 0.5, 1, 1, z - q.shoulder + 0.67)
      }
    })
    series('Handrail posts', long, stanchion, true, 0, 139, (q, add) => {
      const n = Math.min(192, Math.ceil((q.width * 0.899) / 2.457))
      for (let i = 0; i <= n; i++) add(q.width * 0.899 * (i / n - 0.5), level(q), edge(q))
    })
    series('Service lights', long, landing, true, 0, 219, (q, add) => {
      for (const t of sides) add(t * 0.252 * q.width, level(q), edge(q))
    })
    series(
      'Caged ladder',
      long,
      ladder,
      true,
      0,
      71,
      (q, add) => {
        if (q.depth < 49) return
        const z = edge(q) + 0.658
        for (const u of [-0.214, 0.214, 0.134, -0.134]) {
          const x = q.width * u
          if (q.sites.some((b) => Math.abs(b.x - x) < b.u + 0.88 && Math.abs(b.z - z) < b.v + 1.07))
            continue
          const h = level(q) + 1.096 - q.floor
          const n = Math.round(h / climb),
            step = h / n
          if (n > 72) return
          for (let j = 0; j < n; j++) add(x, q.floor + j * step, z, 1, step / climb)
          break
        }
      },
      undefined,
      true,
    )
    const onBridge = (p: Part) => {
      p.x = p.q.pose.x
    }
    const onHoist = (p: Part) => {
      p.x = p.q.pose.x
      p.z = p.q.pose.z
    }
    paired = true
    for (const fine of [false, true]) {
      const min = fine ? 0 : near,
        max = fine ? near : far
      series(
        'Rail carrier',
        halls,
        carrier,
        fine,
        min,
        Math.min(medium, max),
        (q, add) => add(0, q.shuttleDeck + railHeight, q.rail),
        (p) => {
          p.x = p.q.car + p.q.origin
        },
        true,
      )
      series(
        'Bridge girders',
        yards,
        bridge,
        fine,
        min,
        max,
        (q, add) => add(0, q.top + railHeight, 0, 1, 1, 2 * q.shoulder),
        onBridge,
      )
      series(
        'Bridge haunches',
        yards,
        haunch,
        fine,
        min,
        max,
        (q, add) => add(0, q.top + railHeight + 0.713, 0, 1, 0.47 + 0.024 * q.depth, 2 * q.shoulder),
        onBridge,
      )
      series(
        'End trucks',
        yards,
        endTruck,
        fine,
        min,
        max,
        (q, add) => {
          for (const s of sides)
            add(0, q.top + railHeight, q.shoulder * s, 1, 1, 1, s > 0 ? Math.PI : 0)
        },
        onBridge,
        true,
      )
      series(
        'Operator cradle',
        yards,
        cabin,
        fine,
        min,
        max,
        (q, add) => add(0, q.top + railHeight, q.cabZ),
        (p) => {
          p.x = p.q.pose.x + cabX
        },
        true,
      )
      series(
        'Winding gear',
        yards,
        trolley,
        fine,
        min,
        max,
        (q, add) => add(0, q.top + railHeight, 0),
        onHoist,
        true,
      )
      series(
        'Hoist falls',
        yards,
        (g, _, detail) => falls(g, detail),
        fine,
        min,
        max,
        (_, add) => add(0, 0, 0),
        (p) => {
          onHoist(p)
          p.y = p.q.pose.y
          p.sy = p.q.top + railHeight + 1.582 - p.y
        },
      )
      series(
        'Spreader',
        yards,
        spreader,
        fine,
        min,
        max,
        (_, add) => add(0, 0, 0),
        (p) => {
          onHoist(p)
          p.y = p.q.pose.y
        },
        true,
      )
      series(
        'Lifted unit',
        yards,
        cassette,
        fine,
        min,
        max,
        (_, add) => add(0, 0, 0),
        (p) => {
          onHoist(p)
          p.y = p.q.pose.y - head - boxHeight
        },
        true,
      )
    }
    paired = false
    series(
      'Access brackets',
      yards,
      saddle,
      true,
      0,
      near,
      (q, add) => {
        const count = Math.min(128, Math.ceil((2 * q.shoulder) / 3.11))
        const step = (2 * q.shoulder) / count
        for (let i = 0; i < count; i++) add(0, q.top + railHeight, -q.shoulder + i * step, 1, 1, step)
      },
      onBridge,
    )
  }

  return {
    collect(batch: Batch) {
      const apron = batch.family === 'apron' && batch.alt > 0
      if (apron || (batch.family === 'equipment' && batch.stage === 'fittings')) {
        for (const lot of batch.lots) {
          if (!apron && lot.block[4] < 2.3) continue
          const id = lot.tile
          if (!access.has(id)) access.set(id, [])
          access.get(id)!.push({ lot, bridge: apron && batch.alt === 1 })
        }
      }
      if (batch.family !== 'cargo' && batch.family !== 'yards') return false
      if (batch.stage === 'mass')
        for (const lot of batch.lots)
          if (lot.embedded) jobs.push({ lot, alt: batch.alt, onRail: batch.family === 'cargo' })
      if (batch.stage !== 'motion') return false
      batch.lots = batch.lots.filter((l) => !l.embedded)
      return !batch.lots.length
    },
    install,
    update(time: number, eye: V) {
      const scale = scaleOfRail(), advance = time !== lastTime
      if (!advance && scale === lastScale && eye[0] === lastX && eye[1] === lastY && eye[2] === lastZ) return
      lastTime = time
      lastScale = scale
      lastX = eye[0]
      lastY = eye[1]
      lastZ = eye[2]
      for (const q of yards) {
        const u = eye[0] - q.x,
          v = eye[2] - q.z
        q.across = q.c * u - q.s * v
        q.along = q.s * u + q.c * v
        q.up = eye[1] - q.y
        const x = Math.max(0, Math.abs(q.across) - q.width * 0.5)
        const z = Math.max(0, Math.abs(q.along) - q.depth * 0.5)
        const y = Math.max(0, Math.abs(eye[1] - q.y - q.height * 0.5) - q.height * 0.5)
        q.distance = Math.sqrt(x * x + y * y + z * z)
        if (q.distance < far * scale) q.pose = cycle(q, time)
      }
      for (const q of halls) {
        const u = eye[0] - q.x,
          v = eye[2] - q.z
        q.across = q.c * u - q.s * v
        q.along = q.s * u + q.c * v
        q.up = eye[1] - q.y
        const x = Math.max(0, Math.abs(q.across - q.origin) - q.length * 0.5)
        const z = q.along - q.rail,
          y = eye[1] - q.y - q.shuttleDeck
        q.distance = Math.sqrt(x * x + y * y + z * z)
        if (q.distance < Math.max(medium, carrierWidth * nominal) * scale) q.car = delivery(q, time)
      }
      for (const refresh of groups) refresh(scale, advance)
    },
  }
}
