import { Constants } from '@babylonjs/core/Engines/constants'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { surfaceDepth } from '../light/lamps'
import { eddies } from './ink'
import { pipelineOf } from '../light/pipeline'
import type { Triple } from './airflow'
import { prepareIgnition } from './ignition'
import { turbulenceOf } from './noise'
import { plotDefines, plotSampling } from './plots.ts'

// The ground that exhaust has swept clean: darker, without the coat of dust.
// One box over the place, which looks up what the picture shows inside it.

/** What the dust layer knows about the ground. `span` is the side of its maps. */
type Marks = { bed: InternalTexture; land: BaseTexture; middle: readonly [number, number]; origin: Triple; span: number }
const vertexSource = /* wgsl */ `
attribute position: vec3f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
uniform middle: vec4f;
varying ray: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let m = uniforms.middle;
  let p = vec3f(m.x,0.,m.z)+input.position*vec3f(m.w,120.,m.w);
  let c = uniforms.view*vec4f(p,1.);
  vertexOutputs.ray = c.xyz;
  vertexOutputs.position = uniforms.projection*c;
}
`

const fragmentSource = /* wgsl */ `
${surfaceDepth}
${plotSampling}
${eddies}
varying ray: vec3f;
uniform toScene: mat4x4f;
uniform middle: vec4f;
uniform site: vec4f;
var bedSampler: sampler;
var bed: texture_2d<f32>;
var landSampler: sampler;
var land: texture_2d<f32>;

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let depth = surfaceDepth(input.position.xy);
  if (depth <= 0.) { discard; }
  let at = (uniforms.toScene*vec4f(input.ray*(depth/max(.001,-input.ray.z)),1.)).xyz;
  let m = uniforms.middle;
  let p = at.xz+uniforms.site.xz;
  let off = abs(at.xz-m.xz)/m.w;
  let edge = 1.-smoothstep(.44,.49,max(off.x,off.y));
  if (edge <= 0.) { discard; }
  let gone = textureSampleLevel(bed,bedSampler,p/m.w,0.).a;
  if (gone < .01) { discard; }
  let ground = plotAt(land,landSampler,p/m.w);
  if (ground.w <= 0.) { discard; }
  // Only darken ground stripped of its coat. A building's depth may
  // intersect the same box as the dust below it.
  let lies = 1.-smoothstep(.35,.9,abs(at.y+uniforms.site.y-ground.x));
  let n = swirl(vec3f(p*.021,.3)).g*.65+swirl(vec3f(p*.097,.7)).g*.35;
  let clean = smoothstep(.12,.75,gone+(n-.5)*.8)*lies*edge*(1.-smoothstep(300.,900.,depth))*smoothstep(.1,.5,ground.y);
  let left = mix(vec3f(1.),vec3f(.5,.58,.68),clean);
  fragmentOutputs.color = vec4f(pow(left,vec3f(.4545)),0.);
}
`

export function createSwept(scene: Scene) {
  const pipeline = pipelineOf(scene)
  const material = new ShaderMaterial('Swept ground', scene, { vertexSource, fragmentSource }, {
    shaderLanguage: ShaderLanguage.WGSL,
    defines: plotDefines(scene.getEngine()),
    attributes: ['position'],
    uniforms: ['view', 'projection', 'toScene', 'middle', 'site'],
    samplers: ['bed', 'land', 'eddies', 'surfaceGuide'],
    needAlphaBlending: true,
  })
  material.alphaMode = Constants.ALPHA_MULTIPLY
  material.disableDepthWrite = true
  material.depthFunction = Constants.ALWAYS
  // Its far sides are drawn, so that it also works from inside.
  material.cullBackFaces = false
  material.setTexture('eddies', turbulenceOf(scene))
  const release = pipeline?.soften(material)
  let bed: InternalTexture | undefined
  const bound = material.onBindObservable.add(() => {
    if (bed) material.getEffect()?._bindTexture('bed', bed)
    else {
      const empty = scene.getEngine().emptyTexture
      material.getEffect()?._bindTexture('bed', empty)
      material.getEffect()?._bindTexture('land', empty)
    }
  })
  const mesh = CreateBox('Swept ground', { size: 1 }, scene)
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  // Before halos, dust and everything else that lies over the ground.
  mesh.alphaIndex = -1
  mesh.setEnabled(false)
  prepareIgnition(mesh, material)
  const middle = new Vector4(), site = new Vector4(), back = new Matrix()

  return {
    draw(marks: Marks | undefined) {
      const camera = scene.activeCamera
      if (!marks || !camera) return mesh.setEnabled(false)
      const [x, y, z] = marks.origin
      bed = marks.bed
      camera.getViewMatrix().invertToRef(back)
      middle.set(marks.middle[0] - x, 0, marks.middle[1] - z, marks.span)
      site.set(x, y, z, 0)
      material.setTexture('land', marks.land)
      material.setMatrix('toScene', back).setVector4('middle', middle).setVector4('site', site)
      mesh.setEnabled(true)
    },
    hide: () => mesh.setEnabled(false),
    dispose() {
      release?.()
      material.onBindObservable.remove(bound)
      mesh.dispose()
      material.dispose()
    },
  }
}
