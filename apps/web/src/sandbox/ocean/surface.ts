import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { encodeNormal } from '../light/normal.wgsl.ts'
import { fading } from '../view/detail.ts'
import { patches } from './cascades.ts'
import { column } from './column.wgsl.ts'
import { foam } from './foam.wgsl.ts'
import { ice } from './ice.wgsl.ts'
import { lakeCount } from './lake.ts'
import { swell } from './swell.wgsl.ts'
import { tileSize } from './waves.ts'

export { sheet } from './sheet.ts'
export { vertexSource } from './swell.wgsl.ts'
export const shaderLanguage = ShaderLanguage.WGSL

const share = (i: number) => {
  const { from, to } = patches[i]
  return `resolved(pixel,${from.toFixed(3)},${Math.log2(to / from).toFixed(4)})`
}

// The surface gives the light pipeline its slope, colour and foam. Only
// thin crests emit light, and only opaque interior pixels seed the depth pass.
export const fragmentSource = swell + ice + encodeNormal + /* wgsl */ `
uniform cameraPosition: vec3f;
uniform sun: vec3f;
uniform interiorDepth: f32;
uniform absorbs: vec3f;
uniform scatters: vec3f;
uniform bed: vec3f;
uniform lakeAbsorbs: array<vec3f,${lakeCount}>;
uniform lakeScatters: array<vec3f,${lakeCount}>;
uniform lakeBed: array<vec3f,${lakeCount}>;
uniform gustOrigin: vec2f;
uniform body: vec4f; // slope variances of the three bands, relative index
uniform rain: f32;
uniform detailGrain: f32;
var pattern: texture_2d<f32>;
var patternSampler: sampler;

// A uniform branch still keeps the ice and crater chemistry live while
// hovering over open water. Share the exact chart, rain, optical column,
// bindings and displacement across all three prewarmed programs.
#ifdef OPEN_WATER
const disturbances = false;
#else
const disturbances = true;
#endif
#ifdef ACTIVE_WAKE
const iceAndLakes = false;
#else
const iceAndLakes = disturbances;
#endif

fn surface(n: vec3f, tone: vec3f, rough: f32, metal: f32, sun: f32, ao: f32, kind: f32) {
  fragmentOutputs.fragData1 = encodeNormal(n);
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(tone)),rough);
  fragmentOutputs.fragData3 = vec4f(metal,sun,ao,kind/255.);
}

fn stays(size: f32, away: f32) -> f32 {
  return smoothstep(${fading.to}.,${fading.from}.,size/max(1e-6,away*uniforms.detailGrain));
}

// The mean of a value-noise octave is .5. Filter before applying contrast.
fn grains(at: vec2f, footprint: f32) -> f32 {
  if (footprint>=.6) { return .5; }
  return mix(value(at),.5,smoothstep(.12,.6,footprint));
}

struct WaterSample {
  p: vec2f, chart: vec2f,
  px: vec2f, py: vec2f, pixel: f32,
  still: f32, depth: f32, slant: f32,
}
struct Liquid { takes: vec3f, sends: vec3f, floorTone: vec3f, mineral: f32 }
fn liquidAt(chart: vec2f) -> Liquid {
  var water = Liquid(uniforms.absorbs,uniforms.scatters,uniforms.bed,0.);
  if (!iceAndLakes) { return water; }
  for (var i=0; i<${lakeCount}; i++) {
    let w = inLake(chart,i);
    if (w==0.) { continue; }
    water.takes = mix(water.takes,uniforms.lakeAbsorbs[i],w);
    water.sends = mix(water.sends,uniforms.lakeScatters[i],w);
    water.floorTone = mix(water.floorTone,uniforms.lakeBed[i],w);
    water.mineral = max(water.mineral,w);
  }
  return water;
}

// Gusts darken the water. Films gathered in rows along the wind calm
// it. Both reach the horizon where single waves no longer resolve.
struct Wind { down: vec2f, row: vec2f, moving: vec2f, gust: f32, bent: f32, rough: f32, ruffle: f32 }
fn windAt(p: vec2f, chart: vec2f, pixel: f32, speed: f32) -> Wind {
  let wind = uniforms.seaState.z;
  var down = vec2f(.8,.6);
  if (wind>.2) { down = uniforms.airflow/wind; }
  let moving = p+uniforms.gustOrigin;
  let gust = value(moving*.0017)*.5+value(moving*.0061+3.)*.32+value(moving*.021+9.)*.18;
  let row = vec2f(dot(chart,down),dot(chart,vec2f(-down.y,down.x)));
  let bent = value(chart*.0043)*3.+value(chart*.017)*.8;
  var film = 0.;
  if (wind>1.5 && wind<17.) {
    film = value(vec2f(row.x*.0031,row.y*.019+bent))*.6+value(vec2f(row.x*.011,row.y*.061+bent*2.))*.4;
    film += .2*(grains(chart*.11,pixel*.11)-.5)+.12*(grains(chart*.47,pixel*.47)-.5);
    film = smoothstep(.44,.92,film)*smoothstep(1.5,3.,wind)*(1.-smoothstep(11.,17.,wind));
  }
  let rough = mix(.55,1.5,smoothstep(.25,.75,gust));
  let puff = smoothstep(.4,5.,speed);
  let ruffle = rough*(1.-.72*film*(1.-puff))*(1.+1.5*puff);
  return Wind(down,row,moving,gust,bent,rough,ruffle);
}

// A single trilinear lookup integrates a nearly round footprint. At
// grazing angles ease into directional filtering along the line of sight.
fn seaFilter(axes: vec2f, metres: f32) -> vec2f {
  let scale = .55*${tileSize}./metres;
  let square = axes*scale*scale;
  let stretch = square.x/max(1.,square.y);
  let span = mix(.87*square.x,.43*square.x+.57*square.y,smoothstep(1.,9.,square.y));
  return vec2f(.5*log2(max(1.,span)),smoothstep(25.,49.,stretch));
}
fn meanSea(waves: texture_2d<f32>, tap: sampler) -> vec4f {
  return vec4f(0.,0.,0.,textureSampleLevel(waves,tap,vec2f(.5),12.).a);
}
fn resolved(pixel: f32, pitch: f32, octaves: f32) -> f32 {
  return saturate(log2(2.2/(pixel*pitch))/octaves);
}

struct Bands { large: vec4f, middle: vec4f, fine: vec4f, longest: f32, variance: f32 }
fn bands(at: WaterSample, longest: f32, wind: Wind, crowd: f32) -> Bands {
  let p = at.p;
  let chart = at.chart;
  let px = at.px;
  let py = at.py;
  let pixel = at.pixel;
  // Squared axes of a pixel, independent of camera roll.
  let square = vec2f(dot(px,px),dot(py,py));
  let trace = square.x+square.y;
  let span = length(vec2f(square.x-square.y,2.*dot(px,py)));
  let axes = .5*vec2f(trace+span,max(0.,trace-span));
  let a0 = smoothstep(8.,60.,longest);
  var a1 = 1.65*smoothstep(1.,7.,longest)*mix(1.,wind.rough,.45);
  var a2 = 1.45*smoothstep(.02,.6,longest)*wind.ruffle;
  if (longest<30.) {
    let gust = .4*value(wind.row*vec2f(.02,.05)+wind.bent)+.35*value(wind.moving*.09+5.)+.25*value(wind.moving*.27+9.);
    let gain = mix(mix(.6,1.45,smoothstep(.15,.85,gust)),1.,smoothstep(6.,30.,longest));
    a1 *= gain;
    a2 *= gain;
  }
  var w0 = vec4f(0.);
  var w1 = vec4f(0.);
  var w2 = vec4f(0.);
  if (pixel<40.) {
    let m = ${patches[0].metres}.;
    w0 = patchwork(long_,long_Sampler,0,m,p,px,py,seaFilter(axes,m))*vec4f(a0,a0,a0,1.);
  }
  if (pixel>33.) { w0 = mix(w0,meanSea(long_,long_Sampler),smoothstep(33.,40.,pixel)); }
  if (pixel<6.) {
    let m = ${patches[1].metres};
    let stray = 4.6*vec2f(value(chart*.037),value(chart*.037+17.))+1.5*vec2f(value(chart*.13),value(chart*.13+17.));
    w1 = patchwork(middle_,middle_Sampler,1,m,p+.6*w0.xy+stray,px,py,seaFilter(axes,m))*vec4f(a1,a1,a1,1.);
  }
  if (pixel>4.5) { w1 = mix(w1,meanSea(middle_,middle_Sampler),smoothstep(4.5,6.,pixel)); }
  if (pixel<.7) {
    let m = ${patches[2].metres};
    w2 = patchwork(fine_,fine_Sampler,2,m,p+.1*w1.xy,px,py,seaFilter(axes,m))*vec4f(a2,a2,a2,1.);
  }
  if (pixel>.5) { w2 = mix(w2,meanSea(fine_,fine_Sampler),smoothstep(.5,.7,pixel)); }
  // Stretch short ripples in the troughs. Unresolved slopes become roughness.
  w2 = vec4f(w2.xy*(1.+clamp(1.6*(crowd+w0.z*.08+w1.z*.6),-.5,.7)),w2.zw);
  let body = uniforms.body;
  let hidden = body.x*a0*a0*(1.-${share(0)})+body.y*a1*a1*(1.-${share(1)})+body.z*a2*a2*(1.-${share(2)});
  return Bands(w0,w1,w2,longest,hidden);
}

fn rings(p: vec2f, t: f32, amount: f32, weights: vec3f) -> vec2f {
  var sum = vec2f(0.);
  for (var k=0; k<3; k++) {
    if (weights[k]<=0.) { break; }
    let q = p*(2.3+f32(k)*1.3)+f32(k)*7.7;
    let c = floor(q);
    let h = hash(c+.5);
    let beat = t*(1.2+.5*h)+h*9.;
    if (hash(c+floor(beat)*3.1)>amount) { continue; }
    let centre = .3+.4*vec2f(hash(c+floor(beat)*1.7),hash(c+floor(beat)*2.3+4.));
    let d = fract(q)-centre;
    let r = length(d);
    let age = fract(beat);
    let edge = max(abs(fract(q.x)-.5),abs(fract(q.y)-.5));
    sum += weights[k]*d/max(r,.02)*sin(clamp((r-age*.4)*50.,-9.42,3.1416))*(1.-age)*(1.-age)*(1.-smoothstep(.3,.5,edge));
  }
  return sum;
}

fn surfAt(p: vec2f, s: Shore, still: f32, t: f32) -> vec4f {
  if (still>=14.*max(uniforms.surf.y,s.tall)+1.) { return vec4f(0.); }
  let wave = breaker(p,s,still);
  // A wave spends itself on a flat. Measure the slope over forty metres
  // so the steep banks of individual creeks do not create false breakers.
  let landward = s.toward/max(1e-4,length(s.toward));
  let shoal = smoothstep(.016,.004,(shoreDepth(p-40.*landward)-still)/40.);
  let q = p+uniforms.shoreOrigin;
  let pieces = mix(1.,smoothstep(.45,.66,.6*value(q*.024+.013*t)+.4*value(q*.09-.02*t)),shoal);
  return vec4f(wave.xy*pieces,wave.z*mix(1.,.25*smoothstep(.08,.6,still),shoal),wave.w*(1.-shoal));
}

${foam}
${column}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let location = input.location;
  let p = location.xz;
  var still = shoreDepth(p);
  // Only the opaque shelf interior seeds depth. Leave the shoreline
  // dither, wet sand, foam and ice for the complete material pass.
  if (uniforms.interiorDepth>0.) {
    if (!(still>1.75 && still+location.y>.25)) { discard; }
    return fragmentOutputs;
  }
  let toEye = uniforms.cameraPosition-input.worldPoint;
  let dist = max(length(toEye),.001);
  let v = toEye/dist;
  let chart = p+uniforms.shoreOrigin;
  let t = uniforms.seaState.x;
  let sun = uniforms.sun;
  let water = liquidAt(chart);
  let px = dpdx(p);
  let py = dpdy(p);
  let pixel = max(.6*min(length(px),length(py)),.3*max(length(px),length(py)));
  let sway = swayed(p,water.mineral);
  let across = px.x*py.y-px.y*py.x;
  let s = shoreAt(p,sway);
  let fall = vec2f(dpdx(still),dpdy(still));
  let tilt = vec2f(fall.x*py.y-fall.y*px.y,fall.y*px.x-fall.x*py.x);
  let slant = clamp(length(tilt)/max(1e-9,abs(across)),.004,1.);
  if (still<1.5) {
    let lumps = .5*value(chart*.31)+.3*value(chart*1.07+5.)+.2*value(chart*3.3+11.);
    still -= min(.34,2.6*slant+.05)*lumps*(1.-smoothstep(.2,1.5,still));
  }
  let depth = still+location.y;
  var icy = 0.;
  if (iceAndLakes) { icy = iced(chart); }
  let longest = grown(s.fetch*(1.-.97*icy));
  let blow = input.blow;
  let wind = windAt(p,chart,pixel,blow.w);
  let crest = swell(p,sway);
  let at = WaterSample(p,chart,px,py,pixel,still,depth,slant);
  let waves = bands(at,longest,wind,crest.crowd);
  let wave = surfAt(p,s,still,t);
  let damp = smoothstep(-.1,1.2,still/max(.1,uniforms.surf.y));
  var slope = crest.slope+(waves.large.xy+waves.middle.xy+waves.fine.xy);
  slope *= mix(.25,1.,damp)*(1.-.65*icy);
  slope += wave.y*s.toward;

  // Exhaust, wake and rain. Move unresolved rings into the variance of
  // the reflection at each of the three pitches.
  var marked = vec2f(0.);
  if (disturbances) { marked = marks(p); }
  let wash = min(1.,1.5*marked.x);
  let gale = blow.w*blow.w/(blow.w*blow.w+90.);
  slope += waves.fine.xy*(1.8*wash+1.6*gale)-blow.xz/max(1.,length(blow.xz))*.07*gale;
  if (disturbances && pixel<1.5) { slope += jetRings(p).yz; }
  if (wash>.004 && pixel<1.) {
    let q = chart*1.3+t*vec2f(1.9,-1.3);
    let r = chart*3.7-t*vec2f(2.6,3.1);
    slope += wash*(.62*(vec2f(value(q),value(q+43.))-.5)+.5*(vec2f(value(r),value(r+43.))-.5));
  }
  var splash = 0.;
  let impact = uniforms.impact;
  if (disturbances && impact.y>0.) {
    splash = wake(p,impact.x)*impact.y;
    let d = p-uniforms.contactPoint;
    slope -= d/max(.01,length(d))*.57*splash*sin(front(p,impact.x)*1.38);
  }
  var hidden = waves.variance+(.02*gale+.06*wash);
  if (uniforms.rain>0.) {
    let hit = saturate(uniforms.rain/14.);
    let drops = vec3f(stays(.8/2.3,dist),stays(.8/3.6,dist),stays(.8/4.9,dist));
    if (drops.x>0.) { slope += .3*rings(chart,t,.12+.8*hit,drops); }
    hidden += .006*sqrt(hit)*max(0.,1.-dot(drops,drops)/3.);
  }

  var n = normalize(vec3f(-slope.x,1.,-slope.y));
  let fp = chart+.35*slope;
  let grain = FoamGrain(fp,dpdx(fp),dpdy(fp),slope);
  let submerged = v.y<0. && dot(n,v)<0.;
  var pack: Pack;
  if (iceAndLakes && (uniforms.ice.x>0. || any(uniforms.ice.yz!=vec2f(0.)))) {
    pack = seeIce(chart,v,sun,wind.down,pixel,icy>0. && !submerged);
  }
  let facingEye = normalize(n+v*max(0.,.02-dot(n,v)));
  // Pixels touching a lead still contribute to the footprint of the
  // refracted samples on its open side. A frozen quad needs no bed.
  let blocked = pack.on || submerged;
  let boundary = fwidthFine(select(0.,1.,blocked))>0.;
  var column = refracted(at,water,v,facingEye,!blocked || boundary);
  column.dx = dpdxFine(column.network);
  column.dy = dpdyFine(column.network);
  if (submerged) {
    let ray = refract(-v,-n,1./uniforms.body.w);
    let deep = .33*water.sends/(water.takes+water.sends);
    surface(-n,deep+.25*step(.5,dot(ray,ray))*exp(-water.takes*dist),.4,0.,.6,1.,1.);
    return fragmentOutputs;
  }
  // Keep underwater shading and slope derivatives common. Opaque ice
  // needs neither foam nor the refracted water column.
  var packRim = 0.;
  if (icy>0.) {
    if (pack.on) {
      surface(pack.n,pack.tone,pack.rough,0.,pack.sun,pack.ao,1.);
      return fragmentOutputs;
    }
    packRim = pack.under;
  }
  // Lean a face turned away by filtering just far enough to see it.
  n = facingEye;
  let wake = Disturbance(wash,marked.y,splash,gale,blow);
  let f = froth(at,s,wind,waves,crest,wave,wake,grain);
  var colour = belowSurface(at,s,water,f,column);
  let toward = pow(saturate(dot(-v.xz,sun.xz)/max(.05,length(sun.xz))),3.);
  let peak = saturate(.28*crest.height+.5*waves.large.z*.3+waves.middle.z*.9+.5*wave.x/max(.1,s.tall));
  let sends = water.sends;
  let glow = exp(-water.takes*7.)*(sends/(sends.r+sends.g+sends.b))
    *peak*toward*(.35+2.*max(0.,dot(n.xz,v.xz)))*.13*max(0.,sun.y+.15);

  let index = uniforms.body.w;
  let facing = (index-1.)/(index+1.);
  let rough = pow(2.*(hidden+.00012+.0004*wind.ruffle),.25);
  n = foamyNormal(n,fp,pixel,f);
  let fresh = smoothstep(.1,.7,wave.z);
  let shade = mix(.3+1.1*smoothstep(.12,.8,f.grain),.74+.4*smoothstep(.12,.7,f.grain),fresh);
  let white = mix(vec3f(.76,.79,.79),vec3f(.88,.9,.9),fresh)*mix(.62+.2*fresh,1.,f.thick)
    *mix(1.,shade,smoothstep(.02,.3,f.cover));
  let veil = saturate(f.thick*1.15);
  if (icy>0.) {
    // Under the rim submerged ice shines through the lead.
    colour = mix(colour,vec3f(.05,.17,.19),.7*packRim*packRim);
  }
  let phase = input.position.xy+5.588238*(uniforms.seaState.y%64.);
  let dither = fract(52.9829189*fract(dot(phase,vec2f(.06711056,.00583715))));
  if (uniforms.shelfBox.w>0. && max(smoothstep(0.,.06,depth),veil*step(0.,depth))<=dither) { discard; }
  let whitecap = veil+.5*(dither-.5)>.36;
  surface(n,mix(colour,white,veil),mix(clamp(rough,.09,.62),.88,veil),select(facing*facing,0.,whitecap),
          1.,mix(1.,.8+.2*f.thick,f.cover),select(5.,6.,whitecap));
  fragmentOutputs.fragData0 = vec4f(pow(glow*(1.-veil),vec3f(1./2.2)),0.);
}
`
