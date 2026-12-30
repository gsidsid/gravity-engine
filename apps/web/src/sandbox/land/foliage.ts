import { curve } from './curve.ts'
import { footing } from './footing.ts'
/** Needs `world` from `lighting`. Plants bend down with far ground. */
export const planting = curve + footing + `uniform vec4 bounds;
uniform float nested;
vec2 cellOffset(vec2 p){
  vec2 v=abs(p);
  // Integrate the number of intervals from the contact lattice centre.
  vec2 offset=min(v,12.)*4.+clamp(v-12.,0.,16.)*2.+clamp(v-28.,0.,20.)+
              clamp(v-48.,0.,32.)*.5+max(v-80.,0.)*.25;
  return vec2(128.)+sign(p)*offset;
}
uniform highp sampler2D heightfield;
// Height is looked up in chart coordinates, curvature in world coordinates.
// A lawn plot already includes its own translation in the chart point.
vec3 rooted(vec3 p,vec3 at){
  // Match the CPU's two triangles exactly when a dense patch is installed.
  if(p.x>bounds.x&&p.z>bounds.y&&p.x<bounds.z&&p.z<bounds.w){
    vec2 uv=(p.xz-bounds.xy)/(bounds.zw-bounds.xy)*vec2(textureSize(heightfield,0)-1);
    if(nested>.5)uv=cellOffset(p.xz-(bounds.xy+bounds.zw)*.5);
    ivec2 a=min(textureSize(heightfield,0)-2,ivec2(floor(uv)));
    vec2 f=uv-vec2(a);
    p.y=onTriangle(heightfieldTexture,heightfieldSampler,a,f);
  }else p.y=drawnGround(p.xz,p.y);
  p.y-=fall(at);
  return p;
}
vec3 landPoint(vec3 p){
  return rooted(p,(world*vec4(p,1.)).xyz);
}
`

export const woodland = `
vec3 leafTint(float kind,float seed){
  float tint=fract(seed*15.33);
  vec3 spruce=mix(vec3(.096,.142,.118),vec3(.206,.247,.151),tint);
  vec3 larch=mix(vec3(.197,.207,.119),vec3(.377,.311,.171),tint);
  vec3 birch=mix(vec3(.152,.227,.118),vec3(.303,.294,.164),tint);
  vec3 scrub=mix(vec3(.12,.18,.08),vec3(.29,.3,.13),tint);
  // What stands in dry country is felted grey, or last year's straw.
  if(abs(kind-6.)<.5)scrub=mix(vec3(.25,.26,.19),vec3(.46,.39,.25),tint);
  vec3 leaves=kind<1.5?spruce:kind<2.5?larch:kind<3.5?birch:scrub;
#ifdef BADLANDS
  leaves=mix(leaves,vec3(.456,.237,.119),.54*tint);
#elif defined(MEADOW)
  leaves*=vec3(1.07,1.119,.96);
#elif defined(MARSH)
  leaves*=vec3(.92,1.061,.96);
#endif
  return leaves;
}
vec3 barkTint(float species){
 return abs(species-3.)<.49?vec3(.417,.404,.369):vec3(.257,.206,.163);
}
`
