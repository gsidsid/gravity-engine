import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { softEdge } from '../light/lamps'
import { pipelineOf } from '../light/pipeline'
import { registerReveal } from '../vessel/reveal'
import type { V } from '../vessel/geometry'
import { prepareIgnition } from './ignition'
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
  // A jet is a valve: a small command is a short full pulse, not a weak flame.
  if(box.w>.5)power=.3+.7*pow(power,.36);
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
#ifdef USE_REVERSE_DEPTHBUFFER
  vRun=vec4(power,tangent.w,2.*(gl_Position.w-gl_Position.z),dot(normal,vRay));
#else
  // Preserve the original soft intersection width after the half-Z projection.
  vRun=vec4(power,tangent.w,2.*gl_Position.z,dot(normal,vRay));
#endif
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
// A shock has two sides. pow(negative,2.) and reversed smoothstep edges
// are undefined in GLSL ES, even on drivers where they look symmetric.
float squared(float v){return v*v;}
float gate(float a,float b,float x){return clamp((x-a)/(b-a),0.,1.);}
// Gas held together by the air around it.
vec3 stream(vec3 p,float power,float seed){
  float x=max(p.x,0.),L=gas.y,run=x/box.x,t=air.x;
  // The whole tail wanders, and more so far from the nozzle.
  vec4 slow=textureLod(eddies,vec3(x*.021-t*1.3,seed,.3),0.);
  p.yz+=(slow.rg-.5)*run*run*3.4;
  float r=length(p.yz),phase=x/L;
  // The air squeezes the stream to its settled width within the first cell.
  // After that the shocks only make it breathe a little.
  float R=gas.x+(1.-gas.x)*exp(-phase*1.9)+.045*cos(6.2832*phase)*exp(-phase*.5);
  R+=.017*x;
  float s=r/R;
  if(s>1.9)return vec3(0.);
  vec2 way=p.yz/max(r,.02);
  // Eddies are drawn out along the flow, and grow from streaks to billows.
  vec4 n=textureLod(eddies,vec3(x*.037-t*3.1,p.yz/R*.27+seed),0.);
  vec4 f=textureLod(eddies,vec3(x*.11-t*8.3,p.yz/R*.8-seed),0.);
  float line=textureLod(eddies,vec3(x*.011-t*1.7,way*.55+seed),0.).r*.6+textureLod(eddies,vec3(x*.02-t*2.9,way*1.6-seed),0.).b*.5;
  float rough=.03+.95*gate(.08,.75,run)*gate(.06,.5,run);
  float edge=s+(n.r-.5)*rough*1.3+(f.b-.5)*rough*.9;
  float skin=.1+.42*gate(0.,.85,run);
  // The bright rim breaks up as the stream mixes with the air.
  float shell=exp(-squared((edge-.9)/skin))*(1.-.6*gate(.15,.6,run));
  float body=1.-smoothstep(.55,1.15,edge);
  float threads=mix(.25+1.5*line,.2+2.2*n.g*f.r+.4*n.a,gate(.15,.6,run));
  threads*=threads;
  float fade=1.-gate(.18,1.,run);fade*=fade;
  // Shocks cross on the axis once per cell and heat the gas behind them.
  float k=fract(phase),cell=floor(phase);
  float cone=abs(k-.58)*(k<.58?2.3:1.35)+s*1.45;
  // The oblique shocks themselves, thin sheets that cross from cell to cell.
  float slant=s-abs(k-.58)*1.75;
  float sheet=exp(-slant*slant*130.)*(1.-smoothstep(.75,1.05,s))*exp(-cell*.3)*gate(-.05,.25,phase);
  float hot=(1.-smoothstep(.05,1.05,cone))*exp(-cell*.24)*gate(-.05,.25,phase);
  // A strongly squeezed stream closes with a flat, blinding disc.
  float squeeze=gate(.8,.25,air.z);
  float disc=cell<.5?exp(-squared((k-.46-.05*s*s)/.05))*(1.-smoothstep(.05,.5,s))*squeeze:0.;
  float after=cell<.5?smoothstep(.4,.56,k)*exp(-(k-.46)*5.)*(1.-smoothstep(0.,.48+.2*(k-.46),s))*squeeze:0.;
  vec3 blue=vec3(.05,.17,1.),pale=vec3(.17,.24,1.),rose=vec3(1.,.36,.3),amber=vec3(1.,.27,.05),white=vec3(1.,.8,.68);
  vec3 c=mix(blue,pale,gate(.02,.35,run))*shell*(.34+1.5*exp(-x*.28))*threads;
  c+=mix(pale,rose,.55*gate(.2,.9,run))*body*(.03+.09*gate(.15,.6,run))*threads;
  c+=amber*shell*gate(.35,.8,run)*n.g*.24;
  c+=mix(rose,white,hot)*hot*hot*3.4*(.35+1.3*line);
  c+=mix(pale,rose,.4)*sheet*.5*(.4+line);
  c+=white*(disc*13.+after*5.);
  return c*fade*(.35+.65*power)*1.25;
}
// Gas that nothing holds back. It thins with the square of the distance.
vec3 bell(vec3 p,float power,float streaks){
  float x=p.x+1.15,r=length(p.yz);
  float l2=x*x+r*r,angle=atan(r,x);
  float wide=max(.3,gas.z*1.12+.1);
  float lobe=pow(max(0.,cos(min(1.,angle/wide)*1.5708)),1.9);
  float thin=1.32/l2;
  float cut=smoothstep(-.02,.2,p.x+.35-.3*r);
  float lip=exp(-squared((angle-wide*.62)/.1))*.45;
  vec3 c=mix(vec3(.16,.33,1.),vec3(.62,.75,1.),gate(.1,.8,thin));
  // Only the gas near the nozzle is dense enough to glow. Fade out well
  // before the box ends, so its sides never show.
  float edge=max(0.,1.-l2/(box.y*box.y));
  float glow=pow(thin,1.22)*lobe*(1.+lip)*edge*edge;
  return c*glow*streaks*cut*1.6*(.3+.7*power);
}
void main(){
  if(hullReveal<=0.)discard;
  float power=vRun.x,seed=vRun.y;
  float here=length(vRay);
  if(here<1.e-6||vDeep<=0.)discard;
  vec3 d=vRay/here;
  vec3 eye=vEntry-vRay;
  vec3 low=vec3(-recess,-box.yy),high=vec3(box.x,box.yy);
  vec3 safe=mix(vec3(-1.),vec3(1.),step(vec3(0.),d))*max(abs(d),vec3(1.e-6));
  vec3 a=(low-eye)/safe,b=(high-eye)/safe,near3=min(a,b),far3=max(a,b);
  float first=max(near3.x,max(near3.y,near3.z)),last=min(far3.x,min(far3.y,far3.z));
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
  vec3 sum=vec3(0.);
  if(gas.w<.995){
    for(int i=0;i<steps;i++){
      vec3 p=eye+d*(first+(float(i)+jitter)*dt);
      sum+=stream(p,power,seed)*smoothstep(-.5,.05,p.x);
    }
    sum*=dt*(1.-gas.w);
  }
  if(gas.w>.005){
    // The bell glows with the inverse square of the distance to its source.
    // Steps of equal angle seen from there put the samples where the light is,
    // so a few do the work of many equal lengths.
    vec3 q=eye+vec3(1.15,0.,0.);
    float middle=-dot(q,d),aside=sqrt(max(.01,dot(q,q)-middle*middle));
    // The glow ends on a sphere, well inside the corners of the box.
    float chord=box.y*box.y-aside*aside;
    if(chord>0.){
      chord=sqrt(chord);
      float from=max(first,middle-chord),to=min(last,middle+chord);
      if(to>from){
        // Streaks start at the injector and stay almost still. Most light comes
        // from where the ray passes closest, so they are read there, once.
        vec3 near=eye+d*clamp(middle,from,to);
        float wide=length(near.yz);
        vec2 way=near.yz/max(.001,wide);
        float broad=textureLod(eddies,vec3(way*.62+seed,atan(wide,near.x+1.15)*.35+air.x*.011),0.).r;
        float fine=textureLod(eddies,vec3(way*1.9-seed,air.x*.05-aside*.01),0.).b;
        float streaks=.55+.9*broad*mix(1.,fine*1.6,.55);
        float A0=atan((from-middle)/aside),A1=atan((to-middle)/aside),da=(A1-A0)/7.;
        vec3 glow=vec3(0.);
        for(int i=0;i<7;i++){
          float g=tan(A0+(float(i)+jitter)*da);
          glow+=bell(eye+d*(middle+aside*g),power,streaks)*(1.+g*g);
        }
        sum+=glow*aside*da*gas.w;
      }
    }
  }
  sum*=small>.5?3.2:.62;
  float cover=0.;
  if(small>.5){
    // Drops freezing in the expanding gas catch the sun.
    float haze=1.-exp(-dot(sum,vec3(.5)));
    float toward=.35+.9*pow(max(0.,.5+.5*dot(normalize(mat3(1.)*vAxis),sunward)),2.);
    cover=haze*.5;
    sum=sum*.42+sunLight*haze*.075*toward;
  }
  sum*=hullReveal*smoothstep(0.,.03,vRun.z);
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
  // After every shadow, halo and pane that lies in it.
  mesh.alphaIndex = Infinity
  // The vertices are placed by the shader.
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setEnabled(false)
  prepareIgnition(mesh, material)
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
      const held = small ? 11 + 7 * level : Math.min(38, 15 + 20 * level + 2 * (g.settled - 0.6))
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
