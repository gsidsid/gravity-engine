import { projectorTiming } from '../../citykit/companies/transmission'
import type { PortTheme } from '../../berths/reserve'
import type { Projector } from '../../citykit/projectors/survey'
import { exhibition } from '../../citykit/products/exhibition'
import { serevin } from '../../citykit/products/serevin'
import { tenrib } from '../../citykit/products/tenrib'
import { vaulsh } from '../../citykit/products/vaulsh'
import { Batch } from './optics'

// One motion function for surface vertices and their contour ribbons.
// spec = optical density (or signed line width), motion track + phase,
// packed RGB, measured image height. No deformation enters the survey.
const motion=projectorTiming+String.raw`
attribute vec3 position,axis,uv;
attribute vec4 spec;
varying vec3 tint;
varying vec4 trace;
vec3 radiant(float rgb){
  vec3 color=mod(floor(rgb/vec3(65536.,256.,1.)),256.)/255.;
  return color*color;
}
float exposureAt(vec3 p){
  float distanceM=distance(p,eye);
  float extinction=exp(-air.z*distanceM*.68);
  float field=(1.-smoothstep(9200.,15300.,distanceM))*smoothstep(12.,67.,distanceM);
  return field*extinction*(.97+.38*air.w);
}
vec3 moving(inout vec3 n,out float intensity){
  float mode=floor(spec.y),phase=fract(spec.y);
  float h=spec.w,clock=air.x;
  vec3 q=position-axis;
  float level=q.y/h;
  float az=0.;
  intensity=1.;
  trace=vec4(level,phase,mode,h);
  if(mode==2.){
    vec3 sight=eye-axis;
    float facing=dot(sight,n)/max(.001,length(sight));
    intensity=1.13*smoothstep(.09,.43,abs(facing));
    trace.x=.5;
    if(facing<0.){
      q.xz=-q.xz;
      n.xz=-n.xz;
    }
    return q+axis;
  }
  if(mode==1.){
    intensity=(1.01+.42*sin(47.*level-1.88*clock))*(1.-smoothstep(.1,.19,level)*.33);
  }else if(mode>=3.&&mode<=5.){
    // The outer layer gently folds while the basal cell drifts through it.
    float open=smoothstep(.19,.91,level);
    float bloom=exhibit(0.,clock);
    float wind=sin(clock*.384+phase*6.283185+level*2.3);
    float exterior=step(mode,3.5);
    az=mix(-.42,.48,exterior)*sin(.171*clock)+open*wind*.144;
    // Transmitted light propagates from the stalk through each vein.
    // The outer film opens before the denser core, inside the reserve.
    float fold=.15*(1.-bloom)*mix(1.,.43,exterior);
    q.xz*=1.-open*(.052+.046*wind+fold);
    q.y+=h*open*(.013*wind-.079*fold);
    float lymph=exp(-8.*abs(level-.22-.81*bloom));
    intensity=.76+.23*bloom+.11*wind+lymph*(mode==5.?.39:.18);
  }else if(mode==7.||mode==8.||mode==9.){
    // The inlet and exhaust part along the tilted physical shaft. The
    // rotor turns on that shaft, including in rotated city districts.
    float theta=6.283185*((phase-.004)/.992-.5);
    vec3 shaft=vec3(sin(theta)*.301247,.953546,cos(theta)*.301247);
    float open=exhibit(1.,clock);
    if(mode==9.){
      // The disassembled part slows to inspection speed on the hold.
      float a=.52*clock+.719*sin(.48*clock);
      float c=cos(a),s=sin(a);
      q.y-=.566*h;
      q=q*c+cross(shaft,q)*s+shaft*dot(shaft,q)*(1.-c);
      n=n*c+cross(shaft,n)*s+shaft*dot(shaft,n)*(1.-c);
      q.y+=.566*h;
      intensity=.84+.32*open;
    }else q+=shaft*(mode==7.?1.:-1.)*(.061*h*open);
  }else if(mode==13.){
    intensity=.19+.92*exhibit(1.,clock);
  }else if(mode>=10.){
    // The wedge and objective share a slow product turn. Successive
    // spectral orders come into focus just beyond the receiving glass.
    float focus=exhibit(2.,clock);
    az=.473*sin(.224*clock);
    if(mode==11.) {
      float scan=.5+.5*cos(2.264*clock-phase*6.283185-16.*level);
      intensity=.29+focus*(.73+1.31*scan*scan);
    }
    if(mode==12.)intensity=.87+.62*focus+.19*cos(2.83*clock);
  }
  mat2 spin=mat2(cos(az),sin(az),-sin(az),cos(az));
  q.xz=spin*q.xz;
  n.xz=spin*n.xz;
  return q+axis;
}
`

export const monumentVertex=motion+String.raw`
void main(){
  vec3 n=uv;
  float intensity;
  vec3 p=moving(n,intensity);
  vec3 sight=eye-p;
  float mu=clamp(dot(n,sight)/max(.01,length(sight)),-1.,1.);
  float rim=1.-abs(mu);
  float film=step(trace.z,5.5);
  float membrane=film*step(2.5,trace.z);
  float reverse=mix(.18+.82*smoothstep(-.19,.03,mu),.86,film);
  float bevel=.44+.42*abs(dot(n,vec3(-.41,.72,.55)))+1.69*rim*rim;
  vec3 colour=radiant(spec.z);
  // The pearl sheen runs down the folded film at grazing incidence.
  colour=mix(colour,vec3(1.,.87,.72),.63*rim*rim*membrane);
  float finish=trace.z==2.?1.04:reverse*bevel;
  tint=colour*(exposureAt(p)*finish*intensity*spec.x);
  gl_Position=projection*inView(p);
}
`

export const monumentLineVertex=motion+String.raw`
uniform float pixel;
varying float across;
void main(){
  vec3 t=uv;
  float intensity;
  vec3 point=moving(t,intensity);
  vec4 p=inView(point);
  vec3 tangent=mat3(worldView)*t;
  vec2 segment=tangent.xy-p.xy*tangent.z/(abs(p.z)<.01?-.01:p.z);
  vec2 perp=vec2(segment.y,-segment.x)/max(.0001,length(segment));
  float radius=abs(spec.x);
  float span=max(radius,min(27.,abs(p.z)*pixel*1.46));
  across=sign(spec.x);
  p.xy+=across*span*perp;
  tint=radiant(spec.z)*(exposureAt(point)*intensity*radius/span);
  gl_Position=projection*p;
}
`

const pulse=String.raw`
precision highp float;
uniform vec4 air;
varying vec3 tint;
varying vec4 trace;
float pulse(){
  float mode=trace.z,level=trace.x;
  if(mode==2.)return .91+.06*sin(.713*air.x);
  float angle=.083*air.x;
  if(mode>=3.&&mode<=5.)angle=.047*air.x+.17*trace.y;
  if(mode>=10.)angle=.064*air.x;
  float head=1.32*fract(angle)-.15;
  if(mode>=6.&&mode<=9.||mode==13.)head=abs(head-.566);
  float delta=head-((mode>=6.&&mode<=9.||mode==13.)?abs(level-.566):level);
  float sweep=exp(-abs(delta)*43.);
  float layer=1.-.17*exp(-abs(delta-.031)*81.);
  float carrier=trace.w*level*.72;
  float grid=1.-smoothstep(.17,.55,fwidth(carrier));
  return (.84+1.16*sweep)*layer*(1.+grid*.18*cos(6.283185*carrier));
}
`

export const monumentFragment=pulse+String.raw`
void main(){
  gl_FragColor=vec4(tint*pulse(),1.);
}
`

export const monumentLineFragment=pulse+String.raw`
varying float across;
void main(){
  float q=across*across;
  float width=trace.z==2.?7.8:14.;
  gl_FragColor=vec4(tint*pulse()*(exp(-width*q)+.138*exp(-3.7*q)),1.);
}
`

/** Three commissions share a pair of static vertex buffers. Each plate
 * yields at assembly boundaries, before any GPU uploads can begin. */
export function* monuments(sites:readonly Projector[],theme:PortTheme){
  const body=new Batch(),lines=new Batch()
  const art={serevin,tenrib,vaulsh}
  for(const site of sites){
    const e=exhibition(site,theme,body,lines)
    yield* art[site.id](e)
    e.title(site.id==='serevin'?0:site.id==='tenrib'?1:2)
    yield
  }
  return {body,lines}
}
