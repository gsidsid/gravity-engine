import { clipDetail } from './dissolve'
import { castShader } from './shadow'
import { settlementGLSL } from '../../settlementLight/shadow'

export const surveyShader = `
#if defined(STREETS) && defined(WEBGL2)
uniform highp sampler2D guideways;
vec4 routeRecord(int i){
  return texelFetch(guideways,ivec2(i%256,i/256),0);
}
${settlementGLSL}
#else
vec2 settlementVisibility(vec3 p,vec3 l,vec3 n){return vec2(1.);}
#endif
`

const common = `
precision highp float;
varying vec4 mark;
varying vec3 at,eye,n;
uniform vec3 chartEye,sun,mist;
uniform float density;
`

export const kerbVertex =
  common +
  `
attribute vec3 position,normal;
attribute vec4 color;
uniform mat4 world,projection,viewProjection;
uniform vec3 cameraPosition;
void main(){
  eye=cameraPosition-world[3].xyz-position;
  gl_Position=viewProjection*vec4(-eye,0.)+projection[3];
  at=position;n=normal;mark=color;
}
`
export const grit = `
float hash2(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
float stone(vec2 p){
  vec2 u=floor(p),a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(hash2(u),hash2(u+vec2(1,0)),a.x),mix(hash2(u+vec2(0,1)),hash2(u+vec2(1)),a.x),a.y);
}
float sat(float x){return clamp(x,0.,1.);}
vec3 display(vec3 linear,float range,vec3 mist,float density){
  vec3 v=sqrt(max(linear,vec3(0.)));
  vec3 hi=max(v-.731,vec3(0.));
  return mix(mist,v-hi+hi/(1.+hi*3.16),exp(-range*min(.0012,density+.000065)));
}
`
export const kerbFragment =
  common +
  clipDetail +
  surveyShader +
  grit +
  castShader +
  `
void main(){
  clipStreet();
  float d=length(eye);
  vec3 P=chartEye-eye,V=eye/max(.01,d);
  vec3 N=normalize(n);
  vec2 p=at.xz+at.y*vec2(.738,.284);
  float aa=max(.0004,.62*length(fwidth(p)));
  float scatter=stone(p*.37);
  float fine=mix(.5,stone(p*106.),1.-smoothstep(.003,.014,aa));
  float grit=stone(p*16.)*.4+.6*fine;
  float edge=min(mark.x,mark.y);
  float near=1.-smoothstep(.016,.09,aa);
  vec3 geo=normalize(cross(dFdx(eye),dFdy(eye)));
  if(dot(geo,N)<0.)geo=-geo;
  N=normalize(N+vec3((grit-.5)*.142,0.,(fine-.5)*.16)*near+(geo-N)*.739);
  float rim=1.-smoothstep(.186-aa,.193+aa,edge);
  float lip=1.-smoothstep(.009-aa,.011+aa,abs(edge-.217));
  float veil=1.-smoothstep(.037,.44,edge);
  float day=smoothstep(-.092,.24,sun.y);
  float crosswalk=smoothstep(0.,.5,mark.z)*(1.-smoothstep(.69,.723,mark.x));
  float warning=crosswalk*smoothstep(.236,.259,mark.x);
  float raised=length(fract(p*17.)-.5);
  float stud=near*(1.-smoothstep(.18,.236,raised));
  // A chamfered pale curb, tactile bronze studs and a flush drain.
  // The body remains continuously poured across paths and intersections.
  vec3 base=vec3(.505,.517,.517);
  vec3 patina=vec3(.371,.354,.294);
#ifdef ICE
  base=vec3(.431,.481,.519);patina=vec3(.638,.689,.706);
#elif defined(COPPER)
  base=vec3(.637,.491,.369);patina=vec3(.523,.346,.253);
#endif
  float bank=sat(veil*.44+.2*(1.-smoothstep(.3,4.,mark.w))+.42*scatter);
  base=mix(base,patina,bank);
  base=mix(base,vec3(.378,.401,.416),rim);
  base=mix(base,vec3(.764,.641,.354),warning*(.617+.322*stud));
  base*=(.706+.174*scatter+.362*grit+.139*(stone(p*2.14)-.5));
  base*=1.-.479*lip;
  float wear=1.-smoothstep(.007-aa,.023+aa,edge);
  base+=vec3(.191,.171,.129)*wear*near;
  vec2 visibility=settlementVisibility(P,sun,N)*localShade(terrace(P),N);
  float damp=1.-.554*veil;
  float sky=visibility.y*(.11+.89*day)*(.53+.47*sat(N.y));
  float beam=visibility.x*sat(dot(sun,N))*day;
  vec3 light=vec3(.513,.619,.771)*sky+vec3(1.31,1.174,.949)*beam;
  vec3 halfRay=normalize(V+sun);
  float horizon=pow(1.-sat(dot(V,N)),5.);
  float shine=pow(sat(dot(halfRay,N)),70.+grit*84.)*beam;
  vec3 reflected=sky*mix(vec3(.347,.457,.579),mist*mist,.42);
  vec3 color=light*base*base+(.021+.264*horizon)*reflected+shine*vec3(.618,.563,.442);
  color*=.791+.209*damp;
  color*=.66+.34*smoothstep(.01,.591,mark.w);
  vec3 q=terrace(P);
  if(abs(q.y)<1.17&&length(axes.xz)>.5){
    vec2 body=abs(q.xz-vec2(-6.183,0.))-vec2(3.53,4.217);
    float distance=length(max(body,vec2(0.)));
    float corner=exp(-2.71*distance);
    float strip=exp(-1.87*max(0.,abs(q.z)-1.16)-1.37*abs(q.x+1.37));
    float rill=exp(-1.89*max(0.,abs(q.x-5.651)-2.41)-1.27*abs(q.z+4.817));
    if(axes.y<.5)color+=(vec3(.192,.123,.067)*(corner+.419*strip)+vec3(.017,.052,.063)*rill)*(.28+.72*(1.-day));
  }
  gl_FragColor=vec4(display(color,d,mist,density),1.);
}
`
