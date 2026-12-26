// Shared shader code of the light pipeline. Everything between the camera and
// the film response is scene light in linear units. Colour targets hold it
// with a 2.2 power, unbounded, so half floats spend their steps where the eye
// sees them and older display-referred materials can still blend into them.

/** Tone response and its inverse. A material authored in display values
 * passes through `adopt` and leaves the film stage looking as it was drawn. */
export const response = String.raw`
vec3 toneCurve(vec3 x){
  return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
}
vec3 toneInverse(vec3 y){
  vec3 a=2.51-2.43*y,b=.03-.59*y,c=-.14*y;
  return (-b+sqrt(max(vec3(0.),b*b-4.*a*c)))/(2.*a);
}
vec3 pack(vec3 light){return pow(max(light,vec3(0.)),vec3(1./2.2));}
vec3 unpack(vec3 e){return pow(max(e,vec3(0.)),vec3(2.2));}
vec3 adopt(vec3 shown){
  vec3 d=max(shown,vec3(0.));
  return pack(toneInverse(unpack(min(d,vec3(.97))))+3.4*max(d-.97,vec3(0.)));
}
float luminance(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`

// The meter and the display share the same frame of glare.
export const opening = String.raw`
uniform highp sampler2D meter;
float opened(){return texelFetch(meter,ivec2(0),0).r;}
`

/** Outputs a surface adds when the light stage shades it. */
export const surfaceOutputs = String.raw`
layout(location=1) out vec4 lumenNormal;
layout(location=2) out vec4 lumenBase;
layout(location=3) out vec4 lumenMeta;
vec2 lumenOct(vec3 n){
  n/=max(1e-8,abs(n.x)+abs(n.y)+abs(n.z));
  return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
}
// kind: 1 opaque, 2 glazing, 3 thin foliage, 4 under snow, 5 a liquid, whose
// metal is its reflectance seen from straight above, 6 froth. frame: 0 the site, 1 the
// ship, 2 to 30 a moving body with a number from Pipeline.motion, 31 a body
// that moves without saying how far.
void lumenSurface(vec3 n,vec3 albedo,float rough,float metal,float sunlit,float ao,float kind,float frame){
  vec2 o=clamp(lumenOct(n)*.5+.5,0.,1.)*65535.;
  vec2 hi=floor(o/256.),lo=o-hi*256.;
  lumenNormal=vec4(hi,floor(lo))/255.;
  lumenBase=vec4(sqrt(clamp(albedo,0.,1.)),rough);
  lumenMeta=vec4(metal,sunlit,ao,(kind+8.*frame)/255.);
}
`
export const surfaceMark = 'lumenNormal'

/** Camera reconstruction. `lens` is (1/P00, 1/P11, P20, P21) of the matrix
 * that drew the frame, `clip` its near and far planes in metres. */
export const camera = String.raw`
uniform vec4 lens;
uniform vec2 clip;
uniform mat4 observer;
// Equivalent to near*far / (far-z*(far-near)), without losing the
// near plane to subtraction when the horizon is many kilometres away.
float metres(float z){return clip.x/(max(0.,1.-z)+z*(clip.x/clip.y));}
vec3 viewRay(vec2 uv){
  vec2 ndc=uv*2.-1.;
  return vec3((ndc.x+lens.z)*lens.x,(ndc.y+lens.w)*lens.y,-1.);
}
vec3 worldAt(vec2 uv,float depth){return (observer*vec4(viewRay(uv)*depth,1.)).xyz;}
vec3 octDecode(vec2 e){
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  float t=max(-n.z,0.);
  n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;
  return normalize(n);
}
vec3 normalOf(vec4 g){
  vec4 b=floor(g*255.+.5);
  return octDecode((b.xy*256.+b.zw)/65535.*2.-1.);
}
vec2 octEncode(vec3 n){
  n/=max(1e-8,abs(n.x)+abs(n.y)+abs(n.z));
  return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
}
`
