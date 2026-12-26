import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Vector2,Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Scene} from '@babylonjs/core/scene'
import type {PlanetWeather} from './planet'
import {hydrometeors} from '../simulation/weather'
import {random} from '../land/field'
import {pipelineOf} from '../light/pipeline'
import {deposits} from '../light/matter'

// Particles stay in the moving air, never fixed to a screen pixel. The
// lattice wraps in the outer transparent shell around the camera. Sampling
// absolute time makes a paused, restored or scrubbed approach reproducible.
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 origin;
uniform mat4 view,projection;
uniform vec3 observer,windRun,localWind,weather,sun,airspeed;
uniform vec2 exposure;
uniform float seconds;
varying vec2 coords;
varying vec4 pigment;
void main(){
  float n=origin.a;
  bool drift=weather.z>.001&&n<weather.z;
  bool snow=!drift&&n<weather.z+weather.y;
  float intensity=drift?weather.z:snow?weather.y:weather.x;
  if(n>weather.z+weather.y+weather.x){gl_Position=vec4(2.,2.,2.,1.);return;}
  float fall=drift?.19:(snow?1.93:14.7);
  float seed=fract(n*47.378)*.7+.64;
  float cube=drift?123.:snow?64.:53.;
  vec3 travel=windRun;
  travel.y-=seconds*fall*seed;
  vec3 w=(origin.xyz-.5)*cube;
  float spin=seconds*1.61+seed*9.6;
  if(snow||drift)w+=vec3(cos(spin),sin(spin*.48),sin(spin))*(drift?1.44:.34);
  vec3 p=mod(w+travel-observer+.5*cube,cube)-cube*.5;
  float dist=length(p);
  vec3 center=mat3(view)*p;
  vec4 clip=projection*vec4(center,1.);
  if(clip.w<=0.||dist>=.49*cube||dist<2.4){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float boundary=smoothstep(2.4,5.9,dist)*(1.-smoothstep(.29*cube,.49*cube,dist));
  vec3 motion=localWind-vec3(0.,fall*seed,0.)-airspeed;
  vec3 d=mat3(view)*motion;
  vec2 along=d.xy-center.xy*(d.z/center.z);
  float speed=length(along);
  along=speed<.03?vec2(0.,1.):along/speed;
  float width=drift?.033+.00064*dist:snow?.0082+.00073*dist:.0025+.00062*dist;
  float streak=min(.47,speed*exposure.y*(drift?.36:snow?.27:1.));
  vec2 across=vec2(-along.y,along.x);
  center.xy+=across*uv.x*width+along*uv.y*(width+streak);
  coords=uv;
  float forward=pow(max(0.,dot(p/dist,sun)),6.);
  vec3 light=drift?vec3(1.,.705,.373):snow?vec3(.865,.908,1.):vec3(.72,.821,.923);
  float alpha=drift?.064:snow?.449:.187;
  pigment=vec4(light*(.54+forward*.68+.27*seed),
   alpha*boundary*exposure.x*min(1.,intensity*18.)*(.48+.52*seed));
  gl_Position=projection*vec4(center,1.);
}`
const fragmentSource=`
precision highp float;
varying vec2 coords;
varying vec4 pigment;
void main(){
 float d=dot(coords,coords);
 gl_FragColor=vec4(pigment.rgb,pigment.a*(1.-smoothstep(.065,1.,d)));
}`
export function createFallout(scene:Scene,seed:number){
 const total=12288,rng=random(seed^0x6bd87a71)
 const a=new Float32Array(total*16),xy=new Float32Array(total*8)
 const index=new Uint16Array(total*6)
 for(let i=0;i<total;i++){
  const x=rng(),y=rng(),z=rng(),n=rng()
  const k=4*i
  for(let j=0;j<4;j++)a.set([x,y,z,n],(k+j)*4)
  xy.set([-1,-1,1,-1,1,1,-1,1],8*i)
  index.set([k,k+1,k+2,k,k+2,k+3],6*i)
 }
 const front=new Mesh('Precipitation',scene)
 front.setVerticesData('position',new Float32Array(total*12))
 front.setVerticesData('uv',xy)
 front.setVerticesData('origin',a,false,4)
 front.setIndices(index)
 const mat=new ShaderMaterial('Airborne matter',scene,{vertexSource,fragmentSource},{
  attributes:['position','origin','uv'],
  uniforms:['projection','view','localWind','weather','airspeed','observer','windRun','sun','seconds','exposure'],
  needAlphaBlending:true
 })
 mat.backFaceCulling=false
 mat.disableDepthWrite=true
 front.material=mat;front.isPickable=false;front.alwaysSelectAsActiveMesh=true
 front.setEnabled(false)
 const exposure=new Vector2(),conditions=new Vector3(),windRun=new Vector3(),wind=new Vector3(),speed=new Vector3()
 let blown:number[]=[0,0,0],last=NaN
 return {update(weather:PlanetWeather,temperature:number,eye:Vector3,velocity:readonly number[],sun:Vector3,amount:number){
    const {theme,precipitation,wind_m_s:w}=weather
    const {drift,rain,snow}=hydrometeors(theme,temperature,precipitation,w)
    const use=amount>.002&&drift+rain+snow>.002
    const light=pipelineOf(scene)
    if(light){
      front.setEnabled(false)
      const sky=light.frame.airborne,sand=theme==='dune'||theme==='badlands'
      // Snow beyond what the clouds send down was lifted from the ground.
      const lifted=Math.max(0,snow-Math.max(0,precipitation-rain))
      sky.rain=rain;sky.snow=snow-lifted;sky.drift=drift+lifted
      sky.loose=sand?deposits.sand:deposits.snow
      sky.amount=use?amount:0;sky.seconds=weather.seconds
      sky.at=[eye.x,eye.y,eye.z]
      // They ride the wind of the moment, storms and gusts included. Only a jump
      // in time starts again from the mean wind.
      const step=weather.seconds-last
      if(step>=0&&step<1)for(const i of [0,1,2])blown[i]+=w[i]*step
      else blown=[...(weather.transport_m??w.map(v=>v*weather.seconds))]
      last=weather.seconds
      sky.run=[blown[0],blown[1],blown[2]]
      sky.past=[-velocity[0],-velocity[1],-velocity[2]]
      return
    }
    front.setEnabled(use)
    if(!use)return
    const air=wind.copyFromFloats(...w)
    if(weather.transport_m)windRun.copyFromFloats(...weather.transport_m)
    else air.scaleToRef(weather.seconds,windRun)
    // velocity is relative to air in east/up/south, in metres per second.
    speed.copyFromFloats(velocity[0]+w[0],velocity[1]+w[1],velocity[2]+w[2])
    mat.setVector3('windRun',windRun).setVector3('observer',eye).setVector3('localWind',wind)
       .setVector3('sun',sun).setVector3('airspeed',speed).setFloat('seconds',weather.seconds)
       .setVector3('weather',conditions.set(rain,snow,drift))
       .setVector2('exposure',exposure.set(amount,1/113))
 },dispose(){const light=pipelineOf(scene);if(light)light.frame.airborne.amount=0;front.dispose();mat.dispose()}}
}

