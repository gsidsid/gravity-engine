import { stage } from './gpu-flight-overlay.mjs'
import { Airflow } from '../src/sandbox/particles/airflow.ts'
import { createGrit } from '../src/sandbox/particles/grit.ts'
import { createPuffs } from '../src/sandbox/particles/puffs.ts'
import { createExhaust } from '../src/sandbox/particles/exhaust.ts'
import { attitudeJet, mainEngine } from '../src/sandbox/particles/nozzle.ts'
import { createSpindrift } from '../src/sandbox/ocean/spindrift.ts'
import { createSpray } from '../src/sandbox/ocean/spray.ts'
import { outflow } from '../src/sandbox/undercarriage/exhaust.ts'
import { deckWash } from '../src/sandbox/undercarriage/wash.ts'
import { effects } from '../src/sandbox/terrain/effects.ts'

export async function exercise(fixture) {
  const { scene, Vector2, Vector3, Vector4, RawTexture, Constants } = fixture
  const { root, shot, finish } = stage(fixture, { native: false })
  const camera = scene.activeCamera
  const air = new Airflow()
  const guide = new RawTexture(new Float32Array(4), 1, 1, Constants.TEXTUREFORMAT_RGBA,
    scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
  const sun = new Vector3(.86,.76,.54), direction = new Vector3(.8,.6,0)
  function lit(mesh) {
    mesh.material.setVector3('sunward',direction).setVector3('sunLight',sun)
      .setTexture('surfaceGuide',guide)
  }
  function place(eye, focus = [0,0,0]) {
    camera.position.set(...eye)
    camera.setTarget(new Vector3(...focus))
    camera.getViewMatrix(true)
  }
  const grit = createGrit(scene)
  const chips = scene.meshes.at(-1)
  chips.material.setVector3('sunLight',sun)
  const smoke = createPuffs(scene)
  const dust = scene.getMeshByName('Dust, steam and smoke')
  lit(dust)
  const eye = [0,0,12]
  place(eye)
  for (let i=0;i<12;i++) {
    const p = { x: (i%4-1.5)*1.8, y: Math.floor(i/4)*2-2, z: 0, vx: i*3, vy: 4, vz: -1,
      age: 1, life: 5, size: .16, tone: [.61,.42,.2] }
    grit.add({ ...p, hot_k: i%2 ? 1570 : 0 })
    smoke.add({ ...p, size: 1.6, seed: i*.087, floor: -2, matter: 4 })
  }
  for (const drift of [0,110]) {
    grit.draw(air,[drift,0,0])
    await shot('grit'+drift,chips,eye)
  }
  smoke.draw(air)
  for (const depth of [0,12.6,5]) {
    guide.update(new Float32Array([0,0,depth,0]))
    await shot('dust'+depth,dust,eye)
  }
  guide.update(new Float32Array(4))
  for (const small of [false,true]) {
    const nozzle = { at: [0,0,0], direction: [0,-1,0], radius: small ? .19 : .52, command: [1,0,0] }
    const lift = createExhaust(scene,root,'Lift',small ? attitudeJet : mainEngine,[nozzle],{small})
    lit(lift.mesh)
    const view = small ? [1,-.6,4] : [3,-5,18], target = [0,view[1],0]
    place(view,target)
    for (const pressure of [101325,100]) {
      lift.update(.52,small ? [.8,0,0] : .9,{ pressure_pa: pressure, density_kg_m3: pressure/85000 })
      await shot((small?'jet':'lift')+pressure,lift.mesh,view,target)
    }
    lift.dispose()
  }
  const waves = createSpray(scene,root)
  for (const age of [.3,1.4]) {
    waves.update(new Vector4(age,1,0,0),new Vector2(),new Vector3(4,0,1))
    await shot('splash'+age,scene.meshes.at(-1),[4,8,42],[0,3,0])
  }
  const spray = createSpindrift(scene,root,scene.meshes.at(-1).material)
  for (let i=0;i<=18;i++) {
    spray.update({ time: i/20, offset: [0,0], power: .9, clearance: 5, wind: [6,0,1], sun: direction },[])
    if (i===6 || i===18) await shot('mist'+i,scene.meshes.at(-1),[2,4,18],[0,1,0])
  }
  const lights = effects(scene,root,[[[-3,1,0],0,.4],[[0,1,0],1,.2],[[3,1,0],2,.8]])
  lights.update(.22,8,.75)
  await shot('range',scene.meshes.at(-1),[0,4,27])
  const plume = outflow(scene,root)
  for (const power of [0,.82]) {
    plume.update(.81,true,power,3,[.04,-.03])
    await shot('outflow'+power,scene.meshes.at(-1),[28,-16,8])
  }
  const deck = deckWash(scene,root)
  for (const on of [true,false]) {
    deck.update(1,on,.75,3,[.05,-.04])
    await shot('deck'+on,scene.meshes.at(-1),[0,42,7])
  }
  guide.dispose()
  return finish()
}
