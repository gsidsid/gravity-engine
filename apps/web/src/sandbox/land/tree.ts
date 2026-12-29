import { lighting, air } from './atmosphere.ts'
import { planting, woodland } from './foliage.ts'
import { branchSystem, type Point } from './morphology.ts'

function cross(a: Point, b: Point): Point {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
function basis(a: Point, b: Point) {
  const axis: Point = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const length = Math.max(0.000001, Math.hypot(...axis))
  for (let i = 0; i < 3; i++) axis[i] /= length
  const w = cross(axis, Math.abs(axis[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0])
  const norm = Math.max(0.000001, Math.hypot(...w))
  for (let i = 0; i < 3; i++) w[i] /= norm
  return { w, h: cross(axis, w) }
}

export function treeShape(kind: number, approach = false) {
  const specimen = branchSystem(kind, 0)
  // The intermediate pass shares the close tree's actual leaders. At
  // this scale a spray represents a cluster on the same supporting limb.
  const limbs = approach
    ? specimen.limbs.filter((l, i) => (kind < 3 ? i < 17 : l.radius > 0.007))
    : specimen.limbs
  const stride = Math.ceil(specimen.sprays.length / 91)
  const sprays = approach ? specimen.sprays.filter((_, i) => i % stride === 0) : specimen.sprays
  const positions: number[] = [],
    indices: number[] = [],
    traits: number[] = [],
    normals: number[] = []
  // Reuse the larger limb's end ring at each trunk joint. Cylinders with
  // independent frames leave a dark seam and an open bevel at every bend.
  const joints = new Map<Point, { w: Point; h: Point; r: number }>()
  for (const { base, tip, radius, end } of limbs) {
    const frame = basis(base, tip)
    if ((joints.get(base)?.r ?? 0) < radius) joints.set(base, { ...frame, r: radius })
    if ((joints.get(tip)?.r ?? 0) < end) joints.set(tip, { ...frame, r: end })
  }
  for (const { base, tip, radius, end, tone } of limbs) {
    const { w, h } = basis(base, tip)
    const trunk = radius > 0.008
    const sides = approach ? 5 : trunk ? 21 : radius > 0.003 ? 7 : 3
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides
      const a = Math.cos(angle),
        b = Math.sin(angle)
      const k = positions.length / 3
      for (const top of [false, true]) {
        const point = top ? tip : base,
          r = top ? end : radius
        const joint = joints.get(point)!
        const axis = joint.r < r * 1.35 ? joint : { w, h }
        const flare = trunk ? Math.max(0, 1 - point[1] * 7) : 0
        const bark = r * (1 + flare * (0.36 + 0.17 * Math.sin(angle * 5)))
        for (let j = 0; j < 3; j++) {
          const normal = axis.w[j] * a + axis.h[j] * b
          positions.push(point[j] + bark * normal)
          normals.push(normal)
        }
        traits.push(0, trunk ? 0.79 : tone, a, b)
      }
      const q = i + 1 === sides ? k + 2 - 2 * sides : k + 2
      indices.push(k, q, k + 1, q, q + 1, k + 1)
    }
  }
  for (const { base, tip, width, roll, tone } of sprays) {
    const { w, h } = basis(base, tip)
    const divisions = approach ? 1 : 3
    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions
      const angle = roll + 0.843 * t * roll
      const twist = width * (approach ? 2.26 - 0.61 * t : 0.864 + 0.352 * Math.sin(t * Math.PI))
      const sag = width * Math.sin(Math.PI * t) * 0.397
      const k = positions.length / 3
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const mid = base[j] + (tip[j] - base[j]) * (approach ? 1.35 * t - 0.31 : t)
          const span = twist * (w[j] * Math.cos(angle) + h[j] * Math.sin(angle))
          positions.push(mid + side * span - (j === 1 ? sag : 0))
        }
        normals.push(...h)
        traits.push(1, tone * (0.722 + t * 0.473), side * 0.5 + 0.5, t)
      }
      if (i > 0) indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
  }
  return { positions, indices, traits, normals }
}

export const treeVertex =
  lighting +
  planting +
  woodland +
  `
attribute vec3 position,treeNormal;
uniform sampler2D cover;
uniform float layer;
uniform vec3 extent;
attribute vec4 origin,detail;
attribute vec4 trait;
uniform vec2 direction;
varying vec3 tint,pLocal,barkAxis;
varying float root;
varying vec4 scale;
varying float sparkle;
void main(){
  vec3 p=landPoint(origin.xyz);
  vec3 eye=cameraPosition-(world*vec4(p,1.)).xyz;
  float seed=detail.z,species=detail.w;
  vec3 q=position;
  float h=q.y;
  float angle=6.283185*seed+1.38*h*seed;
  vec2 r=vec2(cos(angle),sin(angle));
  q.xz=mat2(r.x,r.y,-r.y,r.x)*q.xz;
  barkAxis=treeNormal;
  barkAxis.xz=mat2(r.x,r.y,-r.y,r.x)*barkAxis.xz;
  root=max(.0,h*origin.w);
  float radial=length(q.xz);
  float fullness=.665+.691*fract(72.347*seed);
  float rhythm=p.z*.33+.057*p.x-prevailing.z*1.7;
#ifdef WOODLAND
  rhythm=gustPhase(p.xz,prevailing.xy)-.32;
#endif
  float wind=sin(rhythm)+.31*sin(1.26*prevailing.z+h*9.+seed*13.);
  float bend=sat(prevailing.w*.091)*(.01+.012*wind);
  q.xz*=mix(1.,fullness,smoothstep(.01,.069,radial));
  q.xz+=h*vec2(seed-.5,fract(23.21*seed)-.5)*.092+h*h*direction*bend;
  q.y+=radial*.213*sin(14.*h+seed*6.);
  q.y+=trait.x*.008*bend*17.*sin(h*39.+prevailing.z*3.+seed);
  float d=length(eye);
  float grow=1.-smoothstep(34.,45.,d);
  if(layer==6.5)grow=smoothstep(32.,42.,d)*(1.-smoothstep(107.,149.,d));
  q.xz*=grow;
  q.y-=.022;
  if(grow<=.001)q=vec3(.0);
  p+=q*origin.w;
  pLocal=p;
  vec3 leaf=leafTint(species,seed);
  vec3 wood=barkTint(species);
  tint=mix(wood,leaf,trait.x)*trait.y*(.72+.42*h);
  scale=vec4(trait.x,species,trait.zw);
  sparkle=pow(sat(-dot(eye/max(.001,length(eye)),sun)),5.)*trait.x;
  illuminate(p,detail.xy);
  vec2 canopyMask=crownShade(p.xz,texture2D(cover,(p.xz-extent.xy)/extent.z+.5).rg);
  float groundShade=sat(canopyMask.r+.27*canopyMask.g)*(1.-smoothstep(.08,.72,h));
  illumination.r*=1.-.57*groundShade;
  illumination.g*=1.-.18*groundShade;
  // Neighbours shade a tree at any height. Its foot takes the shade of the ground.
  illumination.r*=min(1.,mix(1.,overtopped(coverTexture,coverSampler,p.xz,extent,sun,root,origin.w),smoothstep(0.,3.,root))/(1.-.57*groundShade));
  gl_Position=worldViewProjection*vec4(p,1.);
}
`
export const treeFragment =
  air +
  `
uniform sampler2D shoots;
varying vec3 tint,pLocal,barkAxis;
varying float root;
varying vec4 scale;
varying float sparkle;
float fiberHash(vec3 p){
 p=fract(p*vec3(.1078,.1133,.1041));
 p+=dot(p,p.yxz+17.43);
 return fract((p.x+p.z)*p.y);
}
float tissue(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f*=f*(3.-2.*f);
 float low=mix(mix(fiberHash(i),fiberHash(i+vec3(1.,0.,0.)),f.x),
   mix(fiberHash(i+vec3(0.,1.,0.)),fiberHash(i+vec3(1.,1.,0.)),f.x),f.y);
 i.z+=1.;
 float high=mix(mix(fiberHash(i),fiberHash(i+vec3(1.,0.,0.)),f.x),
   mix(fiberHash(i+vec3(0.,1.,0.)),fiberHash(i+vec3(1.,1.,0.)),f.x),f.y);
 return mix(low,high,f.z);
}
void main(){
 vec3 n=normalize(barkAxis);
 vec4 twig=texture2D(shoots,vec2(scale.z,(scale.w+step(2.6,scale.y))*.5));
 if(scale.x>.5&&twig.a<.412)discard;
 float leaf=scale.x*twig.g/max(.1,twig.a);
 float variation=.389+1.036*twig.r/max(.07,twig.a);
 float moss=.0;
 if(scale.x<.5){
  // Bark markings live in the tree's world coordinates. Vertical fibre
  // bundles split around horizontal lenticels and low damp bark.
  vec3 grain=pLocal*vec3(9.8,2.87,11.3);
  float curl=tissue(grain);
  float ridge=tissue(grain*vec3(3.76,1.37,3.19)+curl*.69);
  float speck=tissue(grain*vec3(9.21,16.93,8.11)+ridge*.79);
  float lenticel=tissue(pLocal*vec3(10.17,62.53,7.17)+.69*curl);
  float aspen=1.-step(.48,abs(scale.y-3.));
  float plate=smoothstep(.231,.628,.36*curl+.42*ridge+.24*speck);
  variation=.591+.48*plate+.23*speck+.186*curl;
  variation*=1.-aspen*.63*smoothstep(.648,.873,lenticel+.081*(speck-.5));
  n=normalize(n+vec3(ridge-.5,speck-.5,curl-.5)*.4);
  moss=(1.-smoothstep(.06,.68,root+.327*(curl-.41)))*plate;
 }
 float incidence=dot(n,sun);
 float plantLight=.29+.55*abs(incidence)+.274*sparkle;
 float woodLight=.11+.89*max(.0,incidence);
 float beam=illumination.r*mix(woodLight,plantLight,leaf);
 vec3 diffuse=vec3(.545,.612,.703)*illumination.g;
 #if defined(MEADOW) || defined(WOODLAND)
 diffuse+=vec3(.125,.132,.088)*illumination.g*(1.-.61*illumination.r);
 #endif
 vec3 color=tint*variation*(diffuse+beamTint()*beam);
#ifdef WOODLAND
 // Diffuse skylight penetrates the upper crown, while the underside
 // of each spray carries a smaller directional transmission lobe.
 float edge=pow(sat(1.-abs(incidence)),3.);
 color+=tint*leaf*illumination.g*(.09+.11*n.y+.12*edge);
 color+=tint*leaf*beamTint()*illumination.r*(.27*edge+.14*max(0.,incidence));
#endif
 color*=1.-.16*climateAir.y;
 color=mix(color,color*vec3(.47,.67,.384),moss);
 color*=.53+.47*smoothstep(.02,.76,root);
 gl_FragColor=vec4(haze(color),1.);
}
`
