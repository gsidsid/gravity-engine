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
  /** The most optical depth one body may show. Thin matter needs many of them. */
  most?: number
  tone: readonly [number, number, number]
  /** Upward pull of warm gas, m/s2 while young. */
  lift: number
  seed: number
  /** Height of the ground below it, and how fast that rises along its way. */
  floor: number
  /** Vertical speed of the terrain under this parcel. */
  climb?: number
  dawn?: number
}
/** The burning exhaust: its light, and the line it burns along. */
export type Flame = { at: Vector3; light: Vector3; from: Vector3; along: Vector3; length: number }
export const puffLimit = 420
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const stride = 16

const vertexSource = String.raw`
precision highp float;
attribute vec2 position;
attribute vec4 place,state,tone,motion; // centre and size | age, seed, optical depth, height over the ground | albedo, share | velocity
uniform mat4 view,projection;
uniform vec3 sunward;
varying vec2 vAt;
varying vec4 vState;
varying vec4 vTone;
varying vec3 vCentre,vSun;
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
  vTone=tone;vSize=size;vCentre=place.xyz;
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
varying vec4 vTone;
varying vec3 vCentre,vSun;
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
  float rim=1.-smoothstep(.7,1.12,dot(q,q));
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
  float left=max(0.,ball*(1.+.5*ball)-2.35*(1.-n)*(1.15-.55*ball)+.12);
  // Thins out gently, so that neighbours run into one cloud.
  return left*left/(left+.3)*ball*rim*2.2;
}
void main(){
  float seed=vState.y,age=vState.x;
  float d=bodyAt(vAt,seed,age,true);
  if(d<=.002)discard;
  float edge=softEdge(vDeep,max(.6,vSize*1.1));
  // Water is not in the surface guide, so also fade toward the height it rose from.
  float stands=smoothstep(-.02,.5,vState.w/vSize+vRise);
  float cover=(1.-exp(-d*vState.z*vTone.a*2.6))*smoothstep(0.,1.,edge)*stands;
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
  vec3 light=sunLight*.3183*(shade*facing*forward*(.45+.55*deepIn)+.1)+skyLight*(.55+.45*deepIn)*(.7+.3*exp(-toward*3.2*min(1.5,vState.z)));
  // Snow absorbs next to nothing: light bounces on inside the cloud until it is
  // as pale as the snow below.
  light+=skyLight*.7*pow(vTone.rgb,vec3(4.));
  vec3 gap=flameAt-vCentre;
  light+=flameLight/(dot(gap,gap)+vSize*vSize*.6)*.3183*(.35+.65*exp(-d*vState.z));
  vec3 seen=vTone.rgb*light*(.72+.56*grain);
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
  // One layer behind the exhaust and one in front of it, so that dust covers
  // the flames it stands before.
  function layer(name: string) {
    const mesh = new Mesh(name, scene)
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
    return { mesh, data, buffer, n: 0 }
  }
  const back = layer('Dust, steam and smoke'), front = layer('Dust, steam and smoke before the exhaust')
  const layers = [back, front]
  const live: Puff[] = []
  const sky = new Vector3(), tint = new Vector3()
  let turn = 0, crowd = 1

  /** `heightAt` is the drawn ground on the site chart, where there is one near. */
  function step(dt: number, air: Airflow, gravity = 9.81, heightAt?: (east: number, south: number) => number) {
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
        if (heightAt && (i + turn) % 3 === 0) {
          const h = heightAt(p.x, p.z)
          if (Number.isFinite(h)) p.floor = h - 1
        }
        if (p.y < p.floor && p.vy < 0) p.life = Math.min(p.life, p.age)
        continue
      }
      // The field changes slowly along a parcel's way, so ask it in turns.
      if ((i + turn) % 3 === 0) {
        if (heightAt && p.y < p.floor + 3 * p.size + 4) {
          // Look a little ahead, so that a body rides over the ground and not into it.
          const floor = heightAt(p.x, p.z), ahead = heightAt(p.x + p.vx * 0.2, p.z + p.vz * 0.2)
          if (Number.isFinite(floor)) p.floor = floor
          p.climb = Number.isFinite(floor) && Number.isFinite(ahead) ? Math.max(-60, Math.min(60, (ahead - p.floor) * 5)) : 0
        }
        else p.climb = 0
        const above = Math.max(0, p.y - p.floor)
        const [x, y, z, rule] = air.at([p.x - ox, p.y - oy, p.z - oz])
        const k = 1 - Math.exp(-dt * 3 * (p.age < 1 ? 3.2 : 1.6))
        // Wind is slower near the ground, so what has risen runs ahead and a
        // cloud is drawn out as it drifts.
        const drag = 1 - 0.5 * (1 - rule) * Math.exp(-above / 6)
        p.vx += (x * drag - p.vx) * k
        p.vz += (z * drag - p.vz) * k
        // Fast wash clings to the ground. Where it slows it curls up, and what
        // is left without a push slowly settles.
        const speed = Math.hypot(x, z)
        const curl = 6.5 * smooth(26, 10, speed) * smooth(2, 7, speed) * rule * 1.6 * (0.2 + p.seed * p.seed)
        const free = 1 - Math.min(1, rule * 1.4) * Math.exp(-above / (2 + p.size))
        const sinks = 0.5 * (1 - rule) * smooth(0.3, 0.8, p.age / p.life)
        p.vy += (y * free + curl + p.lift * Math.exp(-p.age * 0.45) * (1 - smooth(8, 24, speed)) - sinks - p.vy) * k
      }
      // Near the ground the air follows its shape.
      const rise = (p.climb ?? 0) * Math.exp(-Math.max(0, p.y - p.floor) / (4 + 1.5 * p.size))
      p.floor += (p.climb ?? 0) * dt
      p.x += p.vx * dt
      p.y = Math.max(p.floor + p.size * 0.22, p.y + (p.vy + rise) * dt)
      p.z += p.vz * dt
      p.size += dt * (p.spread + 0.05 * Math.hypot(p.vx, p.vy, p.vz)) * Math.max(0.25, 1 - p.size / 34)
    }
  }

  const sight = new Vector3()
  /** Share of a body that stands before the exhaust, 0 to 1. */
  function before(x: number, y: number, z: number, size: number, eye: Vector3, flame: Flame) {
    // Where the line of sight through the body passes closest to the jet.
    sight.set(x - eye.x, y - eye.y, z - eye.z)
    const far = sight.length()
    if (far < 0.01) return 1
    sight.scaleInPlace(1 / far)
    const { from, along, length } = flame
    const wx = eye.x - from.x, wy = eye.y - from.y, wz = eye.z - from.z
    const b = sight.x * along.x + sight.y * along.y + sight.z * along.z
    const d = sight.x * wx + sight.y * wy + sight.z * wz
    const e = along.x * wx + along.y * wy + along.z * wz
    const t = Math.min(length, Math.max(0, (e - b * d) / Math.max(1e-4, 1 - b * b)))
    const jet = b * t - d, band = size * 0.5 + 1.5
    const w = Math.min(1, Math.max(0, 0.5 + (jet - far) / (2 * band)))
    return w * w * (3 - 2 * w)
  }

  /** How much of the way from the eye to the ship a body covers, 0 to 1. The ship
   * and its jets must stay readable in the cloud they raise. */
  function covers(x: number, y: number, z: number, size: number, eye: Vector3, ship: Vector3) {
    sight.set(ship.x - eye.x, ship.y - eye.y, ship.z - eye.z)
    const far = sight.length()
    if (far < 0.01) return 0
    sight.scaleInPlace(1 / far)
    const wx = x - eye.x, wy = y - eye.y, wz = z - eye.z
    const along = Math.max(0, wx * sight.x + wy * sight.y + wz * sight.z)
    const off = Math.hypot(wx - along * sight.x, wy - along * sight.y, wz - along * sight.z)
    // The outline of the ship as wide as it looks from there, about 9 m around.
    const w = Math.min(1, Math.max(0, 1.6 - off / (size + (9 * along) / far)))
    return w * w * (3 - 2 * w)
  }

  /** Light from the sky, and the colour of the air in between. */
  function lighting() {
    const c = scene.fogColor, lin = (v: number) => (v ** 2.2 * 0.6) / Math.max(0.12, 1.05 - v ** 2.2)
    tint.set(lin(c.r), lin(c.g), lin(c.b))
    // Light reaches a cloud from all of the sky, so it is paler than the haze at
    // the horizon, most of all when that is blue with depth.
    const even = 0.3 * tint.x + 0.59 * tint.y + 0.11 * tint.z
    sky.set(even, even, even)
    Vector3.LerpToRef(tint, sky, 0.6, sky)
    sky.scaleInPlace(0.8)
    return { sky, tint }
  }

  const order: { p: Puff; deep: number; thick: number }[] = []
  function draw(air: Airflow, flame?: Flame) {
    const camera = scene.activeCamera
    if (!live.length || !camera) return hide()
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
      const show = smooth(-0.1, 1, p.age / (p.dawn ?? 0.9)) * (1 - t) * (1 - t * t)
      const thick = Math.min(2, (p.matter / (p.size * p.size)) * show)
      if (thick < 0.006) continue
      screens += Math.min(1, (lens[0] * lens[5] * p.size * p.size) / (deep * deep)) * (deep < p.size ? 0.3 : 1)
      order.push({ p, deep, thick })
    }
    // Never paint the picture more often than this. The rest get thicker.
    // It changes slowly and each body fades by itself, so that none blinks.
    const room = Math.min(1, 11 / Math.max(0.001, screens))
    crowd = Math.min(room, crowd + (room - crowd) * 0.12)
    const share = crowd
    const eye = camera.globalPosition
    back.n = front.n = 0
    order.sort((a, b) => b.deep - a.deep)
    for (const { p, thick } of order) {
      const kept = share < 1 ? smooth(0, 0.25 * share, share * 1.25 - ((p.seed * 97.31) % 1)) : 1
      if (kept < 0.01) continue
      const x = p.x - ox, y = p.y - oy, z = p.z - oz
      const ahead = flame ? before(x, y, z, p.size, eye, flame) : 0
      const seen = flame ? thick * (1 - 0.8 * ahead * covers(x, y, z, p.size, eye, flame.at)) : thick
      // A cloud is dense because many bodies overlap, not because one is solid.
      const most = p.most ?? 2, depth = kept * most * (1 - Math.exp(-seen / share / most))
      for (const l of layers) {
        const part = l === front ? ahead : 1 - ahead
        if (part > 0.01) l.data.set([x, y, z, p.size, p.age, p.seed, depth, p.y - p.floor, ...p.tone, part, p.vx, p.vy, p.vz, 0], l.n++ * stride)
      }
    }
    for (const { mesh, buffer, data, n } of layers) {
      mesh.setEnabled(n > 0)
      if (!n) continue
      buffer.updateDirectly(data, 0, n)
      mesh.forcedInstanceCount = n
    }
    // Blended meshes are drawn from far to near. The shader ignores these places.
    back.mesh.position.set(eye.x, eye.y - 1e5, eye.z)
    front.mesh.position.copyFrom(eye)
    const f = pipeline?.frame
    if (f) material.setVector3('sunward', f.sunward).setColor3('sunLight', f.sun)
    lighting()
    material.setVector3('skyLight', sky).setVector3('airTint', tint)
    material.setVector4('fog', { x: scene.fogMode ? scene.fogDensity : 0, y: 0, z: 0, w: 0 } as never)
    material.setVector3('flameAt', flame?.at ?? Vector3.ZeroReadOnly)
    material.setVector3('flameLight', flame?.light ?? Vector3.ZeroReadOnly)
  }
  function hide() {
    for (const l of layers) l.mesh.setEnabled(false)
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
    clear() { live.length = 0; crowd = 1; turn = 0 },
    hide,
    step,
    draw,
    lighting,
    dispose() {
      release?.()
      for (const l of layers) {
        l.mesh.dispose()
        l.buffer.dispose()
      }
      material.dispose()
    },
  }
}
