// Noise and ageing that solid surfaces of ships and ports share. Everything is
// worked out from the place on the object, so no patch of it ever comes back.

export const wear = String.raw`
float wearHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float wearHash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float wearNoise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return mix(mix(mix(wearHash(i),wearHash(i+e.yxx),f.x),mix(wearHash(i+e.xyx),wearHash(i+e.yyx),f.x),f.y),
    mix(mix(wearHash(i+e.xxy),wearHash(i+e.yxy),f.x),mix(wearHash(i+e.xyy),wearHash(i+e.yyy),f.x),f.y),f.z);
}
float wearNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(wearHash(i),wearHash(i+vec2(1.,0.)),f.x),mix(wearHash(i+vec2(0.,1.)),wearHash(i+1.),f.x),f.y);
}
// Several octaves, turned so that their grids never line up. Octaves finer
// than a pixel, given in the units of p, settle at their mean.
float wearCloud(vec3 p,float px){
  float s=0.,a=.5,k=0.;
  for(int i=0;i<4;i++){
    s+=a*(px>1.1?.5:mix(wearNoise(p),.5,smoothstep(.35,1.1,px)));k+=a;a*=.52;
    p=mat3(.0,1.61,1.21,-1.61,.73,-.97,-1.21,-.97,1.29)*p+7.3;px*=2.02;
  }
  return s/k;
}
// Heat leaves an oxide on bare metal whose thickness shows as colour: straw,
// bronze, violet, blue, then grey. t runs from 0, untouched, to 1.
vec3 temper(float t){
  vec3 c=mix(vec3(1.),vec3(1.,.8,.47),smoothstep(.04,.26,t));
  c=mix(c,vec3(.72,.42,.36),smoothstep(.26,.44,t));
  c=mix(c,vec3(.34,.33,.58),smoothstep(.44,.6,t));
  c=mix(c,vec3(.42,.52,.66),smoothstep(.6,.76,t));
  return mix(c,vec3(.36,.34,.33),smoothstep(.76,1.,t));
}
`
