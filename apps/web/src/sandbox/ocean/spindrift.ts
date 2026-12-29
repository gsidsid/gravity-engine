import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { cells, emitters, particles, span, Wash, type Blast } from './wash.ts'
import type { OceanFrame } from './waves.ts'

// A drop falls ballistically. A much smaller suspended droplet loses its
// outward velocity to drag, catches the wind and eventually settles out.
// Every path starts at the recorded waterline and time of ejection.
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv, carried;
attribute vec4 launch, impulse;
uniform mat4 worldView,projection;
uniform vec3 origin,sun;
uniform vec2 air;
varying vec2 local,base;
varying vec3 light;
varying float opacity,mist;
void main(){
  float age=origin.y-launch.w;
  float strength=impulse.y;
  vec3 seed=position;
  mist=step(.46,seed.z);
  float life=mix(1.65,2.13+1.79*seed.y,mist);
  if(strength<=.0||age<0.||age>=life){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  float angle=6.2831853*(seed.x+impulse.w);
  vec2 dir=vec2(cos(angle),sin(angle));
  float damping=mix(.63,1.9,mist);
  float travel=(1.-exp(-age*damping))/damping;
  vec2 speed=dir*(2.6+(6.+seed.y*12.)*strength)+impulse.xz;
  vec2 wind=(air-carried)*mix(.21,.89,mist)/max(.001,age);
  vec2 xz=launch.xz-origin.xz+speed*travel+wind*(age-travel);
  float vy=(1.7+6.7*seed.y)*strength;
  float y=launch.y+.24+mix(age*(vy-4.905*age),
           (2.1+.96*vy)*travel+.39*sin(angle+age*1.77)-.29*age,mist);
  vec4 view=worldView*vec4(xz.x,y,xz.y,1.);
  vec2 v=mix(speed,wind,min(1.,damping*travel));
  vec2 along=(worldView*vec4(v.x,mix(vy-9.81*age,.27,mist),v.y,0.)).xy;
  along=length(along)>.01?normalize(along):vec2(0.,1.);
  float size=mix(.014+.035*seed.x,(.98+1.56*seed.x)*(.74+.68*age)*(.54+.68*strength),mist);
  view.xy+=size*(uv.x*vec2(along.y,-along.x)+uv.y*along*mix(3.15,1.36,mist));
  local=uv;
  base=seed.xy+vec2(impulse.w,.004*age);
  float fade=smoothstep(0.,mix(.057,.29,mist),age)*(1.-smoothstep(.19,1.,age/life));
  float depth=smoothstep(.05,.72,-view.z);
  opacity=fade*strength*depth*mix(.38,.103,mist)*smoothstep(-.62,.34,y-launch.y);
  float direction=dot((worldView*vec4(sun,0.)).xyz,normalize(view.xyz));
  light=mix(vec3(.48,.65,.72),vec3(.964,.977,.98),
            clamp(.37+.66*sun.y+.34*direction*direction,0.,1.));
  gl_Position=projection*view;
}`
const fragmentSource = `
precision highp float;
uniform sampler2D washMap;
varying vec2 local,base;
varying vec3 light;
varying float opacity,mist;
void main(){
  float mask=max(.0,1.-dot(local,local));
  float alpha=opacity*mask*mask;
  if(mist>.5){
    vec2 gust=textureLod(washMap,base+.0095*local,0.).ba;
    float rip=textureLod(washMap,base+.0265*local+.006*gust,0.).b;
    alpha*=.318+.82*gust.x+.47*rip;
  }
  gl_FragColor=vec4(light,alpha);
}`

export function createSpindrift(scene: Scene, root: TransformNode, water: ShaderMaterial, life?: number) {
  const wake = new Wash(life)
  const mesh = new Mesh('Entrained water', scene)
  const seed = new Float32Array(particles * 12)
  const uv = new Float32Array(particles * 8)
  const faces = new Uint16Array(particles * 6)
  let s = 9397
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < particles; i++) {
    const p = [random(), random(), random()]
    for (let j = 0; j < 4; j++) seed.set(p, i * 12 + j * 3)
    const j = i * 4
    faces.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6)
    uv.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8)
  }
  // Two spare channels provide continuous, filtered breakup in the mist.
  for (let i = 0; i < wake.pixels.length; i += 4) {
    wake.pixels[i + 2] = random() * 256
    wake.pixels[i + 3] = random() * 256
  }
  const map = RawTexture.CreateRGBATexture(
    wake.pixels,
    cells,
    cells,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
  water.setTexture('washMap', map)
  const shader = new ShaderMaterial(
    'Suspended spray',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv', 'launch', 'impulse', 'carried'],
      uniforms: ['worldView', 'projection', 'origin', 'sun', 'air'],
      samplers: ['washMap'],
      needAlphaBlending: true,
    },
  )
  shader.setTexture('washMap', map)
  shader.disableDepthWrite = true
  shader.backFaceCulling = false
  mesh.parent = root
  mesh.material = shader
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setVerticesData('position', seed)
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('launch', wake.launch, true, 4)
  mesh.setVerticesData('impulse', wake.impulse, true, 4)
  mesh.setVerticesData('carried', wake.carried, true, 2)
  mesh.setIndices(faces)
  mesh.setEnabled(false)
  const origin = new Vector3(),
    place = new Vector3(),
    air = new Vector2(),
    phase = new Vector4(),
    stir = new Vector4()
  let last = NaN,
    lastX = NaN,
    lastZ = NaN
  return {
    restart() {
      last = NaN
      wake.restart()
      mesh.setEnabled(false)
    },
    update(frame: OceanFrame, waves: readonly number[], blasts: readonly Blast[] = []) {
      const {
        offset: [x, z],
        time,
        sun,
      } = frame
      if (time !== last || lastX !== x || lastZ !== z) {
        last = time
        lastX = x
        lastZ = z
        wake.update(frame, emitters(frame), waves, blasts)
        if (wake.active) map.update(wake.pixels)
        if (wake.emitted) {
          mesh.updateVerticesData('launch', wake.launch)
          mesh.updateVerticesData('impulse', wake.impulse)
          mesh.updateVerticesData('carried', wake.carried)
        }
      }
      mesh.setEnabled(wake.mist)
      if (wake.mist)
        shader
          .setVector3('origin', origin.set(x - wake.originX, time - wake.start, z - wake.originZ))
          .setVector2('air', air.set(wake.airX, wake.airZ))
          .setVector3('sun', sun)
      if (wake.active) {
        const u = x - wake.east + wake.slideX
        const v = z - wake.south + wake.slideZ
        const t = time - wake.start
        water.setVector4(
          'washPhase',
          phase.set(
            (u / span) % 2,
            (v / span) % 2,
            (u * 1.21 + v * 0.87 - 3.82 * t) % (Math.PI * 2),
            (v * 1.65 - u * 0.57 - 4.14 * t) % (Math.PI * 2),
          ),
        )
      }
      water.setVector4('stir', stir.set(...(wake.stir as [number, number, number, number])))
      water.setVector3('washOrigin', place.set(x - wake.east, z - wake.south, 1 / span))
      return wake.active ? 1 : 0
    },
    dispose() {
      mesh.dispose()
      shader.dispose()
      map.dispose()
    },
  }
}
