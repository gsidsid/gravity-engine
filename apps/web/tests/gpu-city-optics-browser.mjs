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

// All eight moving and stationary advertising materials plus the high terminal
// approach. Use the production atlases, identity and rotated lots, and each
// authored sculpture so projection lines and emissive bodies share the pose.
export async function city(fixture) {
  const { Batch, optics } = await import('../src/sandbox/urban/media/optics.ts')
  const { finish } = await import('../src/sandbox/view/slices.ts')
  const { printPosters } = await import('../src/sandbox/urban/media/press.ts')
  const { broadside } = await import('../src/sandbox/urban/beacons/print.ts')
  const { lightsVertex, lightsFragment, orreryFragment } = await import('../src/sandbox/urban/beacons/light.ts')
  const { screenVertex, screenFragment, display } = await import('../src/sandbox/urban/media/screens.ts')
  const { surfaceVertex, surfaceFragment, projectorVertex, projectorFragment, project } =
    await import('../src/sandbox/urban/media/projectors.ts')
  const { monumentVertex, monumentFragment, monumentLineVertex, monumentLineFragment, monuments } =
    await import('../src/sandbox/urban/media/monuments.ts')
  const { galleryWindows } = await import('../src/sandbox/urban/media/showrooms.ts')
  const { sounding } = await import('../src/sandbox/citykit/showrooms/survey.ts')
  const { guideLights } = await import('../src/sandbox/urban/admiralty/optics.ts')
  const { scene, RawTexture, Texture, Vector3, Vector4 } = fixture
  const stageCity = stage(fixture)
  const { root, shot } = stageCity
  const air = new Vector4(5.7,.92,.00022,1.12)
  function print(source) {
    const { data,width,height } = finish(source)
    const t = RawTexture.CreateRGBATexture(data,width,height,scene,true,false)
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE
    t.anisotropicFilteringLevel = 4
    return t
  }
  function present(batch, vertex, fragment, sampler, image) {
    const mat = optics(scene,'Exhibit',vertex,fragment,sampler ? [sampler] : [])
    if (sampler) mat.setTexture(sampler,image)
    return batch.mount(root,mat,'Display')
  }
  async function show(name, mesh, eye, focus, fov = .8) {
    mesh.material.setFloat('pixel',2*Math.tan(.5*fov)/128).setVector3('eye',new Vector3(...eye)).setVector4('air',air)
    await shot(name,mesh,eye,focus,fov)
  }
  const signs = print(broadside('ice'))
  for (const mode of [0,1,2,3]) {
    const panel = new Batch()
    for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      panel.p.push(0,0,0)
      panel.axis.push(0,0,1)
      panel.spec.push(1,mode,mode,.41)
      panel.uv.push(u,v,0)
    }
    panel.index.push(0,1,2,0,2,3)
    const mount = mode===3 ? present(panel,lightsVertex,orreryFragment) :
      present(panel,lightsVertex,lightsFragment,'ink',signs)
    await show('sign'+mode,mount,[1,2,14],[0,0,0])
  }
  const lot = [0,0,60,36,0,114,1,0,5]
  const booth = { lot,phase:.12,row:1,scale:1,aperture:[-20,20,0,4] }
  const screens = new Batch()
  display(screens,booth,false)
  const art = present(screens,screenVertex,screenFragment,'posters',print(printPosters('ice')))
  await show('marquee',art,[12,11,93],[0,11,35])
  await show('poster',art,[9,25,-125],[0,28,-35])
  const glass = galleryWindows(root,[{lot,hall:sounding}])
  const curtain = scene.meshes.find(m => m.material===glass)
  await show('glazing',curtain,[43,370,-133],[0,384,-35])
  const bodies = new Batch(), lines = new Batch()
  const { axis } = project(bodies,lines,booth,'ice')
  const eye = [axis[0]+40,axis[1]+45,axis[2]-160]
  await show('drive',present(bodies,surfaceVertex,surfaceFragment),eye,axis)
  await show('outline',present(lines,projectorVertex,projectorFragment),eye,axis)
  const plazas = ['serevin','tenrib','vaulsh'].map((id,i) =>
    ({ id,x:420*(i-1),y:0,z:0,c:.8,s:.6,height:161,width:137,aperture:30 }))
  const gallery = finish(monuments(plazas,'ice'))
  const skin = present(gallery.body,monumentVertex,monumentFragment)
  const wire = present(gallery.lines,monumentLineVertex,monumentLineFragment)
  for (const {id,x} of plazas) {
    const eye = [x+64,135,-210], focus = [x,80,0]
    await show(id,skin,eye,focus)
    await show(id+'Wire',wire,eye,focus)
  }
  const guide = guideLights(root,[0,0,0,1,1,0,1])
  guide.record([{ at:[325.5,24,405], size:9, color:0xddeeff, mode:3 }],0,0,0,true)
  const path = guide.mount()
  path.update(5,new Vector3(500,140,245),-.3)
  await shot('corridor',scene.meshes.at(-1),[500,140,245],[325,90,510])
  path.dispose()
  return stageCity.finish()
}

export async function details(fixture) {
  const { returnPanes } = await import('../src/sandbox/citykit/tenants/returnsFilm.ts')
  const { serviceWindow } = await import('../src/sandbox/citykit/tenants/returnsPlan.ts')
  const { rollingContact } = await import('../src/sandbox/citykit/mobility/motor/contact.ts')
  const { scene, Vector3, Matrix } = fixture
  const { root, shot, finish } = stage(fixture)
  // Keep the eye, climate and glass fixed. Only the opposing parcel changes.
  const panel = serviceWindow({name:'BROTH',width:5,depth:4,soffit:5,wall:1},'ice')
  const street = { wards: [[0,-23,20,8,0,0,1,0,0,1]], houses: [[0,0,14,5,20,0,0,0]] }
  const eye = new Vector3(0,2,-9)
  for (const [name, city] of [['open',undefined],['across',street]]) {
    const panes = returnPanes(root,'ice',city)
    panes.begin()
    panes.set(panel,0,0,0,1,0)
    panes.publish()
    const mesh = scene.meshes.at(-1)
    for (const [time,sun] of [['Day',1],['Night',-.5]]) {
      panes.update(eye,sun)
      await shot(name+time,mesh,eye.asArray(),[0,2,panel.glass])
    }
    panes.dispose()
  }
  const wheels = rollingContact(root,'City')
  const vehicle = scene.meshes.at(-1)
  const pose = Float32Array.from(Matrix.Identity().m)
  for (const [name,turn,bed] of [['straight',0,0],['steered',.2,0],['loaded',.2,1]]) {
    wheels.place(pose,0,0,turn,9**2,0,.0119,bed)
    wheels.commit()
    await shot(name,vehicle,[0,8,-3])
  }
  wheels.place(pose,0,0,0,226**2)
  wheels.commit()
  if (vehicle.isVisible) throw Error('Retired vehicle retained its contact shadow')
  wheels.dispose()
  const steel = await horizon(fixture,root)
  return { overlays:finish(), steel }
}

async function horizon({ scene,engine,Matrix,Vector3,read,ShaderLanguage,Constants },root) {
  const { Pipeline } = await import('../src/sandbox/light/pipeline.ts')
  const { surfaceTarget } = await import('../src/gpu/surfaces.ts')
  const { Works } = await import('../src/sandbox/port/kit.ts')
  const { uploadWorks } = await import('../src/sandbox/port/upload.ts')
  const { wearing,upright } = await import('../src/sandbox/citykit/orbits/steel.ts')
  const { horizonSteel } = await import('../src/sandbox/citykit/orbits/optics.ts')
  const { StandardMaterial } = await import('@babylonjs/core/Materials/standardMaterial.js')
  const pipe = new Pipeline(scene,root)
  const source = new StandardMaterial('Stock',scene)
  const shaft = new Works(), span = new Works()
  const mark = x => ({ x,y:0,z:0,high:0,station:x+96,length:192,dx:1,dz:0,tangent:0 })
  upright(shaft,'ice',0)
  wearing(span,'ice',[{a:mark(-96),b:mark(96)}],[0,0,0],0)
  const column = uploadWorks(shaft,source,root,'Column')
  const deck = uploadWorks(span,source,root,'Deck')
  column.thinInstanceSetBuffer('matrix',Float32Array.from(Matrix.Identity().m),16,true)
  horizonSteel([{mesh:deck}],{mesh:column})
  const material = column.material
  if (material === source || deck.material !== material || material.options.shaderLanguage !== ShaderLanguage.WGSL)
    throw Error('Horizon steel did not take both distance batches')
  const target = engine.createMultipleRenderTarget({width:128,height:128},{
    textureCount:4,types:[2,0,0,0],formats:[5,5,5,5],samplingModes:[1,1,1,1],
    generateDepthBuffer:true,generateMipMaps:false,
  },true)
  const masks = surfaceTarget(engine,target)
  const camera = scene.activeCamera
  // The preceding transparent draws leave blending active. The opaque
  // surface pass must preserve the low byte of each material tag.
  engine.setAlphaMode(Constants.ALPHA_DISABLE)
  engine.setDepthFunctionToLessOrEqual()
  async function view(mesh,distance,share=1) {
    const y = mesh===deck ? -4 : 50
    camera.position.set(0,y,-distance)
    camera.setTarget(new Vector3(0,y,0))
    pipe.portShare = share
    scene.setTransformMatrix(camera.getViewMatrix(),camera.getProjectionMatrix())
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    mesh.computeWorldMatrix(true)
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh,part,mesh.hasThinInstances)
    await part.effect.whenCompiledAsync()
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.clearAttachments({r:0,g:0,b:0,a:0},masks.all,true,true)
    mesh.render(part,false)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    const [light,normals,paint,meta] = await Promise.all(target.textures.slice(0,4).map(t=>read(t)))
    let pixels=0, rough=0, colour=0, valid=0
    for (let i=0;i<meta.length;i+=4) if (meta[i+3]) {
      pixels++
      rough += paint[i+3]
      colour += paint[i]+paint[i+1]+paint[i+2]
      if ((normals[i] || normals[i+1]) && meta[i+1]===255 && meta[i+2]===255 && meta[i+3]===1 &&
          light[i]===0 && light[i+1]===0 && light[i+2]===0) valid++
    }
    return {pixels,valid,rough:rough/(pixels||1),colour}
  }
  const result = {
    pier:await view(column,130), thinPier:await view(column,760),
    road:await view(deck,230), thinRoad:await view(deck,1360),
    partial:await view(deck,230,.5), hidden:await view(deck,230,0),
  }
  target.dispose()
  pipe.dispose()
  source.dispose()
  return result
}
