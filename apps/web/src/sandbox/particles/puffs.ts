import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { softEdge } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import type { Airflow } from './airflow'
import { blend, inkGLSL } from './ink'
import { turbulenceOf } from './noise'

// Dust, snow, mist, steam and smoke as soft lit bodies. Each is a parcel of
// air that carries fine matter. The parcels live on the site chart and drift
// with the shared airflow, so wash, wind and wakes move them by themselves.

export type Puff = {
  /** Place on the site chart: east, up, south. */
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  age: number
  life: number
  size: number
  /** Widening in m/s once the parcel has slowed down. */
  spread: number
  /** Optical depth times area, so a growing parcel thins. */
  matter: number
  tone: readonly [number, number, number]
  /** Upward pull of warm gas, m/s2 while young. */
  lift: number
  seed: number
  floor: number
}
export const puffLimit = 420
const stride = 12

const vertexSource = String.raw`
precision highp float;
attribute vec2 position;
attribute vec4 place,state,tone;   // centre and size | age, seed, optical depth, height over the ground | albedo, spare
uniform mat4 view,projection;
varying vec2 vAt;
varying vec4 vState;
varying vec3 vTone,vCentre;
varying float vDeep,vSize;
void main(){
  vec4 c=view*vec4(place.xyz,1.);
  float deep=-c.z,size=place.w;
  if(deep<.4){gl_Position=vec4(2.,2.,2.,1.);return;}
  vAt=position*1.12;
  // A parcel in front of the lens would hide everything and cost most.
  float near=smoothstep(.25,1.3,deep/size)*smoothstep(1.,5.,deep);
  vState=vec4(state.xy,state.z*near,state.w);
  vTone=tone.rgb;vSize=size;vCentre=place.xyz;
  c.xy+=vAt*size;
  vDeep=deep;
  gl_Position=near<=.004?vec4(2.,2.,2.,1.):projection*c;
}`

const fragmentSource =
  String.raw`
precision highp float;
precision highp sampler3D;
varying vec2 vAt;
varying vec4 vState;
varying vec3 vTone,vCentre;
varying float vDeep,vSize;
uniform sampler3D eddies;
uniform mat4 view;
uniform vec3 sunward,sunLight,skyLight,flameAt,flameLight,airTint;
uniform vec4 fog;
` +
  inkGLSL +
  softEdge +
  String.raw`
float bodyAt(vec2 q,float seed,float age,float lod){
  float r2=dot(q,q);
  if(r2>1.25)return 0.;
  float turn=seed*6.2832+age*.35*(seed-.5);
  mat2 m=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
  vec3 at=vec3(m*q*.23,age*.045)+vec3(seed*7.13,seed*3.71,seed*5.37);
  vec4 n=textureLod(eddies,at,lod);
  float fine=textureLod(eddies,at*3.1+.37,lod).g;
  float ball=1.-r2;
  return max(0.,ball*1.35-.95*(1.-n.g)-.38*(1.-fine)*(.35+r2)+.1*(n.r-.5));
}
void main(){
  float seed=vState.y,age=vState.x;
  float d=bodyAt(vAt,seed,age,0.);
  if(d<=.004)discard;
  float edge=softEdge(vDeep,max(.4,vSize*.55));
  float cover=(1.-exp(-d*vState.z*2.2))*edge;
  if(cover<.004)discard;
  // Light that reaches this spot has crossed the part of the body toward the
  // sun, and the cloud around it.
  vec3 s=mat3(view)*sunward;
  float toward=bodyAt(vAt+s.xy*.34,seed,age,1.);
  float shade=exp(-(toward*1.7+max(0.,-s.z)*.25)*min(2.5,vState.z)*1.15);
  float deepIn=smoothstep(0.,vSize*1.4,vState.w+vAt.y*vSize);
  float facing=.62+.38*dot(normalize(vec3(vAt,.75)),s);
  float forward=.8+1.5*pow(max(0.,-s.z*.98),5.)*exp(-vState.z*d);
  vec3 light=sunLight*.3183*(shade*facing*forward+.13)+skyLight*(.55+.45*deepIn);
  vec3 gap=flameAt-vCentre;
  light+=flameLight/(dot(gap,gap)+vSize*vSize*.6)*.3183*(.35+.65*exp(-d*vState.z));
  vec3 seen=vTone*light;
  float clear=exp(-pow(fog.x*vDeep,2.));
  seen=mix(airTint,seen,clear);
  gl_FragColor=ink(seen*cover,cover);
}`

export function createPuffs(scene: Scene) {
  const pipeline = pipelineOf(scene)
  const material = new ShaderMaterial('Dust, steam and smoke', scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'place', 'state', 'tone'],
    uniforms: ['view', 'projection', 'sunward', 'sunLight', 'skyLight', 'flameAt', 'flameLight', 'airTint', 'fog'],
    samplers: ['eddies', 'surfaceGuide'],
    needAlphaBlending: true,
  })
  blend(material)
  material.setTexture('eddies', turbulenceOf(scene))
  const release = pipeline?.soften(material)
  const mesh = new Mesh('Dust, steam and smoke', scene)
  mesh.setVerticesData('position', new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), false, 2)
  mesh.setIndices([0, 1, 2, 0, 2, 3])
  const data = new Float32Array(puffLimit * stride)
  const buffer = new Buffer(scene.getEngine(), data, true, stride, false, true)
  mesh.setVerticesBuffer(buffer.createVertexBuffer('place', 0, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('state', 4, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('tone', 8, 4))
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  const live: Puff[] = []
  const sky = new Vector3(), tint = new Vector3()
  let turn = 0

  function step(dt: number, air: Airflow) {
    const [ox, oy, oz] = air.origin
    turn++
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i]
      p.age += dt
      if (p.age >= p.life) {
        live[i] = live[live.length - 1]
        live.pop()
        continue
      }
      // The field changes slowly along a parcel's way, so ask it in turns.
      if ((i + turn) % 3 === 0) {
        const [x, y, z] = air.at([p.x - ox, p.y - oy, p.z - oz])
        const k = 1 - Math.exp(-dt * 3 * (p.age < 1 ? 3.2 : 1.6))
        const speed = Math.hypot(x, z)
        p.vx += (x - p.vx) * k
        p.vz += (z - p.vz) * k
        // Wash along the ground curls upward where it slows down.
        p.vy += (y + Math.min(6.5, 0.2 * speed) * (0.25 + 1.5 * p.seed * p.seed) + p.lift * Math.exp(-p.age * 0.45) - p.vy) * k
      }
      p.x += p.vx * dt
      p.y = Math.max(p.floor + p.size * 0.22, p.y + p.vy * dt)
      p.z += p.vz * dt
      p.size += dt * (p.spread + 0.07 * Math.hypot(p.vx, p.vy, p.vz)) * Math.max(0.25, 1 - p.size / 34)
    }
  }

  const order: { p: Puff; deep: number; thick: number }[] = []
  function draw(air: Airflow, flame?: { at: Vector3; light: Vector3 }) {
    const camera = scene.activeCamera
    mesh.setEnabled(live.length > 0 && !!camera)
    if (!live.length || !camera) return
    const [ox, oy, oz] = air.origin, m = camera.getViewMatrix().m, lens = camera.getProjectionMatrix().m
    order.length = 0
    let screens = 0
    for (const p of live) {
      const x = p.x - ox, y = p.y - oy, z = p.z - oz
      const deep = -(x * m[2] + y * m[6] + z * m[10] + m[14])
      if (deep < 0.4) continue
      const u = (Math.abs(x * m[0] + y * m[4] + z * m[8] + m[12]) - p.size * 1.1) * lens[0]
      const v = (Math.abs(x * m[1] + y * m[5] + z * m[9] + m[13]) - p.size * 1.1) * lens[5]
      if (u > deep || v > deep) continue
      const t = p.age / p.life
      const show = Math.min(1, p.age * 2.4 + 0.05) * (1 - t) * (1 - t * t)
      const thick = Math.min(4, (p.matter / (p.size * p.size)) * show)
      if (thick < 0.006) continue
      screens += Math.min(1, (lens[0] * lens[5] * p.size * p.size) / (deep * deep)) * (deep < p.size ? 0.3 : 1)
      order.push({ p, deep, thick })
    }
    // Never paint the picture more often than this. The rest get thicker.
    const share = Math.min(1, 9 / Math.max(0.001, screens))
    let n = 0
    order.sort((a, b) => b.deep - a.deep)
    for (const { p, thick } of order) {
      if (share < 1 && (p.seed * 97.31) % 1 > share) continue
      data.set([p.x - ox, p.y - oy, p.z - oz, p.size, p.age, p.seed, thick / share, p.y - p.floor, ...p.tone, 0], n++ * stride)
    }
    mesh.setEnabled(n > 0)
    if (!n) return
    buffer.updateDirectly(data, 0, n)
    mesh.forcedInstanceCount = n
    const f = pipeline?.frame, c = scene.fogColor
    if (f) material.setVector3('sunward', f.sunward).setColor3('sunLight', f.sun)
    const lin = (v: number) => (v ** 2.2 * 0.6) / Math.max(0.12, 1.05 - v ** 2.2)
    tint.set(lin(c.r), lin(c.g), lin(c.b))
    tint.scaleToRef(0.62, sky)
    material.setVector3('skyLight', sky).setVector3('airTint', tint)
    material.setVector4('fog', { x: scene.fogMode ? scene.fogDensity : 0, y: 0, z: 0, w: 0 } as never)
    material.setVector3('flameAt', flame?.at ?? Vector3.ZeroReadOnly)
    material.setVector3('flameLight', flame?.light ?? Vector3.ZeroReadOnly)
  }
  return {
    live,
    add(p: Puff) {
      if (live.length >= puffLimit) {
        // The oldest parcel is the faintest.
        let old = 0
        for (let i = 1; i < live.length; i++) if (live[i].age / live[i].life > live[old].age / live[old].life) old = i
        live[old] = p
      } else live.push(p)
    },
    clear: () => void (live.length = 0),
    hide: () => mesh.setEnabled(false),
    step,
    draw,
    dispose() {
      release?.()
      mesh.dispose()
      buffer.dispose()
      material.dispose()
    },
  }
}
