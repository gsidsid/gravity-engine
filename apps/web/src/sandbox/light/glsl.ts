// Shared shader code of the light pipeline. Everything between the camera and
// the film response is scene light in linear units. Colour targets hold it
// with a 2.2 power, unbounded, so half floats spend their steps where the eye
// sees them and older display-referred materials can still blend into them.

/** An opaque heated floor retains the motion id packed above these three bits. */
export const heatedFloorKind = 7

// The same full-resolution coverage test is used by the survey, the
// finished port and its effects. Half-resolution rays pass their selected
// surface pixel, not the centre of the 2x2 block.
export const portCoverage = String.raw`
uniform float portShare;
bool commissioned(vec2 pixel){
  return portShare>=1.||fract(52.982*fract(dot(floor(pixel),vec2(.06711056,.00583715))))<portShare;
}
`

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

// The cube stores the skyward() response of a lit surface. Applying one
// curve at peak intensity keeps the hue of both rock and bright snow.
export const reflectedSurface = `
uniform vec4 glimpse;
vec3 reflectedTone(vec3 tone, float direct, float openSky){
  vec3 light=tone*(glimpse.rgb*direct+glimpse.a*openSky);
  float m=max(light.r,max(light.g,light.b))+1e-5;
  light*=(2.51*m+.03)/(m*(2.43*m+.59)+.14);
  return pow(max(vec3(0.),light),vec3(1./2.2));
}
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
// that moves without saying how far. Exact code 3 is always dielectric.
// Its raw red byte is reserved until rainReceiver restores it (rainGround.ts).
void lumenSurface(vec3 n,vec3 albedo,float rough,float metal,float sunlit,float ao,float kind,float frame){
  vec2 o=clamp(lumenOct(n)*.5+.5,0.,1.)*65535.;
  vec2 hi=floor(o/256.),lo=o-hi*256.;
  lumenNormal=vec4(hi,floor(lo))/255.;
  lumenBase=vec4(sqrt(clamp(albedo,0.,1.)),rough);
  lumenMeta=vec4(metal,sunlit,ao,(kind+8.*frame)/255.);
}
`

/** Projection math shared by the material and the compute uniform layouts. */
export const cameraMath = String.raw`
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

/** Camera reconstruction. `lens` is (1/P00, 1/P11, P20, P21) of the matrix
 * that drew the frame, `clip` its near and far planes in metres. */
export const camera = String.raw`
uniform vec4 lens;
uniform vec2 clip;
uniform mat4 observer;
` + cameraMath

/** Low-discrepancy sampling, decorrelated between pixels and frames. */
export const sampling = String.raw`
uniform float frame;
uint lumenSeed;
void seed(ivec2 p){
  uvec2 v=uvec2(p);
  lumenSeed=(v.x*1973u+v.y*9277u+uint(frame)*26699u)|1u;
  lumenSeed^=lumenSeed>>15;lumenSeed*=0x85ebca6bu;lumenSeed^=lumenSeed>>13;
}
float chance(){
  lumenSeed=lumenSeed*747796405u+2891336453u;
  uint w=((lumenSeed>>((lumenSeed>>28u)+4u))^lumenSeed)*277803737u;
  return float((w>>22u)^w)*(1./4294967296.);
}
float gradientNoise(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 stratum(vec2 p,float k){
  // Each pixel walks the R2 sequence from its own offset.
  vec2 start=vec2(gradientNoise(p+k*vec2(37.,17.)),gradientNoise(p.yx+k*vec2(59.,83.)+11.));
  return fract(start+mod(frame,1024.)*vec2(.7548776662,.5698402910));
}
mat3 basis(vec3 n){
  float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),b=n.x*n.y*a;
  return mat3(1.+s*n.x*n.x*a,s*b,-s*n.x,b,s+n.y*n.y*a,-n.y,n);
}
vec3 cosineLobe(vec3 n,vec2 u){
  float r=sqrt(u.x),t=6.2831853*u.y;
  return normalize(basis(n)*vec3(r*cos(t),r*sin(t),sqrt(max(0.,1.-u.x))));
}
// Visible normals of the GGX distribution (Heitz 2018).
vec3 glossLobe(vec3 v,vec3 n,float rough,vec2 u){
  float a=max(.0015,rough*rough);
  mat3 frameN=basis(n);
  vec3 ve=v*frameN;
  vec3 vh=normalize(vec3(a*ve.xy,max(ve.z,.001)));
  float l=dot(vh.xy,vh.xy);
  vec3 t1=l>0.?vec3(-vh.y,vh.x,0.)*inversesqrt(l):vec3(1.,0.,0.),t2=cross(vh,t1);
  float r=sqrt(u.x)*.97,phi=6.2831853*u.y,p1=r*cos(phi),p2=r*sin(phi),s=.5*(1.+vh.z);
  p2=(1.-s)*sqrt(1.-p1*p1)+s*p2;
  vec3 h=p1*t1+p2*t2+sqrt(max(0.,1.-p1*p1-p2*p2))*vh;
  h=normalize(frameN*normalize(vec3(a*h.xy,max(0.,h.z))));
  return reflect(-v,h);
}
`
