import { wire, unplug } from './spill'
import { displayGlass } from './optics'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { centerFace, plot } from './face'
import { pipelineOf } from '../light/pipeline'
import { response } from '../light/glsl'
import { before, splice, spliced } from '../light/splice'

export { centerFace }

// Both viewing modes use one perspective-correct surface. During expansion
// interpolate the homogeneous basis, so the UV inverse used by the pointer
// remains exact, including across the diagonal between the triangles.
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform vec4 anchor,across,down;
uniform mat4 eyeTransform,projection;
uniform vec2 steady;
varying vec2 coords;
varying vec3 surface;
void main(){
  coords=uv;
  surface=(eyeTransform*vec4(position,1.)).xyz;
  gl_Position=anchor+uv.x*across+uv.y*down;
  // The geometry was projected for input before the light stage shifted
  // the lens. Shift the image by that same fraction of a pixel, or the
  // angled backplate intermittently covers the bonded map at its far edge.
  gl_Position.xy+=(steady-projection[2].xy)*gl_Position.w;
}`

const fragmentSource = `
precision highp float;
uniform sampler2D chart;
${displayGlass}
uniform vec3 normal;
uniform float expansion,reveal,atDisplay;
varying vec2 coords;
varying vec3 surface;
float luminance(vec3 c){return dot(c,vec3(.213,.715,.072));}
vec3 samplePlot(vec2 t){
  vec4 v=texture2D(chart,t,.13*(1.-expansion)-.56*atDisplay);
  return mix(vec3(.012,.028,.044),v.rgb,v.a);
}
void main(){
  float seated=1.-expansion;
  vec2 offset=coords-.5;
  float radial=dot(offset,offset);
  // Weak refraction from the curved outer cover. Keep the retaining
  // mask in physical coordinates and remove the warp at full focus.
  vec2 uv=coords+.012*seated*offset*(radial-.10);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  vec2 dispersion=(offset.x*dx+offset.y*dy)*(.25+.74*seated);
  vec3 rgb=samplePlot(uv);
  vec3 edges=vec3(samplePlot(uv+dispersion).r,rgb.g,samplePlot(uv-dispersion).b);
  rgb=mix(rgb,edges,.24+.28*seated);
  // Optical scattering follows only the illuminated traces in the live
  // source. Sample along screen-space differentials to stay in focus as
  // the observer approaches. Preserve the planner's warning colours.
  float blur=1.32+.68*seated;
  vec3 scattered=.25*(samplePlot(uv+blur*dx)+samplePlot(uv-blur*dx)+samplePlot(uv+blur*dy)+samplePlot(uv-blur*dy));
  float beam=luminance(rgb);
  vec3 outputLight=rgb+scattered*vec3(.052,.095,.103)*(1.-.57*beam);
  outputLight+=vec3(.001,.018,.022)*beam*(1.-rgb);
  // The bonded emitter grid resolves only above two samples per period.
  vec2 cell=uv*vec2(554.,326.);
  vec2 visible=1.-smoothstep(vec2(.27),vec2(.52),fwidth(cell));
  vec2 grid=cos(6.2831853*cell)*visible;
  outputLight*=1.+.011*grid.x+.016*grid.y;
  // The far lens remains a sharp addressable plot. At the seat the
  // optical cover diffuses a fraction of the incoming traces.
  vec3 bloom=texture2D(chart,uv,2.4).rgb;
  outputLight=laminate(uv,outputLight,scattered+.70*bloom,surface,normal,seated);
  vec3 sheen=vec3(0.);
  // Match the canopy coverage while exiting the seat. The raised mask
  // clears the bezel before the image expands beyond the plot plate.
  float threshold=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  if(reveal<.985 && smoothstep(.015,.985,reveal)<=threshold)discard;
  float cut=max(.038-.79*coords.y,.075-.99*(1.-coords.y));
  if(min(coords.x,1.-coords.x)+expansion<cut)discard;
  // As the projection leaves its physical retaining mask, feather its
  // aperture and the scattered edge light together. Both terms vanish at
  // the endpoints: no vignette or translucent UI at the full-view lens.
  float transition=4.*expansion*(1.-expansion);
  float radius=.06*transition;
  vec2 delta=abs(coords-.5)*vec2(1.625,1.)-vec2(.8125,.5)+radius;
  float inside=radius-length(max(delta,vec2(0.)))-min(max(delta.x,delta.y),0.);
  float softness=max(.0001,.056*transition);
  float coverage=mix(1.,smoothstep(0.,softness,inside),smoothstep(.012,.24,transition));
  float fringe=max(0.,inside)/softness;
  float shoulder=exp(-3.5*(fringe-.38)*(fringe-.38));
  sheen+=vec3(.015,.05,.062)*transition*shoulder;
  if(coverage<.002)discard;
  gl_FragColor=vec4(outputLight+sheen,coverage);
}`

// Blended over the finished light, the plot must undo the film to keep its
// own colours.
const adopted = spliced(({ vertexSource, fragmentSource }) => ({
  vertexSource,
  fragmentSource: splice(fragmentSource, [
    before('float luminance(vec3 c)', response.replace(/float luminance.*\n/, '')),
    [
      'gl_FragColor=vec4(outputLight+sheen,coverage);',
      // Between the traces the cover stays black, so that they stand out. The
      // full view keeps the colours of the plot.
      `float trace=max(outputLight.r,max(outputLight.g,outputLight.b));
  outputLight*=mix(1.,.3+.7*smoothstep(.06,.2,trace),seated);
  gl_FragColor=vec4(atDisplay>.5?outputLight+sheen:adopt(outputLight+sheen),coverage);`,
    ],
  ]),
}))

const clamp = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0))

/**
 * Project an existing canvas in the center bay. The caller owns all drawing
 * and input. Both transforms use normalized coordinates, origin upper left.
 * Update after the cockpit pose and the source canvas draw, before render.
 */
export function createManeuverScreen(
  scene: Scene,
  camera: Camera,
  root: TransformNode,
  canvas: HTMLCanvasElement,
) {
  const engine = scene.getEngine()
  const material = new ShaderMaterial(
    'Maneuver · bonded display',
    scene,
    pipelineOf(scene) ? adopted({ vertexSource, fragmentSource }) : { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv'],
      samplers: ['chart'],
      needAlphaBlending: true,
      uniforms: [
        'eyeTransform',
        'projection',
        'steady',
        'atDisplay',
        'anchor',
        'across',
        'down',
        'light',
        'ambientLight', 'sky',
        'normal',
        'expansion',
        'reveal',
      ],
    },
  )
  material.backFaceCulling = false
  material.alphaMode = Constants.ALPHA_COMBINE
  // Glass covers the scene depth used by atmospheric scattering. The
  // fragment shader discards empty mask pixels before this depth is written.
  material.forceDepthWrite = true
  const mesh = new Mesh('Maneuver · active face', scene)
  mesh.parent = root
  mesh.isPickable = false
  mesh.isVisible = false
  mesh.alwaysSelectAsActiveMesh = true
  const normal = new Vector3(0, 1, plot.slope).normalize()
  const height = normal.scale(0.00058)
  const corners = [centerFace.TL, centerFace.TR, centerFace.BL, centerFace.BR].map((p) => p.add(height))
  mesh.setVerticesData('position', new Float32Array(corners.flatMap((c) => c.asArray())))
  mesh.setVerticesData('uv', new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]))
  mesh.setIndices([0, 1, 2, 1, 3, 2])
  mesh.material = material

  const steady = new Vector2()
  const anchor = new Vector4(-1, 1, 0, 1),
    across = new Vector4(2, 0, 0, 0),
    down = new Vector4(0, -2, 0, 0)
  const eyeTransform = Matrix.Identity(),
    projection = Matrix.Identity()
  const facing = new Vector3(),
    light = new Vector3(),
    sky = new Vector3(),
    up = Vector3.Up()
  let texture: DynamicTexture | undefined
  let width = 0,
    heightPx = 0,
    stale = true,
    disposed = false
  const restored = engine.onContextRestoredObservable.add(() => {
    stale = true
  })
  function refresh() {
    if (!texture || width !== canvas.width || heightPx !== canvas.height) {
      width = canvas.width
      heightPx = canvas.height
      // Never resize the caller's backing canvas to power-of-two dimensions.
      const mipmaps = !engine.needPOTTextures
      const mode = mipmaps
        ? Constants.TEXTURE_TRILINEAR_SAMPLINGMODE
        : Constants.TEXTURE_BILINEAR_SAMPLINGMODE
      const replacement = new DynamicTexture(
        'Maneuver · live plot',
        canvas,
        scene,
        mipmaps,
        mode,
        Constants.TEXTUREFORMAT_RGBA,
        false,
      )
      replacement.wrapU = replacement.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
      material.setTexture('chart', replacement)
      wire(root, 'maneuverLight', replacement)
      texture?.dispose()
      texture = replacement
      stale = true
    }
    if (stale) {
      // Canvas row zero corresponds to the top edge in both transforms.
      texture.update(false, false, true)
      stale = false
    }
  }

  function update(expansion: number, reveal: number, sun: Vector3, dirty = true, daylight = 1) {
    if (disposed) return
    stale = stale || dirty
    const amount = clamp(expansion),
      coverage = clamp(reveal)
    mesh.isVisible = coverage > 0 && canvas.width > 0 && canvas.height > 0
    if (!mesh.isVisible || !root.isEnabled()) return
    refresh()
    const view = camera.getViewMatrix()
    root.computeWorldMatrix(true).multiplyToRef(view, eyeTransform)
    const unshifted = camera.getProjectionMatrix()
    steady.set(unshifted.m[8], unshifted.m[9])
    eyeTransform.multiplyToRef(unshifted, projection)
    Vector3.TransformNormalToRef(sun, view, light).normalize()
    Vector3.TransformNormalToRef(up, view, sky).normalize()
    Vector3.TransformNormalToRef(normal, eyeTransform, facing).normalize()
    Vector4.TransformCoordinatesToRef(corners[0], projection, anchor)
    Vector4.TransformCoordinatesToRef(corners[1], projection, across)
    Vector4.TransformCoordinatesToRef(corners[2], projection, down)
    // Use a common final homogeneous depth so the last frame is affine
    // and each source texel lands exactly at its normal full-view location.
    const w = 0.5 * (down.w + across.w)
    const mix = 1 - amount
    const near = engine.useReverseDepthBuffer ? 0.97 : -0.03
    const lift = amount * w
    across.subtractInPlace(anchor).scaleInPlace(mix)
    down.subtractInPlace(anchor).scaleInPlace(mix)
    across.x += 2 * lift
    down.y -= 2 * lift
    anchor.scaleInPlace(mix)
    anchor.x -= lift
    anchor.y += lift
    anchor.z += near * lift
    anchor.w += lift
    material
      .setMatrix('eyeTransform', eyeTransform)
      .setVector2('steady', steady)
      .setVector4('anchor', anchor)
      .setVector4('across', across)
      .setVector4('down', down)
      .setVector3('light', light)
      .setFloat('ambientLight',daylight * (pipelineOf(scene) ? .35 : 1)).setVector3('sky', sky)
      .setVector3('normal', facing)
      .setFloat('expansion', amount)
      .setFloat('reveal', coverage)
      // A mirror image over the map would hide faint traces.
  }

  function project(u: number, v: number) {
    const w = anchor.w + across.w * u + down.w * v
    return {
      x: 0.5 + (0.5 * (anchor.x + across.x * u + down.x * v)) / w,
      y: 0.5 - (0.5 * (anchor.y + across.y * u + down.y * v)) / w,
    }
  }
  function uv(x: number, y: number) {
    const dx = 2 * x - 1,
      dy = 1 - 2 * y
    const a = across.x - dx * across.w,
      b = down.x - dx * down.w,
      c = across.y - dy * across.w,
      d = down.y - dy * down.w
    const tx = dx * anchor.w - anchor.x,
      ty = dy * anchor.w - anchor.y
    const det = a * d - b * c
    return { u: (tx * d - ty * b) / det, v: (ty * a - tx * c) / det }
  }
  return {
    update,
    project,
    uv,
    dispose() {
      if (disposed) return
      disposed = true
      engine.onContextRestoredObservable.remove(restored)
      unplug(root, 'maneuverLight', texture)
      mesh.dispose()
      texture?.dispose()
      material.dispose()
    },
  }
}
