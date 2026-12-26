import { reflectorLimit } from './frontage.ts'
import { decalColumns, decalRows } from './plates.ts'

// All illumination below is linear. Inputs from the existing display-encoded
// flight cube and vertex paint are decoded before reflection or transmission.
export const light = `
uniform sampler2D alloy,enamel;
uniform vec4 frontMin[${reflectorLimit}],frontMax[${reflectorLimit}];
uniform float frontCount;
#if defined(DISTRICT_RADIANCE) && defined(WEBGL2)
uniform samplerCube districtRadiance;
uniform float districtMip;
#endif

float fifth(float f){return f*f*f*f*f;}
vec3 sq(vec3 c){return c*c;}
float rect(vec2 p,vec2 ext,float aa){
  vec2 d=abs(p)-ext;
  return 1.-smoothstep(-aa,aa,max(d.x,d.y));
}
float ink(float id,vec2 q,float aa){
  // +X faces viewer left on the -Z door. Texture row zero is the top.
  float clipped=rect(q,vec2(.5),aa);
  vec2 uv=clamp(vec2(.5)-q,.002,.998);
  const vec2 layoutSize=vec2(${decalColumns}.,${decalRows}.);
  vec2 origin=vec2(mod(id,layoutSize.x),floor(id/layoutSize.x));
  return texture2D(enamel,(uv+origin)/layoutSize).r*clipped;
}
vec3 groundColor(){
  return mix(mix(vec3(.13,.133,.085),vec3(.208,.107,.051),season.y),vec3(.55,.655,.738),season.x);
}
vec3 sunlight(){
  return mix(vec3(1.17,.535,.287),vec3(1.07,.995,.912),smoothstep(.04,.68,sun.y))*smoothstep(-.035,.073,sun.y);
}
vec3 polarSky(vec3 R,float rough){
  // The horizon remains available when the flight probe has not been
  // captured yet, including in the uncrewed surface inspector.
  float h=smoothstep(-.015,.63,R.y);
  vec3 up=mix(sq(mist)*1.24,mix(vec3(.102,.234,.436),vec3(.271,.253,.199),season.y),h);
  float halo=pow(sat(dot(sun,R)),19.);
  vec3 ground=groundColor()*(.53+.42*sat(dot(R.xz,sun.xz)));
  float day=smoothstep(-.23,.3,sun.y);
  vec3 sky=mix(ground,up,smoothstep(-.072-.23*rough,.046+.27*rough,R.y));
  return sky*(.1+.9*day)+sunlight()*halo*.28;
}

vec3 neighbours(vec3 outside,vec3 R,float rough,float d){
  vec3 origin=vec3(plot.x,altitude,plot.y);
  vec3 ray=mix(vec3(-1.),vec3(1.),step(vec3(0.),R))/max(abs(R),vec3(.0001));
  float hit=364.;
  vec4 lower=vec4(0.),upper=vec4(0.);
  vec3 sides=vec3(0.);
  for(int i=0;i<${reflectorLimit};i++){
    if(float(i)>=frontCount)break;
    vec4 a=frontMin[i],b=frontMax[i];
    vec3 l=(a.xyz-origin)*ray,h=(b.xyz-origin)*ray;
    vec3 k=min(l,h),u=max(l,h);
    float reach=max(max(k.x,k.z),k.y);
    float exitAt=min(min(u.x,u.z),u.y);
    // A negative entry is the receiver's own envelope. A ray aimed
    // outside its shell should never return the back of that shell.
    if(reach>1. && reach<hit && reach<exitAt){
      hit=reach;lower=a;upper=b;sides=k;
    }
  }
  if(hit>=364.)return outside;
  vec3 face=-sign(R)*step(vec3(hit-.0001),sides);
  vec3 p=origin+hit*R-lower.xyz;
  vec2 coord=vec2(abs(face.x)>.5?p.z:p.x,p.y);
  vec2 room=coord/vec2(3.2,3.6);
  float blur=sat(rough*rough*hit*.58+d*.002);
  float openings=rect(fract(room)-.5,vec2(.399,.325),.018+blur*.24);
  float rib=rect(vec2(fract(room.x)-.5,0.),vec2(.026,2.),.01+blur*.091);
  float banding=step(.87,fract(room.y*.125));
  float sunlit=sat(dot(face,sun));
  float occupancy=smoothstep(.64,.78,randomAt(floor(room)+upper.w*61.));
  vec3 tint=mix(vec3(.18,.203,.21),vec3(.445,.46,.47),upper.w);
  vec3 brightness=(sunlight()*(.18+.72*sunlit)+vec3(.03,.041,.06));
  vec3 image=tint*brightness*(.84+.23*banding);
  vec3 windows=mix(vec3(.028,.053,.074),vec3(.055,.073,.092),sat(R.y));
  windows+=vec3(.225,.144,.084)*occupancy*(1.-.76*blur);
  float glassArea=(1.-abs(face.y))*mix(.3,.97,lower.w);
  image=mix(image,windows,glassArea*mix(openings*(1.-rib),.53,blur));
  vec3 edge=min(p,upper.xyz-lower.xyz-p);
  edge+=abs(face)*1000.;
  float radius=.021+.36*rough*rough*hit;
  float boundary=smoothstep(0.,radius,min(min(edge.x,edge.y),edge.z));
  float strength=(1.-smoothstep(185.,364.,hit))*(1.-smoothstep(58.,127.,d));
  return mix(outside,image,.96*strength*boundary);
}

vec3 reflectionField(vec3 R,float rough,float d){
  vec3 sky=polarSky(R,rough);
#if defined(DISTRICT_RADIANCE) && defined(WEBGL2)
  // The right-handed Babylon probe reverses the cube's Y and Z axes.
  float mip=sat(.021+1.33*rough*rough)*districtMip;
  vec3 observed=textureLod(districtRadiance,R*vec3(1.,-1.,-1.),mip).rgb;
  sky=mix(sky,sq(observed)*1.17,.94-.26*rough);
#endif
  if(rough<.318 && d<127. && frontCount>0.){
    float gloss=1.-smoothstep(.221,.318,rough);
    sky=mix(sky,neighbours(sky,R,rough,d),gloss);
  }
  return sky;
}

// Isotropic GGX with correlated visibility. Filter the sharpest highlights
// against normal variance, preserving the broad sheen on brushed aluminium.
float highlight(vec3 n,vec3 v,float nl,float nv,float rough){
  vec3 H=(v+sun)/max(.001,length(v+sun));
  float nh=sat(dot(n,H));
  float a=max(.028,rough*rough);
  float a2=a*a,t=1.+(a2-1.)*nh*nh;
  float distribution=a2/(t*t);
  float masking=nl*mix(nv,1.,a)+nv*mix(nl,1.,a);
  return nl*distribution*.5/max(.024,masking);
}

// A finite strip rather than a point lamp repeated along a lintel.
// The closest emitting point slides along the fitting with the surface.
vec3 stripLight(vec3 p,vec3 N,vec3 V,vec3 lamp,float reach,float rough){
  vec3 toLamp=lamp-p;
  toLamp.x-=clamp(toLamp.x,-reach,reach);
  float dist2=dot(toLamp,toLamp);
  vec3 L=toLamp*inversesqrt(max(.0001,dist2));
  vec3 sum=L+V;
  vec3 H=sum*inversesqrt(max(.0001,dot(sum,sum)));
  float face=sat(dot(N,L));
  float sheen=pow(sat(dot(N,H)),mix(117.,9.,rough))*face;
  float aperture=smoothstep(-.27,.149,L.y);
  return vec3(face,sheen,aperture)*vec3(1.,1.,1./(.184+dist2*.54));
}


// Closest approach of the eye-to-surface ray to a finite luminous tube.
// Integrating the suspended dust near the lamp preserves occlusion at
// oblique angles. The camera's lens pass handles the wider bloom.
float scatterTube(vec3 delta,vec3 V,float d,float extent,float width){
  float t=clamp(dot(delta.yz,V.yz)/max(.0001,dot(V.yz,V.yz)),0.,d);
  vec3 shortest=delta-t*V;
  shortest.x-=clamp(shortest.x,-extent,extent);
  float separation=dot(shortest,shortest);
  return smoothstep(-.178,.274,t)/(1.+separation/(width*width));
}
`
