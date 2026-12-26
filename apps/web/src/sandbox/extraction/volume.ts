import { spindrift } from './opening'
import { count, radius, inner, pitch } from './layout'
import { chamber } from '../optics/chamber'

// Integrate in lift coordinates, in metres. The HDR lens sees both the
// scattered light and the attenuated scene, including the cockpit.
export const liftVolume = `
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler,sceneDepth;
uniform highp sampler3D turbulence;
uniform mat4 inverseProjection,cameraToLift;
uniform vec2 clipRange,nozzles,foreJets;
uniform vec4 belly;
uniform float packedFlow,phaseShift,settling;
uniform vec3 jets,eye,extent,sun,shutter;
uniform vec4 thrust,room,ducts;
const float angle=${(2 * Math.PI) / count};
const float radius=${radius.toFixed(1)};
const float inner=${inner.toFixed(1)};
const float pitch=${pitch.toFixed(1)};
vec2 segment(vec3 p,vec3 ray,vec3 extent){
  vec3 inv=(step(vec3(0.),ray)*2.-1.)/max(vec3(.00001),abs(ray));
  vec3 a=-inv*p, b=abs(inv)*extent;
  vec3 lo=a-b,hi=a+b;
  return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z));
}

${spindrift}
${chamber}
// Backtrace through a converging intake stream. On a short-haul deck
// each sector drains to a tangential cassette. On a heavy deck, rows
// follow the longitudinal beams. Both use the same dimensions as banks.ts.
vec3 entrain(vec3 p,float pull,out float seam){
  seam=1.;
  if(pull<=.0001)return p;
  vec2 mouth,div;
  float k=1./(1.-.982*pull);
  if(ducts.x==0.){
    float a=angle*floor(atan(p.x,abs(p.z)<.00001?.00001:p.z)/angle+.5);
    vec2 dir=vec2(sin(a),cos(a));
    mouth=dir*radius;
    p.xz=mouth+(p.xz-mouth)*k;
    // Soft shear layer between neighbours at the edge of each sector.
    div=vec2(dot(vec2(dir.y,-dir.x),p.xz)/max(1.,dot(p.xz,dir)*tan(.5*angle)),0.);
  }else{
    float mid=.5*(ducts.w+floor(inner+(ducts.y-1.)*ducts.x+.5));
    float collector=max(0.,floor((abs(p.x)-inner)/ducts.x+.5));
    float row=abs(p.x)>mid?ducts.w:floor(inner+collector*ducts.x+.5);
    float station=clamp(floor(p.z/pitch+.5),-ducts.z,ducts.z);
    mouth=vec2(p.x>=0.?row:-row,pitch*station);
    p.xz=mouth+(p.xz-mouth)*k;
    div=2.*(p.xz-mouth)/vec2(ducts.x,pitch);
    if(abs(station)==ducts.z&&station*div.y>0.)div.y*=.25;
    if(row==ducts.w&&mouth.x*div.x>0.)div.x*=.59;
  }
  seam=1.-smoothstep(0.,.27,pull)*smoothstep(.69,1.11,max(abs(div.x),abs(div.y)));
  p.y/=1.-.872*pull;
  return p;
}
vec2 dust(vec3 p){
  float clock=thrust.x,front=thrust.z,pull=thrust.w;
  float seam;
  p=entrain(p,pull,seam);
  float age=min(settling,3.);
  vec2 downwind=airflow.xy*(.13+.36*age+.24*p.y);
  vec2 d=p.xz-nozzles-downwind;
  float r=length(d);
  if(r>front*1.62+5.||seam<=0.||p.y>8.)return vec2(0.);
  vec2 dir=d/max(.1,r);
  vec2 engine=d-(dot(d,jets.xy)>0.?1.:-1.)*jets.xy;
  float proximity;
  if(dot(foreJets,foreJets)>0.){
    vec2 inPair=engine-(dot(engine,foreJets)>0.?1.:-1.)*foreJets;
    proximity=dot(inPair,inPair);
  }else proximity=min(dot(engine,engine),1.74*r*r);
  // Drag slows the floor jet. Backtrace its streamlines with a soft
  // crosswind, broadening them in the lee of the undercarriage. A
  // separate curl in the thin upper layer tears the front into wisps.
  vec2 q=d-.21*advection.xy;
  vec4 flow=textureLod(turbulence,vec3(q*.009,.016*r+.039*p.y-.031*clock),0.);
  float drift=dot(dir,airflow.xy);
  float edge=front*(.51+.58*flow.r+.13*flow.a)+.45*drift;
  float roll=r-edge;
  float height=exp(-roll*roll/(16.+.77*front));
  vec2 swirl=(.063+.067*advection.z)*dir+.125*flow.gb;
  vec3 at=vec3(swirl+q*.023,p.y*.129-.091*clock+.012*r+.14*flow.a);
  vec4 eddy=textureLod(turbulence,at,0.);
  float layer=.49+height*(.78+.94*flow.b)+.69*eddy.r+.061*max(0.,drift);
  float v=(p.y+.37*(.5-eddy.a))/layer;
  float shell=1.-smoothstep(-.19*front,.24*front+2.,roll+2.4*eddy.g);
  float jet=smoothstep(.31,5.17,proximity);
  float froth=smoothstep(.16,.87,.448*flow.g+.37*eddy.r+.259*eddy.a);
  float profile=(.106+.612*froth)*exp(-v*v*1.23);
  float mass=jet*seam*shell*profile*(.38+.89*height)*(1.+pull*2.13)*advection.w;
  return vec2(mass,mass*jets.z*exp(-.042*proximity-.341*p.y));
}

// Finite, widening column from an actual light position. Find the
// closest approach along the visible segment, then integrate a radial
// profile. The apparent path length increases looking along the column.
float column(vec3 p,vec3 ray,float span,vec3 origin,vec3 axis,float reach,float width){
  vec3 v=p-origin;
  float cosT=dot(ray,axis);
  float s=clamp((cosT*dot(v,axis)-dot(v,ray))/max(.0001,1.-cosT*cosT),0.,span);
  float h=clamp(dot(v+s*ray,axis),0.,reach);
  vec3 a=v-h*axis;
  vec3 d=a+ray*clamp(-dot(a,ray),0.,span);
  float w=width+.089*h;
  float phase=1.+pow(max(0.,-cosT),4.)*2.;
  float taper=(1.-smoothstep(.26,1.,h/reach))*min(1.,span/w);
  return phase*taper*exp(-1.2*dot(d,d)/(w*w));
}
vec3 shafts(vec3 p,vec3 ray,float span) {
  vec3 light=vec3(0.);
  if(ducts.x>0.) {
    // Two central rails of the leading shutter leaves carry downlights.
    // Their light paths move with the opening, independently of the lift.
    for(int i=-1;i<=1;i++){
      float z=(float(i)+.5)*shutter.z;
      for(int j=0;j<2;j++){
        float side=float(j)*2.-1.;
        float f=column(p,ray,span,vec3(side*shutter.x,shutter.y,z),vec3(0.,-1.,0.),278.,6.);
        light+=vec3(.023,.035,.048)*f;
      }
    }
  }else{
    for(int i=-1;i<=1;i++){
      for(int j=0;j<2;j++){
        float side=float(j)*2.-1.;
        vec3 pos=vec3(42.*float(i),41.68-room.x,60.47*side);
        float f=column(p,ray,span,pos,vec3(0.,-.8,-.6*side),43.,1.51);
        light+=vec3(.048,.036,.023)*f;
      }
    }
  }
  if(sun.y>.04&&room.z>.002){
    // Clip the direct beam to the actual narrowing slit in the roof.
    vec3 toRoof=vec3(sun.x,0.,sun.z)/sun.y;
    vec3 q=p+(extent.y-p.y)*toRoof-vec3(0.,extent.y*.5,0.);
    vec2 hit=segment(q,ray-ray.y*toRoof,extent*vec3(room.z,.5,1.));
    float len=max(0.,min(span,hit.y)-max(0.,hit.x));
    float forward=pow(max(0.,dot(sun,ray)),5.);
    light+=vec3(.031,.029,.026)*(1.-exp(-len*.017))*(.54+1.21*forward);
  }
  return light;
}
// Store the additive display colour and the unoccluded fraction as
// separate terms. In a direct pass apply them here at full resolution.
vec4 result(vec4 source,vec4 coefficients){
  return packedFlow>0.?coefficients:vec4(source.rgb*coefficients.a+coefficients.rgb,source.a);
}
vec4 ventilate(vec4 source){
  float z=texture2D(sceneDepth,vUV).r;
  vec3 at=(inverseProjection*vec4(2.*vUV-1.,0.,1.)).xyz;
  vec3 ray=normalize(mat3(cameraToLift)*at);
#ifdef USE_REVERSE_DEPTHBUFFER
  float depth=clipRange.x*clipRange.y/(clipRange.x+z*(clipRange.y-clipRange.x));
#else
  float depth=clipRange.x*clipRange.y/(clipRange.y*(1.-z)+clipRange.x*z);
#endif
  float stopM=depth*length(at)/max(.001,abs(at.z));
  if(drift.z>0.){
    return result(source,outside(source.rgb,ray,stopM));
  }
  vec3 roomHalf=extent*vec3(1.,.5,1.);
  vec2 hit=segment(eye-vec3(0.,roomHalf.y,0.),ray,roomHalf);
  float start=max(hit.x,0.),end=min(hit.y,stopM);
  if(end<=start)return result(source,vec4(0.,0.,0.,1.));
  vec3 light=shafts(eye+start*ray,ray,end-start);
  vec4 flow=chamberLight(eye+ray*stopM,ray);
  flow.rgb+=light*room.y;
  if(thrust.y>0.){
    float width=thrust.w>0.?106.:thrust.z*1.48+5.;
    vec2 nearBed=segment(eye-vec3(nozzles.x,4.07,nozzles.y),ray,vec3(width,4.,width));
    start=max(start,nearBed.x);
    end=min(end,nearBed.y);
    if(end>start){
      float jitter=fract(phaseShift+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      float dt=(end-start)/15.;
      vec2 mass=vec2(0.);
      for(int i=0;i<15;i++){
        vec3 p=eye+ray*(start+(float(i)+jitter)*dt);
        mass+=dust(p);
      }
      float opacity=1.-exp(-mass.x*dt*.066*thrust.y*room.y);
      vec3 mineral=mix(vec3(.562,.434,.337),vec3(.453,.557,.621),room.w);
      float forward=pow(max(dot(ray,sun),0.),4.);
      vec3 glow=light*.88+mineral*(.64+.29*room.z+.48*forward);
      glow+=vec3(.03,.24,.88)*mass.y/max(.017,mass.x);
      flow=mix(flow,vec4(glow,0.),opacity);
    }
  }
  return result(source,flow);
}`

export const volume = liftVolume + `
void main(){
  gl_FragColor=ventilate(texture2D(textureSampler,vUV));
}
`
