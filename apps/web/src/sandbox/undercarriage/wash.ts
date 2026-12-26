import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { pipelineOf } from '../light/pipeline'
import { landingGLSL, landingUniforms } from '../optics/landing'
import { registerReveal, visibility } from '../vessel/reveal'
import { floods } from './fittings'
import { landingGeometry, wheels } from './layout'

const vertexSource = `
  precision highp float;
  attribute vec3 position;
  uniform mat4 worldViewProjection,world,vehicle;
  varying vec3 at;
  varying vec2 offset;
  void main(){
    at=(vehicle*world*vec4(position,1.)).xyz;
    offset=position.xz;
    gl_Position=worldViewProjection*vec4(position,1.);
  }`

// Evaluate the intersections on the receiving plane. A bank moves the
// landing pools across the apron. An inverted lamp cannot light the ground.
const fragmentSource = `
  precision highp float;
  varying vec3 at;
  varying vec2 offset;
  ${landingGLSL}
  void main(){
    gl_FragColor=landingWash(at,vehicle[1].xyz,offset);
  }`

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
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'world', ...landingUniforms],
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
  const inverse = Matrix.Identity(),
    deflection = Vector2.Zero()
  const [search, work] = floods
  const ready = new WeakSet<ShaderMaterial>()
  function prepare(receiver: ShaderMaterial) {
    if (ready.has(receiver)) return
    ready.add(receiver)
    receiver
      .setVector3('searchOrigin', Vector3.FromArray(search.lens))
      .setVector3('searchAxis', Vector3.FromArray(search.axis))
      .setVector3('workOrigin', Vector3.FromArray(work.lens))
      .setVector3('workAxis', Vector3.FromArray(work.axis))
      .setVector3('motor', Vector3.FromArray(landingGeometry.motors[0]))
      .setVector4(
        'bogie',
        new Vector4(
          profile.pitch,
          profile.track,
          profile.radius / wheels.radius,
          profile.axles === 3 ? 1 : 0,
        ),
      )
      .setVector3('fore', Vector3.FromArray(landingGeometry.feet[0]))
      .setVector3('aft', Vector3.FromArray(landingGeometry.feet[2]))
  }
  let power = 0,
    feet = 0,
    lit = 0
  function project(receiver: ShaderMaterial) {
    prepare(receiver)
    receiver
      .setMatrix('vehicle', inverse)
      .setVector2('vanes', deflection)
      .setFloat('power', power)
      .setFloat('lights', lit)
      .setFloat('feet', feet)
      .setFloat('hullReveal', visibility(root))
  }
  return {
    update(
      gear: number,
      lights: boolean,
      lift: number,
      ground: number,
      vanes: [number, number] = [0, 0],
      terrain = false,
    ) {
      const active =
        ground > 0 &&
        ground < 58 &&
        (lights || (lift > 0 && ground < 11) || (gear > 0.86 && ground < 6))
      const flat = active && !terrain
      if (deck.isEnabled() !== flat) deck.setEnabled(flat)
      if (!active) return
      const pose = root.computeWorldMatrix(true)
      pose.invertToRef(inverse)
      deflection.copyFromFloats(...vanes)
      power = lift
      feet = Math.max(0, (gear - 0.86) / 0.14)
      lit = lights ? poolLight(pipelineOf(scene)?.frame.kindled) : 0
      if (terrain) return project
      // An unlit touchdown only needs the area directly beneath the ship.
      const span = lights ? 1 : 0.27
      deck.scaling.set(span, 1, span)
      pose.getTranslationToRef(deck.position)
      deck.position.y += 0.034 - ground
      project(shader)
    },
    dispose() {
      deck.dispose()
      shader.dispose()
    },
  }
}
