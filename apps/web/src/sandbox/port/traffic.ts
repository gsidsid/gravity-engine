import { position, type Circuit } from './schedule'
import { rangeShift } from '../dispatch/duties'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { type Yard, type Motion, type Pose, dawn, slab, elevation } from './fabrication'
import { Works, cream, blue, carbon, concrete, safety, tile } from './kit'
import { motor, type MotorRole, type Terminal } from '../motorpool/index'
import { traction, type Travel, type Odometer } from '../motorpool/traction'
import { frames, belted, offset as rollingOffset } from '../motorpool/chassis'
import { districts } from './layout'
import { thicknessOf } from '../light/haze'

// Projectors follow the physical nose and tail of the vehicle assigned to
// each track. The keys die with the port even after a flight scene swap.
const assigned = new WeakMap<Motion, { role: MotorRole; site: Terminal; reversible: boolean }>()
export function assignedRole(track: Motion): MotorRole | undefined {
  return assigned.get(track)?.role
}
export function assignedSite(track: Motion): Terminal | undefined {
  return assigned.get(track)?.site
}
export function assignVehicle(
  track: Motion,
  role: MotorRole,
  travel?: Travel,
  lap?: number,
  site: Terminal = 'range',
  reversible = false,
) {
  assigned.set(track, { role, site, reversible })
  if (travel) traction(track, role, travel, lap, site)
}

export { timetable, type Circuit, type Checkpoint } from './schedule'
const bend = Math.PI * 0.5
const lanes = 'Surface • service lanes'
const module = 6.47
// The road is a slab laid on the apron. Its sides slope down to the ground,
// a little below it, so that nothing shows under the edge.
const half = 4.4085,
  foot = 0.52,
  sink = 0.2
type Place = (across: number, up: number, along: number) => [number, number, number]
function carriageway(g: Works, at: Place, long: number, spill: number) {
  const strip = (id: number, u: number, up: number, w: number, share: number, color: number) => {
    const v = 0.5 * (long * share + (share === 1 ? spill : 0))
    g.sheet(
      id,
      color,
      [at(u - w / 2, up, -v), at(u + w / 2, up, -v), at(u + w / 2, up, v), at(u - w / 2, up, v)],
      [0, 1, 0],
    )
  }
  strip(tile.deck, 0, 0, 2 * half, 1, 0x776f63)
  strip(0, -2.981, 0.021, 0.164, 1, safety)
  strip(0, 3.226, 0.021, 0.132, 1, cream)
  strip(0, 2.807, 0.031, 0.109, 0.48, cream)
  for (const u of [-0.817, 0.917]) strip(0, u, 0.019, 0.387, 1, 0x4f4f48)
  const v = 0.5 * (long + spill)
  for (const s of [-1, 1])
    g.sheet(
      0,
      0x5f5b52,
      [
        at(s * half, 0, -v),
        at(s * (half + foot), -sink, -v),
        at(s * (half + foot), -sink, v),
        at(s * half, 0, v),
      ],
      [s * 0.36, 0.93, 0],
    )
}
function straight(g: Works) {
  carriageway(g, (u, y, v) => [u, y, v], module, 0.364)
}
/** One piece of a bend. Its ends point at the centre of the turn, so that
 * neighbours meet along their whole width. */
function curve(radius: number, angle: number) {
  const cuts = 3
  return (g: Works) => {
    for (let i = 0; i < cuts; i++) {
      const mid = (angle * (i + 0.5)) / cuts - angle / 2
      const at: Place = (u, y, v) => {
        const a = mid + v / radius
        return [(radius + u) * Math.cos(a) - radius, y, (radius + u) * Math.sin(a)]
      }
      carriageway(g, at, (radius * angle) / cuts, 0)
    }
  }
}
function pave(y: Yard, c: Circuit) {
  const { width: a, depth: b, radius: r } = c
  let from = 0
  for (let i = 0; i < 4; i++) {
    for (const turning of [false, true]) {
      const long = turning ? bend * r : 2 * ((i % 2 ? a : b) - r)
      const n = Math.ceil(long / module - 1e-6)
      const poses: Pose[] = []
      for (let k = 0; k < n; k++) {
        const p = position(c, from + ((k + 0.5) * long) / n)
        if (r < 9 && Math.abs(p[2] - c.z) > b - 12) continue
        poses.push(p)
      }
      if (turning) y.order(`${lanes} • bend ${r}`, curve(r, bend / n), ...poses)
      else y.order(lanes, straight, ...poses)
      from += long
    }
  }
}

export function serviceCircuits() {
  const street: Circuit[] = []
  for (const [i, [x, z]] of districts.launch.entries()) {
    street.push({
      x,
      z,
      width: i ? 211 : 191,
      depth: i ? 257 : 239,
      radius: 38,
      y: elevation(x, z) + 0.184,
    })
  }
  const [[x, z]] = districts.gate
  street.push({ x, z, width: 132, depth: 269, radius: 23, y: elevation(x, z) + 0.186 })
  for (const [x, z, u, v] of districts.taxi) {
    street.push({ x, z, width: u - 4, depth: v - 14, radius: u - 4, y: 0.192 })
  }
  return street
}

/** Exact footprint test for an axis-aligned delivery area and the
 * rounded road. In each quadrant the signed distance is monotone in
 * each absolute coordinate. Its extrema over the rectangle therefore
 * occur at the nearest point to the centre and the farthest corner. */
export function streetOccupied(
  streets: readonly Circuit[],
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  h: number,
) {
  for (const road of streets) {
    if (y > road.y + 4.5 || y + h < road.y) continue
    const dx = Math.abs(x - road.x),
      dz = Math.abs(z - road.z)
    const r = road.radius
    const radius = (u: number, v: number) => {
      const a = u - road.width + r,
        b = v - road.depth + r
      return Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(Math.max(a, b), 0) - r
    }
    const near = radius(Math.max(0, dx - rx), Math.max(0, dz - rz))
    const far = radius(dx + rx, dz + rz)
    // Collector strips are 8.817 m wide. The widest road master is
    // 3.9 m across. This includes the end swing on the curved corners.
    if (near < 4.41 && far > -4.41) return true
  }
  return false
}

export function traffic(y: Yard) {
  const refuel: Motion[] = [],
    trucks: Motion[] = [],
    cargo: Motion[] = [],
    tenders: Motion[] = []
  const odometers = new WeakMap<Motion, Odometer>()
  const street = serviceCircuits()
  for (const [i, c] of street.entries()) {
    pave(y, c)
    for (const [j, { at, odometer }] of rangeShift(c, i).entries()) {
      const fleet = i < 3 && j % 5 < 4 ? cargo : j % 3 === 2 ? tenders : j % 2 ? refuel : trucks
      fleet.push(at)
      odometers.set(at, odometer)
    }
  }
  const termini: Pose[] = []
  for (const [x, z, , v] of districts.taxi)
    for (const end of [-1, 1]) {
      termini.push([x, 0, z + end * (v - 19), end > 0 ? 0 : 2])
    }
  y.order(
    'Surface • turning bays',
    (g) => {
      g.roof(tile.platform, 0, 0.141, 0, 17.443, 29.146)
      slab(g, concrete, [0, 0.271, -3.1], [2.021, 0.631, 7.442], 0.511)
      for (const z of [-5, -1]) {
        g.pipe(blue, [0, 0.47, z], [0, 3.617, z], 0.161, 7)
        g.box(carbon, [0, 3.61, z], [1.619, 0.417, 0.641])
        g.lamp([0, 3.876, z], dawn, 2.899)
      }
    },
    ...termini,
  )
  // A timetable is shared by a family of vehicles. Partition tracks into
  // a few instanced prototypes so alternate loads keep their identity when
  // the pilot scrubs time or returns to the same approach.
  type Order = [MotorRole, number, number]
  function route(motions: Motion[], ...models: Order[]) {
    for (const [i, [role, paint, variant]] of models.entries()) {
      const group = motions.filter((_, j) => j % models.length === i)
      if (!group.length) continue
      const name = 'Surface • ' + role + ' ' + variant
      for (const track of group) assignVehicle(track, role, odometers.get(track))
      y.motion(name, (g) => motor(g, role, { paint, variant, detail: 'road' }), ...group)
      y.detail(name, (g) => motor(g, role, { paint, variant }), 55)
    }
  }
  route(cargo, ['carrier', blue, 0], ['carrier', safety, 1], ['carrier', 0x944329, 2])
  route(refuel, ['tanker', cream, 0], ['tanker', 0x6c8b96, 2])
  route(trucks, ['cargo', safety, 0], ['tug', 0x9ab0a1, 1], ['cargo', 0x775332, 2])
  route(tenders, ['service', 0xad4226, 2], ['crane', 0xd5953d, 0])
  return [...cargo, ...refuel, ...trucks, ...tenders]
}

// A short-range projector for contact, tail lamps and low-beam spill.
// The same analytic track drives the geometry, optics and diffuse footprint.
export function contact(scene: Scene, root: TransformNode, trucks: Motion[]) {
  const mat = new ShaderMaterial(
    'Surface • tyre contact and dipped beams',
    scene,
    {
      vertexSource: String.raw`
      precision highp float;
      attribute vec3 position;
      attribute vec2 uv;
      attribute vec3 chassis;
      attribute vec4 axle;
      attribute vec4 cone;
      varying vec4 lowBeam;
      varying vec4 centers;
      uniform mat4 worldViewProjection;
      varying vec2 local;
      varying vec3 body;
      varying float away;
      void main(){
        local=uv;
        body=chassis;
        centers=axle;
        lowBeam=cone;
        gl_Position=worldViewProjection*vec4(position,1.);
        away=gl_Position.w;
      }`,
      fragmentSource: String.raw`
      precision highp float;
      uniform float air;
      varying vec2 local;
      varying vec3 body;
      varying float away;
      varying vec4 centers;
      varying vec4 lowBeam;
      void main(){
        float x=abs(local.x),z=local.y;
        float width=body.x, nose=body.y, tail=body.z;
        vec2 d=vec2(.93*x/width,(2.*z-nose-tail)/(nose-tail));
        float occlusion=.77*exp(-.49*dot(d,d))*(1.-smoothstep(.87,1.24,abs(d.y)));
        vec4 stations=abs(centers-vec4(z));
        float gap=min(min(stations.x,stations.y),min(stations.z,stations.w));
        if(centers.w > 95.) gap=max(0.,max(centers.x-z,z-centers.y));
        vec2 patchDist=vec2(x-lowBeam.w,gap);
        float hard=1.-smoothstep(.154,.34,length(patchDist*vec2(1.,1.19)));
        float penumbra=exp(-3.5*dot(patchDist,patchDist));
        occlusion=1.-(1.-occlusion)*(1.-hard*.94)*(1.-penumbra*.674);
        float k=clamp(z-nose+.07,0.,18.);
        float u=(x-width+.387-.083*k)/(.516+.271*k);
        float head=exp(-u*u)*smoothstep(-.6,1.23,z-nose)*(1.-smoothstep(2.1,17.,k));
        vec2 rear=vec2(x-width+.349,z-tail+.023);
        float stop=exp(-1.1*rear.x*rear.x-.572*rear.y*rear.y);
        vec3 spill=head*lowBeam.rgb+stop*vec3(.244,.036,.009);
        gl_FragColor=vec4(spill,occlusion)*exp(-air*away);
      }`,
    },
    {
      attributes: ['position', 'uv', 'chassis', 'axle', 'cone'],
      uniforms: ['worldViewProjection', 'air'],
      needAlphaBlending: true,
    },
  )
  const haze = thicknessOf(scene)
  mat.onBindObservable.add(() => mat.getEffect()?.setFloat('air', haze.value))
  mat.alphaMode = Constants.ALPHA_PREMULTIPLIED_PORTERDUFF
  mat.backFaceCulling = false
  mat.disableDepthWrite = true
  mat.zOffset = -1.74
  mat.zOffsetUnits = -2.1
  const mesh = new Mesh('Surface • moving light pools', scene)
  const p = new Float32Array(12 * trucks.length),
    uv: number[] = [],
    chassis: number[] = [],
    axle: number[] = [],
    cone: number[] = [],
    idx: number[] = []
  for (let j = 0; j < trucks.length; j++) {
    const i = j * 4
    const { role, site } = assigned.get(trucks[j]) ?? { role: 'tanker', site: 'range' }
    const { half, nose, tail, axles } = frames[role]
    const belt = belted(role, site)
    const footprint = belt
      ? [axles[0], axles.at(-1)!, 100, 100]
      : [axles[0], axles[1], axles[2], axles[3] ?? axles[2]]
    const spectrum =
      role === 'tug' || role === 'service'
        ? [0.154, 0.192, 0.233]
        : role === 'cargo' || role === 'carrier'
          ? [0.173, 0.194, 0.217]
          : [0.236, 0.18, 0.101]
    for (let j = 0; j < 4; j++) {
      axle.push(...footprint)
      cone.push(...spectrum, rollingOffset(role, site))
    }
    uv.push(-8, tail - 5, 8, tail - 5, 8, nose + 18, -8, nose + 18)
    for (let k = 0; k < 4; k++) chassis.push(half, nose, tail)
    idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  mesh.setVerticesData('position', p, true)
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('chassis', chassis, false, 3)
  mesh.setVerticesData('axle', axle, false, 4)
  mesh.setVerticesData('cone', cone, false, 4)
  mesh.setIndices(idx)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.parent = root
  mesh.material = mat
  mesh.isPickable = false
  return {
    update(t: number) {
      let m = 0,
        n = 0
      for (const truck of trucks) {
        const [x, y, z, angle = 0, , , , across = 0, grade = 0] = truck(t),
          future = assigned.get(truck)?.reversible ? truck(t + 0.15) : undefined,
          reversing =
            future &&
            (future[0] - x) * Math.sin(angle * bend) + (future[2] - z) * Math.cos(angle * bend) < -1e-5,
          a = (angle + (reversing ? 2 : 0)) * bend,
          co = Math.cos(a),
          si = Math.sin(a)
        for (let i = 0; i < 4; i++) {
          const u = uv[m++],
            v = uv[m++]
          p[n++] = x + co * u + si * v
          p[n++] = y + 0.036 + (reversing ? -1 : 1) * (u * across + v * grade)
          p[n++] = z - si * u + co * v
        }
      }
      mesh.updateVerticesData('position', p)
    },
    dispose() {
      mat.dispose()
    },
  }
}
