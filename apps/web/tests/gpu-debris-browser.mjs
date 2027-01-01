import { Color3 } from '@babylonjs/core/Maths/math.color.js'
import { surfaceTarget } from '../src/gpu/surfaces.ts'
import { stage } from './gpu-flight-overlay.mjs'
import { createVessel } from '../src/sandbox/vessel/index.ts'
import { createUndercarriage } from '../src/sandbox/undercarriage/index.ts'
import { createThrusters } from '../src/sandbox/thrusters/index.ts'
import { partsOf, nacelleIds } from '../src/sandbox/simulation/airframe.ts'
import { kestrel } from '../src/sandbox/simulation/installation.ts'
import { local } from '../src/sandbox/simulation/frames.ts'
import { vehicles } from '../src/sandbox/avionics/vehicle.ts'
import { pipelines } from '../src/sandbox/light/pipelineRegistry.ts'
import { Motion } from '../src/sandbox/light/motion.ts'
import { looseFrames, driveLevels } from '../src/sandbox/vessel/reveal.ts'
import { drives } from '../src/sandbox/thrusters/layout.ts'
import { totalArea } from '../src/sandbox/optics/nozzles.ts'

// Break off the port nacelle, complete with its wing, fin and live
// outlets. Inspect the actual shader output with the cockpit hiding
// the intact ship. No world illumination or camera exposure can mask
// a missing plume or one incorrectly drawn on the opposite side.
export async function separation(fixture) {
  const { scene, Vector3, RawTexture, Constants } = fixture
  const { shot, finish } = stage(fixture)
  const ship = createVessel(scene)
  const jets = createThrusters(scene, ship.root)
  const gear = createUndercarriage(scene,ship.root)
  const guide = new RawTexture(new Float32Array(4),1,1,Constants.TEXTUREFORMAT_RGBA,
    scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
  const lamps = new Set()
  const detached = new Set()
  pipelines.set(scene, {
    motion:new Motion(), lamps,
    frame:{sunward:new Vector3(0,1,0),sun:new Color3(1,1,1)},
    soften(material) {
      material.setTexture('surfaceGuide',guide)
      detached.add(material)
      return () => detached.delete(material)
    },
  })
  const camera = scene.activeCamera
  const eye = [-18,30,-1.49], focus = [-18,0,-1.5]
  function position(from,to) {
    camera.position.set(...from)
    camera.setTarget(Vector3.FromArray(to))
    camera.getViewMatrix(true)
  }
  position(eye,focus)
  const names = partsOf()
  const parts = names.map(()=>({damage:0,soot:0,from:[0,1,0]}))
  const reference = [6371000,0,0]
  const port = nacelleIds[0]
  const group = [port,...names.flatMap((p,i) => p.on === port ? [i] : [])]
  group.push(...names.flatMap((p,i) => p.hinge && group.includes(p.on) ? [i] : []))
  for (const i of group) parts[i].away = 1
  const engines = vehicles.kestrel.engines
  const jet = kestrel.attitude[0]
  const thrust = engines.mainN*drives[1][1]**2/totalArea
  const row = {
    id:1+Math.min(...group),parts:group,center_m:[-6,0,-4.55],
    turn:[Math.SQRT1_2,Math.SQRT1_2,0,0],at_m:[6371000,-6,6.05],
    velocity_m_s:[0,0,0],spin_rad_s:[0,0,0],outlets:[
      {part:port,at_m:drives[1][0],force_n:[thrust,0,0],fuel_kg:12,exhaust_m_s:engines.mainExhaust},
      {...jet,fuel_kg:.2},
    ],
  }
  const debris = {rows:[row],reference,horizon:local(reference),time_s:3.7,visible:true,engines}
  const around = {debris,restored:false,flex:0,mainOutlets:[1,0,0]}
  const update = () => ship.update(3.7,.45,undefined,{ hardware:{parts} },1/60,0,around)
  update()
  const node = ship.carrier(port)
  const drive = scene.getMeshByName('Kestrel • released drives')
  const reaction = scene.getMeshByName('Kestrel • released jets')
  const parentDrive = scene.getMeshByName('Kestrel • engine exhaust')
  const report = {
    outlets: detached.size, lamps: lamps.size, frame: looseFrames.get(node),
    releasePower:[...driveLevels.get(node)], shipPower:[...driveLevels.get(ship.root)],
    assembly:node.getChildMeshes().map(m=>m.name),
    same:group.every(i=>ship.carrier(i)===node), height: node.position.z,
  }
  const bore = liner(fixture,node)
  report.external = await bore.measure()
  position(eye,focus)
  update()
  parentDrive.material.setTexture('surfaceGuide',guide)
  await shot('parent',parentDrive,eye,focus,.78)
  ship.root.setEnabled(false)
  ship.reveal(0)
  update()
  await shot('drive',drive,eye,focus,.78)
  report.inside = await bore.measure()
  const p = [-5.73,6,-3.25], q = [-5.73,2,-7.371]
  position(p,q)
  update()
  await shot('jets',reaction,p,q,.92)
  // Fuel exhaustion must remove both the draw and its light, while
  // an unrelated valve on the same loose piece is still operating.
  row.outlets[0].fuel_kg = 0
  update()
  report.cool = await bore.measure()
  bore.dispose()
  report.venting = [drive.isEnabled(),reaction.isEnabled(),lamps.size]
  row.outlets = []
  update()
  report.spent = [drive.isDisposed(),reaction.isDisposed(),lamps.size,detached.size]
  debris.rows = []
  update()
  report.gone = node.isDisposed()

  // A second strike tears away the tank and two aft lift chambers.
  // Only the starboard chamber had its valve open at separation.
  const motor = kestrel.lift[2]
  const tank = { ...row,id:motor.part+1,parts:[motor.part],center_m:[-3.2,0,0],at_m:[6371000,-3.2,0],
    outlets:[{...motor,fuel_kg:3,force_n:[.15*motor.force_n[1],motor.force_n[1],0]}] }
  debris.rows = [tank]
  parts[motor.part].away = 2
  const below = [0,-18,.01], belly = [0,-3,0]
  position(below,belly)
  update()
  const released = ship.carrier(motor.part).getChildMeshes()
  const gas = released.find(m=>m.name.includes('lift and flood optics'))
  const socket = released.find(m=>m.name.includes('lift chambers'))
  await shot('lift',gas,below,belly,.85)
  const [lamp] = lamps
  report.liftLens = { at:lamp.from.asArray(), tip:lamp.to.asArray(), ports:socket?.getTotalIndices() }
  tank.outlets[0].fuel_kg = 0
  update()
  report.shut = [gas.isDisposed(),lamps.size]
  const frames = finish()
  function energy(name) {
    const pixels = new Float32Array(Uint8Array.from(atob(frames[name].data),c=>c.charCodeAt(0)).buffer)
    let total = 0, up = 0, left = 0
    for (let i=0; i<pixels.length; i+=4) {
      const value = Math.abs(pixels[i]-.125)+Math.abs(pixels[i+1]-.125)+Math.abs(pixels[i+2]-.125)
      total += value
      if (i/4/128<64) up += value
      if (i/4%128<64) left += value
    }
    return [total, up/total, left/total]
  }
  report.lift = energy('lift')
  report.drive = energy('drive')
  report.parent = energy('parent')
  report.puff = frames.jets.power
  pipelines.delete(scene)
  gear.dispose()
  jets.dispose()
  ship.dispose()
  guide.dispose()
  return report
}


// Inspect the real stern in the deferred target. Exhaust is rendered
// separately, so its brightness cannot conceal a dark liner.
function liner({scene,engine,Vector3,read},node) {
  const shell = node.getChildMeshes().find(m=>m.name==='Kestrel • piece')
  const target = engine.createMultipleRenderTarget({width:96,height:96},{
    textureCount:4,types:[2,0,0,0],formats:[5,5,5,5],samplingModes:[1,1,1,1],
    generateDepthBuffer:true,generateMipMaps:false,
  },true)
  const masks = surfaceTarget(engine,target)
  async function measure() {
    const eye = scene.activeCamera
    eye.position.set(-23,2,-6.05)
    eye.fov = .55
    eye.setTarget(new Vector3(-11,0,-6.05))
    scene.setTransformMatrix(eye.getViewMatrix(),eye.getProjectionMatrix())
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    shell.computeWorldMatrix(true)
    const part = shell.subMeshes[0]
    shell.material.isReadyForSubMesh(shell,part,false)
    await part.effect.whenCompiledAsync()
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.bindAttachments(masks.all)
    engine.setAlphaMode(0)
    engine.setDepthWrite(true)
    engine.setDepthFunctionToLessOrEqual()
    engine.clearAttachments({r:0,g:0,b:0,a:0},masks.all,true,true)
    shell.render(part,false)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    const [glow,tag] = await Promise.all([0,3].map(i=>read(target.textures[i])))
    let light = 0, covered = 0
    for (let i=0; i<tag.length; i+=4) {
      if ((tag[i+3]>>3)===looseFrames.get(node)) covered++
      light += glow[i]+glow[i+1]+glow[i+2]
    }
    return {light,covered}
  }
  return {measure,dispose:()=>target.dispose()}
}
