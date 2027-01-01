import foundations from '../urban/admiralty/foundations.json' with { type: 'json' }
import { bankLimit } from './ledger.ts'

const [gateX, gateZ, deckY, gateCos, gateSin] = foundations.ice.axis.map(v => v.toFixed(1))

export const snowCover = /* wgsl */ `
const deckY = ${deckY};

fn apronHeat(p: vec2f, px: f32) -> f32 {
  var q = mat2x2f(${gateCos},${gateSin},-${gateSin},${gateCos})*(p-vec2f(${gateX},${gateZ}));
  q.x = abs(q.x);
  if (q.x>337. || q.y<159. || q.y>539.) { return -1.; }
  let aim = q-vec2f(196.,356.);
  var pad = min(length(aim)-111.7,abs(aim.x)-33.);
  pad = min(pad,min(q.x-30.,abs(q.y-191.)-11.));
  pad = min(pad,max(abs(q.x-96.)-6.5,q.y-239.));
  let id = abs(q-vec2f(141.62,516.05))-vec2f(17.8,15.4);
  pad = min(pad,max(id.x,id.y));
  var broken = 6.2*(smoothed(p*.147)-.5)+3.6*(smoothed(p*.54+5.)-.5);
  broken += 1.4*(value(p*1.9)-.5)*(1.-smoothstep(.2,1.,px));
  let spread = 3.2+min(2.,px*.54);
  return 1.-smoothstep(-spread,spread,pad+broken);
}

// Match the cleared paths in the snow producer, including the broken edge.
fn cleared(p: vec2f, yard: f32) -> f32 {
  if (yard<-.5) { return 0.; }
  let a = abs(p);
  var lane = 0.;
  if (yard>.5) {
    let crossing = abs(fract((p.y+207.)/414.)-.5)*414.;
    let centre = abs(a.x-116.);
    let taxi = (1.-smoothstep(8.5,31.,crossing))*(1.-smoothstep(312.,716.,a.x));
    let strip = (1.-smoothstep(39.6,49.,a.x))*(1.-smoothstep(1470.,1528.,a.y));
    let traffic = (1.-smoothstep(5.,7.4,abs(centre-20.)))*(1.-smoothstep(1451.,1480.,a.y));
    lane = max(max(taxi,1.-smoothstep(45.,51.,length(p))),max(strip,traffic));
  } else {
    let spine = (1.-smoothstep(38.6,44.1,a.x))*(1.-smoothstep(771.,801.,a.y));
    let taxi = min(min(abs(a.y-218.),abs(a.y-105.)),a.y);
    let links = (1.-smoothstep(9.,13.,taxi))*(1.-smoothstep(121.,157.,a.x));
    let bridge = 1.-smoothstep(13.,17.3,abs(a.y-927.));
    let ring = (1.-smoothstep(9.5,12.6,abs(a.x-95.)))*(1.-smoothstep(1047.,1050.,a.y));
    lane = max(max(spine,1.-smoothstep(40.,47.,length(p))),max(links,max(bridge,ring)));
  }
  if (lane<=0.) { return 0.; }
  let ragged = .44*(smoothed(p*.23)-.5)+.24*(smoothed(p*.9+5.)-.5)+.14*(smoothed(p*3.9)-.5);
  return smoothstep(.42,.58,lane+ragged*smoothstep(0.,.2,lane));
}

// Wind-cut ridges beyond the simulated bed. Value and both derivatives
// come from the same four samples, in metres on the site.
fn bankSlope(p: vec2f) -> vec3f {
  let i = floor(p);
  let f = fract(p);
  let t = fade(f);
  let d = 30.*f*f*(1.-f)*(1.-f);
  let a = hash(i);
  let b = hash(i+vec2f(1.,0.));
  let c = hash(i+vec2f(0.,1.));
  let h = hash(i+1.);
  let s = vec2f(mix(b-a,h-c,t.y),mix(c-a,h-b,t.x));
  return vec3f(s*d,mix(mix(a,b,t.x),mix(c,h,t.x),t.y));
}
fn windRelief(p: vec2f, distanceM: f32) -> vec3f {
  let broad = stays(42.,distanceM);
  if (broad<=0.) { return vec3f(0.); }
  var wind = vec2f(1.,0.);
  if (dot(uniforms.snowWind,uniforms.snowWind)>.01) { wind=normalize(uniforms.snowWind); }
  let axes = mat2x2f(wind,vec2f(-wind.y,wind.x));
  let w = p*axes;
  let billow = bankSlope(w*vec2f(.029,.056));
  let drift = vec3f(axes*(billow.xy*vec2f(.009,.018)),(billow.z-.5)*.39)*broad;
  let large = stays(22.2,distanceM);
  if (large<=0.) { return drift; }
  let small = stays(8.33,distanceM);
  let bend = vec2f(value(p*.068+9.),value(p*.107+17.));
  let swell = bankSlope(w*vec2f(.117,.284)+bend*1.3);
  var dip = large*swell.xy*vec2f(.023,.063);
  var light = large*(swell.z-.5)*.59;
  if (small>0.) {
    let twist = mat2x2f(.9272,.3746,-.3746,.9272);
    let crest = bankSlope((w*twist)*vec2f(.27,.79)+bend*2.7);
    dip += twist*(small*crest.xy*vec2f(.027,.081));
    light += small*(crest.z-.5)*.41;
  }
  return drift+vec3f(axes*dip,light);
}

const hull = 1i;
const parked = 2i;
const fineBed = 3i;
const broadBed = 4i;
struct Bed {
  sheet: i32, at: vec3f, axes: mat3x3f, skyline: f32, shade: f32,
  weights: vec2f, wideReady: bool,
}
fn locate(point: vec3f, site: vec3f, px: f32, ship: bool, surveyed: bool, requested: bool) -> Bed {
  var bed = Bed(0,site,rotation(uniforms.toSite),-200.,1.,vec2f(0.),false);
  if (ship) {
    bed.at = (uniforms.toShip*vec4f(point,1.)).xyz;
    bed.axes = rotation(uniforms.toShip);
    let box = uniforms.shipSheet;
    if (requested && box.w>.5) {
      bed.skyline = fitting(shipHeights,(bed.at.xz-box.xy)/box.z,bed.at.y);
      bed.sheet = hull;
    }
    return bed;
  }
  if (!requested || !surveyed) { return bed; }
  let box = uniforms.coatSheet;
  if (box.w>.5) {
    let q = (uniforms.toCoat*vec4f(point,1.)).xyz;
    let uv = (q.xz-box.xy)/box.z;
    if (all(uv>vec2f(0.)) && all(uv<vec2f(1.))) {
      let h = fitting(coatHeights,uv,q.y);
      if (h > -150. && q.y > -1. && q.y>h-1.) {
        bed.at=q;
        bed.axes=rotation(uniforms.toCoat);
        bed.skyline=h;
        bed.sheet=parked;
        return bed;
      }
      if (h > -150. && q.y > -3.) {
        let size = vec2f(textureDimensions(coatHeights));
        let openSky = beside(coatHeights,uv*size,q.y,box.z/size.x,false,6.2831853*hash(site.xz),h-q.y);
        bed.shade = smoothstep(.05,.5,openSky);
      }
    }
  }
  // Include the complete parallax march, sun ray and filter radii on
  // both sides of the rolling address. Never sample an unpublished row.
  if (uniforms.yard > -.5) {
    bed.weights = bedWeights((uniforms.toSite*uniforms.observer[3]).xyz,site);
    bed.wideReady = holdsSnow(uniforms.wideTiles,site.xz,widePiece,max(6.,2.+.6*px));
    if (bed.weights.x>0. && holdsSnow(uniforms.nearTiles,site.xz,nearPiece,max(5.1,.3+.6*px))) {
      bed.sheet=fineBed;
      bed.skyline=rollingHeight(nearHeights,site.xz,nearTexel);
    } else if (bed.weights.y>0. && bed.wideReady) {
      bed.sheet=broadBed;
      bed.skyline=rollingHeight(wideHeights,site.xz,wideTexel);
    }
  }
  return bed;
}

// Slope and clearance are different measurements. Visibility depends on
// the true face, whereas settling follows the broader form under the grain.
struct Contact {
  form: vec3f, gap: f32, slack: f32, blind: bool, low: bool, ground: bool, shade: f32,
}
fn contact(bed: Bed, p: vec2i, n: vec3f, g: vec3f, px: f32, body: i32, wild: bool) -> Contact {
  let sheet = bed.sheet;
  let at = bed.at;
  var form = g;
  if (sheet==hull || sheet==parked) {
    var dip: vec2f;
    if (sheet==hull) {
      let b = uniforms.shipSheet;
      dip = textureSampleLevel(shipBed,shipBedSampler,(at.xz-b.xy)/b.z,0.).ba;
    } else {
      let b = uniforms.coatSheet;
      dip = textureSampleLevel(coatBed,coatBedSampler,(at.xz-b.xy)/b.z,0.).ba;
    }
    form = normalize(vec3f(-dip.x,1.,-dip.y));
  } else if (!wild) {
    form = normalize(bed.axes*broad(p,n,px));
  }
  form = normalize(mix(g,form,smoothstep(.86,.95,dot(form,g))));
  var skyline = bed.skyline;
  // The floor below an open footing should not displace a bed of snow.
  if (sheet==fineBed && skyline > -150. && at.y-skyline>.14 && g.y>.8) {
    let t = vec2i(floor(at.xz/nearTexel));
    let m = vec2i(textureDimensions(nearHeights))-1;
    for (var i=0; i<4; i++) {
      let d = vec2i((i&1)*2-1,(i>>1u)*2-1)*40;
      if (textureLoad(nearHeights,(t+d)&m,0).r <= -150.) { skyline = -200.; break; }
    }
  }
  let blind = sheet>=fineBed && skyline <= -150.;
  let gap = select(0.,at.y-skyline,skyline > -150.);
  var cell = .06;
  if (sheet==hull) { cell = uniforms.shipSheet.z/f32(textureDimensions(shipHeights).x); }
  if (sheet==parked) { cell = uniforms.coatSheet.z/f32(textureDimensions(coatHeights).x); }
  let slope = length(g.xz)/max(g.y,.3);
  let slack = select(.14+(.06+cell)*slope,1.2+.6*slope,sheet==broadBed);
  let below = sheet>=fineBed && !blind && gap < -slack;
  let vague = sheet==broadBed && !blind && abs(gap)>.3+.6*slope;
  let low = sheet>=fineBed && body==0 && at.y<1.2 && g.y>.3 && gap<.3;
  var shade = bed.shade;
  if (below) {
    let turn = 6.2831853*hash(at.xz);
    var openSky: f32;
    if (sheet==fineBed) { openSky = beside(nearHeights,at.xz/nearTexel,at.y,nearTexel,true,turn,-gap); }
    else { openSky = beside(wideHeights,at.xz/wideTexel,at.y,wideTexel,true,turn,-gap); }
    shade *= smoothstep(.05,.5,openSky);
  }
  let ground = (sheet==0 || ((below || vague) && !low)) && body!=1;
  return Contact(form,gap,slack,blind,low,ground,shade);
}

fn highCover(g: vec3f, share: f32, slope: f32) -> f32 {
  return smoothstep(-.1,.12,slope-length(g.xz)/max(g.y,.2))*step(.25,g.y)*smoothstep(0.,.25,share-.125*(1.-share));
}

// Beyond a bed, or before its publication, retain wind relief, terrain
// exposure and swept markings. Join the orbital treatment before the cut.
fn groundCover(at: vec3f, g: vec3f, form: vec3f, px: f32, depth: f32, share: f32, wild: bool) -> Snow {
  var bare = 0.;
  if (!wild && at.y<1.8) { bare = cleared(at.xz,uniforms.yard); }
  let grit = grainAt(at.xz,px);
  let spread = smoothstep(.08,1.4,px);
  var slope = uniforms.deposit[2].x;
  if (spread<1.) { slope = mix(snowLimit(at.xz),slope,spread); }
  let edge = .11+.13*spread;
  let hold = smoothstep(-edge,edge,slope-length(form.xz)/max(form.y,.2)+.1*(grit.b-.5));
  var cover = hold*(1.-.93*bare)*smoothstep(.16,.34,g.y)*smoothstep(0.,.25,share-.25*(1.-share)*grit.b);
  var deep = uniforms.fall.z*share*hold;
  if (wild) {
    let bank = mix(smoothed(at.xz*.021),smoothed(at.xz*.057+5.),.35);
    let relief = .047+.079*bank+.09*(1.-saturate(form.y));
    cover *= smoothstep(.001,relief,deep);
    if (depth>4500.) {
      let high = smoothstep(4500.,9000.,depth);
      let lies = highCover(g,share,slope);
      cover = mix(cover,lies,high);
      deep = mix(deep,uniforms.fall.z*share*lies,high);
    }
  }
  return Snow(cover,deep,0.,form,1.,1.,at.xz);
}

const topLayer = vec4f(1.,0.,0.,0.);
const lowLayer = vec4f(0.,0.,0.,1.);

// A wall can meet the foot of a drift or the underside of an overhang.
fn wallCover(bed: Bed, g: vec3f, px: f32, rides: bool, empty: Snow) -> Snow {
  let at = bed.at;
  let near = bed.sheet==fineBed;
  let side = normalize(g.xz+1e-5);
  var o = empty;
  if (near) {
    let away = side*nearTexel;
    let q = at.xz+away*3.;
    var foot = rollingHeight(nearHeights,q,nearTexel);
    if (foot < -150. || (foot>1.2 && at.y<1.2)) { foot=0.; }
    if (foot<at.y+.2) {
      let pick = select(topLayer,lowLayer,at.y<1.2);
      let s = dot(textureSampleLevel(nearBed,nearBedSampler,(q-away*.5)/nearSpan,0.)+
                  textureSampleLevel(nearBed,nearBedSampler,(q+away*.5)/nearSpan,0.)+
                  textureSampleLevel(nearBed,nearBedSampler,(q+away*1.5)/nearSpan,0.),pick)/3.;
      let grit = grainAt(vec2f(at.x+at.z,at.y),px);
      let over = foot+s-at.y+.03*(grit.b-.5);
      if (over > -.2) {
        o.cover = smoothstep(-.012-px,.012+px,over);
        o.deep = max(0.,over);
        o.n = normalize(vec3f(g.xz*.75,1.).xzy);
        o.ao = .8;
      }
    }
  }
  if (rides || o.cover>0. || g.y <= -.2) { return o; }
  let texel = select(wideTexel,nearTexel,near);
  let offset = at.xz-side*max(.22,1.6*texel);
  var top: f32;
  if (near) { top = rollingHeight(nearHeights,offset,nearTexel); }
  else { top = rollingHeight(wideHeights,offset,wideTexel); }
  let down = top-at.y;
  if (down > -.05 && down<1.2 && top>1.2) {
    var s: f32;
    if (near) { s = textureSampleLevel(nearBed,nearBedSampler,offset/nearSpan,0.).r; }
    else { s = textureSampleLevel(wideBed,wideBedSampler,offset/wideSpan,0.).r; }
    let along = dot(at.xz,vec2f(-side.y,side.x));
    let hang = min(.8,s*1.5)*(.35+.9*smoothed(vec2f(along*.7,top))+.5*smoothed(vec2f(along*2.9,top+7.)));
    let grit = grainAt(vec2f(along,at.y),px);
    let over = hang-down+.03*(grit.b-.5);
    o.cover = smoothstep(-.01-px,.01+px,over)*smoothstep(.02,.06,s);
    o.deep = max(0.,over);
    o.at = vec2f(along,at.y);
    let u = saturate(down/max(hang,.02));
    o.n = normalize(vec3f(side.x,.9-1.5*u,side.y)+vec3f(grit.r,0.,grit.g)*.2);
    o.ao = select(mix(1.,.55,smoothstep(-.3,0.,over)*smoothstep(.05,.2,s)),1.-.45*u*u,o.cover>.5);
  }
  return o;
}

fn localCover(bed: Bed, c: Contact, g: vec3f, v: vec3f, l: vec3f, px: f32,
    share: f32, rides: bool, empty: Snow) -> Snow {
  let sheet = bed.sheet;
  let at = bed.at;
  let most = uniforms.most;
  if (g.y<=.3) {
    if (sheet>=fineBed) { return wallCover(bed,g,px,rides,empty); }
    return empty;
  }
  if (rides || (abs(c.gap)>c.slack && !c.blind && !c.low)) {
    if (c.gap<=c.slack && !rides) { return empty; }
    // Roving parts have no stable sheet coordinate. Give them a dusting
    // without sliding grit, retaining their moving body id in the output.
    let plain = rides || sheet==fineBed;
    var grit = vec4f(0.,0.,.5,0.);
    if (!plain) { grit = grainAt(at.xz,px); }
    let lie = smoothstep(-.1,.12,snowLimit(at.xz)-length(g.xz)/max(g.y,.2)+.1*(grit.b-.5));
    let deep = .5*most/${bankLimit.toFixed(1)}*lie*share;
    let cover = lie*select(smoothstep(.2,.5,grit.b+share*.4),.35,plain);
    return Snow(cover,deep,0.,normalize(g-vec3f(grit.r,0.,grit.g)*.25),1.,1.,at.xz);
  }
  let lean = -c.form.xz/max(c.form.y,.25);
  if (sheet==hull) {
    let box = uniforms.shipSheet;
    let hang = hullSlope(shipBed,shipBedSampler,(at.xz-box.xy)/box.z,.6/box.z,lean);
    return layer(shipBed,shipBedSampler,topLayer,hang,share,box.xy,box.z,at,c.form,v,l,px,most*share,empty);
  }
  if (sheet==parked) {
    let box = uniforms.coatSheet;
    let hang = hullSlope(coatBed,coatBedSampler,(at.xz-box.xy)/box.z,.6/box.z,lean);
    return layer(coatBed,coatBedSampler,topLayer,hang,1.,box.xy,box.z,at,c.form,v,l,px,most,empty);
  }
  let pick = select(topLayer,lowLayer,c.low);
  var o = empty;
  if (sheet==fineBed) {
    let hang = siteSlope(nearHeights,at.xz,nearTexel,lean);
    o = layer(nearBed,nearBedSampler,pick,hang,share,vec2f(0.),nearSpan,at,c.form,v,l,px,most*share,empty);
  }
  if (sheet==broadBed || (bed.weights.x<1. && bed.wideReady)) {
    let hang = siteSlope(wideHeights,at.xz,wideTexel,lean);
    let wide = layer(wideBed,wideBedSampler,pick,hang,share,vec2f(0.),wideSpan,at,c.form,v,l,px,most,empty);
    if (sheet==fineBed) { o = mergeSnow(wide,o,bed.weights.x); }
    else { o=wide; }
  }
  return o;
}

fn settledCover(bed: Bed, c: Contact, g: vec3f, view: vec3f, px: f32, depth: f32, share: f32,
    wild: bool, rides: bool, sky: f32, empty: Snow) -> Snow {
  let fringe = bed.sheet>=fineBed && bed.weights.y<1.;
  var background = empty;
  if (c.ground || fringe) {
    background = groundCover(bed.at,g,c.form,px,depth,share,wild);
    if (c.ground) { return background; }
  }
  var o = localCover(bed,c,g,bed.axes*view,bed.axes*uniforms.sunward,px,share,rides,empty);
  if (c.blind) { o.cover *= smoothstep(.2,.7,sky); }
  if (fringe) { o=mergeSnow(background,o,bed.weights.y); }
  return o;
}

fn snowSurface(surface: Surface, o: Snow, axes: mat3x3f, px: f32, distanceM: f32, drift: f32) -> Surface {
  var s = surface;
  var tone = mix(uniforms.deposit[0].rgb,uniforms.deposit[1].rgb,o.crust*.8);
  let banks = stays(8.1,distanceM);
  if (banks>0.) {
    let grains = stays(1.3,distanceM);
    tone *= 1.+.13*banks*(smoothed(o.at*.37)-.5)+.07*grains*(smoothed(o.at*2.3)-.5);
  }
  tone *= 1.+.14*drift;
  tone = mix(tone*mix(vec3f(1.),sqrt(s.albedo+.02),.55),tone,smoothstep(0.,.014,o.deep));
  s.n = normalize(mix(axes*s.n,o.n,o.cover)*axes);
  s.albedo = mix(s.albedo,tone,o.cover);
  s.rough = mix(s.rough,uniforms.deposit[0].a*(1.-.2*o.crust),o.cover);
  s.metal *= 1.-o.cover;
  if (o.cover>.6) { s.kind=4; }
  else if (s.kind==2 && o.cover>.3) { s.kind=1; }
  if (uniforms.deposit[1].a>0. && px<.006) {
    let facet = textureSampleLevel(snowGrain,snowGrainSampler,o.at/.31,0.);
    let lit = step(1.-uniforms.deposit[1].a,facet.a)*(1.-smoothstep(.002,.006,px))*o.cover;
    s.rough = mix(s.rough,.16,lit);
    s.n = normalize(s.n+lit*.5*((facet.xyz*2.-1.)*axes));
  }
  return s;
}
`
