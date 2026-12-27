import { clamp, lattice, random, smooth } from './field.ts'
import { maskExtent, maskSize } from './groundcover.ts'
import { fading, grain } from '../view/detail.ts'
import { forms } from '../view/forms.ts'

// One square of forest litter, measured in metres. Raking light needs the
// shoulders of a stone, the rolled margin of a leaf and the ridge of a
// twig to agree with their albedo. Bake both maps from the same relief.
export const bedSize = 512
export const bedSpan = 3.14
export const depthMetres = 0.069
export function woodlandSoil(seed: number) {
  const n = bedSize,
    mask = n - 1
  const surface = new Uint8Array(n * n * 4)
  const slope = new Uint8Array(n * n * 4)
  const rnd = random(seed ^ 0x5c0c11),
    noise = lattice(seed ^ 0x12d57)
  const pixel = (x: number, z: number) => ((x & mask) + (z & mask) * n) * 4
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = pixel(i, j)
      const x = i / n,
        z = j / n
      const rise = noise(x * 8, z * 8, 8)
      const soil = noise(x * 32 + rise, z * 32, 32)
      const humus = noise(x * 128, z * 128, 128)
      const sand = rnd()
      const lichen = smooth((0.32 * soil + 0.56 * rise + 0.12 * humus - 0.354) * 3.69)
      const value = 0.43 + 0.32 * soil + 0.41 * humus + 0.4 * sand
      surface[k] = value * (61 - 20 * lichen)
      surface[k + 1] = value * (44 + 29 * lichen)
      surface[k + 2] = value * (30 + 3 * lichen)
      surface[k + 3] = 32 + 43 * rise + 29 * soil + 31 * humus + 19 * sand + lichen * (14 + 45 * humus)
    }

  // Lay down windfall, broken needles, red-brown curled leaves and angular
  // flakes. Wrapping individual stamps, including their ridges, hides seams.
  for (let i = 0; i < 4100; i++) {
    const wood = i < 47,
      needle = i >= 47 && i < 2080,
      stone = i >= 3200
    const x = n * rnd(),
      z = n * rnd(),
      angle = rnd() * Math.PI
    const length = wood
      ? 12 + 22 * rnd()
      : needle
        ? 2 + 5 * rnd()
        : stone
          ? 0.7 + 2.56 * rnd()
          : 2.6 + 6.4 * rnd()
    const radius = wood
      ? 1.4 + 1.8 * rnd()
      : needle
        ? 0.47 + 0.39 * rnd()
        : length * (0.17 + rnd() * 0.41)
    const cx = Math.cos(angle),
      sz = Math.sin(angle)
    const arc = (rnd() - 0.5) * radius * (wood ? 1.46 : 1.1)
    const dx = Math.abs(cx) * length + Math.abs(sz) * (radius + Math.abs(arc)) + 1
    const dz = Math.abs(sz) * length + Math.abs(cx) * (radius + Math.abs(arc)) + 1
    const pigment = rnd()
    const grey = 45 + 64 * rnd()
    const red = wood ? 66 + 33 * rnd() : stone ? grey : 96 + 58 * pigment
    const green = wood ? 49 + 29 * rnd() : stone ? grey * 0.981 : 46 + 41 * pigment + 16 * rnd()
    const blue = wood ? 31 + 18 * rnd() : stone ? grey * 0.91 : 17 + 22 * pigment
    for (let b = Math.floor(z - dz); b <= z + dz; b++)
      for (let a = Math.floor(x - dx); a <= x + dx; a++) {
        const t = ((a - x) * cx + (b - z) * sz) / length
        if (Math.abs(t) >= 1) continue
        const half = wood
          ? radius * (1 - 0.27 * t)
          : needle
            ? radius
            : radius * Math.sqrt(1 - t * t) * (0.89 - 0.15 * t)
        const side = ((b - z) * cx - (a - x) * sz - arc * t * t) / half
        if (Math.abs(side) > 1) continue
        const k = pixel(a, b),
          axis = 1 - Math.abs(side)
        const blend = clamp(axis * half * 1.32 + 0.087)
        const rib =
          stone || wood
            ? Math.sqrt(1 - side * side)
            : Math.abs(side) * 0.69 + Math.max(0, 1 - 6 * Math.abs(side))
        const bump = wood
          ? 62 * axis
          : needle
            ? 16 * axis
            : stone
              ? 59 * (1 - t * t) * rib
              : 14 + 19 * rib
        const a0 = 1 - blend
        const light = (0.75 + 0.29 * rnd() + 0.29 * rib - 0.11 * side) * blend
        surface[k] = a0 * surface[k] + light * red
        surface[k + 1] = a0 * surface[k + 1] + light * green
        surface[k + 2] = a0 * surface[k + 2] + light * blue
        surface[k + 3] = Math.min(247, surface[k + 3] + bump * blend)
      }
  }
  const scale = (depthMetres * n) / (510 * bedSpan)
  const height = (x: number, z: number) => surface[pixel(x, z) + 3]
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = pixel(i, j)
      const a = height(i - 1, j),
        b = height(i + 1, j),
        c = height(i, j - 1),
        d = height(i, j + 1)
      const tx = scale * (a - b),
        tz = scale * (c - d)
      const s = 127 / Math.sqrt(1 + tx * tx + tz * tz)
      slope[k] = 128 + tx * s
      slope[k + 1] = 128 + tz * s
      const cavity = clamp(0.84 + (surface[k + 3] - 0.25 * (a + b + c + d)) * 0.012)
      slope[k + 2] = 255 * cavity
      slope[k + 3] = 255 * clamp(0.52 + (0.48 * surface[k]) / 151 - (0.34 * surface[k + 3]) / 244)
    }
  return { surface, slope }
}

// The ray origin is the top of a shallow optical layer. Intersect the
// measured relief of the litter, then test the direct path to the sun.
// Nothing in this material displaces the survey or writes invented depth.
export const floorDetail = `
// Both the normal terrain and its lighting pass use the same optical
// footprint. The survey preview may precede the first lens binding.
float floorVisible(float metres,float distanceM){
  if(detailGrain>0.)return stays(metres,distanceM);
  return smoothstep(${forms.leaves.forms[0].until.toFixed(1)},${fading.from.toFixed(1)},metres/max(.000001,distanceM*${grain().toFixed(9)}));
}
float leafVisible(float distanceM){return floorVisible(.085,distanceM);}
vec2 rootShade(sampler2D field,vec4 frame,vec2 xz,float distanceM,float broad){
  vec2 mean_=vec2(.71,.84)*broad;
  if(frame.w<=0.||frame.z<=0.)return mean_;
  vec2 uv=(xz-frame.xy)/frame.z;
  float mix_=frame.w*(1.-smoothstep(.35,.48,length(uv)));
  mix_*=floorVisible(${(forms.foot.forms[0].until * maskExtent / maskSize).toFixed(8)},distanceM);
  if(mix_<=0.)return mean_;
#ifdef WEBGL2
  float lod=log2(max(1.,distanceM*detailGrain*${(maskSize / maskExtent).toFixed(1)}));
  vec2 contact=textureLod(field,uv+.5,lod).rg;
#else
  vec2 contact=texture2D(field,uv+.5).rg;
#endif
  return mix(mean_,contact,mix_);
}
`
export const traceDuff = floorDetail + `
#ifdef FOREST_FLOOR
uniform sampler2D litter,loam;
vec4 readBed(sampler2D field,vec2 uv,vec2 dx,vec2 dy){
#ifdef WEBGL2
  return textureGrad(field,uv,dx,dy);
#else
  return texture2D(field,uv);
#endif
}
// At the chase lens most single needles cover less than a pixel. Resolve
// shallow grassy mounds and exposed damp channels instead. Two independently
// warped beds overlap in soil space. The view and sun rays use the same
// height field, never the high-frequency domain warp as a texture footprint.
float hummocks(vec2 xz,vec3 eye,vec3 slope,float distanceM,float live,
                inout vec3 gradient,inout vec3 light){
  float weight=live*(1.-floorVisible(.068,distanceM))*floorVisible(.92,distanceM);
  vec2 dx=dFdx(xz),dy=dFdy(xz);
  if(weight<.002)return 1.;
  mat2 first=mat2(.932,.362,-.362,.932);
  mat2 second=mat2(.412,-.911,.911,.412);
  vec2 bend=sin(xz.yx*vec2(.216,.314)+xz*vec2(.191,.074))*.583+
            sin(xz*vec2(.694,.423)-xz.yx*.341)*.21;
  // Keep the sunken swales elongated in one field and use the other for
  // individual clods. Physical dimensions are in metres, independent of FOV.
  vec2 meter=vec2(.0627,.0879);
  vec2 point=first*(xz+bend)*meter;
  vec2 along=first*dx*meter,across=first*dy*meter;
  vec2 ray=first*eye.xz*meter*(.256/max(.264,dot(slope,eye)));
  float top=readBed(litter,point,along,across).a;
  point+=ray*(top-.48);
  vec4 bed=readBed(litter,point,along,across);
  vec4 s=readBed(loam,point,along,across);
  vec2 side=second*(xz-.83*bend)*.1217;
  vec2 u=second*dx*.1217,v=second*dy*.1217;
  vec4 growth=readBed(litter,side,u,v);
  vec4 matting=readBed(loam,side,u,v);
  vec2 delta=first*sun.xz*meter*(.062/max(.237,dot(slope,sun)));
  float obstacle=readBed(litter,point+delta,along,across).a;
  float occlusion=smoothstep(.069,.314,obstacle-bed.a);
  float turf=.57*bed.a+.43*growth.a;
  vec2 raking=(s.rg*2.-1.)*first;
  vec2 grass=(matting.rg*2.-1.)*second;
  gradient.xz+=weight*(raking*1.34+grass*1.07);
  float roots=smoothstep(.24,.714,turf-.46*(bed.r-bed.g));
  float cavities=.53*s.b+.47*matting.b;
  light.x*=1.-weight*.48*occlusion;
  light.y*=1.-weight*.51*max(0.,.83-cavities);
  float tone=clamp(1.+1.19*(turf-.448)+.37*(growth.g-growth.r)+.201*(roots-.5),.53,1.52);
  return mix(1.,tone,weight);
}
void forestLight(vec2 xz,vec3 eye,vec3 slope,float distanceM,float woods,float frost,
                 vec2 bend,inout vec3 base,inout vec3 gradient,inout vec3 shade){
  mat2 axis=mat2(.819152,.573576,-.573576,.819152);
  vec2 point=axis*xz/${bedSpan.toFixed(5)}+bend;
  vec2 dx=dFdx(point),dy=dFdy(point);
  float nearby=floorVisible(.135,distanceM);
  float weight=woods*(1.-frost)*floorVisible(.36,distanceM);
  if(weight<.001)return;
  vec2 uv=point;
  const float thickness=${(depthMetres / bedSpan).toFixed(7)};
  if(nearby>.0){
    vec2 ray=axis*eye.xz*thickness*nearby/max(.245,dot(slope,eye));
    vec2 start=point+.5*ray;
    float hit=0.,prev=1.;
    for(int i=1;i<=9;i++){
      float t=float(i)/9.;
      float gap=1.-t-readBed(litter,start-t*ray,dx,dy).a;
      if(gap<=.0){
        hit=t-gap/min(-.0001,gap-prev)/9.;
        break;
      }
      prev=gap;
    }
    uv=start-hit*ray;
  }
  vec4 grain=readBed(litter,uv,dx,dy);
  vec4 micro=readBed(loam,uv,dx,dy);
  float shadow=.0;
  if(nearby>.0&&dot(sun,slope)>.0){
    vec2 path=axis*sun.xz*thickness/max(.167,dot(sun,slope));
    for(int i=1;i<=6;i++){
      float rise=float(i)*.094;
      float height=readBed(litter,uv+rise*path,dx,dy).a;
      shadow=max(shadow,smoothstep(.014,.131,height-grain.a-rise));
    }
  }
  // The same fallen leaves cannot recur every three metres in a
  // clearing. Cross an unrelated scale and heading as individual leaves
  // approach the pixel footprint. Keep the near traced sample coherent.
  float transition=1.-leafVisible(distanceM);
  if(transition>.0){
    mat2 other=mat2(.316,.713,-.713,.316);
    vec2 st=other*point+vec2(.294,.735)+bend.yx*1.23;
    vec4 mixedBed=readBed(litter,st,other*dx,other*dy);
    float blend=.504+.209*sin(st.x+2.08*st.y+3.1*bend.x);
    grain=mix(grain,mixedBed,transition*blend);
  }
  float wet=smoothstep(.08,.82,climateAir.y);
  vec2 tang=(micro.rg*2.-1.)*axis;
  gradient+=vec3(tang.x,0.,tang.y)*weight*(1.99-.734*wet);
  float organic=smoothstep(.005,.145,grain.g-grain.r);
  vec3 tint=grain.rgb*vec3(.989,1.113,.935);
  float value=dot(tint,vec3(.314,.556,.13));
  tint=mix(tint,value*vec3(1.04,1.086,.706),.141+.424*transition);
  tint*=1.-.223*wet*(1.-.41*organic);
  base=mix(base,tint,(.893-.41*transition)*weight);
  shade.x*=1.-.86*shadow*nearby*weight;
  shade.y*=mix(1.,micro.b*.991,weight);
  shade.z=wet*weight*micro.a;
}
#endif
`
