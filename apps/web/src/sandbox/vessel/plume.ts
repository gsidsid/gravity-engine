import type { Triple } from '../simulation/schema'
import { registerReveal, visibility } from './reveal'
import type { HullShape } from './shape'
import { runningLights, lensFragment, lensVertex } from './navigation'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Shell, add, mul } from './geometry'
import { drives } from './drives'
import { airflowOf } from '../particles/airflow'
import { createExhaust } from '../particles/exhaust'
import { mainEngine } from '../particles/nozzle'
import { pipelineOf } from '../light/pipeline'

// One closed proxy per engine. In nozzle space x runs aft and distances
// are measured in bore radii. The parent's uniform scale cancels out.
const vertexSource = `
  precision highp float;
  attribute vec3 position,normal;
  attribute vec4 color;
  uniform mat4 world,worldViewProjection;
  uniform vec3 cameraPosition;
  uniform float power;
  ${lensVertex}
  varying vec3 ray,entry;
  varying float reach,exiting,delay;
  varying vec2 nearPlane;
  void main(){
    // Lenses and exhaust share additive blending and one indexed draw.
    // Negative radii identify the billboards, positive values a drive bore.
    if(color.w<0.){
      entry=normal;
      reach=-1.;exiting=0.;nearPlane=vec2(0.);delay=0.;
      gl_Position=projectLamp(position,color.rgb,vec4(normal.xy,-color.w,normal.z),ray);
      return;
    }
    // Keep the navigation quads in this draw while collapsing all six
    // faces of each inactive volume before they reach rasterization.
    if(power<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 axis=vec3(-1.,1.,1.);
    entry=axis*(position-color.xyz)/color.w;
    delay=color.z*1.094;
    reach=.46+9.54*sqrt(power);
    entry.x*=reach*.1;
    vec3 toEye=cameraPosition-(world*vec4(color.xyz,1.)).xyz;
    vec3 eye=axis*(toEye*mat3(world))/(dot(world[0].xyz,world[0].xyz)*color.w);
    ray=entry-eye;
    exiting=dot(axis*normal,ray);
    gl_Position=worldViewProjection*vec4(color.xyz+axis*entry*color.w,1.);
    vec4 cameraClip=worldViewProjection*vec4(color.xyz+axis*eye*color.w,1.);
    nearPlane=vec2(cameraClip.z+cameraClip.w,gl_Position.z+gl_Position.w);
  }`

const fragmentSource = `
  precision highp float;
  varying vec3 ray,entry;
  varying float reach,exiting,delay;
  varying vec2 nearPlane;
  uniform float time,power,hullReveal;
  ${lensFragment}
  void main(){
    if(hullReveal<=0.)discard;
    if(reach<0.){gl_FragColor=lampHalo(entry.xy,ray*hullReveal);return;}
    vec3 d=normalize(ray);
    vec3 bound=mix(vec3(0.,-2.25,-2.25),vec3(reach,2.25,2.25),step(vec3(0.),d));
    vec3 start=entry;
    vec3 eye=entry-ray;
    vec3 safeD=mix(min(d+1e-7,vec3(-1e-7)),d+1e-7,step(vec3(0.),d));
    // Crossfade the carriers over the first centimetre of visible depth.
    // This also handles an end cap exactly coplanar with the near plane.
    float weight=smoothstep(0.,.02,nearPlane.y);
    if(exiting>0.){
      // A visible front face already carries the full integral. Use the
      // exit face only where the camera or near plane cut off that entry.
      vec3 opposite=vec3(reach,0.,0.)-bound;
      vec3 incoming=(opposite-eye)/safeD;
      float first=max(0.,max(incoming.x,max(incoming.y,incoming.z)));
      float clip=mix(nearPlane.x,nearPlane.y,first/length(ray));
      weight=1.-smoothstep(0.,.02,clip);
      if(weight<=0.)discard;
      start=eye+d*first;
    }
    vec3 stop=(bound-start)/safeD;
    float dt=max(0.,min(stop.x,min(stop.y,stop.z)))/24.;
    vec3 color=vec3(0.);
    vec3 p=start+d*dt*.5;
    float t=time+delay;
    // Integrate the bright throat, cooler annular flow and the expanding
    // sheath separately. Density waves travel down the flow, while the
    // confinement cells are fixed relative to the magnetic coils.
    for(int i=0;i<24;i++){
      float x=p.x,u=clamp(x/reach,0.,1.);
      float w=1.-u;
      float phase=x*3.64-.14*x*x+.16*sin(t*4.);
      float cell=cos(phase);
      float train=sin(5.7*x-t*23.);
      vec2 axis=p.yz+.035*u*vec2(sin(x*2.83-t*12.),cos(x*2.41-t*13.));
      float turbulence=sin(dot(axis,vec2(8.,12.))+7.83*x-t*24.)*
        sin(dot(axis,vec2(-6.,12.))-6.12*x+t*19.);
      float r2=dot(axis,axis);
      float radius=.428+.321*exp(-x*1.2)+.093*cell*w+.025*turbulence;
      float q=r2/(radius*radius);
      float core=exp(-q*3.72)*w*w*(1.77+.28*train+.102*turbulence);
      float sheath=exp(-q*.796)*w*w*(.554+.146*cell+.097*turbulence);
      float corona=exp(-r2*(1.42-.73*u))*w*(1.+.214*turbulence);
      float annulus=exp(-abs(q-.769)*4.4)*w*w*(.23+.078*train);
      float jets=exp(-abs(q-.31)*9.8)*w*w*w*(1.+.36*turbulence);
      float lip=exp(-9.2*abs(r2-.79)-x*1.7)*w;
      color+=(vec3(.76,.962,1.)*core + vec3(.012,.342,1.)*(sheath+annulus)
        +vec3(.088,.25,.533)*jets+vec3(.032,.086,.428)*corona
        +vec3(.043,.682,1.)*lip)*dt;
      p+=d*dt;
    }
    color*=1.63*pow(power,.74)/(1.+.324*d.x*d.x);
    // Shoulder recovers hue on overlapping jets under a rear chase camera.
    color/=1.+max(vec3(0.),color-.92)*vec3(.54,.51,.35);
    // Roll off the direct, down-axis glow during an engine fly-through.
    float immersion=(1.-smoothstep(.1,1.48,length(eye.yz)))*
      smoothstep(0.,1.,eye.x)*smoothstep(0.,3.,reach-eye.x);
    color/=1.+immersion*color*vec3(3.3,1.9,1.28);
    gl_FragColor=vec4(color*weight*hullReveal,1.);
  }`

export function exhaust(scene: Scene, parent: TransformNode, shape: HullShape) {
  const m = new ShaderMaterial(
    'Kestrel • ion exhaust',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color'],
      uniforms: [
        'world',
        'worldView',
        'projection',
        'worldViewProjection',
        'cameraPosition',
        'time',
        'power',
        'flash',
        'hullReveal',
      ],
      needAlphaBlending: true,
    },
  )
  registerReveal(parent, m)
  m.alphaMode = Constants.ALPHA_ONEONE
  m.disableDepthWrite = true
  m.backFaceCulling = false
  const box = new Shell()
  const lamps = runningLights(shape)
  const nozzle: number[] = []
  // The light pipeline has a depth to stop at and light without a limit, so
  // there the gas is a real volume. This mesh then keeps only the lamps.
  const gas = pipelineOf(scene)
    ? createExhaust(
        scene,
        parent,
        'Kestrel • engine exhaust',
        mainEngine,
        drives.map(([at, radius]) => ({ at, radius: radius * 0.92, direction: [-1, 0, 0] })),
      )
    : undefined
  const mainMaterial = gas?.mesh.material
  for (const [at, r] of gas ? [] : drives) {
    const before = box.pos.length
    box.box([0, 0, 0], add(at, [-5 * r, 0, 0]), mul([10, 4.5, 4.5], r))
    for (let i = before; i < box.pos.length; i += 3) nozzle.push(...at, r)
  }
  for (const [at, rgb, radius, flash] of lamps) {
    const i = box.pos.length / 3
    for (let j = 0; j < 4; j++) {
      box.pos.push(...at)
      box.norm.push(j === 0 || j === 3 ? -1 : 1, j < 2 ? -1 : 1, flash ? 1 : 0)
      nozzle.push((rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, -radius)
    }
    box.idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
  }
  const mesh = new Mesh('Kestrel • ion volume', scene)
  const first = box.pos.length - lamps.length * 12
  const places = new Float32Array(box.pos)
  mesh.setVerticesData('position', places, true)
  mesh.setVerticesData('normal', new Float32Array(box.norm))
  mesh.setVerticesData('color', new Float32Array(nozzle))
  mesh.setIndices(box.idx)
  mesh.parent = parent
  mesh.material = m
  mesh.isPickable = false
  return {
    /** Move the lamps with the parts that carry them. Without a place a lamp is dead. */
    light(place: (at: Triple) => Triple | undefined) {
      lamps.forEach(([at], i) => {
        const now = place(at) ?? [NaN, NaN, NaN]
        for (let j = 0; j < 4; j++) places.set(now, first + i * 12 + j * 3)
      })
      mesh.updateVerticesData('position', places)
    },
    update(t: number, power: number, flash: number, seconds = t) {
      // The turbulent volume owns its own longer-period noise clock.
      if (gas) {
        gas.update(seconds, power, airflowOf(scene))
        // This draw carries only the main gas. Its final linear emission
        // uses hullReveal, so attenuate that light without altering the
        // delivered pressure used to solve expansion and shock spacing.
        if (power > 0.001 && mainMaterial instanceof ShaderMaterial)
          mainMaterial.setFloat('hullReveal', visibility(parent) * Math.sqrt(power))
      }
      m.setFloat('time', t).setFloat('power', power).setFloat('flash', flash)
    },
    dispose() {
      gas?.dispose()
      mesh.dispose()
      m.dispose()
    },
  }
}
