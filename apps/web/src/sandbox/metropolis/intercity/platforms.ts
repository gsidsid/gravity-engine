import { portTheme } from '../../berths/reserve'
import { specify } from '../../citykit/letterpress/measure'
import { portPaint } from '../../port/sheets'
import { bakeWorks, worksMesh } from '../../port/upload'
import { inAdvance, patient } from '../../view/slices'
import { shellBaked } from '../../vessel/upload'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { webOf } from '../../light/web'
import { Fronts } from '../../port/fronts'
import { Works } from '../../port/kit'
import { Yard, type Pose } from '../../port/fabrication'
import { concourse, stationAccess } from '../concourse/index'
import type { RegionTransit } from './region'
import type { Eye, Facilities } from './index'

// Every placement belongs to the station that ordered it. Keep all
// occurrences of a manufactured part in one draw, even on separate lines.
// Switching a station's architecture must update the whole building in
// concert, rather than replacing its beams one by one across a radius.
class Terminals extends Yard {
  site = 0
  readonly assignment = new Map<Pose, number>()
  override order(name: string, make: (work: Works) => void, ...poses: Pose[]) {
    for (const pose of poses) this.assignment.set(pose, this.site)
    super.order(name, make, ...poses)
  }
}

function transform(poses: Pose[]) {
  const all = new Float32Array(16 * poses.length)
  for (let i = 0; i < poses.length; i++) {
    const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] = poses[i]
    const k = i * 16,
      a = (turn * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a)
    all[k] = c * sx
    all[k + 2] = -s * sx
    all[k + 5] = sy
    all[k + 8] = s * sz
    all[k + 10] = c * sz
    all[k + 12] = x
    all[k + 13] = y
    all[k + 14] = z
    all[k + 15] = 1
  }
  return all
}

function lamps(work: Works, g: Works, m: Float32Array) {
  for (let i = 0; i < m.length; i += 16)
    for (const {
      at: [x, y, z],
      color,
      size,
      mode,
    } of g.lamps) {
      work.lamp(
        [
          m[i + 12] + x * m[i] + z * m[i + 8],
          m[i + 13] + m[i + 5] * y,
          m[i + 14] + x * m[i + 2] + z * m[i + 10],
        ],
        color,
        size,
        mode,
      )
    }
}

function instances(mesh: Mesh, all: Float32Array) {
  const buf = all.slice()
  mesh.thinInstanceSetBuffer('matrix', buf, 16, false)
  mesh.thinInstanceRefreshBoundingInfo()
  let n = 0
  return {
    append(k: number) {
      for (let j = 0; j < 16; j++) buf[n++] = all[k + j]
    },
    commit() {
      mesh.isVisible = n > 0
      mesh.thinInstanceCount = n / 16
      if (n) mesh.thinInstanceBufferUpdated('matrix')
      n = 0
    },
  }
}

export function* platforms(root: TransformNode, region: RegionTransit, facilities: Facilities, theme = 'alpine') {
  const { stations, access } = region
  const scene = root.getScene(),
    web = webOf(scene)
  const light = new Works()
  const fronts = new Fronts()
  const draws: ((eye: Eye) => void)[] = []
  const active = new Uint8Array(stations.length)
  for (const level of ['far', 'near'] as const) {
    const yard = specify(new Terminals(new Works()), portTheme(theme))
    for (const [j, site] of stations.entries()) {
      yard.site = j
      concourse(yard, [site], level)
      const courts = access.courts.filter((c) => c.site === site)
      if (courts.length)
        stationAccess(
          yard,
          { ...access, courts, paths: courts.map((c) => c.path).filter((path) => path.length) },
          level,
        )
      yield
    }
    // Station and trim share a placement buffer. Bake both before
    // publication and overlap the next few orders with this upload.
    // The far and near yards still install in their original order.
    const parts = yard.parts()
    const next = inAdvance(() => {
      const step = parts.next()
      if (step.done) return
      const part = step.value
      let close: Works | undefined
      if (part.detail) part.detail.create(close = new Works())
      if (patient()) {
        bakeWorks(part.g)
        if (close) bakeWorks(close)
      }
      return { ...part, close }
    }, ({g, close}) => shellBaked(g.g) && (!close || shellBaked(close.g)), 3, 8)
    for (let part = yield* next(); part; part = yield* next()) {
      const { name, g, poses, detail, close } = part
      const ids = poses.map((p) => yard.assignment.get(p)!)
      const all = transform(poses)
      yield
      const mesh = yield* worksMesh(g, facilities.material, root, name)
      // The distant station remains the permanent ray representation;
      // changing the camera does not alter the occupancy of the world.
      if (level === 'far') web?.fix(mesh, all, portPaint(mesh))
      else {
        lamps(light, g, all)
        fronts.collect(g.faces, all)
      }
      const normal = instances(mesh, all)
      let fine: ReturnType<typeof instances> | undefined
      if (close) {
        const hero = yield* worksMesh(close, facilities.material, root, name + ' • detail')
        fine = instances(hero, all)
      }
      const radius = (detail?.radius ?? 0) ** 2
      const target = level === 'far' ? 0 : 1
      draws.push((eye) => {
        for (let j = 0; j < ids.length; j++) {
          if (active[ids[j]] !== target) continue
          const i = j * 16
          if (
            fine &&
            (all[i + 12] - eye.x) ** 2 + (all[i + 13] - eye.y) ** 2 + (all[i + 14] - eye.z) ** 2 <
              radius
          )
            fine.append(i)
          else normal.append(i)
        }
        fine?.commit()
        normal.commit()
      })
      yield
    }
  }
  const dress = fronts.build(root, facilities.material)
  let x = Infinity,
    y = Infinity,
    z = Infinity
  return {
    light,
    update(eye: Eye) {
      dress?.()
      if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 >= 36) {
        x = eye.x
        y = eye.y
        z = eye.z
        for (let i = 0; i < stations.length; i++) {
          const s = stations[i],
            r = active[i] === 1 ? 655 : 600
          active[i] = (s.x - x) ** 2 + (s.base + 24 - y) ** 2 + (s.z - z) ** 2 < r * r ? 1 : 0
        }
        for (const draw of draws) draw(eye)
      }
    },
  }
}
