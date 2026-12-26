import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import { apronLight, type ApronLight } from './apronLight'
import { drives } from '../vessel/drives'

import { receiveSun } from '../vessel/environment'

function projection(light: DirectionalLight, pixels: number, span: number, depth: number) {
  light.shadowFrustumSize = span
  light.shadowMinZ = 0.1
  light.shadowMaxZ = depth
  light.autoCalcShadowZBounds = false
  const generator = new ShadowGenerator(pixels, light, false, null, true)
  generator.usePercentageCloserFiltering = true
  generator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM
  generator.bias = (0.49 * span) / (pixels * depth)
  generator.normalBias = (1.11 * span) / pixels
  generator.frustumEdgeFalloff = 0.18
  generator.setDarkness(0.115)
  const map = generator.getShadowMap()!
  // Camera-only motion doesn't change a directional depth pass. Refresh
  // on actual pose, light or caster changes, including an enabled payload.
  map.refreshRate = 0
  map.renderList = []
  light.shadowEnabled = false
  const restore = map
    .getScene()!
    .getEngine()
    .onContextRestoredObservable.add(() => map.resetRefreshCounter())
  const previous = Matrix.Zero(),
    direction = new Vector3(),
    anchor = new Vector3()
  let visible = false
  function update(center: Vector3, pose: Matrix, casters: AbstractMesh[], moved = false) {
    if (!visible) {
      light.shadowEnabled = true
      visible = true
    }
    const old = map.renderList
    const unchanged =
      old && old.length === casters.length && old.every((item, i) => item === casters[i])
    if (
      !moved && unchanged &&
      direction.equals(light.direction) &&
      anchor.equals(center) &&
      previous.equals(pose)
    )
      return
    previous.copyFrom(pose)
    direction.copyFrom(light.direction)
    anchor.copyFrom(center)
    light.position
      .copyFrom(direction)
      .normalize()
      .scaleInPlace(-depth * 0.55)
      .addInPlace(center)
    if (!unchanged) map.renderList = casters
    map.resetRefreshCounter()
  }
  function suspend() {
    if (!visible) return
    light.shadowEnabled = false
    visible = false
    map.renderList = []
  }
  return {
    generator,
    update,
    suspend,
    dispose() {
      restore.remove()
      generator.dispose()
    },
  }
}

// Short-range occlusion beneath the three engines. This retains a soft
// footprint exactly at touchdown, even with the sun low on the horizon.
function contact(scene: Scene) {
  const plane = CreateGround('Kestrel • ground contact', { width: 32, height: 32 }, scene)
  const m = new ShaderMaterial(
    'Deck contact',
    scene,
    {
      vertexSource: `
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec2 at;
      void main(){at=position.xz;gl_Position=worldViewProjection*vec4(position,1.);}
    `,
      fragmentSource: `
      precision highp float;
      varying vec2 at;
      uniform vec3 port,starboard,center;
      float imprint(vec3 emitter){
        float width=2.8+max(0.,emitter.y)*.44;
        vec2 v=(at-emitter.xz)/width;
        return exp(-dot(v,v))*(1.-smoothstep(.2,16.,emitter.y));
      }
      void main(){
        float engine=imprint(port)+imprint(starboard)+.55*imprint(center);
        float edge=1.-smoothstep(11.,15.95,length(at));
        float height=min(port.y,starboard.y);
        float belly=exp(-dot(at,at)*.012)*(1.-smoothstep(1.,23.,height));
        gl_FragColor=vec4(.052,.034,.023,edge*(.19*belly+.28*engine));
      }`,
    },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'port', 'starboard', 'center'],
      needAlphaBlending: true,
    },
  )
  m.disableDepthWrite = true
  m.backFaceCulling = false
  m.zOffset = -1
  plane.material = m
  plane.isPickable = false
  plane.setEnabled(false)
  const emitters = drives.map(([origin], i) => ({
    name: ['starboard', 'port', 'center'][i],
    local: Vector3.FromArray(origin),
    relative: new Vector3(),
  }))
  return {
    update(pad: Vector3 | undefined, pose: Matrix) {
      const at = plane.position
      pose.getTranslationToRef(at)
      if (!pad || at.y - pad.y > 36 || Math.hypot(at.x - pad.x, at.z - pad.z) > 37) {
        plane.setEnabled(false)
        return
      }
      at.y = pad.y + 0.032
      for (const { name, local, relative } of emitters) {
        Vector3.TransformCoordinatesToRef(local, pose, relative).subtractInPlace(at)
        m.setVector3(name, relative)
      }
      plane.setEnabled(true)
    },
    dispose() {
      plane.dispose()
      m.dispose()
    },
  }
}

/** Call after poses, model switches and sunlight have been set for a frame. */
export function createShadows(
  scene: Scene,
  sun: DirectionalLight,
  vessel: TransformNode,
  station?: TransformNode,
) {
  const saved = {
    position: sun.position.clone(),
    enabled: sun.shadowEnabled,
    span: sun.shadowFrustumSize,
    min: sun.shadowMinZ,
    max: sun.shadowMaxZ,
    automatic: sun.autoCalcShadowZBounds,
  }
  const footprint = contact(scene)
  // Keep centimetre-scale self shadows independent from the 500 m range.
  // This zero-energy light supplies only a view of the sun for the custom shader.
  function self(root: TransformNode, name: string, pixels: number, span: number, depth: number) {
    const light = new DirectionalLight(root.name + ' • depth', sun.direction.clone(), scene)
    light.intensity = 0
    light.excludeWithLayerMask = 0x0fffffff
    const hardware = root.getChildMeshes().find((m) => m.name === name)?.material
    const detail = projection(light, pixels, span, depth)
    const detach =
      hardware instanceof ShaderMaterial ? receiveSun(hardware, detail.generator) : undefined
    return {
      update(pose: Matrix, casters: AbstractMesh[], moved=false) {
        if (!detach || !root.isEnabled()) {
          detail.suspend()
          return
        }
        light.direction.copyFrom(sun.direction)
        detail.update(root.getAbsolutePosition(), pose, casters, moved)
      },
      dispose() {
        detach?.()
        detail.dispose()
        light.dispose()
      },
    }
  }
  const vesselDepth = self(vessel, 'Kestrel • flight chassis', 768, 34, 80)
  const dock = station?.getChildMeshes().filter((m) => m.name.endsWith('.hull'))
  const rotor = station?.getChildTransformNodes().find((n) => n.name === 'station.habitat')
  let stationDepth: ReturnType<typeof self> | undefined
  let ground: ReturnType<typeof projection> | undefined, site: TransformNode | undefined
  let scenery: AbstractMesh[] = []
  // Instance matrices animate independently of the site root. Only the
  // detailed batches in the pilot's vicinity enter this depth pass.
  let local: {light: DirectionalLight, pass: ReturnType<typeof projection>, sampler:ApronLight}|undefined
  const localCenter=new Vector3()
  function dropLocal(){
    if(!local)return
    apronLight.delete(scene)
    local.pass.dispose()
    local.light.dispose()
    local=undefined
  }
  function localShadows(root:TransformNode,pad:Vector3){
    if(!local){
      const light=new DirectionalLight('Apron • local sun depth',sun.direction.clone(),scene)
      light.intensity=0
      light.excludeWithLayerMask=0x0fffffff
      const pass=projection(light,Math.min(1536,scene.getEngine().getCaps().maxTextureSize),128,238)
      const sampler={source:pass.generator,active:false}
      if(pass.generator.usePercentageCloserFiltering)apronLight.set(scene,sampler)
      local={light,pass,sampler}
    }
    const {light,pass,sampler}=local
    const eye=scene.activeCamera?.globalPosition
    const casters=eye&&Math.abs(pad.y-eye.y)<140
      ?root.getChildMeshes(false,m=>!!m.metadata?.gravityMobile&&m.name.includes(' • close')).filter(m=>m.isVisible)
      :[]
    sampler.active=casters.length>0 && sun.direction.y<-.005
    if(!eye||!sampler.active){
       pass.suspend()
       return
    }
    light.direction.copyFrom(sun.direction)
    localCenter.copyFrom(eye)
    pass.update(localCenter,localPose,casters,true)
  }
  const enabledBefore = new Map<AbstractMesh, boolean>()
  function receive(mesh: AbstractMesh) {
    if (!enabledBefore.has(mesh)) enabledBefore.set(mesh, mesh.receiveShadows)
    mesh.receiveShadows = true
  }
  const anchor = new Vector3(),
    localPose = Matrix.Identity()
  let previousSpan=0, lastDoor:number|undefined, lastGear=-1
  function update(terrain?: TransformNode, span=0, gear=0) {
    const landingGearMoved=gear!==lastGear
    lastGear=gear
    const port=span>0
    const view = vessel.isEnabled()
    const opaque = view
      ? vessel
          .getChildMeshes()
          .filter(
            (m) => m.isEnabled() && m.isVisible && !!m.material && !m.material.needAlphaBlending(),
          )
      : []
    const pose = vessel.computeWorldMatrix(true)
    vesselDepth.update(pose, opaque, landingGearMoved)
    if (station && dock?.length) {
      if (station.isEnabled()) stationDepth ??= self(station, 'station.hull', 1280, 214, 360)
      // The ring turns relative to the dock. Its world matrix includes
      // translation and attitude of the fixed collar as well as spin.
      stationDepth?.update((rotor ?? station).computeWorldMatrix(true), dock)
    }
    // A port under construction is out of sight. It takes its lights already, so
    // that its shaders compile as its parts arrive, not when it is shown.
    const building=port&&!!terrain&&!terrain.isEnabled()
    if(building)site=undefined
    const pad = terrain&&(building||terrain.isEnabled()) ? terrain.computeWorldMatrix(true).getTranslation() : undefined
    footprint.update(view&&!building ? pad : undefined, pose)
    if (!terrain || !pad) {
      ground?.suspend()
      local?.pass.suspend()
      if(!terrain)dropLocal()
      return
    }
    if(port)localShadows(terrain,pad)
    else dropLocal()
    if (site !== terrain) {
      if(previousSpan!==span){
        ground?.dispose()
        ground=undefined
        previousSpan=span
      }
      for(const mesh of enabledBefore.keys())if(mesh.isDisposed())enabledBefore.delete(mesh)
      site = terrain
      scenery = []
      for (const mesh of terrain.getChildMeshes()) {
        const material = mesh.material
        if (!(material instanceof StandardMaterial) || material.needAlphaBlending()) continue
        receive(mesh)
        // Flush inset lenses and paint receive the sun. Only the recessed
        // structural plinth casts into the kilometre-scale depth map.
        if (mesh.name.includes('launch facilities') && !mesh.metadata?.gravityMobile &&
            !mesh.name.startsWith('Range • flightline')) scenery.push(mesh)
      }
    }
    if (!port && Math.abs(pad.y) > 2800) {
      ground?.suspend()
      return
    }
    ground ??= port?projection(sun,Math.min(4096,scene.getEngine().getCaps().maxTextureSize),span,span+1750):
      projection(sun,2048,502,1540)
    for (const body of opaque) if (body.material instanceof StandardMaterial) receive(body)
    anchor.copyFrom(pad)
    if(port)anchor.y+=155
    else anchor.y += 12
    const close = view && Math.abs(pad.y) < (port?740:380)
    const doors = port ? terrain.getChildMeshes(false,m=>m.metadata?.movingRoof&&m.isVisible) : []
    const structure = doors.length ? scenery.concat(doors) : scenery
    // The presentation clock keeps the interlocked shutters moving even
    // after the flight clock stops. Refresh only while their transforms move.
    const progress=terrain.metadata?.doorCycle as number | undefined
    const moving=progress!==lastDoor||close&&landingGearMoved
    lastDoor=progress
    ground.update(anchor, close ? pose : localPose, close ? structure.concat(opaque) : structure,moving)
  }
  return {
    update,
    dispose() {
      vesselDepth.dispose()
      stationDepth?.dispose()
      footprint.dispose()
      ground?.dispose()
      dropLocal()
      sun.position.copyFrom(saved.position)
      sun.shadowEnabled = saved.enabled
      sun.shadowFrustumSize = saved.span
      sun.shadowMinZ = saved.min
      sun.shadowMaxZ = saved.max
      sun.autoCalcShadowZBounds = saved.automatic
      for (const [mesh, enabled] of enabledBefore) if (!mesh.isDisposed()) mesh.receiveShadows = enabled
      enabledBefore.clear()
    },
  }
}
