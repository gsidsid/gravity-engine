import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { softEdge } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import { registerReveal } from '../vessel/reveal'
import type { V } from '../vessel/geometry'
import { blend, inkGLSL } from './ink'
import { turbulenceOf } from './noise'
import { expand, type Engine } from './nozzle'

// Burning gas behind a nozzle, integrated along each view ray. In air it is a
// thin bright skin of mixing gas around a nearly clear stream, with a glowing
// diamond where each shock closes. In vacuum it is a wide, faint bell. Both
// come from the same numbers (nozzle.ts) and fade into each other.

export type Nozzle = {
  at: V
  /** Unit direction of the gas, in the parent's axes. */
  direction: V
  radius: number
  /** Signed command that opens this jet. Engines leave it out. */
  command?: V
}

const vertexSource = String.raw`
precision highp float;
attribute vec3 position;     // corner of the box: 0 to 1 along, -1 to 1 across
attribute vec3 normal;
attribute vec4 color;        // centre of the exit, radius
attribute vec4 tangent;      // command, seed
attribute vec3 heading;
uniform mat4 world,viewProjection;
uniform vec3 eyePosition,command;
uniform vec4 box;            // length, half width, throttle, 1 for commanded jets
uniform float recess;
varying vec3 vEntry,vRay;
varying vec4 vRun;           // power, seed, near plane, exit face
varying vec3 vAxis;
varying float vMetre,vDeep;
void main(){
  float power=box.w>.5?clamp(dot(command,tangent.xyz),0.,1.):box.z;
  if(power<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 d=heading,u=normalize(cross(d,abs(d.y)>.9?vec3(0.,0.,1.):vec3(0.,1.,0.))),w=cross(d,u);
  mat3 B=mat3(d,u,w);
  vec3 q=vec3(mix(-recess,box.x,position.x),position.yz*box.y);
  vec3 p=color.xyz+B*q*color.w;
  vec4 P=world*vec4(p,1.);
  float scale=length(world[0].xyz);
  vec3 toEye=(eyePosition-(world*vec4(color.xyz,1.)).xyz)*mat3(world)/(scale*scale);
  vec3 eye=(toEye*B)/color.w;
  vEntry=q;vRay=q-eye;
  vAxis=mat3(world)*d/scale;
  vMetre=color.w*scale;
  gl_Position=viewProjection*P;
  vDeep=gl_Position.w;
  vRun=vec4(power,tangent.w,gl_Position.z+gl_Position.w,dot(normal,vRay));
}`

const fragmentSource =
  String.raw`
precision highp float;
precision highp sampler3D;
varying vec3 vEntry,vRay;
varying vec4 vRun;
varying vec3 vAxis;
varying float vMetre,vDeep;
uniform sampler3D eddies;
uniform vec4 box,gas,air;    // gas: settled radius, cell, turn, free. air: seconds, frame, pressure ratio, density
uniform vec3 sunward,sunLight;
uniform float hullReveal,recess,small;
` +
  inkGLSL +
  softEdge +
  String.raw`
float gate(float a,float b,float x){return clamp((x-a)/(b-a),0.,1.);}
// Gas held together by the air around it.
vec3 stream(vec3 p,float power,float seed){
  float x=max(p.x,0.),L=gas.y,run=x/box.x,t=air.x;
  // The whole tail wanders, and more so far from the nozzle.
  vec4 slow=textureLod(eddies,vec3(x*.021-t*1.3,seed,.3),0.);
  p.yz+=(slow.rg-.5)*run*run*3.4;
  float r=length(p.yz),phase=x/L;
  float settle=exp(-phase*.34);
  float R=gas.x+(1.-gas.x)*cos(6.2832*phase)*settle;
  R=max(R,.3)+.034*x;
  float s=r/R;
  if(s>1.9)return vec3(0.);
  // Eddies are drawn out along the flow. They follow the skin, not the axis.
  vec2 around=p.yz/R;
  vec4 n=textureLod(eddies,vec3(x*.043-t*4.1,around*.31+seed),0.);
  vec4 f=textureLod(eddies,vec3(x*.12-t*9.7,around*.83-seed),0.);
  float rough=.05+.5*gate(.1,1.,run);
  float edge=s+(n.r-.5)*rough*1.5+(f.b-.5)*rough*.8;
  float skin=.09+.26*gate(0.,.8,run);
  float shell=exp(-pow((edge-.93)/skin,2.));
  float body=1.-smoothstep(.72,1.12,edge);
  float threads=mix(1.,.25+1.5*f.r*n.a*2.,gate(.0,.25,run));
  float fade=pow(1.-run,1.6);
  // Shocks cross on the axis once per cell and heat the gas behind them.
  float k=fract(phase),cell=floor(phase);
  float cone=abs(k-.6)*(k<.6?3.4:2.3)+s*1.15;
  float hot=smoothstep(1.,.28,cone)*exp(-cell*.3)*gate(-.05,.25,phase);
  // A strongly squeezed stream closes with a flat, blinding disc.
  float squeeze=gate(.8,.25,air.z);
  float disc=cell<.5?exp(-pow((k-.46)/.035,2.))*smoothstep(.5,.3,s)*squeeze:0.;
  float after=cell<.5?gate(.45,.5,k)*exp(-(k-.46)*3.6)*smoothstep(.52,.2,s)*squeeze:0.;
  vec3 blue=vec3(.12,.24,1.),violet=vec3(.5,.24,1.),rose=vec3(1.,.36,.42),white=vec3(1.,.83,.78);
  vec3 c=mix(blue,violet,gate(.02,.5,run))*shell*(1.5+.9*exp(-x*.35))*threads;
  c+=mix(violet,rose,.45)*shell*shell*gate(.15,.6,run)*1.1*threads;
  c+=blue*body*.2;
  c+=mix(violet,white,.35)*body*gate(.3,.8,run)*(.4+n.g)*.55;
  c+=mix(rose,white,hot)*hot*hot*3.6*(.8+.4*f.r);
  c+=white*(disc*9.+after*3.4);
  return c*fade*(.35+.65*power);
}
// Gas that nothing holds back. It thins with the square of the distance.
vec3 bell(vec3 p,float power,float seed){
  float x=p.x+1.15,r=length(p.yz);
  float l2=x*x+r*r,angle=atan(r,x);
  float wide=max(.3,gas.z*1.12+.1);
  float lobe=pow(max(0.,cos(min(1.,angle/wide)*1.5708)),1.9);
  float thin=1.32/l2;
  float cut=smoothstep(-.02,.2,p.x+.35-.3*r);
  vec2 way=p.yz/max(.001,r);
  // Streaks start at the injector and stay almost still.
  float s1=textureLod(eddies,vec3(way*.62+seed,angle*.35+air.x*.011),0.).r;
  float s2=textureLod(eddies,vec3(way*1.9-seed,air.x*.05-sqrt(l2)*.01),0.).b;
  float streaks=.55+.9*s1*mix(1.,s2*1.6,.55);
  float lip=exp(-pow((angle-wide*.62)/.1,2.))*.45;
  vec3 c=mix(vec3(.16,.33,1.),vec3(.62,.75,1.),gate(.1,.8,thin));
  float glow=thin*lobe*(1.+lip)+.1*pow(thin,.62)*lobe;
  return c*glow*streaks*cut*1.75*(.3+.7*power);
}
void main(){
  if(hullReveal<=0.)discard;
  float power=vRun.x,seed=vRun.y;
  vec3 d=vRay/length(vRay);
  vec3 eye=vEntry-vRay;
  vec3 low=vec3(-recess,-box.yy),high=vec3(box.x,box.yy);
  vec3 safe=d+vec3(lessThan(abs(d),vec3(1e-6)))*1e-6;
  vec3 a=(low-eye)/safe,b=(high-eye)/safe,near3=min(a,b),far3=max(a,b);
  float first=max(near3.x,max(near3.y,near3.z)),last=min(far3.x,min(far3.y,far3.z));
  float here=length(vRay);
  // The near face carries the whole ray. The far face takes over only where
  // the lens is inside the box.
  if(vRun.w>0.){if(first>0.)discard;first=0.;}
  // Tight cylinder around what is visible.
  float hold=mix(max(1.25,gas.x*1.3)+.05*box.x+1.1,box.y,gas.w);
  float A=dot(d.yz,d.yz),Bq=dot(eye.yz,d.yz),C=dot(eye.yz,eye.yz)-hold*hold;
  if(A>1e-6){
    float D=Bq*Bq-A*C;if(D<=0.)discard;D=sqrt(D);
    first=max(first,(-Bq-D)/A);last=min(last,(-Bq+D)/A);
  }else if(C>0.)discard;
  // Stop at the surface behind the gas.
  float behind=abs(texelFetch(surfaceGuide,ivec2(min(gl_FragCoord.xy*.5,vec2(textureSize(surfaceGuide,0))-1.)),0).z);
  if(behind>0.)last=min(last,here*behind/vDeep);
  if(last<=first)discard;
  int steps=small>.5?9:22;
  float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(air.y,64.),vec2(.06711056,.00583715))));
  float dt=(last-first)/float(steps);
  vec3 sum=vec3(0.);float mist=0.;
  for(int i=0;i<steps;i++){
    vec3 p=eye+d*(first+(float(i)+jitter)*dt);
    vec3 c=vec3(0.);
    if(gas.w<.995)c+=stream(p,power,seed)*(1.-gas.w)*smoothstep(-.5,.05,p.x);
    if(gas.w>.005){vec3 v=bell(p,power,seed);c+=v*gas.w;}
    sum+=c;
  }
  sum*=dt*(small>.5?.8:.62);
  float cover=0.;
  if(small>.5){
    // Drops freezing in the expanding gas catch the sun.
    float haze=1.-exp(-dot(sum,vec3(.5)));
    float toward=.35+.9*pow(max(0.,.5+.5*dot(normalize(mat3(1.)*vAxis),sunward)),2.);
    cover=haze*.5;
    sum=sum*.42+sunLight*haze*.075*toward;
  }
  sum*=hullReveal*smoothstep(0.,.03,vRun.z);
  if(luminance(sum)<.0006)discard;
  gl_FragColor=ink(sum,cover*hullReveal);
}`

const corners: [number, number, number][] = []
for (const x of [0, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push([x, y, z])
const faces: [V, number[]][] = [
  [[-1, 0, 0], [0, 1, 3, 2]],
  [[1, 0, 0], [4, 6, 7, 5]],
  [[0, -1, 0], [0, 4, 5, 1]],
  [[0, 1, 0], [2, 3, 7, 6]],
  [[0, 0, -1], [0, 2, 6, 4]],
  [[0, 0, 1], [1, 5, 7, 3]],
]

export type Weathered = { pressure_pa: number; density_kg_m3: number }

export function createExhaust(
  scene: Scene,
  parent: TransformNode,
  name: string,
  engine: Engine,
  nozzles: readonly Nozzle[],
  { recess = 0.35, small = false } = {},
) {
  const material = new ShaderMaterial(
    name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'normal', 'color', 'tangent', 'heading'],
      uniforms: [
        'world', 'viewProjection', 'eyePosition', 'command', 'box', 'recess', 'gas', 'air',
        'sunward', 'sunLight', 'hullReveal', 'small',
      ],
      samplers: ['eddies', 'surfaceGuide'],
      needAlphaBlending: true,
    },
  )
  blend(material)
  material.setTexture('eddies', turbulenceOf(scene))
  material.setFloat('recess', recess).setFloat('small', small ? 1 : 0)
  const pipeline = pipelineOf(scene)
  const release = pipeline?.soften(material)
  registerReveal(parent, material)
  const position: number[] = [], normal: number[] = [], center: number[] = [],
    order: number[] = [], heading: number[] = [], index: number[] = []
  nozzles.forEach((n, id) => {
    for (const [axis, quad] of faces) {
      const at = position.length / 3
      for (const c of quad) {
        position.push(...corners[c])
        normal.push(...axis)
        center.push(...n.at, n.radius)
        order.push(...(n.command ?? [0, 0, 0]), (id * 0.618034) % 1)
        heading.push(...n.direction)
      }
      index.push(at, at + 1, at + 2, at, at + 2, at + 3)
    }
  })
  const mesh = new Mesh(name, scene)
  mesh.setVerticesData('position', new Float32Array(position))
  mesh.setVerticesData('normal', new Float32Array(normal))
  mesh.setVerticesData('color', new Float32Array(center), false, 4)
  mesh.setVerticesData('tangent', new Float32Array(order), false, 4)
  mesh.setVerticesData('heading', new Float32Array(heading), false, 3)
  mesh.setIndices(index)
  mesh.parent = parent
  mesh.material = material
  mesh.isPickable = false
  // The vertices are placed by the shader.
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  const box = new Vector4(), gas = new Vector4(), air = new Vector4(), command = new Vector3()
  let frame = 0
  return {
    mesh,
    /** Throttle 0 to 1 for engines, or signed commands for jets. */
    update(seconds: number, power: number | readonly number[], weather: Weathered) {
      const jets = typeof power !== 'number'
      const level = jets ? Math.min(1, Math.max(...power.map(Math.abs))) : Math.min(1, Math.max(0, power))
      mesh.setEnabled(level > 0.001)
      if (level <= 0.001) return
      const g = expand(engine, level, weather.pressure_pa)
      const held = small ? 11 + 7 * level : Math.min(34, 13 + 17 * level + 2 * (g.settled - 0.6))
      const length = held * (1 - g.free) + (small ? 15 : 25) * g.free
      const width = (Math.max(1.3, g.settled * 1.4) + 0.06 * held + 1.2) * (1 - g.free) + length * 0.82 * g.free
      box.set(length, width, level, jets ? 1 : 0)
      gas.set(g.settled, g.cell, g.turn, g.free)
      air.set(Number.isFinite(seconds) ? seconds % 600 : 0, frame++ % 4096, g.ratio, weather.density_kg_m3)
      if (jets) command.set(power[0], power[1], power[2])
      material.setVector4('box', box).setVector4('gas', gas).setVector4('air', air).setVector3('command', command)
      material.setVector3('eyePosition', scene.activeCamera?.globalPosition ?? Vector3.ZeroReadOnly)
      if (pipeline) material.setVector3('sunward', pipeline.frame.sunward).setColor3('sunLight', pipeline.frame.sun)
    },
    dispose() {
      release?.()
      mesh.dispose()
      material.dispose()
    },
  }
}
