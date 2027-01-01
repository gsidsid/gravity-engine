import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { telemetry } from './display.wgsl.ts'
import { wire, unplug } from './spill'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Tick } from '../simulation/schema'
import { add, mul } from './fabrication'
import { secondaryFace } from './face'
import { contour } from './tooling'
import { paintInstruments } from './instruments'
import { glass, type PilotControls } from './regions'
import { cap, station, railFace } from './keyplate'
import { paintWarnings } from './warnings'
import { contacts, indications, selectors } from '../flightdeck/selectors'

// One physical glass mesh for both computers and the overhead keys. Precompensate for perspective
// at the design eyepoint only. The host can move the head and focus lens
// freely after that, without the readings sliding against the recesses.
function faces(scene: Scene, root: TransformNode) {
  const mesh = new Mesh('Flight computers · active glass', scene)
  mesh.parent = root
  mesh.isPickable = false
  mesh.isVisible = false
  const xyz: number[] = [],
    normals: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const tan = 2 * Math.tan(0.54)
  for (const side of [-1, 1]) {
    const { center, across, vertical, normal, toPanel, silhouette } = secondaryFace(side)
    const origin = add(center, mul(normal, 0.00058))
    const start = xyz.length / 3
    const points = contour(silhouette.map(toPanel), 0.018, 8)
    for (const [u, v] of points) {
      const p = add(origin, add(mul(across, u), mul(vertical, v)))
      const x = 0.5 - p[0] / (p[2] * tan * (16 / 9))
      const y = 0.5 + p[1] / (p[2] * tan)
      const half = side === -1 ? 0 : 0.5
      xyz.push(...p)
      normals.push(...normal)
      uv.push(half + 0.5 * ((x - (half + 0.25)) / glass.width + 0.5), (y - glass.top) / glass.height)
    }
    for (let j = 2; j < points.length; j++) indices.push(start, start + j - 1, start + j)
  }
  // The keys occupy a separate UV interval on the same glass draw.
  // Their small texture changes only when a displayed value changes.
  const base = indices.length
  for(let i=0;i<contacts.length;i++){
    const k=xyz.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      xyz.push(station(i)+(u-.5)*cap.width,cap.y+(.5-v)*cap.height,-cap.depth)
      normals.push(0,0,1)
      uv.push(2+(i+u)/contacts.length,v*.5)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  const rail=xyz.length/3
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    xyz.push((u-.5)*railFace.width,railFace.y+(.5-v)*railFace.height,-cap.depth)
    normals.push(0,0,1)
    uv.push(2+u,.5+v*.5)
  }
  indices.push(rail,rail+1,rail+2,rail,rail+2,rail+3)
  mesh.setVerticesData('position', new Float32Array(xyz))
  mesh.setVerticesData('normal', new Float32Array(normals))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setIndices(indices)
  return { mesh, base, complete:indices.length }
}

function keyFaces(scene:Scene) {
  const canvas=document.createElement('canvas')
  const width=192,height=112
  canvas.width=width*contacts.length
  canvas.height=height*2
  const ctx=canvas.getContext('2d')!
  const texture=new DynamicTexture('Overhead · key legends',canvas,scene,true,
    Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,Constants.TEXTUREFORMAT_RGBA,false)
  texture.wrapU=texture.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE
  let previous=''
  function update(t:Tick, c:PilotControls, force:boolean) {
    const states=indications(t,c.override)
    const keys=states?contacts.map(id=>{
      const {status,selected,lamp}=states[id]
      return status+Number(selected)+lamp
    }).join('/'):'absent'
    const signature=keys+'|'+(c.alerts?.map(w=>w.title+Number(w.acknowledged)+Number(w.cleared===true)).join('/')??'')
    if(!force&&signature===previous)return
    previous=signature
    ctx.fillStyle='#0c1219'
    ctx.fillRect(0,0,canvas.width,height)
    if(states)contacts.forEach((id,i)=>{
      const {status,selected,lamp}=states[id]
      const colour=lamp==='wait'?'#ffce7e':lamp==='on'?'#9affec':'#b0c6da'
      ctx.save()
      ctx.translate(i*width+width/2,selected?4:0)
      const shade=ctx.createLinearGradient(0,0,0,height)
      shade.addColorStop(0,selected?'#172735':'#43505d')
      shade.addColorStop(.6,'#23313e')
      shade.addColorStop(1,selected?'#354553':'#141b23')
      ctx.fillStyle=shade
      ctx.fillRect(4-width/2,3,width-8,height-10)
      ctx.fillStyle=selected?'#536579':'#8192a5'
      ctx.fillRect(6-width/2,3,width-12,2)
      ctx.textAlign='center'
      ctx.font='bold 28px sans-serif'
      ctx.fillStyle='#e3edf5'
      ctx.fillText(selectors[id].legend.toUpperCase(),0,54,width-18)
      ctx.font='bold 28px monospace'
      ctx.fillStyle=colour
      ctx.fillText(status.toUpperCase(),0,90,width-14)
      ctx.fillStyle='#090f16'
      ctx.fillRect(-43,10,86,12)
      if(lamp!=='off'){
        ctx.fillStyle=ctx.shadowColor=colour
        ctx.shadowBlur=10
        ctx.fillRect(-38,12,76,8)
      }
      ctx.restore()
    })
    ctx.save()
    ctx.translate(0,height)
    paintWarnings(ctx,c.alerts??[])
    ctx.restore()
    texture.update(false,false,true)
  }
  return { texture, update }
}

/** Update after the host has redrawn the navball and positioned the seat.
 *  The optional dirty flag allows the pilot displays to refresh on a slower
 *  cadence than the camera. Button feedback and restoration stay immediate.
 */
export function createShipComputers(
  scene: Scene,
  camera: Camera,
  root: TransformNode,
  globe: HTMLCanvasElement,
) {
  const engine = scene.getEngine()
  const canvas = document.createElement('canvas')
  const material = new ShaderMaterial(
    'Flight computers · laminate',
    scene,
    telemetry,
    {
      shaderLanguage: ShaderLanguage.WGSL,
      attributes: ['position', 'normal', 'uv'],
      samplers: ['dataGlass','keyGlass'],
      uniforms: ['worldViewProjection', 'eyeTransform', 'stretch', 'light', 'ambientLight', 'sky', 'reveal', 'panel', 'atDisplay'],
    },
  )
  material.backFaceCulling = false
  const { mesh, base, complete } = faces(scene, root)
  // An expanded chart can be the very first view. An unpainted dynamic
  // texture must not hold scene readiness while the computers are hidden.
  let keys: ReturnType<typeof keyFaces> | undefined
  mesh.material = material
  const eyeTransform = Matrix.Identity(),
    light = new Vector3(),
    sky = new Vector3(),
    up = Vector3.Up()
  let texture: DynamicTexture | undefined
  let disposed = false,
    stale = true,
    lastFlags = -1,
    lastThrottle = -1
  const restored = engine.onContextRestoredObservable.add(() => {
    stale = true
  })

  function update(t: Tick, c: PilotControls, sun: Vector3, dirty = true, daylight = 1) {
    if (disposed) return
    mesh.isVisible = c.seat > 0 && c.panel < 1
    if (!mesh.isVisible || !root.isEnabled()) {
      stale = true
      return
    }
    const aspect = engine.getAspectRatio(camera)
    if (!(aspect > 0 && Number.isFinite(aspect))) return
    const density = Math.min(2.6, Math.max(1.75, engine.getRenderHeight() / 540))
    const width = 2 * Math.min(2048, Math.ceil(glass.width * 900 * aspect * density))
    const height = Math.ceil(glass.height * 900 * density)
    if (!texture || canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      // Prefilter the two emitters together to stabilize the reticle and
      // small lettering under movement through the angled cover glass.
      const next = new DynamicTexture(
        'Flight computers · telemetry',
        canvas,
        scene,
        true,
        Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
        Constants.TEXTUREFORMAT_RGBA,
        false,
      )
      next.wrapU = next.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
      material.setTexture('dataGlass', next)
      if (!keys) material.setTexture('keyGlass', next)
      wire(root, 'instrumentsLight', next)
      texture?.dispose()
      texture = next
      stale = true
    }
    const flags = (c.power > 0 ? 1 : 0) + (c.steering ? 2 : 0) + (c.assist ? 4 : 0) + (c.align ? 8 : 0)
      + (t.systems?.switches.rcs === false ? 16 : 0)
    const throttle = Math.round(100 * c.throttle)
    const mounted = c.plate !== false
    mesh.subMeshes[0].indexCount = mounted ? complete : base
    if (mounted && !keys) {
      keys = keyFaces(scene)
      material.setTexture('keyGlass',keys.texture)
    }
    if (mounted || stale) keys?.update(t,c,stale)
    if (stale || dirty || flags !== lastFlags || throttle !== lastThrottle) {
      paintInstruments(canvas, globe, t, c, aspect, engine.getRenderHeight())
      texture.update(false, false, true)
      lastFlags = flags
      lastThrottle = throttle
      stale = false
    }
    const view = camera.getViewMatrix()
    root.computeWorldMatrix(true).multiplyToRef(view, eyeTransform)
    Vector3.TransformNormalToRef(sun, view, light).normalize()
    Vector3.TransformNormalToRef(up, view, sky).normalize()
    material.setFloat('ambientLight',daylight).setVector3('sky', sky)
    material.setMatrix('eyeTransform', eyeTransform)
    material.setVector3('light', light)
    material.setFloat('stretch', root.scaling.x)
    material.setFloat('reveal', c.seat)
    material.setFloat('panel', c.panel)
  }

  return {
    update,
    dispose() {
      if (disposed) return
      disposed = true
      engine.onContextRestoredObservable.remove(restored)
      unplug(root, 'instrumentsLight', texture)
      keys?.texture.dispose()
      mesh.dispose()
      texture?.dispose()
      material.dispose()
      canvas.width = canvas.height = 1
    },
  }
}
