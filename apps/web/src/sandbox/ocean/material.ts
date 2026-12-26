import { airflowGLSL } from '../particles/airflow'
import { curve } from '../land/curve'
import { bathymetrySource } from './bathymetry'
import { bands, ripples, swellCount, tileMetres } from './waves'

// The two channels store the pressure trace and the longer-lived foam.
// Both are on the same advecting sea patch, independent of the camera.
export const washSource = `
uniform vec3 washOrigin;
uniform vec4 washPhase;
uniform sampler2D washMap;
vec2 washAt(vec2 p){
  vec2 q=(washOrigin.xy+p)*washOrigin.z;
  float edge=max(abs(p.x),abs(p.y))*washOrigin.z;
  if(seaState.w<=0.||edge>=.4)return vec2(0.);
  vec2 eddy=texture2D(washMap,(washPhase.xy+p*washOrigin.z)*.5).ba-.5;
  return texture2D(washMap,q+.5+.029*eddy).rg*(1.-smoothstep(.31,.4,edge));
}
// The two disturbances cross in the moving water. Leave the centre at
// solver height. A spent wake still has bubbles but no pressure waves.
const vec2 wakeA=vec2(1.21,.87),wakeB=vec2(-.57,1.65);
vec2 washAngles(vec2 p){
  return vec2(dot(p,wakeA),dot(p,wakeB))+washPhase.zw;
}
float washHeight(vec2 p,float r){
  float pressure=washAt(p).x;
  if(pressure<=0.)return 0.;
  return .068*pressure*dot(sin(washAngles(p)),vec2(1.,.51))*smoothstep(.0,4.,r);
}
vec2 washSlope(vec2 p,float pressure){
  if(pressure<=0.)return vec2(0.);
  vec2 c=cos(washAngles(p));
  return .068*pressure*(wakeA*c.x+.51*wakeB*c.y)*smoothstep(.0,4.,length(p));
}
`

const shared = `
precision highp float;
uniform vec4 swells[${swellCount}];
uniform vec4 seaState;
${washSource}
uniform vec2 airflow;
uniform vec4 impact;
uniform vec2 contactPoint;
varying vec3 location;
varying vec3 worldPoint;
// Air just above the water that the ship adds to the wind, and its speed.
varying vec4 blow;
float saturate(float x) { return clamp(x,0.,1.); }
// A wake travels through moving water. Let the wind carry spray and
// refract the front around the disturbed patch instead of concentric rings.
float front(vec2 p,float age) {
  vec2 d=p-contactPoint-airflow*(.054*age);
  float radius=length(d);
  float bend=sin(dot(d,vec2(.21,.37))+.13*age)+.48*sin(dot(d,vec2(.57,-.28))-.39*age);
  return radius-3.1-6.7*age+bend*(.43+.137*age);
}
float wake(vec2 p,float age) {
  return exp(-abs(front(p,age))*.35)*smoothstep(0.,.21,age)*exp(-age*.39);
}
`

export const vertexSource =
  shared +
  airflowGLSL +
  curve +
  `
attribute vec3 position;
uniform mat4 worldViewProjection, world;
void main(){
  vec2 plane=position.xz;
  float r=length(plane);
  float y=0.;
  vec2 curl=vec2(0.);
  // Fade geometry where vertex spacing exceeds the wave's Nyquist limit.
  // All wavelengths remain in the per-pixel slope and reflection calculation.
  for(int i=0;i<${swellCount};i++){
    vec4 w=swells[i];
    float k=length(w.xy);
    float fade=1.-smoothstep(1.7,3.14,k*(r*.031+.22));
    float angle=dot(w.xy,plane)+w.w;
    y+=fade*w.z*sin(angle);
    curl+=w.xy*w.z*fade*cos(angle);
  }
  // Short Gerstner curl follows the actual swells. Preserve the exact
  // surface sampled by the solver in the vehicle's landing footprint.
  float chop=smoothstep(4.,12.,r)*(1.-smoothstep(25.,86.,r));
  plane+=chop*.59*curl;
  y+=washHeight(plane,r);
  y+=impact.y*.55*wake(plane,impact.x)*cos(front(plane,impact.x)*1.38)*smoothstep(.0,3.,r);
  location=vec3(plane.x,y,plane.y);
  // Sea and shore sink together.
  vec3 sunk=location;
  sunk.y-=fall((world*vec4(location,1.)).xyz);
  worldPoint=(world*vec4(sunk,1.)).xyz;
  blow=vec4(airAt(worldPoint+vec3(0.,.5,0.)).xyz-airWind.xyz,0.);
  blow.w=max(0.,length(blow.xyz)-1.5*airPlace.w);
  gl_Position=worldViewProjection*vec4(sunk,1.);
}`

export const fragmentSource =
  `#extension GL_OES_standard_derivatives : enable
` +
  shared +
  `
${bathymetrySource}
uniform vec3 cameraPosition, sun;
uniform vec3 skyFog, hullAxis;
uniform vec2 viewport;
uniform vec4 drift[${bands.length + 1}];
uniform float mirrorAmount;
uniform sampler2D early, late, mirrorMap;
float swell(vec2 p, out vec2 slope, out float compression, out vec4 reach, out vec4 middle) {
  float height=0.;
  slope=vec2(0.);
  compression=0.;
  reach=vec4(0.);middle=vec4(0.);
  for(int i=0;i<${swellCount};i++){
    vec4 wave=swells[i];
    float angle=dot(wave.xy,p)+wave.w;
    float k=length(wave.xy);
    // Integrate the phase over the footprint of a distant pixel. Dropping
    // unresolved harmonics here prevents moiré at grazing incidence.
    float footprint=fwidth(angle);
    float fade=exp(-.165*footprint*footprint);
    float y=wave.z*sin(angle)*fade;
    height+=y;
    vec2 gradient=wave.z*cos(angle)*wave.xy*fade;
    slope+=gradient;
    // Derive long-range foam and normal modulation from the travelling
    // swells that support the ship. They share the solver's sqrt(g*k) clock.
    vec4 component=vec4(gradient,.16*y,1.45*y*k);
    float shortPart=smoothstep(.095,.37,k);
    reach+=component*(1.-shortPart);
    middle+=component*shortPart;
    compression+=y*k;
  }
  return height;
}
const float PI=3.14159265359;
// Wind-aligned patches lose phase coherence across a wave train. Each
// patch has a distinct phase, orientation and spatial frequency. Gradients
// follow that transform across cell boundaries and keep the mip stable.
vec4 patchSample(vec2 d,vec2 cell,vec2 dx,vec2 dy){
  vec3 h=fract(mod(cell.xyx,4093.)*vec3(.1031,.1939,.1271));
  h+=dot(h,h.yzx+27.87);
  vec3 r=fract((h.xxy+h.yxx)*h.zyx);
  vec2 turn=normalize(vec2(1.,(r.z-.5)*.911));
  mat2 rotate=mat2(turn.x,turn.y,-turn.y,turn.x);
  mat2 m=rotate*(.843+.328*fract(r.y*71.21));
  vec2 local=vec2(d.x+.5*d.y,.8660254*d.y);
  vec2 uv=m*local+r.xy;
#ifdef WEBGL2
  vec4 a=textureGrad(early,uv,m*dx,m*dy),b=textureGrad(late,uv,m*dx,m*dy);
#else
  vec4 a=texture2D(early,uv),b=texture2D(late,uv);
#endif
  vec4 wave=mix(a,b,seaState.y)-vec4(.5019607843);
  wave.rg=wave.rg*rotate;
  return wave;
}
vec4 spectrum(vec2 uv,vec4 origin){
  vec2 skew=vec2(uv.x-.577350269*uv.y,1.154700538*uv.y)+origin.xy;
  vec2 f=fract(skew);
  vec2 cell=floor(skew)+origin.zw;
  float top=step(1.,f.x+f.y);
  vec3 w=vec3(abs(1.-f.x-f.y),mix(f,1.-f.yx,top));
  w*=w;
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  // Filter a band before its smallest resolvable energy vanishes. This
  // replaces striping at grazing angles with the unresolved specular lobe.
  float footprint=dot(dx,dx)+dot(dy,dy);
  if(footprint>.18)return vec4(0.);
  vec4 total=w.x*patchSample(f-top,cell+top,dx,dy)+
    w.y*patchSample(f-vec2(1.,0.),cell+vec2(1.,0.),dx,dy)+
    w.z*patchSample(f-vec2(0.,1.),cell+vec2(0.,1.),dx,dy);
  return total*inversesqrt(dot(w,w))*(1.-smoothstep(.032,.18,footprint));
}
// Very fine, strongly warped wind ripples fit several times under a
// single larger crest. Keep their phase in chart space. Pixel footprints
// wider than the texture's resolved energy become a smooth specular lobe.
vec4 rippleBand(vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  float footprint=dot(dx,dx)+dot(dy,dy);
  if(footprint>.18)return vec4(0.);
#ifdef WEBGL2
  vec4 a=textureGrad(early,uv,dx,dy),b=textureGrad(late,uv,dx,dy);
#else
  vec4 a=texture2D(early,uv),b=texture2D(late,uv);
#endif
  return (mix(a,b,seaState.y)-vec4(.5019607843))*(1.-smoothstep(.032,.18,footprint));
}
float smith(float n,float k){return n/(n*(1.-k)+k);}
float gloss(vec3 n,vec3 v, float width){
  float nv=max(.01,dot(n,v)), nl=max(0.,dot(n,sun));
  vec3 h=normalize(v+sun);
  float nh=saturate(dot(n,h));
  float a=width*width;
  float den=1.+nh*nh*(a-1.);
  float D=a/(PI*den*den);
  float G=smith(nl,.5*width)*smith(nv,.5*width);
  float F=.0204+.9796*pow(1.-saturate(dot(h,v)),5.);
  return D*G*F/max(.04,4.*nv);
}
// A sun-to-capsule distance gives a continuous, softened hull shadow that
// follows the actual attitude and the varying height of the receiving wave.
float breakupOf(float a,float b){return clamp(.5+1.1*a+.7*b,0.,1.);}
float hullShadow(){
  if(dot(hullAxis,hullAxis)<.2||sun.y<=.01)return 0.;
  vec3 q=location-vec3(0.,13.+impact.w+impact.z,0.);
  float align=dot(sun,hullAxis);
  float s=clamp((dot(q,hullAxis)-align*dot(q,sun))/max(.001,1.-align*align),-10.,10.);
  float along=max(0.,align*s-dot(q,sun));
  float r=length(q+along*sun-hullAxis*s);
  float soft=.41+.011*along;
  float width=3.61-.069*s;
  return (1.-smoothstep(width-soft,width+soft,r))*exp(-along*.002);
}
vec3 sky(vec3 reflected){
  float elevation=saturate(reflected.y);
  vec3 overcast=vec3(.241,.407,.552);
  vec3 clear=mix(skyFog,overcast,1.-exp(-elevation*3.7));
  float toward=saturate(dot(reflected,sun));
  return clear+vec3(.44,.364,.24)*pow(toward,11.);
}
void main(){
  vec3 toEye=cameraPosition-worldPoint;
  float dist=max(length(toEye),.001);
  vec3 v=toEye/dist;
  vec2 p=location.xz;
  float t=seaState.x;
  vec2 churned=washAt(p);
  float wash=churned.x;
  float age=impact.x;
  float splash=wake(p,age)*impact.y;
  vec2 slope;
  float compression;
  vec4 reach,middle;
  float level=swell(p,slope,compression,reach,middle);
  vec2 uv=p/${tileMetres}.;
  vec4 broad=spectrum(uv*${bands[0][0]}+.116*middle.rg,drift[0]);
  vec4 shortWave=spectrum(uv*${bands[1][0]}+.146*broad.rg,drift[1]);
  vec4 ripple=rippleBand(uv*${ripples[0][0]}+.171*shortWave.rg+drift[${bands.length}].xy);
  vec4 glitter=rippleBand(uv*${ripples[1][0]}+.167*ripple.rg+.139*shortWave.rg+drift[${bands.length}].zw);
  vec2 small=broad.rg+.71*shortWave.rg+.59*ripple.rg+.398*glitter.rg;
  vec2 turbulent=middle.rg*.689+.494*reach.rg;
  slope=slope*mix(.83,.42,smoothstep(45.,721.,dist))+.24*turbulent;
  slope+=small*(.827+wash*1.65);
  slope+=wash*(.48*middle.rg+.37*glitter.rg)+washSlope(p,wash);
  slope-=(p-contactPoint)/max(.01,length(p-contactPoint))*.57*splash*sin(front(p,age)*1.38);
  slope*=(.22+.78*exp(-dist*.00039))*(.6+.4*smoothstep(.015,.131,v.y));
  // The still inland water follows the same long-wave solution but has
  // short fetch, more suspended sediment and a quieter surface near shore.
  float inlet=step(1.,shelfBox.w);
  float depthM=max(0.,bedDepth(p)+location.y);
  float margin=inlet*exp(-depthM*.18);
  slope*=1.-inlet*.39-.24*margin;
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  float nv=saturate(dot(n,v));
  float nl=saturate(dot(n,sun));
  float facing=saturate(dot(v,sun));
  vec3 reflected=reflect(-v,n);
  vec3 transmission=refract(-v,n,.7502);
  float fresnel=.0204+.9796*pow(1.-nv,5.);

  // Deep-water absorption. Refracted rays illuminate drifting suspended
  // bubbles and the thinner windward crests before returning to the eye.
  float column=max(.2,5.7+.8*level-2.*compression)/max(.17,-transmission.y);
  vec3 beer=exp(-vec3(.52,.173,.115)*column);
  float caustic=saturate(.59+1.57*shortWave.a+.79*broad.a+.54*dot(ripple.rg,transmission.xz));
  float lee=saturate(.29+.63*nl+.12*compression);
  float crown=smoothstep(.5,1.61,level+.57*broad.b);
  vec3 water=vec3(.003,.042,.067)+vec3(.033,.344,.338)*beer*(.62+.55*caustic);
  water+=vec3(.006,.064,.039)*(.57+reach.b+middle.b);
  water+=vec3(.01,.155,.104)*crown*(.56+.6*facing);
  water*=.64+.65*lee;
  if(inlet>.0){
    float opticalDepth=min(28.,depthM/max(.28,-transmission.y));
    vec3 silt=vec3(.127,.155,.089)*(.56+.63*caustic+.48*reach.a);
    vec3 murk=vec3(.046,.114,.099)*(.56+.58*lee);
    vec3 extinction=exp(-vec3(.48,.286,.56)*opticalDepth);
    water=mix(murk,silt,extinction);
    water+=vec3(.049,.072,.048)*max(0.,broad.a+shortWave.a+.35)*exp(-.64*opticalDepth);
  }
  vec3 environment=sky(reflected);
  environment=mix(environment,environment*vec3(.57,.624,.45),inlet*.41+margin*.35);
  if(mirrorAmount>.001){
    vec2 st=gl_FragCoord.xy/viewport;
    vec2 distortion=n.xz*vec2(.086,.162)*min(1.,46./dist);
    vec4 vessel=texture2D(mirrorMap,clamp(st+distortion,vec2(.001),vec2(.999)));
    environment=mix(environment,vessel.rgb,mirrorAmount*vessel.a);
  }
  vec3 color=mix(water,environment,sqrt(fresnel));
  // Steep nearby wave faces can roll over a low camera. Use the water-to-air
  // index ratio on the underside, including total internal reflection.
  if(v.y<.0 && dot(n,v)<.0) {
    vec3 escape=refract(-v,-n,1.333);
    vec3 below=mix(vec3(.012,.13,.156),sky(escape),step(.5,dot(escape,escape)));
    color=mix(vec3(.01,.101,.135),below,exp(-dist*vec3(.357,.141,.096)));
  }
  float broadLight=gloss(n,v,.219);
  float spark=gloss(n,v,mix(.043,.105,smoothstep(40.,850.,dist)));
  float shadow=hullShadow();
  color*=1.-.39*shadow;
  float glint=(1.-exp(-(.47*broadLight+.76*spark)))*(1.-.96*shadow)*smoothstep(-.01,.024,dot(v,n));
  color+=max(vec3(.0),vec3(1.04,.936,.757)-.82*color)*glint;

  // Breaking crests thin into streaks. The widening ring, keel and downwash
  // shear the same foam field as the open ocean.
  float breakup=saturate(.463+1.06*broad.a+.921*shortWave.b+.516*ripple.a+.37*glitter.a);
  vec2 fetch=airflow/max(.01,length(airflow));
  float curl=dot(turbulent+.46*small,fetch);
  float steep=.47*compression+.134*broad.a+.091*shortWave.a+.058*middle.a+.11*middle.b;
  steep+=.057*reach.a+.084*reach.b-.157*curl;
  float tip=smoothstep(.112-.042*seaState.z,.31,steep);
  float caps=tip*smoothstep(.296,.753,breakup)*exp(-dist*.00054);
  float turbulence=0.;
  if(churned.y+wash>.001){
    // Advect channels of froth with the slower surface current. Small
    // undulations tear the edges, leaving an open network of bubbles.
    vec2 cell=washPhase.xy+p*washOrigin.z;
    vec2 trail=texture2D(washMap,cell*2.+.027*turbulent).ba;
    float grain=texture2D(washMap,cell*5.+.015*trail).b;
    float pores=.68*trail.x+.32*grain;
    float film=churned.y*(.29+.79*pores)+.58*wash;
    turbulence=film*(.34+1.03*breakup)+.151*wash*trail.y;
  }
  float wet=impact.y*exp(-age*.32);
  float len=max(.01,dot(contactPoint,contactPoint));
  float h=clamp(dot(p,contactPoint)/len,0.,1.);
  float wakeWidth=3.1+2.37*age+breakup*6.4;
  float churn=wet*exp(-length(p-h*contactPoint)/wakeWidth);
  float lace=smoothstep(.035,.88,splash*(.715+.51*breakup+middle.b*.67)+turbulence+churn*.66);
  // Spent wavelets wash up in patches on shallow shelves. Use measured
  // depth, shoal refraction, and a phase in shore coordinates so that
  // moving the camera doesn't drag a painted line along the water.
  float rush=level*.6+middle.a*.42+reach.b*.47+shortWave.a*.23;
  float lift=max(.0,.33+.26*sin(1.78*t-3.2*depthM+7.*rush)+rush);
  float shoal=exp(-depthM*2.1);
  float edge=inlet*shoal*lift*smoothstep(.28,.76,breakup+.13*glitter.b);
  float foam=saturate(caps*(1.-inlet*.82)+lace+edge*.54);
  color*=1.-.16*inlet*exp(-depthM*3.);
  vec3 froth=mix(vec3(.37,.596,.645),vec3(.972,.97,.883),saturate(.35+.61*nl+.5*breakup));
  color=mix(color,froth*(1.-.34*shadow),foam);
  color+=vec3(.013,.112,.095)*(wash+.62*churn+.42*churned.y)*(.53+.9*breakup)*(1.-foam);
  float fog=1.-exp(-dist*dist*.00015*.00015);
  color=mix(color,mix(skyFog,vec3(.492,.557,.485),inlet),fog);
  gl_FragColor=vec4(color,1.);
}`
