import { spliced } from '../light/splice.ts'
import type { P } from './exact.ts'

// The stones of a landscape, written twice from one rule: once for the
// graphics card and once for the host, so a landing leg meets the stone that is
// drawn. A stone is a block between bedding and two sets of cracks, broken a
// few times and then worn. Its key is the exact bits of its record.

const bits = new DataView(new ArrayBuffer(4))
const bitsOf = (x: number) => {
  bits.setFloat32(0, x)
  return bits.getUint32(0)
}
/** Four draws in 0..1. The same words as `fate` in the shaders. */
export function fate(a: number, b: number): [number, number, number, number] {
  let h = (Math.imul(a, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca77)) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0
  h = (h ^ (h >>> 15)) >>> 0
  let k = Math.imul(h, 0x9e3779b1) >>> 0
  k = (k ^ (k >>> 14)) >>> 0
  return [(h & 0xffff) / 65535, (h >>> 16) / 65535, (k & 0xffff) / 65535, (k >>> 16) / 65535]
}
export const blockKey = (seed: number, east: number) => (bitsOf(seed) ^ Math.imul(bitsOf(east), 0x9e3779b1)) >>> 0
export type Block = { planes: { n: P; h: number }[]; worn: number }

const unit = ([x, y, z]: P): P => {
  const l = Math.sqrt(x * x + y * y + z * z)
  return [x / l, y / l, z / l]
}
/** Distances are in units of the size in the stone's record. */
export function block(key: number, bedded: number, travel: number): Block {
  const planes: Block['planes'] = []
  const a = fate(key, 1),
    b = fate(key, 2)
  const half = [0.98 - 0.62 * bedded * (0.55 + 0.45 * a[0]) - 0.2 * a[3], 0.74 + 0.42 * a[1], 0.98 - 0.34 * a[2]]
  // The second crack leans on the first by this much.
  const lean = 0.5 * (b[0] - 0.5)
  const axes: P[] = [[0, 1, 0], [1, 0, 0], [lean, 0, 1]]
  axes.forEach((n, i) => {
    for (const side of [1, -1]) {
      const r = fate(key, 8 + i * 2 + (side > 0 ? 1 : 0))
      const loose = i ? 0.34 : 0.16
      planes.push({ n: unit([side * n[0] + loose * (r[0] - 0.5), side * n[1] + loose * (r[1] - 0.5), side * n[2] + loose * (r[2] - 0.5)]), h: half[i] * (0.8 + 0.36 * r[3]) })
    }
  })
  for (let i = 0; i < 6; i++) {
    const r = fate(key, 20 + i)
    const n = unit([r[0] * 2 - 1 + 1e-4, r[1] * 2 - 1, r[2] * 2 - 1])
    // A break takes a corner off, never the middle.
    planes.push({ n, h: hull(planes, n, 0) * (0.66 + 0.4 * r[3]) })
  }
  return { planes, worn: 1 - 1 / (1 + travel * (0.4 + 1.2 * b[1])) }
}
export function hull(planes: Block['planes'], d: P, worn: number) {
  let sharp = 0,
    round = 0
  for (const { n, h } of planes) {
    const q = Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / h
    const q2 = q * q,
      q4 = q2 * q2,
      q8 = q4 * q4
    round += q2
    sharp += q8 * q8
  }
  const s = Math.sqrt(Math.sqrt(Math.sqrt(Math.sqrt(sharp))))
  return 1 / (s + (Math.sqrt(round) - s) * worn)
}

/** For the vertex shader. `rockHull` also returns the exact normal. */
export const blockGlsl = String.raw`
vec4 rockFate(uint a,uint b){
  uint h=a*0x9E3779B1u^(b+0x7F4A7C15u)*0x85EBCA77u;
  h^=h>>15;h*=0x2C1B3C6Du;h^=h>>12;h*=0x297A2D39u;h^=h>>15;
  uint k=h*0x9E3779B1u;k^=k>>14;
  return vec4(h&0xFFFFu,h>>16,k&0xFFFFu,k>>16)/65535.;
}
vec4 cuts[12];
vec4 rockHull(vec3 d,int count,float worn){
  float sharp=0.,round_=0.;vec3 a=vec3(0.),b=vec3(0.);
  for(int i=0;i<count;i++){
    float q=max(0.,dot(cuts[i].xyz,d))/cuts[i].w,q2=q*q,q4=q2*q2,q8=q4*q4;
    round_+=q2;sharp+=q8*q8;
    b+=cuts[i].xyz*(q/cuts[i].w);a+=cuts[i].xyz*(q8*q4*q2*q/cuts[i].w);
  }
  float s=sqrt(sqrt(sqrt(sqrt(sharp)))),t=sqrt(round_);
  // Gradient of each root, so a flat face has one normal up to its edge.
  vec3 n=mix(a*s/max(1e-20,sharp),b/max(1e-9,t),worn);
  return vec4(normalize(n),1./mix(s,t,worn));
}
float rockCut(uint key,float bedded,float travel){
  vec4 a=rockFate(key,1u),b=rockFate(key,2u);
  vec3 half_=vec3(.98-.62*bedded*(.55+.45*a.x)-.2*a.w,.74+.42*a.y,.98-.34*a.z);
  float lean=.5*(b.x-.5);
  for(int i=0;i<3;i++)for(int j=0;j<2;j++){
    float side=j==0?1.:-1.;
    vec4 r=rockFate(key,uint(8+i*2+1-j));
    vec3 n=i==0?vec3(0.,1.,0.):i==1?vec3(1.,0.,0.):vec3(lean,0.,1.);
    cuts[i*2+j]=vec4(normalize(side*n+(i>0?.34:.16)*(r.xyz-.5)),half_[i]*(.8+.36*r.w));
  }
  for(int i=0;i<6;i++){
    vec4 r=rockFate(key,uint(20+i));
    vec3 n=normalize(r.xyz*2.-1.+vec3(1e-4,0.,0.));
    cuts[6+i]=vec4(n,rockHull(n,6+i,0.).w*(.66+.4*r.w));
  }
  return 1.-1./(1.+travel*(.4+1.2*b.y));
}
`
export type Source = { vertexSource: string; fragmentSource: string }
/** Gives the shared stone shader its own block for every stone. */
export const blocks = spliced(({ vertexSource, fragmentSource }) => {
  const from = vertexSource.indexOf('vec3 box=q*q;'),
    last = 'norm.xz=turn*norm.xz;',
    to = vertexSource.indexOf(last)
  if (from < 0 || to < from) throw Error('Stone shader changed')
  const body = `vec3 way=normalize(q);
    uint own=floatBitsToUint(seed)^floatBitsToUint(origin.x)*0x9E3779B1u;
    // Stones of one hillside come from the same beds, so they share a habit.
    float beds=.5+.32*sin(origin.x*.0031+1.7)+.18*sin(origin.z*.0047+origin.x*.0019);
    float worn=rockCut(own,clamp(beds,0.,1.),kind< -2.5?.03:.12+.9*fract(seed*61.7)*fract(seed*61.7));
    vec4 face=rockHull(way,12,worn);
    vec3 stone=way*face.w*.92;
    if(kind< -2.5)stone.xz*=1.35;
    float grain_=.5*sin(dot(way,vec3(5.1,7.3,4.2))+seed*40.)+.5*sin(dot(way,vec3(-8.7,5.9,9.4))+seed*71.);
    stone*=1.+.022*grain_;
    stone.xz=turn*stone.xz;
    vec3 norm=face.xyz;
    `
  const at = vertexSource.indexOf('void main(){')
  return {
    vertexSource: vertexSource.slice(0, at) + blockGlsl + vertexSource.slice(at, from) + body + vertexSource.slice(to),
    fragmentSource: fragmentSource.replace('facet*sign(dot(facet,radial)),.24)', 'facet*sign(dot(facet,radial)),.4)'),
  }
})
