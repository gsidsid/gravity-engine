import { Constants } from '@babylonjs/core/Engines/constants'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { softEdge } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import type { Triple } from './airflow'
import { prepareIgnition } from './ignition'
import { turbulenceOf } from './noise'
import { plotDefines, plotGLSL } from './plots.ts'

// The ground that exhaust has swept clean: darker, without the coat of dust.
// One box over the place, which looks up what the picture shows inside it.

/** What the dust layer knows about the ground. `span` is the side of its maps. */
type Marks = { bed: InternalTexture; land: BaseTexture; middle: readonly [number, number]; origin: Triple; span: number }
const tall = 120

const vertexSource = String.raw`
precision highp float;
attribute vec3 position;
uniform mat4 view,projection;
uniform vec4 middle;
varying vec3 vView;
void main(){
  vec4 c=view*vec4(vec3(middle.x,0.,middle.z)+position*vec3(middle.w,${tall.toFixed(1)},middle.w),1.);
  vView=c.xyz;
  gl_Position=projection*c;
}`
const fragmentSource =
  String.raw`
precision highp float;
precision highp sampler3D;
varying vec3 vView;
uniform mat4 toScene;
uniform vec4 middle,site;
uniform sampler2D bed,land;
uniform sampler3D eddies;
` +
  softEdge +
  plotGLSL('land') +
  String.raw`
void main(){
  float deep=abs(texelFetch(surfaceGuide,ivec2(min(gl_FragCoord.xy*.5,vec2(textureSize(surfaceGuide,0))-1.)),0).z);
  if(deep<=0.)discard;
  vec3 at=(toScene*vec4(vView*(deep/max(.001,-vView.z)),1.)).xyz;
  vec2 p=at.xz+site.xz,off=abs(at.xz-middle.xz)/middle.w;
  float edge=smoothstep(.49,.44,max(off.x,off.y));
  if(edge<=0.)discard;
  float gone=textureLod(bed,p/middle.w,0.).a;
  vec4 ground=read_land(p/middle.w);
  // Snow keeps its own account, and green land shows no coat of dust.
  if(gone<.01||ground.w<=0.)discard;
  // Only the ground itself, not what stands on it.
  float lies=1.-smoothstep(.35,.9,abs(at.y+site.y-ground.x));
  float n=textureLod(eddies,vec3(p*.021,.3),0.).g*.65+textureLod(eddies,vec3(p*.097,.7),0.).g*.35;
  float clean=smoothstep(.12,.75,gone+(n-.5)*.8)*lies*edge*(1.-smoothstep(300.,900.,deep))*smoothstep(.1,.5,ground.y);
  // The coat was pale and warm. What lies under it is darker and more neutral.
  vec3 left=mix(vec3(1.),vec3(.5,.58,.68),clean);
  gl_FragColor=vec4(pow(left,vec3(.4545)),0.);
}`

export function createSwept(scene: Scene) {
  const pipeline = pipelineOf(scene)
  const material = new ShaderMaterial('Swept ground', scene, { vertexSource, fragmentSource }, {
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
