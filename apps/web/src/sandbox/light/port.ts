import { surfaceOutputs, response } from './glsl'
import { metresPerTile, slopeRange } from './substance'

// Lift craft use this chart to sample enamel, metal and rubber.
const list = (values: readonly number[]) => values.map((v) => v.toFixed(3)).join(',')
export const portDefinitions =
  surfaceOutputs +
  response +
  String.raw`
precision highp sampler2DArray;
uniform sampler2DArray grainMap,finishMap;
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
float lumenHash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
// Two reads of the tile at places picked by a slow noise, blended where the
// pick changes, so that no patch ever comes back in rows (after I. Quilez).
float lumenPick(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(lumenHash(i),lumenHash(i+vec2(1,0)),f.x),mix(lumenHash(i+vec2(0,1)),lumenHash(i+vec2(1,1)),f.x),f.y);
}
void lumenTap(int layer,vec2 uv,vec2 dx,vec2 dy,out vec4 a,out vec4 b){
  float k=lumenPick(uv*.17)*6.,i=floor(k),f=k-i;
  vec2 o1=sin(vec2(3.,7.)*i+vec2(1.3,4.1))*3.7,o2=sin(vec2(3.,7.)*(i+1.)+vec2(1.3,4.1))*3.7;
  // Share of the tile under a pixel, along the narrow side of its footprint.
  float x2=dot(dx,dx),y2=dot(dy,dy),far=smoothstep(.015,.03,sqrt(min(x2,y2)));
  if(far<1.){
    vec4 a1=textureGrad(grainMap,vec3(uv+o1,float(layer)),dx,dy),a2=textureGrad(grainMap,vec3(uv+o2,float(layer)),dx,dy);
    float t=smoothstep(.2,.8,f-.25*(a1.a-a2.a))*(1.-far);
    a=mix(a1,a2,t);
    b=mix(textureGrad(finishMap,vec3(uv+o1,float(layer)),dx,dy),textureGrad(finishMap,vec3(uv+o2,float(layer)),dx,dy),t);
  }else{
    // A few dozen pixels per tile: one plain read shows the same.
    float lod=.25*log2(max(1e-12,x2*y2))+log2(float(textureSize(grainMap,0).x));
    a=textureLod(grainMap,vec3(uv+o1,float(layer)),lod);
    b=textureLod(finishMap,vec3(uv+o1,float(layer)),lod);
  }
  // Weathering wider than the tile.
  float wide=lumenPick(uv*.21+7.)*.6+lumenPick(uv*.067+3.)*.4;
  a.rgb*=.86+.28*wide;
}
Skin lumenSkin(int layer,vec3 p,vec3 n,vec3 dpx,vec3 dpy,float scale){
  float k=1./(tileMetres[layer]*scale);
  p*=k;dpx*=k;dpy*=k;
  vec3 w=abs(n);
  int major=w.x>w.y&&w.x>w.z?0:w.y>w.z?1:2;
  vec2 uv=major==0?p.zy:major==1?p.xz:p.xy;
  vec2 dx=major==0?dpx.zy:major==1?dpx.xz:dpx.xy,dy=major==0?dpy.zy:major==1?dpy.xz:dpy.xy;
  vec4 a,b;lumenTap(layer,uv,dx,dy,a,b);
  Skin s;s.tint=a.rgb*2.;s.height=a.a;s.rough=b.b;s.metal=b.a;
  vec2 t=(b.rg*2.-1.)*slopeRange[layer];
  // Slopes back to object axes.
  s.bump=major==0?vec3(0.,t.y,t.x):major==1?vec3(t.x,0.,t.y):vec3(t.xy,0.);
  return s;
}
`
