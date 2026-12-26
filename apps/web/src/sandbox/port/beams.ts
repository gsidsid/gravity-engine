import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Motion } from './fabrication'
import { thicknessOf } from '../light/haze'
import { frames, belted, offset as rollingOffset } from '../motorpool/chassis'
import { assigned } from './traffic'

const bend = Math.PI * 0.5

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
