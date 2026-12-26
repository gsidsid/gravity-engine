import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type { Scene } from '@babylonjs/core/scene'
import { softEdge } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import type { Triple } from './airflow'
import { patch, type Loose } from './loose'
import { turbulenceOf } from './noise'

// The ground that exhaust has swept clean: darker, without the coat of dust.
// One box over the place, which looks up what the picture shows inside it.

const side = 48, tall = 90

const vertexSource = String.raw`
precision highp float;
attribute vec3 position;
uniform mat4 view,projection;
uniform vec4 middle;
varying vec3 vView;
void main(){
  vec4 c=view*vec4(middle.xyz+position*vec3(${(side * patch).toFixed(1)},${tall.toFixed(1)},${(side * patch).toFixed(1)}),1.);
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
uniform sampler2D swept;
uniform sampler3D eddies;
` +
  softEdge +
  String.raw`
void main(){
  float deep=abs(texelFetch(surfaceGuide,ivec2(min(gl_FragCoord.xy*.5,vec2(textureSize(surfaceGuide,0))-1.)),0).z);
  if(deep<=0.)discard;
  vec3 at=(toScene*vec4(vView*(deep/max(.001,-vView.z)),1.)).xyz;
  vec2 uv=(at.xz-middle.xz)/${(side * patch).toFixed(1)}+.5;
  if(min(uv.x,uv.y)<=0.||max(uv.x,uv.y)>=1.)discard;
  vec2 here=textureLod(swept,uv,0.).rg;
  if(here.r<.01)discard;
  // Only the ground itself, not what stands on it.
  float ground=1.-smoothstep(.35,.9,abs(at.y-middle.y-here.g));
  vec2 p=at.xz+site.xy;
  float n=textureLod(eddies,vec3(p*.021,.3),0.).g*.65+textureLod(eddies,vec3(p*.097,.7),0.).g*.35;
  float clean=smoothstep(.12,.75,here.r+(n-.5)*.8)*ground*(1.-smoothstep(300.,900.,deep));
  // The coat was pale and warm. What lies under it is darker and more neutral.
  vec3 left=mix(vec3(1.),vec3(.5,.58,.68),clean*site.z);
  gl_FragColor=vec4(pow(left,vec3(.4545)),0.);
}`

export function createSwept(scene: Scene, loose: Loose) {
  const pipeline = pipelineOf(scene)
  if (!pipeline) return
  const data = new Float32Array(side * side * 4)
  const map = new RawTexture(data, side, side, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  map.wrapU = map.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
  const material = new ShaderMaterial('Swept ground', scene, { vertexSource, fragmentSource }, {
    attributes: ['position'],
    uniforms: ['view', 'projection', 'toScene', 'middle', 'site'],
    samplers: ['swept', 'eddies', 'surfaceGuide'],
    needAlphaBlending: true,
  })
  material.alphaMode = Constants.ALPHA_MULTIPLY
  material.disableDepthWrite = true
  material.depthFunction = Constants.ALWAYS
  // Its far sides are drawn, so that it also works from inside.
  material.backFaceCulling = true
  material.cullBackFaces = false
  material.setTexture('swept', map).setTexture('eddies', turbulenceOf(scene))
  const release = pipeline.soften(material)
  const mesh = CreateBox('Swept ground', { size: 1 }, scene)
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  // Before shadows of dust, halos and everything else that lies over the ground.
  mesh.alphaIndex = -1
  mesh.setEnabled(false)
  const middle = new Vector4(), site = new Vector4(), back = new Matrix()
  let version = -1, east = NaN, south = NaN, level = 0, due = 0

  return {
    /** `shows` is how much the coat of dust here hides, 0 to 1. */
    draw(origin: Triple, time: number, shows: number, heightAt: (east: number, south: number) => number) {
      const camera = scene.activeCamera
      if (!loose.some || !camera) return mesh.setEnabled(false)
      // Follow the ship in whole patches, as the grid does.
      const x = Math.round(origin[0] / patch) * patch, z = Math.round(origin[2] / patch) * patch
      const far = !(Math.hypot(x - east, z - south) < 30)
      if (far || (version !== loose.version && !(Math.abs(time - due) < 0.12))) {
        if (far) [east, south] = [x, z]
        level = heightAt(east, south)
        if (!Number.isFinite(level)) return mesh.setEnabled(false)
        for (let j = 0, k = 0; j < side; j++)
          for (let i = 0; i < side; i++, k += 4) {
            const e = east + (i + 0.5 - side / 2) * patch, s = south + (j + 0.5 - side / 2) * patch
            const gone = loose.gone(e, s), h = gone > 0 || far ? heightAt(e, s) : data[k + 1] + level
            data[k] = Number.isFinite(h) ? gone : 0
            data[k + 1] = Number.isFinite(h) ? h - level : 0
          }
        map.update(data)
        version = loose.version
        due = time
      }
      camera.getViewMatrix().invertToRef(back)
      middle.set(east - origin[0], level - origin[1], south - origin[2], 0)
      site.set(origin[0], origin[2], shows, 0)
      material.setMatrix('toScene', back).setVector4('middle', middle).setVector4('site', site)
      mesh.setEnabled(true)
    },
    hide: () => mesh.setEnabled(false),
    dispose() {
      release()
      mesh.dispose()
      material.dispose()
      map.dispose()
    },
  }
}
