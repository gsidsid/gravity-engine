import { registerReveal } from '../vessel/reveal'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Shell, type V, X, Y, Z, add, mul, along, tau } from '../vessel/geometry'
import { vesselCoating } from '../vessel/environment'
import { flightPaint as p } from '../vessel/finish'
import { airflowOf } from '../particles/airflow'
import { createExhaust } from '../particles/exhaust'
import { attitudeJet } from '../particles/nozzle'
import { pipelineOf } from '../light/pipeline'

type Port = { mount: V; direction: V; command: V }

// The gas exits along direction, so the impulse on the vehicle is opposite.
// Each signed command opens a force-balanced couple, with torque r × -direction.
// On the Z axis mirror both couples across the keel to cancel the roll component.
export function layout(): Port[] {
  const ports: Port[] = []
  for (const sign of [-1, 1]) {
    for (const s of [-1, 1]) {
      const up = sign * s
      ports.push({
        mount: [-5.73, up * 1.424, s * 5.871],
        direction: mul(Y, up),
        command: mul(X, sign),
      })
      ports.push({
        mount: [9.045 * s, 0, up * (s > 0 ? 2.389 : 6.36)],
        direction: mul(Z, up),
        command: mul(Y, sign),
      })
      const pitch = -up
      for (const side of [-1, 1])
        ports.push({
          mount: [
            9.42 * s,
            pitch * (s < 0 ? 1.584 : pitch > 0 ? 2.176 : 1.748),
            side * (s < 0 ? 4.55 : 1.04),
          ],
          direction: mul(Y, pitch),
          command: mul(Z, sign),
        })
    }
  }
  return ports
}

export function exitPoint({ mount, direction, command }: Port) {
  // Slide along the thrust axis only. This changes neither the signed
  // lever arm nor torque r x F. Keep the physical and visible exit shared.
  const pitch = direction[1] !== 0 && mount[0] > 0
  const roll = command[0] !== 0
  return add(mount, mul(direction, pitch ? 0.279 : roll ? 0.39 : 0.329))
}

function hardware(g: Shell, port: Port) {
  const direction = port.direction
  const at = exitPoint(port)
  const mount = add(at, mul(direction, -0.482))
  const axis = along([0, 0, 0], direction)
  // Socket is below the ceramic skin. A stepped flange seals the
  // pressure boundary and keeps the bell clear of the curved shoulder.
  g.turn(
    p.graphite,
    mount,
    [
      [-0.226, 0.313],
      [-0.068, 0.367],
      [0.141, 0.317],
      [0.196, 0.253],
      [0.202, 0.099],
      [-0.226, 0.099],
    ],
    16,
    axis,
  )
  g.band(p.tungsten, mount, 0.177, 0.248, 0.26, 0.181, 0.013, 16, axis)
  g.band(p.nickel, mount, 0.233, 0.256, 0.243, 0.199, 0.005, 16, axis)
  g.band(p.carbon, mount, 0.219, 0.336, 0.209, 0, 0.017, 16, axis)
  g.band(p.bronze, mount, 0.268, 0.288, 0.213, 0.194, 0.004, 16, axis)
  g.turn(
    p.steel,
    mount,
    [
      [0.314, 0.157],
      [0.359, 0.147],
      [0.465, 0.211],
      [0.484, 0.207],
      [0.484, 0.184],
      [0.333, 0.097],
    ],
    20,
    axis,
  )
  g.turn(
    p.shadow,
    mount,
    [
      [0.462, 0.176],
      [0.37, 0.12],
      [0.344, 0],
    ],
    20,
    axis,
  )
  g.band(p.nickel, mount, 0.445, 0.474, 0.221, 0.201, 0.005, 20, axis)
  return at
}

const vertexSource = `
  precision highp float;
  attribute vec3 position,normal;
  attribute vec4 color;
  attribute vec2 uv;
  uniform mat4 worldView,projection;
  uniform float t;
  uniform vec3 jets;
  varying vec2 q;
  varying vec3 pulse;
  void main(){
    float level=dot(jets,color.xyz);
    if(level<=0.){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    float strength=.255+.745*pow(level,.36);
    float phase=t*37.+dot(position,vec3(.89,1.18,2.82));
    float beat=.865+.093*sin(phase)+.042*cos(phase*3.);
    vec3 start=(worldView*vec4(position,1.)).xyz;
    vec3 axis=mat3(worldView)*normal;
    float scale=length(axis);
    vec3 camera=normalize(-start);
    vec3 side=cross(axis,camera);
    side/=max(length(side),.00001);
    if(color.w>.5){
      // A small luminous throat remains readable even looking along the jet.
      start.xy+=uv*scale*(.58+.47*strength);
    }else{
      start+=axis*uv.x*(1.92+3.74*strength)*beat;
      start+=side*uv.y*scale*(.81+.43*strength);
    }
    gl_Position=projection*vec4(start,1.);
    q=uv;
    pulse=vec3(strength*beat,phase,color.w);
  }`
const fragmentSource = `
  precision highp float;
  varying vec2 q;
  varying vec3 pulse;
  uniform float hullReveal;
  void main(){
    float strength=pulse.x,phase=pulse.y;
    vec3 light;
    if(pulse.z>.5){
      float d=dot(q,q);
      light=vec3(.14,.48,1.)*exp(-6.*d)+vec3(.92,1.,1.)*exp(-43.*d);
    }else{
      float x=q.x;
      float flow=sin(x*21.-phase)*cos(q.y*3.+x*14.+phase);
      float y=q.y+x*(.025*sin(7.*x-phase)+.047*cos(11.*x-phase*2.));
      float width=.085+.19*x+.18*x*x+.042*exp(-x*15.)+.024*flow;
      float d=y*y/(width*width);
      float tail=1.-x;
      float wisp=.63+.21*sin(13.*y+7.*x+1.4*sin(17.*x-phase))
        +.16*cos(19.*y-6.*x+1.7*cos(9.*x-phase));
      light=vec3(.23,.53,.93)*exp(-.55*d)*tail*tail*(.81+.16*flow);
      light+=vec3(.61,.93,1.)*exp(-2.7*d)*pow(tail,3.)*(1.12+.29*flow);
      light+=vec3(.61,.85,.97)*exp(-.55*d)*wisp*wisp*x*tail;
    }
    gl_FragColor=vec4(light*(.27+1.24*strength)*hullReveal,1.);
  }`

function value(x: number) {
  return Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0
}

/** Render delivered, signed body torque. The actuator model owns valve timing. */
export function createThrusters(scene: Scene, root: TransformNode) {
  const shell = new Shell(true)
  const shared = vesselCoating(root)
  const casing = shared ?? new StandardMaterial('Kestrel • reaction clusters', scene)
  if (casing instanceof StandardMaterial) {
    casing.specularColor = new Color3(0.25, 0.32, 0.39)
    casing.specularPower = 48
  }
  const m = new ShaderMaterial(
    'Kestrel • impulse vapour',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color', 'uv'],
      uniforms: ['worldView', 'projection', 'jets', 't', 'hullReveal'],
      needAlphaBlending: true,
    },
  )
  registerReveal(root, m)
  m.alphaMode = Constants.ALPHA_ONEONE
  m.backFaceCulling = false
  m.disableDepthWrite = true
  const pos: number[] = [],
    norm: number[] = [],
    command: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  for (const port of layout()) {
    const muzzle = hardware(shell, port)
    for (const halo of [0, 1]) {
      const start = pos.length / 3
      for (const [x, y] of [
        [-halo, -1],
        [1, -1],
        [1, 1],
        [-halo, 1],
      ]) {
        pos.push(...muzzle)
        norm.push(...port.direction)
        command.push(...port.command, halo)
        uv.push(x, y)
      }
      idx.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
  }
  const ports = shell.upload('Kestrel • attitude jets', root, scene, casing, !!shared)
  const gas = new Mesh('Kestrel • manoeuvring impulses', scene)
  gas.setVerticesData('position', new Float32Array(pos))
  gas.setVerticesData('normal', new Float32Array(norm))
  gas.setVerticesData('color', new Float32Array(command))
  gas.setVerticesData('uv', new Float32Array(uv))
  gas.setIndices(idx)
  gas.parent = root
  gas.material = m
  gas.isPickable = false
  const output = new Vector3()
  gas.setEnabled(false)
  const puffs = pipelineOf(scene)
    ? createExhaust(
        scene,
        root,
        'Kestrel • attitude jets, gas',
        attitudeJet,
        layout().map((port) => ({
          at: exitPoint(port),
          direction: port.direction,
          radius: 0.19,
          command: port.command,
        })),
        { recess: 0.2, small: true },
      )
    : undefined
  return {
    update(t: number, jets: readonly number[]) {
      output.set(value(jets[0]), value(jets[1]), value(jets[2]))
      puffs?.update(t, [output.x, output.y, output.z], airflowOf(scene))
      gas.setEnabled(!puffs && output.lengthSquared() > 0)
      m.setVector3('jets', output).setFloat('t', Number.isFinite(t) ? t % tau : 0)
    },
    dispose() {
      puffs?.dispose()
      gas.dispose()
      ports.dispose()
      m.dispose()
      if (!shared) casing.dispose()
    },
  }
}
