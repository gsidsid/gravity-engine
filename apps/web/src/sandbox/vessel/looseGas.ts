import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Lamp } from '../light/lamps.ts'
import { pipelineOf } from '../light/pipelineRegistry.ts'
import { airflowOf } from '../particles/airflow.ts'
import { createExhaust } from '../particles/exhaust.ts'
import { mainEngine, attitudeJet } from '../particles/nozzle.ts'
import { totalArea } from '../optics/nozzles.ts'
import { kestrel } from '../simulation/installation.ts'
import type { Outlet } from '../simulation/debris.ts'
import type { Triple } from '../simulation/schema.ts'
import { drives, exitPoint, layout } from '../thrusters/layout.ts'
import { landingGeometry, liftBalance } from '../undercarriage/layout.ts'
import { outflow } from '../undercarriage/exhaust.ts'
import { driveLevels } from './reveal.ts'
import type { DebrisView } from './debris.ts'

const valves = layout()
const main = drives.map(([at, radius]) => ({ at, direction: [-1,0,0] as Triple, radius: radius*.92 }))
const controls = valves.map(p => ({ at: exitPoint(p), direction: p.direction, radius: .19 }))
const mounts = [
  ...drives.map(([at, radius], i) => ({ at, radius, i, kind:'main' as const })),
  ...landingGeometry.motors.map((at, i) => ({ at, radius:.61, i, kind:'lift' as const })),
  ...controls.map(({at, radius}, i) => ({ at, radius, i, kind:'jets' as const })),
]

/** RCS reactions can be measured at the mounting flange or at the
 * aperture. Both are on the same thrust line, less than 40 cm apart. */
function mountOf(o: Outlet) {
  const [x,y,z] = o.at_m
  let best: typeof mounts[number] | undefined, nearest = .42**2
  for (const m of mounts) {
    const d = (m.at[0]-x)**2 + (m.at[1]-y)**2 + (m.at[2]-z)**2
    if (d < nearest) { best = m; nearest = d }
  }
  return best
}

/** Each separated bank keeps its own fuel, plume and local light.
 * Allocate at most one volume mesh per family, only when firing. */
export function looseGas(scene: Scene, node: TransformNode) {
  const lamps = pipelineOf(scene)?.lamps
  const sources: Lamp[] = []
  const levels = { main: [0,0,0], lift:[0,0,0,0], jets: new Array<number>(valves.length).fill(0) }
  const vanes: [number,number] = [0,0]
  const axis = new Vector3()
  let drive: ReturnType<typeof createExhaust> | undefined
  let reaction: ReturnType<typeof createExhaust> | undefined
  let ventral: ReturnType<typeof outflow> | undefined
  driveLevels.set(node, levels.main)
  function update(view: DebrisView, outlets: readonly Outlet[]) {
    levels.main.fill(0)
    levels.lift.fill(0)
    levels.jets.fill(0)
    const matrix = node.computeWorldMatrix(true)
    let count = 0
    for (const o of outlets) {
      if (!(o.fuel_kg>0)) continue
      const m = mountOf(o)
      if (!m) continue
      const [x,y,z] = o.force_n
      const force = Math.hypot(x,y,z)
      if (!(force>0)) continue
      const bell = m.kind==='main', lift = m.kind==='lift'
      const share = bell ? m.radius**2/totalArea : .25
      const rated = bell ? share*view.engines.mainN : lift ? share*view.engines.liftN
        : Math.hypot(...kestrel.attitude[m.i].force_n)
      const value = levels[m.kind][m.i] = Math.min(1,force/rated)
      if (lift && y) {
        vanes[0] = x/y
        vanes[1] = z/y
      }
      if (!lamps || value<=.001) continue
      const light = sources[count++] ??= {
        from:new Vector3(), to:new Vector3(), color:[0,0,0], radius:m.radius, reach:0,
      }
      Vector3.TransformCoordinatesFromFloatsToRef(m.at[0],m.at[1],m.at[2],matrix,light.from)
      Vector3.TransformNormalFromFloatsToRef(-x,-y,-z,matrix,axis)
      axis.normalize()
      const reach = bell ? 1.9+12*value : lift ? .6+5.2*Math.sqrt(value) : .23+1.57*Math.sqrt(value)
      light.from.addToRef(axis.scaleInPlace(reach),light.to)
      const energy = value*(bell ? 105*share : lift ? 51 : 8.2)
      light.color[0] = energy*(bell ? .39 : lift ? .31 : .57)
      light.color[1] = energy*(bell ? .53 : lift ? .59 : .78)
      light.color[2] = energy
      light.radius = m.radius*(.72+.46*value)
      light.reach = bell ? 22 : lift ? 15 : 6.7
      lamps.add(light)
    }
    for (let i=count; i<sources.length; i++) lamps?.delete(sources[i])
    const time = view.time_s
    const air = airflowOf(scene)
    const peak = Math.max(...levels.main)
    if (peak>.001) drive ??= createExhaust(scene,node,'Kestrel • released drives',mainEngine,main)
    drive?.update(time,peak,air,levels.main)
    const pulse = Math.max(...levels.jets)
    if (pulse>.001) reaction ??= createExhaust(scene,node,'Kestrel • released jets',attitudeJet,controls,{ recess:.2,small:true })
    reaction?.update(time,[0,0,0],air,levels.jets)
    const collective = levels.lift.reduce((a,b)=>a+b,0)/4
    if (collective>.001) ventral ??= outflow(scene,node)
    ventral?.update(time,false,collective,Infinity,vanes,liftBalance(levels.lift))
  }
  function dispose() {
    for (const light of sources) lamps?.delete(light)
    drive?.dispose()
    reaction?.dispose()
    ventral?.dispose()
    driveLevels.delete(node)
  }
  return { update, dispose }
}
