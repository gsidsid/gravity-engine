import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { pipelineOf } from '../light/pipeline'
import { registerReveal } from '../vessel/reveal'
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
  uniform mat4 vehicle;
  uniform vec3 searchOrigin,searchAxis,workOrigin,workAxis,motor,fore,aft;
  uniform float power,lights,feet,hullReveal;
  uniform vec2 vanes;
  uniform vec4 bogie;
  float flood(vec3 origin,vec3 axis,vec3 up,float spread,float reach){
    vec3 ray=at-origin;
    float d2=max(.001,dot(ray,ray));
    float d=dot(ray,axis);
    float radius=.22+max(d,0.)*spread;
    float radial=max(0.,d2-d*d)/(radius*radius);
    float edge=1.-smoothstep(.49,1.33,radial);
    float pool=.45*edge+.33*exp(-1.42*radial)+.22*exp(-.32*radial);
    float diffuse=clamp(-dot(up,ray)*inversesqrt(d2),0.,1.);
    return pool*diffuse*smoothstep(0.,.4,d)/(1.+d2/reach);
  }
  float shade(vec3 foot){
    vec3 delta=vec3(at.xy,abs(at.z))-foot;
    float h=max(0.,-delta.y);
    // Resolve the wheel contact patches as the gear settles. The soft
    // occlusion from the bogie remains visible between the tires.
    vec2 d=abs(delta.xz);
    float outer=abs(d.x-bogie.x);
    vec2 wheel=vec2(mix(outer,min(d.x,outer),bogie.w),abs(d.y-bogie.y));
    vec2 edge=max(wheel-vec2(.044,.067)*bogie.z,vec2(0.));
    float w=.074*bogie.z+.61*h;
    vec2 body=max(d-vec2(bogie.x,.142),vec2(0.));
    float shadow=.67*exp(-dot(edge,edge)/(w*w))+.33*exp(-dot(body,body)/(.065+.58*h));
    return shadow*(1.-smoothstep(.015,1.32,h));
  }
  void main(){
    vec3 up=vehicle[1].xyz;
    vec3 color=vec3(0.);
    if(lights>.0){
      vec3 mirror=vec3(1.,1.,-1.);
      float beam=flood(searchOrigin,searchAxis,up,.318,218.)
                +flood(mirror*searchOrigin,mirror*searchAxis,up,.318,218.);
      float work=flood(workOrigin,workAxis,up,.592,23.)
                +flood(mirror*workOrigin,mirror*workAxis,up,.592,23.);
      color+=lights*(vec3(.667,.698,.729)*beam+vec3(.328,.284,.219)*work);
    }
    if(power>.0){
      vec2 spot=abs(at.xz-(at.y-motor.y)*vanes);
      vec3 jet=vec3(spot.x,at.y,spot.y)-motor;
      float w=.623+.38*max(-jet.y,0.);
      float r=dot(jet.xz,jet.xz)/(w*w);
      float falloff=1.-smoothstep(1.,4.2+3.7*power,-jet.y);
      float hot=exp(-1.9*r)+.211*exp(-.41*r);
      color+=vec3(.216,.398,.558)*hot*falloff*power*smoothstep(-.19,.6,-jet.y);
    }
    float shadow=.49*feet*(shade(fore)+shade(aft));
    float fade=(1.-smoothstep(36.,49.,length(offset)))*hullReveal;
    gl_FragColor=vec4(color/(1.+.65*color),shadow)*fade;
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
      uniforms: [
        'worldViewProjection',
        'world',
        'vehicle',
        'power',
        'vanes',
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
  shader
    .setVector3('searchOrigin', Vector3.FromArray(search.lens))
    .setVector3('searchAxis', Vector3.FromArray(search.axis))
    .setVector3('workOrigin', Vector3.FromArray(work.lens))
    .setVector3('workAxis', Vector3.FromArray(work.axis))
    .setVector3('motor', Vector3.FromArray(landingGeometry.motors[0]))
    .setVector4('bogie', new Vector4(profile.pitch, profile.track, profile.radius / wheels.radius, profile.axles === 3 ? 1 : 0))
    .setVector3('fore', Vector3.FromArray(landingGeometry.feet[0]))
    .setVector3('aft', Vector3.FromArray(landingGeometry.feet[2]))
  const deflection=Vector2.Zero()
  // The deck may first enter range a second or two after throttling
  // up. Request its actual program during low launch, without exposing
  // the plane or adding a condition to flight readiness.
  const flags = scene.getEngine().getRenderingCanvas()?.dataset
  let pending = flags?.launch === 'preparing'
  return {
    update(gear: number, lights: boolean, lift: number, ground: number, vanes: [number,number] = [0,0]) {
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
      // An unlit touchdown only needs the area directly beneath the ship.
      const span = lights ? 1 : 0.27
      deck.scaling.set(span, 1, span)
      const pose = root.computeWorldMatrix(true)
      pose.getTranslationToRef(deck.position)
      deck.position.y += 0.034 - ground
      pose.invertToRef(inverse)
      shader
        .setMatrix('vehicle', inverse)
        .setVector2('vanes',deflection.copyFromFloats(...vanes))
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
