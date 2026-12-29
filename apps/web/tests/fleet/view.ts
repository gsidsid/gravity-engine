// Plays what a pilot was told about a real fight between ships, frame by frame.
//   cargo run --release -p gravity-universe --features physical --example skirmish -- DIRECTORY
//   node scripts/fleet.mjs DIRECTORY
import { startGPU } from '../../src/gpu/device.ts'
import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial.js'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Effect } from '@babylonjs/core/Materials/effect'
import { sizeDelimitedDecodeStream } from '../../../host/node_modules/@bufbuild/protobuf/dist/esm/wire/index.js'
import { FrameSchema, type Frame } from '../../../host/sdk/generated/session_pb.js'
import { project } from '../../../host/sdk/flight.js'
import type { Cut } from '../../../host/sdk/channel.js'
import { FleetView } from '../../src/fleet/view'
import type { Triple } from '../../src/fleet/design'
import type { Body } from '../../src/fleet/bodies'

const canvas = document.querySelector('canvas')!
const engine = await startGPU(canvas, { flight: true })
// The fleet's wear plugin contributes GLSL to Babylon's PBR source.
// Use the same local WebGPU shader translator as the flight materials.
PBRBaseMaterial.ForceGLSL = true
engine._device.addEventListener('uncapturederror', event => console.error(event.error.message))
void engine._device.lost.then(info => {
  if (info.reason !== 'destroyed') console.error('Fleet WebGPU device lost', info.message)
})
const scene = new Scene(engine)
scene.useRightHandedSystem = true
scene.clearColor = new Color4(0, 0, 0, 1)
const camera = new FreeCamera('Watch', Vector3.Zero(), scene)
camera.minZ = 0.1
camera.maxZ = 4000
const sun = new DirectionalLight('Sun', new Vector3(-0.55, -0.62, -0.56), scene)
sun.intensity = 2.9
sun.diffuse = new Color3(1, 0.96, 0.9)
const shine = new HemisphericLight('Planet', new Vector3(0.1, -1, 0.25), scene)
shine.intensity = 0.55
shine.diffuse = new Color3(0.5, 0.62, 0.85)
shine.groundColor = new Color3(0.05, 0.05, 0.07)

Effect.ShadersStore.skyVertexShader = `precision highp float;
attribute vec3 position;
uniform mat4 viewProjection;
uniform vec3 eye;
varying vec3 way;
void main(){way=position;gl_Position=viewProjection*vec4(position+eye,1.);gl_Position.z=gl_Position.w*.99999;}`
Effect.ShadersStore.skyFragmentShader = `precision highp float;
varying vec3 way;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1)),f.x),f.y),f.z);}
void main(){vec3 d=normalize(way);vec3 c=vec3(0.);
 vec3 g=d*170.;vec3 i=floor(g);float s=h(i);
 if(s>.985){float r=length(fract(g)-.5);c+=vec3(.75,.85,1.)*smoothstep(.22,.0,r)*pow(h(i+9.),3.)*1.6;}
 float band=exp(-pow(dot(d,normalize(vec3(.3,.8,.5))),2.)*9.);
 c+=vec3(.012,.014,.022)*band*(.3+n(d*5.)*1.2);
 // The planet below.
 vec3 down=normalize(vec3(-.15,-1.,-.35));float a=acos(clamp(dot(d,down),-1.,1.)),R=.98;
 vec3 light=normalize(vec3(.55,.62,.56));
 if(a<R){float k=sin(a)/sin(R);vec3 side=normalize(d-down*dot(d,down));
  vec3 m=normalize(side*k-down*sqrt(max(0.,1.-k*k)));
  float t=n(m*7.)*.45+n(m*17.)*.27+n(m*45.)*.16+n(m*120.)*.12;
  float cloud=smoothstep(.48,.7,n(m*5.+t*2.)*.5+n(m*23.+t*4.)*.28+n(m*70.)*.14+n(m*190.)*.08);
  vec3 land=mix(vec3(.02,.05,.1),mix(vec3(.12,.1,.06),vec3(.2,.17,.12),t),smoothstep(.46,.54,t));
  vec3 q=mix(land,vec3(.62),cloud*.8);float lit=max(0.,dot(m,light));
  c=q*lit*.7+vec3(.1,.25,.55)*pow(k,6.)*(.04+lit)*.55;}
 else c+=vec3(.12,.3,.7)*exp(-(a-R)*42.)*.35;
 gl_FragColor=vec4(pow(c,vec3(1.)),1.);}`
const sky = CreateSphere('sky', { diameter: 100, segments: 24 }, scene)
sky.alwaysSelectAsActiveMesh = true
const heaven = new ShaderMaterial('sky', scene, 'sky', {
  attributes: ['position'],
  uniforms: ['viewProjection', 'eye'],
})
heaven.backFaceCulling = false
heaven.disableDepthWrite = true
heaven.onBindObservable.add(() => heaven.getEffect().setVector3('eye', camera.globalPosition))
sky.material = heaven
sky.renderingGroupId = 0

const film = new DefaultRenderingPipeline('film', true, scene, [camera])
film.samples = 4
film.bloomEnabled = true
film.bloomThreshold = 1
film.bloomWeight = 0.3
film.bloomKernel = 56
film.imageProcessing.toneMappingEnabled = true
film.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES
film.imageProcessing.exposure = 1.15

const designs = await (await fetch('/record/designs.json')).json()
const frames: Frame[] = []
const record = (await fetch('/record/record.bin')).body!
async function* chunks() {
  const reader = record.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    yield value
  }
}
for await (const frame of sizeDelimitedDecodeStream(FrameSchema, chunks())) frames.push(frame)
const cuts = frames.map((frame) => {
  const view = project({ frame } as Cut)
  return { atUs: frame.atUs, view }
})
const fleet = new FleetView(scene, designs)
const first = cuts[0].atUs
let shown = -1
/** The first frame has the watching pilot at this place of the scene. Everything drifts along. */
function origin(atUs: bigint): Triple {
  const { ship } = cuts[Math.max(0, shown)].view
  const t = Number(atUs - ship.observedUs) / 1e6
  const [p, v] = [ship.positionM!, ship.velocityMS!]
  return [p.x! + v.x! * t, p.y! + v.y! * t - 9, p.z! + v.z! * t - 62]
}
function seek(seconds: number) {
  const atUs = first + BigInt(Math.round(seconds * 1e6))
  let last = cuts.findLastIndex((c) => c.atUs <= atUs)
  last = Math.max(0, last)
  if (last < shown) {
    fleet.forget()
    shown = -1
  }
  while (shown < last) {
    shown++
    fleet.take(cuts[shown].view, cuts[shown].atUs)
  }
  return atUs
}
/** Submit complete frames and wait for a browser paint before taking a
 * screenshot or releasing the posed fleet. No retained canvas is assumed. */
async function present() {
  const repaint = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  await scene.whenReadyAsync()
  for (let i = 0; i < 3; i++) {
    await repaint()
    engine.beginFrame()
    try {
      scene.render()
    } finally {
      engine.endFrame()
    }
  }
  await engine._device.queue.onSubmittedWorkDone()
  await repaint()
}
/** Looks at a moment. `at` is a place in the scene, or the number of a design to follow. */
async function show(seconds: number, from: Triple, at: Triple, fov = 0.7) {
  const atUs = seek(seconds)
  fleet.draw(atUs, origin(atUs))
  camera.position.set(...from)
  camera.fov = fov
  camera.setTarget(new Vector3(...at))
  await present()
}
/** The same ship in a row, worn from 0 to 1. Not from the record: it shows what each level looks like. */
async function grades(design: number, char: boolean, from: Triple, at: Triple, gap: number) {
  const count = designs[design].parts.length
  const row = [0, 0.25, 0.5, 0.75, 1].map((level, i): Body => {
    const levels = new Uint8Array(4 * count)
    const damage = Math.round((char ? 0 : level) * 65535)
    for (let k = 0; k < count; k++)
      levels.set([damage & 255, damage >> 8, 1, char ? Math.round(level * 255) : 0], 4 * k)
    const place: Triple = [0, 0, (2 - i) * gap]
    const motion = {
      atUs: 0n,
      place,
      velocity: [0, 0, 0] as Triple,
      turn: [0, 0, 0, 1],
      spin: [0, 0, 0] as Triple,
    }
    return { key: `grade.${i}`, design, motion, levels, packed: false, marks: [] }
  })
  shown = -1
  fleet.pose(row)
  fleet.draw(0n, [0, 0, 0])
  camera.position.set(...from)
  camera.fov = 0.6
  camera.setTarget(new Vector3(...at))
  await present()
  fleet.forget()
}
function places(seconds: number) {
  const atUs = seek(seconds)
  const zero = origin(atUs)
  return fleet.places(atUs).map((b) => ({ ...b, place: b.place.map((x, i) => x - zero[i]) }))
}
/** Milliseconds for a frame in which everything is told anew. */
function cost(seconds: number, times = 60) {
  const atUs = seek(seconds)
  const start = performance.now()
  for (let i = 0; i < times; i++) fleet.draw(atUs, origin(atUs))
  return (performance.now() - start) / times
}
addEventListener('resize', () => engine.resize())
Object.assign(window, {
  fleet: { show, grades, places, cost, seconds: Number(cuts.at(-1)!.atUs - first) / 1e6 },
})
canvas.dataset.status = 'ready'
