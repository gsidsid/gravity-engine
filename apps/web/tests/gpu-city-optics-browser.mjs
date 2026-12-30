import { stage } from './gpu-flight-overlay.mjs'
import { approachLights } from '../src/sandbox/approachLights/index.ts'
import { signalOptics } from '../src/sandbox/berths/signal.ts'
import { stands, receiving } from '../src/sandbox/berths/operations.ts'
import { signals } from '../src/sandbox/port/optics.ts'
import { vent } from '../src/sandbox/port/vapour.ts'
import { earthContact } from '../src/sandbox/port/contact.ts'
import { contact } from '../src/sandbox/port/beams.ts'
import { thicknessOf } from '../src/sandbox/light/haze.ts'

export async function port(fixture) {
  const { root, shot, finish } = stage(fixture)
  const { scene } = fixture
  const meshes = scene.meshes.length, materials = scene.materials.length
  const empty = [signals(scene,root,{ lamps: [] }),vent(scene,root,[],[]),contact(scene,root,[])]
  if (scene.meshes.length !== meshes || scene.materials.length !== materials) throw Error('Empty port draws')
  for (const batch of empty) { batch.update(.1); batch.dispose() }
  const apron = signals(scene,root,{ lamps: [-1,0,1,2,3].map((mode,i) => (
    { mode, at: [4*i-8,0,0], color: 0xffaa55, size: 3 })) })
  apron.update(.1)
  await shot('apron',scene.meshes.at(-1),[0,0,-27])
  apron.update(.6)
  await shot('pulse',scene.meshes.at(-1),[0,0,-27])
  const ports = vent(scene,root,[],[[0,0,0,1]])
  ports.update(1.3)
  await shot('vent',scene.meshes.at(-1),[0,8,-49],[0,8,0])
  earthContact(root,[[0,0,0,.5,4,8]])
  await shot('equipment',scene.meshes.at(-1),[0,18,-7])
  const truck = contact(scene,root,[t => [t,0,0,.42]])
  truck.update(.3)
  const pool = scene.meshes.at(-1)
  await shot('vehicle',pool,[0,30,-10])
  thicknessOf(scene).value = .04
  await shot('haze',pool,[0,30,-10])

  const bay = stands('ice').find(b => b.id === 'F1')
  const { x,z } = bay
  scene.fogDensity = .00022
  const lights = signalOptics(scene,root)
  lights.update({ bay, warning: 1, seconds: .25 })
  await shot('warning',scene.meshes.at(-1),[x,250,z-318],[x,134,z])
  const field = approachLights(scene,root,'ice',receiving('ice'))
  const environment = { offset_m: [x,z], visibility_m: 35000, cloud: .5, precipitation: .1 }
  const tick = { craft: { altitude_m:605 }, air: { environment }, setup: { mission:'snowport',stand:bay.id } }
  field.update(tick,.47,-1,0)
  const gates = scene.meshes.at(-1)
  await shot('approach',gates,[x,353,z-468],[x,127,z])
  await shot('zoom',gates,[x,353,z-468],[x,127,z],.4)
  environment.visibility_m = 1200
  field.update(tick,.47,-1,0)
  await shot('snow',gates,[x,353,z-468],[x,127,z])
  field.update(tick,.47,-1,0,0)
  await shot('retired',gates,[x,353,z-468],[x,127,z])
  for (const effect of [apron,ports,truck,lights,field]) effect.dispose()
  return finish()
}
