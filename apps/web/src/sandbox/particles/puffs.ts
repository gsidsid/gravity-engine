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
const stride = 16

const vertexSource = String.raw`
precision highp float;
attribute vec2 position;
attribute vec4 place,state,tone,motion; // centre and size | age, seed, optical depth, height over the ground | albedo | velocity
uniform mat4 view,projection;
uniform vec3 sunward;
varying vec2 vAt;
varying vec4 vState;
varying vec3 vTone,vCentre,vSun;
varying float vDeep,vSize,vRise;
void main(){
  vec4 c=view*vec4(place.xyz,1.);
  float deep=-c.z,size=place.w;
  if(deep<.4){gl_Position=vec4(2.,2.,2.,1.);return;}
  // Moving air draws a body out along its way.
  vec3 m=mat3(view)*motion.xyz;
  float speed=length(m),swift=smoothstep(2.,14.,speed);
  vec2 way=m.xy/max(.01,length(m.xy));
  if(way.x<0.)way=-way;
  way=normalize(mix(vec2(1.,0.),way,swift)+vec2(1e-4,0.));
  // Even in slack air a cloud is longer one way, each in its own measure.
  float slack=.65*fract(state.y*17.31)*(1.-swift);
  way=normalize(way+vec2(0.,slack*(fract(state.y*41.7)-.5)*1.6));
  float pull=1.+slack+(1.1*smoothstep(3.,30.,speed)+1.3*smoothstep(15.,70.,speed))*length(m.xy)/max(.01,speed);
  vec2 across=vec2(-way.y,way.x);
  vAt=position*1.08;
  // A parcel in front of the lens would hide everything and cost most.
  float near=smoothstep(.5,2.6,deep/size)*smoothstep(1.,5.,deep);
  vState=vec4(state.xy,state.z*near,state.w);
  vTone=tone.rgb;vSize=size;vCentre=place.xyz;
  vec3 s=mat3(view)*sunward;
  vSun=vec3(dot(s.xy,way),dot(s.xy,across),s.z);
  vec2 off=way*vAt.x*pull+across*vAt.y/sqrt(pull);
  vRise=dot(off,view[1].xy);
  c.xy+=off*size;
  vDeep=deep;
  gl_Position=near<=.004?vec4(2.,2.,2.,1.):projection*c;
}`

const fragmentSource =
  String.raw`
precision highp float;
precision highp sampler3D;
varying vec2 vAt;
varying vec4 vState;
varying vec3 vTone,vCentre,vSun;
varying float vDeep,vSize,vRise;
uniform sampler3D eddies;
uniform vec3 sunLight,skyLight,flameAt,flameLight,airTint;
uniform vec4 fog;
` +
  inkGLSL +
  softEdge +
  String.raw`
// Matter along the line of sight through the body. Every scale of eddy turns
// over at its own pace, and eats into the thin rim more than into the middle.
float grain=.5;
float bodyAt(vec2 q,float seed,float age,bool fine){
  float rim=smoothstep(1.12,.7,dot(q,q));
  if(rim<=0.)return 0.;
  float turn=seed*6.2832;
  mat2 m=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
  vec3 at=vec3(m*q*.17,age*.03)+vec3(seed*7.13,seed*3.71,seed*5.37);
  vec4 big=textureLod(eddies,at,0.);
  // Push the outline about, so that no body is round.
  q+=(big.ra-.5)*1.15;
  if(fine){vec4 lobes=textureLod(eddies,at*2.3+vec3(.31,.73,age*.04),0.);q+=(lobes.ra-.5)*.62;}
  float r2=dot(q,q);
  if(r2>=1.)return 0.;
  float n=big.g*.62;
  vec3 warp=vec3(n*.12);
  n+=textureLod(eddies,at*2.7+warp+vec3(0.,0.,age*.05),0.).g*.27;
  n+=fine?textureLod(eddies,at*7.3+warp*2.+vec3(0.,0.,age*.11),0.).r*.17:.085;
  float close=clamp(1.4-vDeep/(vSize*9.),0.,1.);
  if(fine){
    // Wisps that only show when a body fills much of the picture.
    grain=textureLod(eddies,at*11.+warp*4.+vec3(0.,0.,age*.19),0.).b*.6+.2;
    if(close>0.)grain+=(textureLod(eddies,at*31.+warp*8.-vec3(0.,0.,age*.3),0.).b-.5)*.4*close;
    n+=(grain-.5)*mix(.3,.17,close);
  }
  float ball=1.-r2;
  return max(0.,ball*(1.+.5*ball)-2.35*(1.-n)*(1.15-.55*ball))*ball*rim*1.75;
}
void main(){
  float seed=vState.y,age=vState.x;
  float d=bodyAt(vAt,seed,age,true);
  if(d<=.002)discard;
  float edge=softEdge(vDeep,max(.6,vSize*1.1));
  // Water is not in the surface guide, so also fade toward the height it rose from.
  float stands=smoothstep(-.02,.5,vState.w/vSize+vRise);
  float cover=(1.-exp(-d*vState.z*2.6))*smoothstep(0.,1.,edge)*stands;
  if(cover<.003)discard;
  // Light that reaches this spot has crossed the part of the body toward the
  // sun, and the cloud around it.
  float toward=bodyAt(vAt+vSun.xy*.36,seed,age,false);
  float shade=exp(-(toward*3.4+max(0.,-vSun.z)*.3)*min(2.,vState.z)*1.2);
  // Low parts sit in the shade of the whole cloud, not only of their own body.
  float deepIn=smoothstep(-2.,15.,vState.w+vRise*vSize);
  float facing=.86+.14*dot(normalize(vec3(vAt,1.2)),vSun);
  // Fine dust sends most light onward, so it glows against the sun.
  float forward=.75+1.3*pow(max(0.,-vSun.z*.98),5.)*exp(-1.5*vState.z*d);
  vec3 light=sunLight*.3183*(shade*facing*forward*(.45+.55*deepIn)+.1)+skyLight*(.35+.65*deepIn)*(.55+.45*exp(-toward*3.2*min(1.5,vState.z)));
  vec3 gap=flameAt-vCentre;
  light+=flameLight/(dot(gap,gap)+vSize*vSize*.6)*.3183*(.35+.65*exp(-d*vState.z));
  vec3 seen=vTone*light*(.72+.56*grain);
  float clear=exp(-pow(fog.x*vDeep,2.));
  seen=mix(airTint,seen,clear);
  gl_FragColor=body(seen,cover);
}`

export function createPuffs(scene: Scene) {
  const pipeline = pipelineOf(scene)
  const material = new ShaderMaterial('Dust, steam and smoke', scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'place', 'state', 'tone', 'motion'],
    uniforms: ['view', 'projection', 'sunward', 'sunLight', 'skyLight', 'flameAt', 'flameLight', 'airTint', 'fog'],
    samplers: ['eddies', 'surfaceGuide'],
    needAlphaBlending: true,
  })
  blend(material)
  material.setTexture('eddies', turbulenceOf(scene))
  const release = pipeline?.soften(material)
  const mesh = new Mesh('Dust, steam and smoke', scene)
  mesh.setVerticesData('position', new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]))
  mesh.setIndices([0, 1, 2, 0, 2, 3])
  const data = new Float32Array(puffLimit * stride)
  const buffer = new Buffer(scene.getEngine(), data, true, stride, false, true)
  mesh.setVerticesBuffer(buffer.createVertexBuffer('place', 0, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('state', 4, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('tone', 8, 4))
  mesh.setVerticesBuffer(buffer.createVertexBuffer('motion', 12, 4))
  mesh.material = material
  mesh.isPickable = false
  // After every shadow, halo and pane that lies in it.
  mesh.alphaIndex = Infinity
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  const live: Puff[] = []
  const sky = new Vector3(), tint = new Vector3()
  let turn = 0

  function step(dt: number, air: Airflow, gravity = 9.81) {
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
      if (air.thin) {
        // Nothing holds dust up in vacuum. Every grain flies its own arc.
        p.vy -= gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        p.size += dt * p.spread
        if (p.y < p.floor && p.vy < 0) p.life = Math.min(p.life, p.age)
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
      const show = Math.min(1, p.age * 1.1 + 0.02) * (1 - t) * (1 - t * t)
      const thick = Math.min(2, (p.matter / (p.size * p.size)) * show)
      if (thick < 0.006) continue
      screens += Math.min(1, (lens[0] * lens[5] * p.size * p.size) / (deep * deep)) * (deep < p.size ? 0.3 : 1)
      order.push({ p, deep, thick })
    }
    // Never paint the picture more often than this. The rest get thicker.
    const share = Math.min(1, 11 / Math.max(0.001, screens))
    let n = 0
    order.sort((a, b) => b.deep - a.deep)
    for (const { p, thick } of order) {
      if (share < 1 && (p.seed * 97.31) % 1 > share) continue
      data.set([p.x - ox, p.y - oy, p.z - oz, p.size, p.age, p.seed, thick / share, p.y - p.floor, ...p.tone, 0, p.vx, p.vy, p.vz, 0], n++ * stride)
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
