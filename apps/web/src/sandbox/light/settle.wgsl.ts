import { snowLimit } from './bed.wgsl.ts'
import { weatherNoise } from './noise.wgsl.ts'

// Top-down silhouettes precede deposition. Site coordinates wrap in the
// rolling sheet, while each vehicle owns a finite, clamped height field.
const receiving = /* wgsl */ `
varying vUV: vec2f;
var heights: texture_2d<f32>;
uniform piece: vec4f;
uniform texel: f32;
uniform bed: vec4f; // depth in metres, yard, object, wetness
uniform scars: array<vec4f,6>;
uniform deposit: array<vec4f,4>;
uniform WIND: vec2f;
${weatherNoise}
${snowLimit}

fn height(t: vec2i) -> f32 {
  let mask = vec2i(textureDimensions(heights))-1;
  let object = uniforms.bed.z > .5;
  let p = select(t&mask,clamp(t,vec2i(0),mask),object);
  let h = textureLoad(heights,p,0).r;
  return select(h,0.,h < -150. && !object);
}
fn least(a: f32, b: f32) -> f32 { return select(b,a,abs(a)<abs(b)); }
fn lean(t: vec2i, h: f32) -> vec2f {
  let x = vec2i(1,0);
  let y = vec2i(0,1);
  return vec2f(least(height(t+x)-h,h-height(t-x)),least(height(t+y)-h,h-height(t-y)))/uniforms.texel;
}
fn alongWind(p: vec2f) -> vec2f {
  let wind = uniforms.WIND;
  return vec2f(dot(p,wind),dot(p,vec2f(-wind.y,wind.x)));
}
`

// The same lanes the port paints. Negative yard denotes wild land.
const traffic = /* wgsl */ `
fn swept(p: vec2f) -> f32 {
  let yard = uniforms.bed.y;
  if (yard < -.5) { return 0.; }
  let a = abs(p);
  if (yard > .5) {
    let crossing = abs(fract((p.y+207.)/414.)-.5)*414.;
    let centre = abs(a.x-116.);
    let taxi = (1.-smoothstep(8.5,31.,crossing))*(1.-smoothstep(312.,716.,a.x));
    let strip = (1.-smoothstep(39.6,49.,a.x))*(1.-smoothstep(1470.,1528.,a.y));
    let lanes = (1.-smoothstep(5.,7.4,abs(centre-20.)))*(1.-smoothstep(1451.,1480.,a.y));
    return max(max(taxi,1.-smoothstep(45.,51.,length(p))),max(strip,lanes));
  }
  let spine = (1.-smoothstep(38.6,44.1,a.x))*(1.-smoothstep(771.,801.,a.y));
  let taxi = min(min(abs(a.y-218.),abs(a.y-105.)),a.y);
  let links = (1.-smoothstep(9.,13.,taxi))*(1.-smoothstep(121.,157.,a.x));
  let bridge = 1.-smoothstep(13.,17.3,abs(a.y-927.));
  let side = (1.-smoothstep(9.5,12.6,abs(a.x-95.)))*(1.-smoothstep(1047.,1050.,a.y));
  return max(max(spine,1.-smoothstep(40.,47.,length(p))),max(links,max(bridge,side)));
}
fn lanes(p: vec2f) -> vec2f {
  let lane = swept(p);
  if (lane <= 0.) { return vec2f(0.); }
  let broken = lane+(.44*(smoothed(p*.23)-.5)+.24*(smoothed(p*.9+5.)-.5)
    +.14*(smoothed(p*3.9)-.5))*smoothstep(0.,.2,lane);
  return vec2f(smoothstep(.42,.58,broken),smoothstep(.12,.36,broken)*(1.-smoothstep(.36,.5,broken)));
}
// A plough leaves a rough bank of limited slope along the cleared strip.
fn bank(p: vec2f, clods: f32) -> f32 {
  let heap = smoothed(p*.31+23.)*.6+smoothed(p*.77)*.4;
  let d = vec2f(.4,0.);
  let grade = vec2f(swept(p+d)-swept(p-d),swept(p+d.yx)-swept(p-d.yx));
  let broad = .38/max(.02,length(grade)/.8);
  return min(min(.8,uniforms.bed.x*3.4),.34*broad)*(.2+1.15*heap+.3*(clods-.5));
}
fn film(p: vec2f) -> f32 {
  let bed = uniforms.bed;
  var thin = bed.x*.22*smoothstep(.52,.86,smoothed(p*vec2f(.7,.11)+31.)*.62
    +smoothed(p*vec2f(2.3,.9))*.28+smoothed(p*5.3)*.1);
  if (bed.y > .5) {
    let u = abs(abs(abs(p.x)-116.)-20.);
    let v = min(abs(u-1.1),abs(u-3.2));
    let ways = (1.-smoothstep(4.6,5.6,u))*(1.-smoothstep(1440.,1470.,abs(p.y)));
    let rut = 1.-smoothstep(.22,.42,v+.16*(smoothed(p*vec2f(1.7,.23))-.5));
    thin = mix(thin,bed.x*.3*(.35+1.1*smoothed(p*vec2f(1.9,.37)+7.))*(1.-rut),ways);
  }
  return thin;
}
// Thickness and crust after ploughs, wheels and engine wash. Jets strip
// loose powder but cannot erode the same pressed base repeatedly.
fn worked(pack: f32, p: vec2f, level: f32) -> vec2f {
  let way = lanes(p)*level;
  let clods = smoothed(p*1.7)*.5+smoothed(p*4.3)*.3+smoothed(p*7.7)*.2;
  var s = pack;
  if (way.y > 0.) {
    let edge = way.y*bank(p,clods);
    s = max(s,edge)+.35*min(s,edge);
  }
  if (way.x > 0.) { s = mix(s,film(p),way.x); }
  var crust = max(way.x,way.y*(.3+.5*clods));
  let pressed = s*mix(.14,.28,saturate(clods));
  for (var i=0; i<6; i++) {
    let c = uniforms.scars[i];
    if (c.w <= 0.) { continue; }
    let r = length(p-c.xy)/c.z;
    let torn = r+.3*(value(p*.8+9.)-.5)+.12*(value(p*3.1)-.5);
    let blown = (1.-smoothstep(.72,1.,torn))*c.w;
    let lip = smoothstep(.8,1.02,torn)*(1.-smoothstep(1.02,1.3,torn));
    s = max(pressed,s*(1.-blown))+min(.48,max(0.,s-pressed)*1.35)*c.w*lip;
    crust = max(crust,blown*.6);
  }
  return vec2f(max(0.,s),crust);
}
`

const wind = /* wgsl */ `
fn waves(p: vec2f) -> f32 {
  let w = alongWind(p);
  let warp = vec2f(value(w*.21+11.),value(w*.21+29.))-.5;
  let swell = value(w*vec2f(.045,.12)+warp)*.7+value(w*vec2f(.17,.38)+warp*2.+40.)*.3;
  let patchy = smoothstep(.45,.75,value(w*.085+51.));
  let q = w*vec2f(.33,1.15)+warp*2.6+.35*(value(w*1.9)-.5);
  let n = value(q);
  let ahead = value(q+vec2f(.22,0.));
  let plate = smoothstep(.40,.50,n)*(.45+.55*smoothstep(-.05,.2,n-ahead));
  let fine = value(w*vec2f(1.1,3.6)+warp*5.)-.5;
  let lumps = smoothed(p*.9+63.)*.6+smoothed(p*2.7+5.)*.4;
  let heap = max(0.,lumps-.42)*2.6*smoothstep(.45,.72,smoothed(w*.09+77.));
  return mix(1.,.12+1.15*swell+1.1*heap+.42*(smoothed(w*vec2f(.55,1.3)+warp*3.)-.5)
    +patchy*(1.3*plate+.5*fine),uniforms.deposit[2].w);
}
fn dunes(p: vec2f) -> f32 {
  let w = alongWind(p);
  let bend = vec2f(smoothed(w*.031+5.),smoothed(w*.031+19.))-.5;
  let along = w.x*.058+bend.x*2.2+1.1*smoothed(w*vec2f(.02,.06)+41.);
  let x = fract(along);
  let crest = smoothstep(0.,.74,x)*(1.-smoothstep(.78,1.,x));
  let broken = smoothstep(.42,.66,smoothed(vec2f(floor(along)*7.3,w.y*.055)+bend*1.5));
  return min(.55,uniforms.bed.x*2.2)*crest*crest*broken;
}
// Each piece has at least 16 metres of completed neighbours. Trace out
// to the end of a lee slope (1.1 metres at a gradient of .13).
fn obstacle(t: vec2i, way: vec2f, h: f32, d: f32) -> f32 {
  let offset = vec2i(round(way*max(d/uniforms.texel,1.)));
  let rise = height(t+offset)-h;
  return smoothstep(.12,.38,rise)*clamp(rise,0.,3.);
}
fn drifted(t: vec2i, p: vec2f, h: f32, plain: f32) -> f32 {
  let supply = min(1.1,uniforms.bed.x*4.);
  var tail = 0.;
  var banked = 0.;
  var keep = 1.;
  let wind = uniforms.WIND;
  let across = vec2f(-wind.y,wind.x);
  for (var k=-1; k<=1; k++) {
    let dir = normalize(wind+.33*f32(k)*across);
    var leeward = 0.;
    var lip = 0.;
    var scour = 0.;
    for (var i=0; i<8; i++) {
      let d = .24+.1*f32(i)+.15*f32(i*i);
      let wall = obstacle(t,-dir,h,d);
      leeward = max(leeward,(min(.5*wall,supply)-.13*d)*mix(.45,1.,smoothstep(0.,.85,d)));
      if (i>=6) { continue; }
      let rise = obstacle(t,dir,h,d);
      let span = .35+.85*min(rise,2.4);
      let q = (d-span)/(.55*span);
      lip = max(lip,min(.36*rise,.6*supply)*exp(-q*q));
      scour = max(scour,(1.-smoothstep(.12*span,.8*span,d))*smoothstep(.2,.7,rise));
    }
    let share = select(.25,.5,k==0);
    tail += share*leeward;
    banked += share*lip;
    keep -= share*.8*scour;
  }
  for (var k=-1; k<=1; k+=2) {
    let side = f32(k)*across;
    let ridge = max(obstacle(t,side,h,.6),.6*obstacle(t,side,h,1.6));
    keep -= .24*smoothstep(.3,1.2,ridge);
  }
  let uneven = .62+.5*smoothed(p*.36+17.)+.25*smoothed(p*1.1);
  return plain*max(max(.05,keep),min(1.,tail*3.))+(tail+banked)*uneven;
}
fn housed(t: vec2i, at: vec2f) -> f32 {
  var under = 0.;
  for (var i=0; i<32; i++) {
    let a = 2.4*f32(i);
    let r = 9.*sqrt((f32(i)+.5)/32.)/uniforms.texel;
    under += smoothstep(3.5,6.,height(t+vec2i(round(r*vec2f(cos(a),sin(a))))));
  }
  return smoothstep(.56,.86,under/32.+.9*(smoothed(at*.11+3.)-.5)
    +.45*(smoothed(at*.43)-.5)+.2*(smoothed(at*1.7)-.5));
}
`

const objectProfile = /* wgsl */ `
// Solids keep the broad slope of their form. Painted relief must not
// appear in the snow. Sample over both immediate and distant neighbours.
fn slope(t: vec2i, g: vec2f) -> vec2f {
  var form = g*2.;
  var sum = 2.;
  for (var k=0; k<8; k++) {
    let a = .7853982*f32(k);
    let o = vec2i(round(vec2f(cos(a),sin(a))*select(2.9,1.6,k%2==0)));
    let there = height(t+o);
    if (there < -150.) { continue; }
    let q = lean(t+o,there);
    let w = 1.-smoothstep(.25,.6,length(q-g));
    form += q*w;
    sum += w;
  }
  return form/sum;
}
fn rim(t: vec2i, at: vec2f, h: f32, g: vec2f, open: f32, hold: f32, object: bool) -> f32 {
  let bed = uniforms.bed;
  let texel = uniforms.texel;
  var bare = 9.;
  var wall = 9.;
  var rise = 0.;
  var lee = 0.;
  let reach = select(.5,min(1.6,max(.35,bed.x*5.)),object);
  let rings = min(10,i32(ceil(reach/texel)));
  for (var r=1; r<=rings; r++) {
    for (var k=0; k<10; k++) {
      let a = .6283185*f32(k)+.31*f32(r);
      let d = vec2f(cos(a),sin(a))*f32(r);
      let offset = vec2i(round(d));
      let there = height(t+offset);
      let off = there-h-dot(g,vec2f(offset))*texel;
      let far = length(vec2f(offset))*texel;
      if (off < -max(.14,.55*far) || (object && there < -150.)) {
        bare = min(bare,far);
      } else if (object && off > max(.12,.5*far) && far < wall) {
        wall = far;
        rise = off;
        lee = dot(d,-uniforms.WIND)/f32(r);
      }
    }
  }
  if (object) { bare -= 1.6*max(0.,smoothed(at*.45+13.)*.6+smoothed(at*1.7)*.4-.5); }
  var s = open*hold;
  if (texel < .2) {
    let radius = max(select(.02,2.2*texel,object),open*uniforms.deposit[3].x);
    let e = 1.-saturate((bare-.5*texel)/radius);
    s *= sqrt(max(0.,1.-e*e));
  }
  if (object && wall<9.) {
    let width = (bed.x*mix(3.,7.,.5+.5*lee)+.05)*(.45+1.1*smoothed(at*.6+21.));
    let u = saturate(1.-wall/width);
    let lumpy = .25+.9*smoothed(at*.7+17.)+.6*smoothed(at*2.6);
    let high = min(rise*.8,bed.x*mix(.35,1.9,.5+.5*lee)*lumpy);
    s = max(0.,s+high*u*u*hold*uniforms.deposit[2].w);
  }
  return s;
}
`

// Object and site output layouts differ in BA. The first carries slope,
// the second carries a separate ground layer even beneath an overhang.
export const settleShader = /* wgsl */ `
${receiving}
${traffic}
${wind}
${objectProfile}
fn settle(pixel: vec2f) -> vec4f {
  let t = vec2i(pixel+uniforms.piece.zw);
  let texel = uniforms.texel;
  let at = uniforms.piece.xy+pixel*texel;
  let bed = uniforms.bed;
  let object = bed.z > .5;
  let h = height(t);
  if (object && h < -150.) { return vec4f(0.); }
  let g = lean(t,h);
  var hold = 1.;
  if (texel <= .2) { hold = 1.-smoothstep(.2,.45,length(g)-snowLimit(at)); }
  if (object) {
    let mound = smoothed(at*.23+7.)*.5+smoothed(at*.8)*.3+smoothed(at*2.3+4.)*.2;
    let open = bed.x*max(.12,.1+3.2*(mound-.22));
    return vec4f(max(0.,rim(t,at,h,g,open,hold,true)),0.,slope(t,g));
  }
  let mobility = uniforms.deposit[2].w;
  var open = bed.x*waves(at);
  var plain = open;
  if (mobility > 0.) {
    let swept = smoothstep(.36,.50,smoothed(at*vec2f(.052,.071)+61.)*.62
      +smoothed(at*.21+8.)*.26+smoothed(at*1.3)*.12);
    plain = open*mix(.015,1.,swept)+dunes(at)*mobility;
    open = mix(open,plain,select(1.,.4,h>1.2));
    if (h > 1.2) {
      let w = alongWind(at);
      let load = smoothed(w*vec2f(.09,.16)+31.)*.6+smoothed(w*vec2f(.27,.5)+3.)*.4;
      let slab = smoothed(at*.16+71.)*.65+smoothed(at*.55+9.)*.35+.06*(smoothed(at*2.7)-.5);
      open *= clamp(.25+3.4*(load-.28),.2,1.9);
      open *= mix(1.,smoothstep(.40,.43,slab),smoothstep(.2,.45,length(g)));
    }
  }
  // Only fine sheets round off their lips. Coarse site pieces need no
  // radial search for a nearby edge or wall.
  var s = open*hold;
  if (texel < .2) { s = rim(t,at,h,g,open,hold,false); }
  if (mobility>0. && bed.x>.004) { s = mix(s,drifted(t,at,h,s),hold); }
  let level = 1.-smoothstep(1.,2.2,h);
  let x = vec2i(1,0);
  let y = vec2i(0,1);
  let inside = h>1.2 && height(t+x)>1.2 && height(t-x)>1.2 && height(t+y)>1.2 && height(t-y)>1.2;
  var shelter = 1.;
  if (!inside) { shelter = housed(t,at); }
  let surface = worked(s,at,level);
  s = surface.x*mix(1.,1.-shelter,level);
  var ground = s;
  var crust = surface.y;
  if (h > 1.2) {
    ground = 0.;
    let under = (1.-shelter)*mix(.8,1.,smoothstep(3.,9.,h));
    if (under > 0.) {
      if (mobility>0.) { plain = drifted(t,at,0.,plain); }
      let below = worked(plain,at,1.);
      ground = below.x*under;
      crust = below.y;
    }
  }
  return vec4f(s,crust,0.,ground);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  fragmentOutputs.color = settle(input.position.xy);
}
`
