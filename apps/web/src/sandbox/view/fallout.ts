import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import type {Scene} from '@babylonjs/core/scene'
import type {PlanetWeather} from './planet'
import {hydrometeors} from '../simulation/weather'
import {random} from '../land/field'
import {pipelineOf} from '../light/pipeline'
import {deposits,liquids} from '../light/matter'
import {period,places,shells} from '../light/swarm'

// Interleave the same near, middle and distant volumes used by the traced
// path. Reducing density changes only the end of a single indexed draw.
const total=12288
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 origin;
uniform mat4 view,projection;
uniform vec3 at[3],past,weather;
uniform vec4 exposure,sun;
uniform float seconds;
varying vec3 spot;
varying vec4 pigment;
const float period=${period}.;
// Quantize to whole cycles so that a long flight can wrap the shader clock.
float cycle(float speed,float size){return floor(speed*period/size+.5)*size/period;}
void main(){
  gl_Position=vec4(2.,2.,2.,1.);
  float layer=floor(position.z);
  float cube=layer<.5?${shells[0]}.:layer<1.5?${shells[1]}.:${shells[2]}.;
  if(.49*cube<=exposure.z)return; // The nearest volume is inside the cockpit.
  vec3 anchor=layer<.5?at[0]:layer<1.5?at[1]:at[2];
  float pick=origin.w*(weather.x+weather.y+weather.z);
  bool rain=pick<weather.x;
  bool drift=pick>=weather.x+weather.y;
  float seed=fract(origin.x*47.378+origin.z*31.702);
  float fall=cycle((drift?.19:rain?${liquids.water.falls}:${deposits.snow.falls})*(.72+.56*seed),cube);
  vec3 w=origin.xyz*cube-anchor;
  w.y-=seconds*fall;
  if(!rain){
    float phase=seconds*cycle(1.1+seed,6.2831853)+seed*37.;
    w+=vec3(cos(phase),.3*sin(2.*phase),sin(phase+1.3))*(drift?.31:.11);
  }
  vec3 p=mod(w+.5*cube,cube)-cube*.5;
  vec3 center=mat3(view)*p;
  vec4 clip=projection*vec4(center,1.);
  vec2 scale=vec2(projection[0][0],projection[1][1]);
  if(clip.w<.1||any(greaterThan(abs(clip.xy),clip.ww+.5*scale)))return;
  float dist=length(p);
  float nearEdge=max(exposure.z,layer<.5?0.:.10*cube);
  if(dist<=nearEdge||dist>=.49*cube)return;
  float edge=smoothstep(nearEdge,nearEdge+max(.65,.06*cube),dist)*(1.-smoothstep(.36*cube,.49*cube,dist));
  // Keep droplets round head-on. Stretch only the projected motion over a
  // shutter interval, conserving the light as a point spreads into a streak.
  vec3 d=mat3(view)*(past-vec3(0.,fall,0.));
  vec2 motion=d.xy-center.xy*(d.z/center.z);
  float speed=length(motion);
  vec2 along=speed<.001?vec2(0.,1.):motion/speed;
  float group=layer<.5?1.:layer<1.5?1.85:3.3;
  float radius=group*(drift?.0035:rain?.0016:.0013+.0027*seed*seed);
  float pixel=clip.w*exposure.y/scale.y;
  float blur=.002*max(0.,2.6-dist);
  float width=sqrt(radius*radius+blur*blur+.64*pixel*pixel);
  float height=width+.5*min(.74,speed*(rain?1.:.42)/110.);
  vec2 corner=position.xy;
  clip.xy+=scale*(vec2(-along.y,along.x)*corner.x*width+along*corner.y*height);
  gl_Position=clip;
  spot=vec3(corner,height/width);
  float toward=max(0.,dot(p/dist,sun.xyz));
  float lobe=toward*toward*toward;
  float lit=1.-.32*smoothstep(-.2,.72,p.y/dist);
  vec3 tint=drift?vec3(.94,.72,.49):rain?vec3(.68,.78,.91):vec3(.9,.94,1.);
  tint*=sun.w*(lit*(.84+.19*seed)+.72*lobe*lobe);
  float cover=radius*radius/(width*height);
  float opacity=drift?min(.13,cover*.6):rain?min(.34,cover*6.8):min(.86,cover*4.);
  float fade=smoothstep(0.,min(.05,.2*exposure.w),exposure.w-fract(position.z));
  pigment=vec4(tint,opacity*edge*fade*exposure.x);
}`
const fragmentSource=`
precision highp float;
varying vec3 spot;
varying vec4 pigment;
void main(){
 vec2 q=vec2(spot.x,max(0.,1.-(1.-abs(spot.y))*spot.z));
 gl_FragColor=vec4(pigment.rgb,pigment.a*(1.-smoothstep(.065,1.,dot(q,q)))*(1.-.53*spot.y*spot.y));
}`

function particles(scene:Scene,seed:number){
 const rng=random(seed^0x6bd87a71)
 const a=new Float32Array(total*16),corners=new Float32Array(total*12)
 const index=new Uint16Array(total*6)
 for(let i=0;i<total;i++){
  const x=rng(),y=rng(),z=rng(),n=rng()
  // Pack the shell and fade order alongside the billboard corners.
  const layer=i%shells.length+i/total
  const k=4*i
  for(let j=0;j<4;j++){
    const v=k+j
    a[4*v]=x;a[4*v+1]=y;a[4*v+2]=z;a[4*v+3]=n
    corners[3*v]=j===1||j===2?1:-1
    corners[3*v+1]=j>1?1:-1
    corners[3*v+2]=layer
  }
  index.set([k,k+1,k+2,k,k+2,k+3],6*i)
 }
 const front=new Mesh('Precipitation',scene)
 front.setVerticesData('position',corners)
 front.setVerticesData('origin',a,false,4)
 front.setIndices(index)
 const mat=new ShaderMaterial('Airborne matter',scene,{vertexSource,fragmentSource},{
  attributes:['position','origin'],
  uniforms:['projection','view','past','weather','at','sun','seconds','exposure'],
  needAlphaBlending:true
 })
 mat.backFaceCulling=false
 mat.disableDepthWrite=true
 front.material=mat;front.isPickable=false;front.alwaysSelectAsActiveMesh=true
 return {front,mat}
}
export function createFallout(scene:Scene,seed:number){
 let field:ReturnType<typeof particles>|undefined
 const exposure=new Vector4(),lightColor=new Vector4(),conditions=new Vector3(),past=new Vector3()
 const here=[0,0,0],at:number[]=[],run=[0,0,0]
 let blown:number[]=[0,0,0],last=NaN
 return {update(weather:PlanetWeather,temperature:number,eye:Vector3,velocity:readonly number[],sun:Vector3,amount:number,seated=false){
    const {theme,precipitation,wind_m_s:w}=weather
    const {drift,rain,snow}=hydrometeors(theme,temperature,precipitation,w,weather.local)
    const use=amount>.002&&drift+rain+snow>.002
    const light=pipelineOf(scene)
    if(light){
      field?.front.setEnabled(false)
      // Snow beyond what the clouds send down was lifted from the ground.
      const lifted=Math.max(0,snow-Math.max(0,precipitation-rain))
      const sky=light.frame.airborne,sand=weather.local?drift>lifted:theme==='dune'||theme==='badlands'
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
    if(!use){field?.front.setEnabled(false);return}
    const {front,mat}=field??=particles(scene,seed)
    front.setEnabled(true)
    const density=Math.min(1,rain+snow+drift)**.8
    front.subMeshes[0].indexCount=6*Math.ceil(total*density)
    // Subtract and wrap in double precision, before projecting on the GPU.
    eye.toArray(here)
    if(!weather.transport_m)for(let i=0;i<3;i++)run[i]=w[i]*weather.seconds
    places(here,weather.transport_m??run,at)
    const day=Math.min(1,Math.max(0,(sun.y+.16)*3.2))
    const brightness=.26+day*(.83-.16*weather.cloud)
    const pixel=2/Math.max(1,scene.getEngine().getRenderHeight())
    mat.setArray3('at',at).setFloat('seconds',weather.seconds%period)
       .setVector3('past',past.set(-velocity[0],-velocity[1],-velocity[2]))
       .setVector4('sun',lightColor.set(sun.x,sun.y,sun.z,brightness))
       .setVector3('weather',conditions.set(rain,snow,drift))
       .setVector4('exposure',exposure.set(amount,pixel,seated?6:.95,density))
 },restart(){last=NaN},dispose(){
   const light=pipelineOf(scene)
   if(light)light.frame.airborne.amount=0
   field?.front.dispose();field?.mat.dispose()
 }}
}
