import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { RADIUS } from '../simulation/body'
import type { SitePlan } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { outline, passengerOutline } from '../view/outline'
import { cityCells, cityOutline, type CityBounds, type CityCell } from '../view/cityOutline'
import { revealWeight } from '../view/handover'
import { wait, type Slices } from '../view/slices'
import type { neighborOf } from '../view/neighbor'
import { portHalfExtents } from '../land/field'
import { fall } from '../land/curve'
import { pipelineOf } from '../light/pipeline'
import { heatedFloorKind, surfaceOutputs } from '../light/glsl'
import type { Block } from './skyline'

// The terminal sinks as one rigid body, like the finished port. The surrounding
// districts instead follow the curvature of the ground under each vertex.
const vertexSource = `
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 viewProjection;
uniform float curve,restore;
varying vec3 face,local;
varying vec4 shade;
#include<instancesDeclaration>
void main(){
  #include<instancesVertex>
  mat3 f=mat3(finalWorld);
  vec3 p=finalWorld[3].xyz+f*position;
  p.y+=restore-dot(p.xz,p.xz)*curve;
  gl_Position=viewProjection*vec4(p,1.);
  vec3 n=mat3(cross(f[1],f[2]),cross(f[2],f[0]),cross(f[0],f[1]))*normal;
  face=n*inversesqrt(max(1.e-12,dot(n,n)));
  local=f*position;
  shade=color;
}`

// The same albedo convention, sky, haze and snow pass as the finished
// district. Fade only between the two terminal silhouettes, using complementary
// coverage so the terrain never shows between two occupied surfaces.
const fragmentSource = `
precision highp float;
varying vec3 face,local;
varying vec4 shade;
uniform float lower,upper;
${surfaceOutputs}
void main(){
  vec3 n=face*inversesqrt(max(1.e-8,dot(face,face)));
  vec2 floorAt=vec2(abs(n.x)>abs(n.z)?local.z:local.x,local.y)*vec2(.2,.175);
  float edge=max(fwidth(floorAt.x),fwidth(floorAt.y));
  vec2 pane=1.-smoothstep(vec2(.265,.135),vec2(.38,.23),abs(fract(floorAt)-.5));
  float window=pane.x*pane.y*(1.-smoothstep(.1,.45,edge))*(1.-smoothstep(.36,.68,abs(n.y)));
  float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  if(threshold<lower||threshold>=upper)discard;
  vec3 paint=max(pow(max(shade.rgb,vec3(0.)),vec3(2.2))*.78,vec3(.02));
  paint=mix(paint,vec3(.033,.051,.062),.82*window);
  lumenSurface(n,paint,.57-.35*window,.11,1.,.92,shade.a<.5?${heatedFloorKind}.:1.,0.);
  gl_FragColor=vec4(0.);
}`

function finish(scene: Scene, lit: boolean, curved = false) {
  const name = 'Port • skyline'
  if (!lit) {
    const paint = new StandardMaterial(name, scene)
    paint.specularColor.setAll(0.04)
    return paint
  }
  const paint = new ShaderMaterial(
    name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color'],
      uniforms: ['world', 'viewProjection', 'lower', 'upper', 'curve', 'restore'],
    },
  )
  surfaceMaterial(paint, 'cutout')
  return paint
    .setFloat('lower', 0)
    .setFloat('upper', 1)
    .setFloat('curve', curved ? 0.5 / RADIUS : 0)
    .setFloat('restore', 0)
}

function upload(
  { position, normal, color, index, matrix, bounds }: Block & { bounds?: CityBounds },
  parent: TransformNode,
  paint: ReturnType<typeof finish>,
) {
  if (!index.length || !matrix.length) return
  const mesh = new Mesh('Port • skyline block', parent.getScene())
  mesh.parent = parent
  mesh.material = paint
  mesh.isPickable = false
  mesh.metadata = { skipRadiance: true }
  mesh.setVerticesData('position', position)
  mesh.setVerticesData('normal', normal)
  mesh.setVerticesData('color', color)
  mesh.setIndices(index)
  if (bounds) {
    // The placement survey already bounds every roof on the parcel.
    // Avoid Babylon expanding eight corners per instance at each rebase.
    const { west, east, north, south, low, high } = bounds
    const x = (west+east)/2, z = (north+south)/2, r = Math.hypot(x-west, z-north)
    const min = new Vector3(west,low,north), max = new Vector3(east,high,south)
    const info = new BoundingInfo(min, max)
    mesh.doNotSyncBoundingInfo = true
    mesh.setBoundingInfo(info)
    mesh.onAfterWorldMatrixUpdateObservable.add(() => {
      const world = mesh.getWorldMatrix(), m = world.m
      const d = Math.hypot(x*m[0]+z*m[8]+m[12], x*m[2]+z*m[10]+m[14])
      min.y = low - fall(d+r) - 1
      max.y = high - fall(Math.max(0,d-r)) + 1
      info.reConstruct(min, max, world)
    })
  }
  mesh.thinInstanceSetBuffer('matrix', matrix, 16, true)
  return mesh
}

/** Temporary on a local arrival, permanent on a neighbouring chart. Draw
 * the same surveyed addresses in both cases. Keep a shoulder ahead of the
 * frustum so travel and a turn do not expose a sector boundary. */
function districtsAt(root: TransformNode, world: WorldKey, plan: SitePlan) {
  const scene = root.getScene(), city = plan.capital!, level = plan.base
  const paint = finish(scene, true, true) as ShaderMaterial
  const index = cityCells(city)
  type Area = { cell: CityCell, priority: number, rows?: Mesh[], last: number }
  let areas: Area[] | undefined, work: ReturnType<typeof cityOutline> | undefined
  let current: Area | undefined, planes: ReturnType<typeof Frustum.GetPlanes> | undefined
  let elapsed = 0, frame = 0, ready = false, nextSelection = 0
  const queue: Area[] = []
  const live = new Set<Area>()
  // One shader and no per-cell material clones. Only newly installed
  // blocks need a short screen-door entrance. Each deck and its roofs
  // share exactly the same phase, including the later handoff to streets.
  paint.onBindObservable.add(mesh => {
    ready = true
    const t = Math.min(1, (elapsed - (mesh?.metadata?.appeared ?? elapsed)) / .42)
    paint.getEffect()?.setFloat('upper', t*t*(3-2*t))
  })
  function select(all: Area[]) {
    const camera = scene.activeCamera
    if (camera) {
      camera.getViewMatrix()
      camera.getProjectionMatrix()
      const clip = camera.getTransformationMatrix(), half = scene.getEngine().isNDCHalfZRange
      if (!planes) planes = Frustum.GetPlanes(clip, half)
      else Frustum.GetPlanesToRef(clip, planes, half)
    }
    const m = root.computeWorldMatrix(true).m
    const eye = camera?.globalPosition
    queue.length = 0
    for (const area of all) {
      const { x, y, z, radius } = area.cell
      const a = x*m[0]+z*m[8]+m[12], c = x*m[2]+z*m[10]+m[14]
      const d = (a-(eye?.x ?? 0))**2+(c-(eye?.z ?? 0))**2
      // Local ground ends by 48 km. Include the full cell and an
      // approach margin before the planetary texture relinquishes it.
      if (d > ((camera ? 50500 : 8000)+radius)**2) continue
      const b = y-level+m[13]-(a*a+c*c)*(.5/RADIUS)
      let margin = Infinity
      if (planes) for (const plane of planes) {
        const n = plane.normal
        margin = Math.min(margin, n.x*a+n.y*b+n.z*c+plane.d)
      }
      if (margin < -radius-2200 && d > 8000**2) continue
      area.last = frame
      if (area.rows || area === current) continue
      area.priority = d + (margin < -radius-150 ? 4e9 : 0)
      queue.push(area)
    }
    queue.sort((a,b) => b.priority-a.priority)
    for (const area of live) {
      if (frame-area.last < 12) continue
      for (const mesh of area.rows!) mesh.dispose()
      area.rows = undefined
      live.delete(area)
    }
  }
  const after = scene.onAfterRenderObservable.add(() => {
    frame++
    const until = performance.now()+1
    if (!areas) {
      do {
        const step = index.next()
        if (step.done) {
          areas = step.value.map(cell => ({ cell, priority: 0, last: frame }))
          break
        }
      } while (performance.now() < until)
      if (!areas) return
    }
    if (!root.isEnabled()) return
    if (ready) elapsed += Math.min(.05, scene.getEngine().getDeltaTime()/1000)
    if (frame >= nextSelection) {
      select(areas)
      nextSelection = frame+4
    }
    while (performance.now() < until) {
      if (!current) {
        current = queue.pop()
        if (!current) return
        work = cityOutline(city, level, world.theme, current.cell.wards)
        current.rows = []
      }
      const step = work!.next()
      if (step.done) {
        for (const mesh of current.rows!) {
          mesh.metadata.appeared = elapsed
          mesh.setEnabled(true)
        }
        live.add(current)
        current = undefined
        work = undefined
      } else if (step.value) {
        const mesh = upload(step.value, root, paint)
        if (mesh) {
          mesh.setEnabled(false)
          current.rows!.push(mesh)
          if (!ready) mesh.isReady(true)
        }
      }
    }
  })
  return {
    paint,
    dispose() {
      scene.onAfterRenderObservable.remove(after)
      paint.dispose()
    },
  }
}

// The incoming land and the one it replaces can overlap for seconds.
// Keep the address buffers on a separate node. Moving to the new chart
// must not rebuild, duplicate, fade, or dispose the city under the pilot.
type Visitor = { roots: Set<TransformNode>, dispose(): void }
const visitors = new WeakMap<Scene, Map<string, Visitor>>()
function nearbyDistricts(root: TransformNode, world: WorldKey, plan: SitePlan) {
  const scene = root.getScene()
  if (!visitors.has(scene)) visitors.set(scene, new Map())
  const ports = visitors.get(scene)!
  const key = JSON.stringify([world.theme, world.seed, world.globe, world.place])
  let held = ports.get(key)
  if (!held) {
    const roots = new Set<TransformNode>()
    const anchor = new TransformNode('Port • neighboring districts', scene)
    const districts = districtsAt(anchor, world, plan)
    const follow = scene.onBeforeRenderObservable.add(() => {
      for (const visitor of roots) {
        if (!visitor.isEnabled()) continue
        // Ground is translated to centre the ship. Unlike the terminal,
        // every roof bends with the land, so remove the rigid sink.
        const m = visitor.computeWorldMatrix(true).m, p = anchor.position
        const y = m[13]+(plan.base-visitor.position.y)
        if (p.x !== m[12] || p.y !== y || p.z !== m[14]) p.set(m[12],y,m[14])
        if (!anchor.rotation.equals(visitor.rotation)) anchor.rotation.copyFrom(visitor.rotation)
        anchor.setEnabled(true)
        return
      }
      anchor.setEnabled(false)
    })
    ports.set(key, held = {
      roots,
      dispose() {
        scene.onBeforeRenderObservable.remove(follow)
        districts.dispose()
        anchor.dispose()
        ports.delete(key)
      },
    })
  }
  held.roots.add(root)
  root.onDisposeObservable.addOnce(() => {
    held.roots.delete(root)
    if (!held.roots.size) held.dispose()
  })
}

function passengerSite(parent: TransformNode, plan: SitePlan) {
  const site = plan.capital?.gate
  if (!site) return
  const [x, z, y, , c, s] = site
  const gate = new TransformNode('Port • upper terminal', parent.getScene())
  gate.parent = parent
  gate.position.set(x, y - plan.base, z)
  gate.rotation.y = Math.atan2(s, c)
  return gate
}

/** The land of an adjacent chart already has the footprint of this settlement.
 * Attach the outline to that land so both arrive and leave together. Do not
 * start another full port planner or register a second arrival surface. */
export function nearbyPort(
  ground: TransformNode,
  site: NonNullable<ReturnType<typeof neighborOf>>,
  plan: SitePlan,
) {
  const scene = ground.getScene()
  const root = new TransformNode('Port • neighboring skyline', scene)
  root.parent = ground
  root.position.set(site.x, plan.base, site.z)
  root.rotation.y = -Math.atan2(site.sin, site.cos)
  const lit = !!pipelineOf(scene)
  const main = finish(scene, lit),
    district = finish(scene, lit, true)
  const blocks = outline(plan, site.world.theme)
  for (const block of blocks.terminal) upload(block, root, main)
  for (const block of blocks.arrivals) upload(block, root, main)
  for (const block of blocks.districts) upload(block, root, district)
  const upper = passengerSite(root, plan)
  if (upper) upload(passengerOutline(plan.capital!.gate!, site.world.theme), upper, district)
  if (lit && plan.capital?.wards?.length) nearbyDistricts(root, site.world, plan)
  const radius = Math.hypot(...portHalfExtents(site.world.theme))
  const follow = scene.onBeforeRenderObservable.add(() => {
    const away = Math.hypot(ground.position.x + site.x, ground.position.z + site.z) - radius
    const drop = fall(Math.max(0, away))
    root.position.y = plan.base - drop
    if (district instanceof ShaderMaterial) district.setFloat('restore', drop)
  })
  root.onDisposeObservable.addOnce(() => {
    scene.onBeforeRenderObservable.remove(follow)
    main.dispose()
    district.dispose()
  })
  return root
}

/** The first meshes need only the settlement survey. Upload the worker's
 * authored terminal in short turns while that live, lit outline remains. */
export function distantPort(scene: Scene, world: WorldKey) {
  const root = new TransformNode('Port • skyline', scene)
  // The main field and the upper terminal have different handoff times.
  // Keep the latter until the city builder can draw its passenger gates.
  const field = new TransformNode('Port • field preview', scene)
  field.parent = root
  const core = new TransformNode('Port • terminal preview', scene)
  core.parent = field
  core.setEnabled(false)
  const lit = !!pipelineOf(scene)
  const shown = finish(scene, lit),
    detail = finish(scene, lit)
  let terminalPaint: ReturnType<typeof finish> | undefined
  let district: ReturnType<typeof finish> | undefined, extra: ReturnType<typeof finish> | undefined
  let upper: TransformNode | undefined, gate: Block | undefined
  let proxy: Mesh | undefined, authored: Mesh | undefined
  let fieldDone = false
  const entry = { share: 0 }
  const last = revealWeight(.62)
  let city: ReturnType<typeof districtsAt> | undefined, districtRoot: TransformNode | undefined
  function acceptGate() {
    if (!upper || !gate || !terminalPaint) return
    authored = upload(gate, upper, terminalPaint)
    gate = undefined
    if (proxy) authored?.setEnabled(false)
  }
  let gone = false,
    stands = false,
    replaced = false,
    surveyed = false,
    base = 0
  let pending: Block[] | undefined,
    next = 0,
    fade = 0,
    uploaded = 0
  const rough: Mesh[] = [],
    waiting: Mesh[] = []
  const follow = scene.onBeforeRenderObservable.add(() => {
    if (districtRoot) districtRoot.position.y = base-root.position.y
    if (district instanceof ShaderMaterial) district.setFloat('restore', base - root.position.y)
    if (terminalPaint instanceof ShaderMaterial) terminalPaint.setFloat('restore', base - root.position.y)
    if (proxy && authored?.isReady(true)) {
      authored.setEnabled(true)
      proxy.dispose()
      proxy = undefined
    }
  })
  const after = scene.onAfterRenderObservable.add(() => {
    if (gone || !pending) return
    const until = performance.now() + 1.25
    // Cap the number as well as the wall time, even when a driver only queues
    // the uploads. Never replace a complete silhouette with a partial one.
    for (let count = 0; next < pending.length && count < 16; count++) {
      const mesh = upload(pending[next++], core, detail)
      if (mesh) {
        waiting.push(mesh)
        uploaded++
      }
      if (performance.now() >= until) return
    }
    if (next < pending.length) return
    while (waiting.length) {
      if (!waiting[waiting.length - 1].isReady(true)) return
      waiting.pop()
      if (performance.now() >= until) return
    }
    if (!uploaded) {
      pending = undefined
      return
    }
    if (rough.length && shown instanceof ShaderMaterial && detail instanceof ShaderMaterial) {
      fade = Math.min(1, fade + Math.min(50, Math.max(1, scene.getEngine().getDeltaTime())) / 260)
      shown.setFloat('lower', fade)
      detail.setFloat('upper', fade)
    } else fade = 1
    core.setEnabled(true)
    stands = true
    if (fade < 1) return
    for (const mesh of rough) mesh.dispose()
    rough.length = 0
    replaced = true
    pending = undefined
    scene.onAfterRenderObservable.remove(after)
  })
  let stop: ReturnType<typeof setTimeout> | undefined
  let worker: Worker | undefined
  try {
    const job = (worker = new Worker(new URL('./skyline.worker.ts', import.meta.url), {
      type: 'module',
    }))
    job.onmessage = ({ data }: MessageEvent<Block[] | { gate: Block }>) => {
      if (gone || fieldDone) return
      if (!Array.isArray(data)) {
        gate = data.gate
        acceptGate()
        return
      }
      pending = data
      // Allow the worker's low-priority storage transaction to finish.
      stop = setTimeout(() => job.terminate(), 5000)
    }
    job.onerror = () => job.terminate()
    job.postMessage(world)
  } catch (error) {
    // This worker refines an already complete survey. A denied worker must
    // never prevent that survey or the final port from being drawn.
    worker?.terminate()
    if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error
  }
  return {
    root,
    entry,
    survey(plan: SitePlan) {
      if (gone || surveyed) return
      surveyed = true
      root.position.y = base = plan.base
      if (plan.capital?.wards?.length && lit) {
        districtRoot = new TransformNode('Port • local districts', scene)
        districtRoot.parent = root
        city = districtsAt(districtRoot, world, plan)
      }
      const { terminal, arrivals, districts } = outline(plan, world.theme)
      if (!replaced)
        for (const block of terminal) {
          const mesh = upload(block, field, shown)
          if (mesh) rough.push(mesh)
        }
      if (arrivals.length) {
        extra = finish(scene, lit)
        for (const block of arrivals) upload(block, field, extra)
      }
      upper = passengerSite(root, plan)
      if (districts.length || upper) {
        district = finish(scene, lit, true)
        for (const block of districts) upload(block, field, district)
        // The upper passenger deck stays visible while the surrounding
        // field gives way to the operational terminal.
        if (upper) {
          terminalPaint = finish(scene, lit, true)
          acceptGate()
          if (!authored)
            proxy = upload(passengerOutline(plan.capital!.gate!, world.theme), upper, terminalPaint)
        }
      }
      stands ||= !!(rough.length || arrivals.length || districts.length || upper)
    },
    // The two terminal previews partition the screen by the same threshold.
    // Advance both lower limits together without undoing their own handoff.
    retire(fraction: number) {
      if (gone) return
      // A late optional worker must never start a new transfer.
      if (pending) pending = undefined
      worker?.terminate()
      worker = undefined
      for (const paint of [shown, detail, extra, district]) {
        if (paint instanceof ShaderMaterial)
          paint.setFloat('lower', paint === shown ? Math.max(fade, fraction) : fraction)
      }
    },
    get stands() {
      return stands
    },
    *releaseCity(): Slices<void> {
      // The first update installs the visible placements and starts their
      // material variants. Keep both passenger and street outlines until then.
      yield wait
      let pending = scene.meshes.filter(m => m.metadata?.cityEntry === entry && m.isVisible && m.isEnabled())
      while (!gone && lit && root.isEnabled() && pending.length) {
        const missing: typeof pending = []
        for (const mesh of pending) {
          if (!mesh.isDisposed() && mesh.isEnabled() && mesh.isVisible && !mesh.isReady(true)) {
            for (const sub of mesh.subMeshes ?? []) {
              const effect = sub.effect ?? mesh.material?.getEffect()
              if (effect?.allFallbacksProcessed() && effect.getCompilationError())
                throw Error(mesh.name + ': ' + effect.getCompilationError())
            }
            missing.push(mesh)
          }
          yield
        }
        pending = missing
        if (pending.length) yield wait
      }
      while (!gone && lit && root.isEnabled() && entry.share < 1) {
        entry.share = last(scene.getEngine().getDeltaTime()/1000, true)
        for (const paint of [terminalPaint, city?.paint])
          if (paint instanceof ShaderMaterial) paint.setFloat('lower', entry.share)
        if (entry.share < 1) yield wait
      }
      entry.share = 1
    },
    retireField() {
      if (gone || (!upper && !city)) return false
      if (!fieldDone) {
        fieldDone = true
        clearTimeout(stop)
        worker?.terminate()
        scene.onAfterRenderObservable.remove(after)
        pending = gate = undefined
        field.dispose()
        rough.length = waiting.length = 0
      }
      return true
    },
    dispose() {
      if (gone) return
      gone = true
      clearTimeout(stop)
      worker?.terminate()
      pending = undefined
      scene.onAfterRenderObservable.remove(after)
      scene.onBeforeRenderObservable.remove(follow)
      root.dispose()
      city?.dispose()
      terminalPaint?.dispose()
      district?.dispose()
      extra?.dispose()
      shown.dispose()
      detail.dispose()
    },
  }
}
