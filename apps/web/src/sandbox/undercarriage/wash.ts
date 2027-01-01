import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { deckShader } from './lift.wgsl'
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { pipelineOf } from '../light/pipeline'
import { registerReveal } from '../vessel/reveal'
import { floods } from './fittings'
import { landingGeometry, linkage, wheels, type LiftBalance } from './layout'

/** The pools are drawn over the finished picture. Beside a clear sun they add a
 * few percent to the ground, at night they are all there is. */
const poolLight = (kindled = Infinity) => Math.min(1, 0.06 * kindled ** (1 / 0.6))

/** A local deck sample like the existing aft-bell contact shadow. No
 * scene lights, depth reads or texture captures to maintain while aloft. */
export function deckWash(scene: Scene, root: TransformNode, profile = wheels) {
  const deck = CreateGround('Kestrel • apron wash', { width: 100, height: 100 }, scene)
  const shader = new ShaderMaterial(
    'Kestrel • approach pools',
    scene,
    deckShader,
    {
      shaderLanguage: ShaderLanguage.WGSL,
      attributes: ['position'],
      uniforms: [
        'worldViewProjection',
        'world',
        'vehicle',
        'power',
        'vanes',
        'balance',
        'lights',
        'feet',
        'hullReveal',
        'searchOrigin',
        'searchAxis',
        'workOrigin',
        'workAxis',
        'motor',
        'bogie',
        'fore',
        'aft',
      ],
      needAlphaBlending: true,
    },
  )
  registerReveal(root, shader)
  shader.alphaMode = Constants.ALPHA_PREMULTIPLIED_PORTERDUFF
  shader.disableDepthWrite = true
  shader.zOffset = -1
  deck.material = shader
  deck.isPickable = false
  deck.setEnabled(false)
  const inverse = Matrix.Identity()
  const [search, work] = floods
  const fore = Vector3.FromArray(landingGeometry.feet[0])
  const aft = Vector3.FromArray(landingGeometry.feet[2])
  let travel = 0
  shader
    .setVector3('searchOrigin', Vector3.FromArray(search.lens))
    .setVector3('searchAxis', Vector3.FromArray(search.axis))
    .setVector3('workOrigin', Vector3.FromArray(work.lens))
    .setVector3('workAxis', Vector3.FromArray(work.axis))
    .setVector3('motor', Vector3.FromArray(landingGeometry.motors[0]))
    .setVector4('bogie', new Vector4(profile.pitch, profile.track, profile.radius / wheels.radius, profile.axles === 3 ? 1 : 0))
    .setVector3('fore', fore)
    .setVector3('aft', aft)
  const deflection = Vector2.Zero(), bias = Vector3.Zero()
  // The deck may first enter range a second or two after throttling
  // up. Request its actual program during low launch, without exposing
  // the plane or adding a condition to flight readiness.
  const flags = scene.getEngine().getRenderingCanvas()?.dataset
  let pending = flags?.launch === 'preparing'
  return {
    update(gear: number, lights: boolean, lift: number, ground: number,
      vanes?: readonly [number, number], balance?: LiftBalance, compression = 0) {
      // Wait until scene.ts has installed the persistent FOG define.
      if (pending && scene.fogMode && Number.isFinite(ground)) {
        pending = false
        if (ground < 800 && flags?.launch === 'preparing') deck.isReady(true)
      }
      const active =
        ground > 0 &&
        ground < 58 &&
        (lights || (lift > 0 && ground < 11) || (gear > 0.86 && ground < 6))
      if (deck.isEnabled() !== active) deck.setEnabled(active)
      if (!active) return
      if (compression !== travel) {
        const { ankleX } = linkage(1, compression)
        travel = compression
        const [x, y] = landingGeometry.feet[0]
        fore.set(x + ankleX, y + compression, fore.z)
        aft.set(landingGeometry.feet[2][0] - ankleX, y + compression, aft.z)
        shader.setVector3('fore', fore).setVector3('aft', aft)
      }
      // An unlit touchdown only needs the area directly beneath the ship.
      const span = lights ? 1 : 0.27
      deck.scaling.set(span, 1, span)
      const pose = root.computeWorldMatrix(true)
      pose.getTranslationToRef(deck.position)
      deck.position.y += 0.034 - ground
      pose.invertToRef(inverse)
      shader
        .setMatrix('vehicle', inverse)
        .setVector2('vanes', deflection.copyFromFloats(vanes?.[0] ?? 0, vanes?.[1] ?? 0))
        .setVector3('balance', bias.copyFromFloats(balance?.[0] ?? 0, balance?.[1] ?? 0, balance?.[2] ?? 0))
        .setFloat('power', lift)
        .setFloat('lights', lights ? poolLight(pipelineOf(scene)?.frame.kindled) : 0)
        .setFloat('feet', Math.max(0, (gear - 0.86) / 0.14))
    },
    dispose() {
      deck.dispose()
      shader.dispose()
    },
  }
}
