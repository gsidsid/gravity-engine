import { curveWGSL } from '../land/curve.ts'
import { terrainHeight } from '../land/surface.wgsl.ts'
import { rimWidth } from '../land/morph.ts'
import { airflow } from '../particles/airflow.wgsl.ts'
import { seabedSource } from './bathymetry.ts'
import { openWater } from './coast.ts'
import { heightRange, patches, slopeRange } from './cascades.ts'
import { lakeCount, lakeEdge } from './lake.ts'
import { sheet, patchLift } from './sheet.ts'
import { span } from './wash.ts'
import { swellCount } from './waves.ts'

export const shoreSounding = /* wgsl */ `
uniform seaLevel: f32;
uniform shallowShelf: f32;
uniform contactBand: vec4f; // survey origin, full/visible width or zero, contact weight
${seabedSource}
${terrainHeight}

// Use the drawn ground rather than the coarser survey at the shoreline.
fn shoreDepth(at: vec2f) -> f32 {
  let p = at+uniforms.shoreOrigin;
  let box = uniforms.shelfBox;
  if (box.w==0.) { return 100.; }
  let level = uniforms.seaLevel;
  var base = select(100.,level,level>0.);
  let within = edgeDistance(p,box)>0.;
  let near = uniforms.shallowsBox;
  let rim = edgeDistance(p,near);
  let close = near.w>0. && rim>0.;
  // Without the 30 m cutoff or a contact blend a drawn tile always
  // wins. Defer the inverse shelf map until an actual gap in the tiles.
  if (!within || (!close && uniforms.shallowShelf>0.)) {
    let tile = drawnHeight(p,-1e30);
    if (tile> -1e30) { return level-tile; }
    if (within) { base = depthHere(shelf,p,box); }
    return level-(level-base);
  }
  var share = 0.;
  var detail = 0.;
  if (close) { detail = depthHere(shallows,p,near); }
  // A survey can arrive before its supporting tiles. Use the ground
  // mesh's feather only when both origins agree.
  let band = uniforms.contactBand;
  if (close && band.z>0. && all(near.xy==band.xy)) {
    share = band.w*smoothstep(0.,${rimWidth},.5-(.5-rim)*band.z);
    base = detail;
  } else {
    base = depthHere(shelf,p,box);
    if (close) { base = mix(base,detail,smoothstep(0.,.09,rim)); }
    if (base>30. || (close && rim>.045)) { return base; }
  }
  if (share>=1.) { return base; }
  return mix(level-drawnHeight(p,level-base),base,share);
}
`

// One wave field drives mesh displacement, contact with the shore and
// per-pixel normals. Keep the solver's phase even for a moving chart.
export const water = /* wgsl */ `
uniform swells: array<vec4f,${swellCount}>;
uniform seaState: vec4f;    // seconds, frame, wind m/s, ship left a mark
uniform washOrigin: vec3f;  // chart origin and reciprocal width
uniform stir: vec4f;        // centre, radius and strength of the exhaust
uniform airflow: vec2f;
uniform impact: vec4f;
uniform contactPoint: vec2f;
uniform roller: f32;        // swell from far storms in metres
uniform surf: vec4f;        // period, height, gravity, foam lifetime
uniform patchAt: array<vec4f,3>;
uniform lake: array<vec4f,${lakeCount}>;
uniform ice: vec4f;         // coverage, growth per metre, thickness in metres

var washMap: texture_2d<f32>;
var washMapSampler: sampler;
var long_: texture_2d<f32>;
var long_Sampler: sampler;
var middle_: texture_2d<f32>;
var middle_Sampler: sampler;
var fine_: texture_2d<f32>;
var fine_Sampler: sampler;
var coast: texture_2d<f32>;

varying location: vec3f;
varying worldPoint: vec3f;
varying blow: vec4f;

${shoreSounding}

fn iced(chart: vec2f) -> f32 { return saturate(uniforms.ice.x+dot(chart,uniforms.ice.yz)); }

fn hash(p: vec2f) -> f32 {
  var a = fract(p.xyx*.1031);
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
fn value(p: vec2f) -> f32 {
  let i = floor(p);
  let u = fract(p);
  let f = u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2f(1.,0.)),f.x),mix(hash(i+vec2f(0.,1.)),hash(i+1.),f.x),f.y);
}
fn front(p: vec2f, age: f32) -> f32 {
  let d = p-uniforms.contactPoint-uniforms.airflow*(.054*age);
  let bend = sin(dot(d,vec2f(.21,.37))+.13*age)+.48*sin(dot(d,vec2f(.57,-.28))-.39*age);
  return length(d)-3.1-6.7*age+bend*(.43+.137*age);
}
fn wake(p: vec2f, age: f32) -> f32 {
  return exp(-abs(front(p,age))*.35)*smoothstep(0.,.21,age)*exp(-age*.39);
}

// Turned and shifted copies on a triangular lattice. Keep the direction
// of the footprint at grazing angles and use one trilinear lookup elsewhere.
fn copyOf(waves: texture_2d<f32>, tap: sampler, d: vec2f, cell: vec2f,
          dx: vec2f, dy: vec2f, footprint: vec2f) -> vec4f {
  let wrap = cell.xyx-4093.*floor(cell.xyx/4093.);
  var h = fract(wrap*vec3f(.1031,.1939,.1271));
  h += dot(h,h.yzx+27.87);
  let r = fract((h.xxy+h.yxx)*h.zyx);
  let t = normalize(vec2f(1.,(r.z-.5)*.7));
  let turn = mat2x2f(t.x,t.y,-t.y,t.x);
  let uv = turn*vec2f(d.x+.5*d.y,.8660254*d.y)+r.xy;
  var s = vec4f(0.);
  if (footprint.y<1.) { s = textureSampleLevel(waves,tap,uv,footprint.x); }
  if (footprint.y>0.) { s = mix(s,textureSampleGrad(waves,tap,uv,turn*dx,turn*dy),footprint.y); }
  let slope = s.rgb-.5019607843;
  return vec4f(slope.xy*turn,slope.z,s.a);
}

// East and south slopes, height in metres, foam.
fn patchwork(waves: texture_2d<f32>, tap: sampler, i: i32, metres: f32,
             p: vec2f, px: vec2f, py: vec2f, footprint: vec2f) -> vec4f {
  let uv = p/metres;
  let dx = px*(.55/metres);
  let dy = py*(.55/metres);
  let at = uniforms.patchAt[i];
  let skew = vec2f(uv.x-.577350269*uv.y,1.154700538*uv.y)+at.xy;
  let f = fract(skew);
  let cell = floor(skew)+at.zw;
  let top = step(1.,f.x+f.y);
  let weights = vec3f(abs(1.-f.x-f.y),mix(f,1.-f.yx,top));
  let w = weights*weights;
  let a = copyOf(waves,tap,f-top,cell+top,dx,dy,footprint);
  let b = copyOf(waves,tap,f-vec2f(1.,0.),cell+vec2f(1.,0.),dx,dy,footprint);
  let c = copyOf(waves,tap,f-vec2f(0.,1.),cell+vec2f(0.,1.),dx,dy,footprint);
  let sum = (w.x*a.rgb+w.y*b.rgb+w.z*c.rgb)*inverseSqrt(dot(w,w));
  let foam = (w.x*a.a+w.y*b.a+w.z*c.a)/(w.x+w.y+w.z);
  return vec4f(sum.rg*${(slopeRange * 255) / 127},sum.b*metres*${(heightRange * 255) / 127},foam);
}

// A swell travels in groups. Far from the ship, long trains give way
// to the wind sea so the finite set never shows its pattern.
fn groups(p: vec2f) -> vec2f {
  let q = (p+uniforms.shoreOrigin)*.0037;
  return 6.2831853*vec2f(value(q)+.5*value(q*2.3+7.),value(q+31.)+.5*value(q*2.3+53.));
}
fn crestPhase(w: vec4f, p: vec2f) -> f32 { return dot(w.xy,p)+w.w; }
fn grouped(g: vec2f, i: i32, far: f32) -> f32 {
  let a = f32(i)*2.4;
  return (1.-.72*far)*(1.+.85*far*sin(1.6*(g.x*cos(a)+g.y*sin(a))+a));
}

// The exhaust map has one-metre cells. Fray the outlines by more than
// that so the marks do not stay circular as the foam decays.
fn marks(p: vec2f) -> vec2f {
  let far = length(p);
  if (uniforms.seaState.w<=0. || far>${(span * .45).toFixed(1)}) { return vec2f(0.); }
  let c = p+uniforms.shoreOrigin;
  let q = c*.21+uniforms.seaState.x*vec2f(.05,-.04);
  let bend = 5.*(vec2f(value(q),value(q+31.))-.5)+2.6*(vec2f(value(c*.83),value(c*.83+17.))-.5);
  let origin = uniforms.washOrigin;
  let uv = (origin.xy+p+bend*smoothstep(0.,6.,far))*origin.z+.5;
  return pow(textureSampleLevel(washMap,washMapSampler,uv,0.).rg,vec2f(1.,.6))
    *(1.-smoothstep(${(span * .38).toFixed(1)},${(span * .45).toFixed(1)},far));
}

// Rings spread out at the speed of real waves of their length.
fn jetRings(p: vec2f) -> vec3f {
  let stir = uniforms.stir;
  let d = p-stir.xy;
  let r = length(d);
  if (stir.w<.01 || r>14.*stir.z+30.) { return vec3f(0.); }
  let c = p+uniforms.shoreOrigin;
  let bend = 2.4*(value(c*.17)-.5)+1.1*(value(c*.47+9.)-.5);
  let radius = r+bend;
  let t = uniforms.seaState.x;
  let near = smoothstep(.5*stir.z,1.6*stir.z,radius)*stir.w;
  var sum = vec3f(0.);
  for (var i=0; i<3; i++) {
    let k = vec3f(.95,1.73,3.1)[i];
    let edge = value(c*(.13+.09*f32(i))+f32(i)*19.-d/max(r,.1)*t*.35);
    let a = near*exp(-max(0.,radius-stir.z)*(.016+.013*k))*smoothstep(.12,.55,edge)*.42/k;
    let angle = sqrt(uniforms.surf.z*k)*t;
    let w = k*radius-(angle-6.2831853*floor(angle/6.2831853))+2.2*f32(i);
    sum += a*vec3f(sin(w),k*cos(w)*d/max(r,.1));
  }
  return sum;
}

fn inLake(chart: vec2f, i: i32) -> f32 {
  let lake = uniforms.lake[i];
  if (lake.w==0.) { return 0.; }
  return 1.-smoothstep(lake.z-${lakeEdge.toFixed(1)},lake.z,distance(chart,lake.xy));
}
// Suppress ocean swell inside a crater but keep the exact contact surface.
fn swayed(p: vec2f, lakeShare: f32) -> f32 {
  return 1.-.94*lakeShare*smoothstep(14.,70.,length(p));
}
struct Shore { seconds: f32, toward: vec2f, fetch: f32, tall: f32 }
fn bilinear(corners: vec4f, f: vec2f) -> f32 {
  return mix(mix(corners.x,corners.y,f.x),mix(corners.z,corners.w,f.x),f.y);
}
fn shoreAt(at: vec2f, sway: f32) -> Shore {
  let p = at+uniforms.shoreOrigin;
  let box = uniforms.shelfBox;
  let surf = uniforms.surf;
  if (box.w==0.) { return Shore(1e4,vec2f(0.),1e6,surf.y); }
  let rim = edgeDistance(p,box);
  if (rim<=0.) { return Shore(1e4,vec2f(0.),${openWater}.,0.); }
  let g = bedGrid(shelf,p,box);
  let i = vec2i(floor(g));
  let f = fract(g);
  // Each corner packs metres of fetch and fractional exposure in one float.
  // Split them before interpolation, and read each corner just once.
  let nw = textureLoad(coast,i,0);
  let ne = textureLoad(coast,i+vec2i(1,0),0);
  let sw = textureLoad(coast,i+vec2i(0,1),0);
  let se = textureLoad(coast,i+vec2i(1),0);
  let corners = vec4f(nw.w,ne.w,sw.w,se.w);
  let c = mix(mix(nw.xyz,ne.xyz,f.x),mix(sw.xyz,se.xyz,f.x),f.y);
  let reach = bilinear(floor(corners),f);
  let exposed = bilinear(fract(corners),f);
  // Release the coast and its measured breakers together while keeping
  // the travel time until the last crest has no amplitude.
  let measured = smoothstep(0.,.04,rim);
  let tall = sway*length(vec2f(surf.y*min(1.,.18+sqrt(reach/9000.)),uniforms.roller*exposed));
  return Shore(c.x,c.yz*measured,mix(${openWater}.,reach,measured),tall*measured);
}

// Length of the longest wave the wind has raised over this fetch (JONSWAP).
fn grown(fetch: f32) -> f32 {
  let wind = max(1.,uniforms.seaState.z);
  let g = uniforms.surf.z;
  let w = max(22.*pow(g*g/(wind*max(8.,fetch)),.333333),.87*g/wind);
  return 6.2831853*g/(w*w);
}

// Height, change per second of travel, foam and the sheet running up the sand.
fn breaker(at: vec2f, s: Shore, depth: f32) -> vec4f {
  let p = at+uniforms.shoreOrigin;
  let surf = uniforms.surf;
  let beat = (uniforms.seaState.x+s.seconds)/surf.x+.9*value(p*.013)+.35*value(p*.041);
  let n = floor(beat);
  let a = beat-n-.5;
  let strength = .42+.62*value(p*.019+n*vec2f(17.3,9.1));
  let most = max(surf.y,s.tall);
  let tall = s.tall*strength;
  let risen = tall*clamp(pow(2.*most/max(.02,depth),.25),1.,1.5);
  let high = min(risen,.78*max(0.,depth));
  let broken = smoothstep(.62,.95,(risen*1.28+.3*tall*(value(p*.11+n*5.3)-.5))/max(.02,depth));
  let zone = 1.-smoothstep(5.,14.,depth/max(.05,most));
  let ahead = mix(10.,46.,smoothstep(.2,.8,tall/max(.02,depth)));
  let behind = mix(9.,6.,broken);
  let ends = smoothstep(.5,.3,abs(a));
  let rate = select(-behind,ahead,a<0.);
  let w = exp(a*rate)*ends;
  let slope = rate*w/surf.x;
  // A small wave only wets the shore. The front of a tall one turns
  // white and leaves a thinning lace behind.
  var foam = broken*exp(a*select(-surf.x/surf.w,mix(70.,24.,broken),a<0.))*strength;
  foam += .75*broken*exp(a*select(-13.,24.,a<0.))*ends*smoothstep(.2,.6,tall);
  foam *= smoothstep(.06,.34,tall);
  let x = saturate(a*2.);
  let sheet = tall*1.5*4.*x*(1.-x)*sqrt(1.-x)*exp(-max(0.,depth)/max(.02,tall*.7));
  return vec4f(high*w*zone,high*slope*zone,foam*zone,sheet);
}
`

// Bound the diagonal neighbour of any ring vertex. Culling is safe only
// beyond the envelope of the entire triangle, including displaced crests.
const ratio = Math.exp(Math.log1p(sheet.reach / sheet.inner) / sheet.rings)
const neighbour = Math.ceil(1000 * (ratio - 1 + ratio * 2 * Math.sin(Math.PI / sheet.segments))) / 1000

export const oceanMesh = water + airflow + curveWGSL + /* wgsl */ `
attribute position: vec3f;
uniform worldViewProjection: mat4x4f;
uniform world: mat4x4f;

// The solver's support is at most 15 m and the sixteen amplitudes sum to
// at most twice surf.y. Allow another metre and keep contact when latched.
fn clearOfHull() -> f32 {
  let reach = 16.+2.*uniforms.surf.y;
  return select(smoothstep(reach,reach+40.,uniforms.impact.w),0.,uniforms.impact.y>0.);
}

fn outOfView(p: vec2f, r: f32, centre: vec4f) -> bool {
  let side = (r+${sheet.inner}.)*${neighbour};
  let inner = max(0.,r-side);
  let gap = inner*.031+.22;
  let surf = uniforms.surf;
  // The curl has factor .59*k, with k*gap < 3.14, and ends at 86 m.
  let width = side+select(0.,4.*surf.y/gap,inner<86.);
  var lift = 1.+6.*surf.y+4.*abs(uniforms.roller)+abs(uniforms.stir.w)+abs(uniforms.impact.y);
  if (gap<30.) { lift += ${patchLift}.*select(clearOfHull(),1.,r+side>14.); }
  let world = uniforms.world;
  let span = abs((world*vec4f(p.x,0.,p.y,1.)).xz)+(abs(world[0].xz)+abs(world[2].xz))*width+abs(world[1].xz)*lift;
  lift += fall(span);
  let clip = uniforms.worldViewProjection;
  let pad = (abs(clip[0])+abs(clip[2]))*width+abs(clip[1])*lift;
  return any(abs(centre.xy)>vec2f(centre.w+pad.w)+pad.xy);
}

fn displace(p: vec2f, r: f32) -> vec3f {
  let t = uniforms.seaState.x;
  let gap = r*.031+.22;
  let chart = p+uniforms.shoreOrigin;
  var mineral = 0.;
  for (var i=0; i<${lakeCount}; i++) { mineral = max(mineral,inLake(chart,i)); }
  let far = smoothstep(60.,420.,r);
  let sway = swayed(p,mineral);
  let g = groups(p);
  var y = 0.;
  var curl = vec2f(0.);
  for (var i=0; i<${swellCount}; i++) {
    let w = uniforms.swells[i];
    let fade = 1.-smoothstep(1.7,3.14,length(w.xy)*gap);
    if (fade>0. && w.z!=0.) {
      let amplitude = w.z*(sway*grouped(g,i,far));
      let angle = crestPhase(w,p);
      y += fade*amplitude*sin(angle);
      curl += w.xy*amplitude*fade*cos(angle);
    }
  }
  let away = smoothstep(14.,70.,r);
  let longAway = away+(1.-away)*clearOfHull();
  let s = shoreAt(p,sway);
  let depth = shoreDepth(p);
  let longest = grown(s.fetch*(1.-.97*iced(chart)));
  let e = vec2f(gap,0.);
  if (longAway>0. && gap<30. && longest>8.) {
    let wave = patchwork(long_,long_Sampler,0,${patches[0].metres}.,p,e,e.yx,vec2f(0.,1.));
    y += longAway*wave.z*smoothstep(8.,60.,longest)*(1.-smoothstep(9.,30.,gap));
  }
  if (away>0. && gap<2.6 && longest>1.) {
    let wave = patchwork(middle_,middle_Sampler,1,${patches[1].metres},p,e,e.yx,vec2f(0.,1.));
    y += away*wave.z*smoothstep(1.,7.,longest)*1.4*(1.-smoothstep(.8,2.6,gap));
  }
  let chop = smoothstep(4.,12.,r)*(1.-smoothstep(25.,86.,r));
  let plane = p+chop*.59*curl;
  let surf = uniforms.surf;
  if (depth<14.*max(surf.y,s.tall)+1.) {
    y *= smoothstep(-.1,1.2,depth/max(.1,surf.y));
    let b = breaker(plane,s,depth);
    y += b.x*(1.-smoothstep(2.,9.,gap))+b.w;
  }
  let wash = min(1.,1.5*marks(plane).x);
  if (wash>0.) {
    let boil = plane+uniforms.shoreOrigin;
    y += .34*wash*(value(boil*.9+t*vec2f(1.7,-1.2))+.5*value(boil*1.9-t*vec2f(1.9,2.3))-.75)*smoothstep(0.,4.,r);
  }
  if (uniforms.stir.w>=.01 && gap<2.4) { y += jetRings(plane).x*(1.-smoothstep(.8,2.4,gap)); }
  let hit = uniforms.impact;
  if (hit.y>0.) { y += hit.y*.55*wake(plane,hit.x)*cos(front(plane,hit.x)*1.38)*smoothstep(0.,3.,r); }
  return vec3f(plane.x,y,plane.y);
}

// Sea and shore sink together with the planet.
fn bentPoint(at: vec3f) -> vec3f {
  return at-vec3f(0.,fall((uniforms.world*vec4f(at,1.)).xz),0.);
}
`

export const vertexSource = oceanMesh + /* wgsl */ `
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let plane = input.position.xz;
  let r = length(plane);
  let centre = uniforms.worldViewProjection*vec4f(plane.x,0.,plane.y,1.);
  if (outOfView(plane,r,centre)) {
    vertexOutputs.position = centre;
  } else {
    let at = displace(plane,r);
    let sunk = vec4f(bentPoint(at),1.);
    let world = (uniforms.world*sunk).xyz;
    // Ship-induced motion only. The water shades gusts per pixel.
    let above = world+vec3f(0.,.5,0.);
    let gust = airAt(above)-uniforms.airWind.xyz-airGust(above);
    vertexOutputs.blow = vec4f(gust,length(gust));
    vertexOutputs.location = at;
    vertexOutputs.worldPoint = world;
    vertexOutputs.position = uniforms.worldViewProjection*sunk;
  }
}
`

// Keep the solver's phase for both displaced height and reflected slope.
// The previous crest is 1.8 seconds behind and still carries foam.
export const swell = water + /* wgsl */ `
struct Swell { height: f32, slope: vec2f, crowd: f32, before: f32 }
fn swell(p: vec2f, sway: f32) -> Swell {
  let far = smoothstep(60.,420.,length(p));
  let g = groups(p);
  var result: Swell;
  for (var i=0; i<${swellCount}; i++) {
    let w = uniforms.swells[i];
    if (w.z==0.) { continue; }
    let angle = crestPhase(w,p);
    let footprint = fwidth(angle);
    let fade = exp(-.35*footprint*footprint);
    if (fade>0.) {
      let k = length(w.xy);
      let amplitude = w.z*(sway*grouped(g,i,far));
      let y = amplitude*sin(angle)*fade;
      result.height += y;
      result.slope += amplitude*cos(angle)*w.xy*fade;
      result.crowd += y*k;
      result.before += amplitude*k*fade*sin(angle+1.8*sqrt(uniforms.surf.z*k));
    }
  }
  return result;
}
`
