import { wire, unplug } from './spill'
import { displayGlass } from './optics'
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
import { pipelineOf } from '../light/pipeline'
import { response } from '../light/glsl'
import { glass, type PilotControls } from './regions'

// One physical glass mesh for both computers. Precompensate for perspective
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
  mesh.setVerticesData('position', new Float32Array(xyz))
  mesh.setVerticesData('normal', new Float32Array(normals))
  mesh.setVerticesData('uv', new Float32Array(uv))
  mesh.setIndices(indices)
  return mesh
}

const vertexSource = `
precision highp float;
attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 worldViewProjection,eyeTransform;
uniform float stretch;
varying vec3 field,point,n;
void main(){
  field=vec3(uv,1.)*(-position.z);
  point=(eyeTransform*vec4(position,1.)).xyz;
  n=mat3(eyeTransform)*vec3(normal.x/(stretch*stretch),normal.yz);
  gl_Position=worldViewProjection*vec4(position,1.);
}`

const fragmentSource = (modern: boolean) => `
precision highp float;
uniform sampler2D dataGlass;
${modern ? response : ''}
${displayGlass}
uniform float reveal,panel,atDisplay;
varying vec3 field,point,n;
vec3 sampleGlass(vec2 uv){return texture2D(dataGlass,uv,.055-.62*atDisplay).rgb;}
void main(){
  // The projected contour already includes the physical toe-in. Keep
  // every scanline registered to its glazing instead of shearing twice.
  vec2 uv=field.xy/field.z;
  vec2 local=vec2(fract(uv.x*2.),uv.y);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec3 rgb=sampleGlass(uv);
  vec3 fringe=.25*(sampleGlass(uv+1.37*dx)+sampleGlass(uv-1.37*dx)+sampleGlass(uv+1.37*dy)+sampleGlass(uv-1.37*dy));
  vec3 emitted=rgb*(1.-.55*smoothstep(.23,.88,panel));
  vec3 bloom=texture2D(dataGlass,uv,2.45).rgb;
  vec3 glazed=laminate(local,emitted,fringe+.70*bloom,point,normalize(n),1.);
  float threshold=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  if(reveal<.985 && smoothstep(.015,.985,reveal)<=threshold)discard;
  gl_FragColor=vec4(${modern ? 'atDisplay>.5?glazed:adopt(glazed)' : 'glazed'},1.);
}`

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
    { vertexSource, fragmentSource: fragmentSource(!!pipelineOf(scene)) },
    {
      attributes: ['position', 'normal', 'uv'],
      samplers: ['dataGlass'],
      uniforms: ['worldViewProjection', 'eyeTransform', 'stretch', 'light', 'ambientLight', 'sky', 'reveal', 'panel', 'atDisplay'],
    },
  )
  material.backFaceCulling = false
  const mesh = faces(scene, root)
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
      const mips = !engine.needPOTTextures
      const mode = mips
        ? Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
        : Constants.TEXTURE_BILINEAR_SAMPLINGMODE
      const next = new DynamicTexture(
        'Flight computers · telemetry',
        canvas,
        scene,
        mips,
        mode,
        Constants.TEXTUREFORMAT_RGBA,
        false,
      )
      next.wrapU = next.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
      material.setTexture('dataGlass', next)
      wire(root, 'instrumentsLight', next)
      texture?.dispose()
      texture = next
      stale = true
    }
    const flags = (c.power > 0 ? 1 : 0) + (c.steering ? 2 : 0) + (c.assist ? 4 : 0) + (c.align ? 8 : 0)
    const throttle = Math.round(100 * c.throttle)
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
      mesh.dispose()
      texture?.dispose()
      material.dispose()
      canvas.width = canvas.height = 1
    },
  }
}
