import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { RADIUS } from '../simulation/body'
import type { SitePlan } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { outline, passengerOutline } from '../view/outline'
import { cityOutline } from '../view/cityOutline'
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
  return paint
    .setFloat('lower', 0)
    .setFloat('upper', 1)
    .setFloat('curve', curved ? 0.5 / RADIUS : 0)
    .setFloat('restore', 0)
}

function upload(
  { position, normal, color, index, matrix }: Block,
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
  mesh.thinInstanceSetBuffer('matrix', matrix, 16, true)
  return mesh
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
  const first = revealWeight(.48), last = revealWeight(.62)
  let skyline: ReturnType<typeof cityOutline> | undefined, drawn = false
  let cityPaint: ReturnType<typeof finish> | undefined
  const rows: Mesh[] = []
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
    if (cityPaint instanceof ShaderMaterial) {
      cityPaint.setFloat('restore', base - root.position.y)
      if (drawn) cityPaint.setFloat('upper', first(scene.getEngine().getDeltaTime()/1000, true))
    }
    if (district instanceof ShaderMaterial) district.setFloat('restore', base - root.position.y)
    if (terminalPaint instanceof ShaderMaterial) terminalPaint.setFloat('restore', base - root.position.y)
    if (proxy && authored?.isReady(true)) {
      authored.setEnabled(true)
      proxy.dispose()
      proxy = undefined
    }
  })
  const neighborhoods = scene.onAfterRenderObservable.add(() => {
    if (!gone && skyline && cityPaint) {
      const until = performance.now() + 1
      do {
        const step = skyline.next()
        if (step.done) {
          if (rows.every(m => m.isReady(true))) {
            skyline = undefined
            drawn = true
            scene.onAfterRenderObservable.remove(neighborhoods)
          }
          break
        }
        if (step.value) {
          const mesh = upload(step.value, root, cityPaint)
          if (mesh) {
            // A parcel never moves within the batch. Only its parent
            // recentres. Transform the aggregate bounds once per draw.
            mesh.doNotSyncBoundingInfo = true
            mesh.onAfterWorldMatrixUpdateObservable.add(() => mesh._updateBoundingInfo())
            rows.push(mesh)
          }
        }
      } while (performance.now() < until)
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
        skyline = cityOutline(plan.capital, base, world.theme)
        cityPaint = finish(scene, true, true)
        if (cityPaint instanceof ShaderMaterial) cityPaint.setFloat('upper', 0)
      } else scene.onAfterRenderObservable.remove(neighborhoods)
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
        for (const paint of [terminalPaint, cityPaint])
          if (paint instanceof ShaderMaterial) paint.setFloat('lower', entry.share)
        if (entry.share < 1) yield wait
      }
      entry.share = 1
    },
    retireField() {
      if (gone || (!upper && !cityPaint)) return false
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
      scene.onAfterRenderObservable.remove(neighborhoods)
      scene.onBeforeRenderObservable.remove(follow)
      root.dispose()
      skyline = undefined
      rows.length = 0
      cityPaint?.dispose()
      terminalPaint?.dispose()
      district?.dispose()
      extra?.dispose()
      shown.dispose()
      detail.dispose()
    },
  }
}
