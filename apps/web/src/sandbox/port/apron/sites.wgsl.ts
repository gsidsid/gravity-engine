import { circuits } from '../../copper/plan.ts'
import { pavementBounds } from '../layout.ts'

const { west, east, north, south } = pavementBounds

// One programme per physical finish. Values are display-referred pigment
// before the common aggregate, normal and lighting calculation.
export const sites = /* wgsl */ `
#ifdef RANGE
// Keep the broken edge and the shadow survey in the same site metres as
// wholeDeck(). Elevated service bridges are never clipped by this skirt.
fn infield(p: vec2f, h: f32, px: f32, pigment: vec3f) -> vec3f {
  let w = wind(p);
  let sweep = noise(w*vec2f(.0046,.0121));
  let hump = field(w*vec2f(.0183,.0707)+1.53*sweep,px*.0707);
  let notch = field(p*.168,px*.168);
  let cut = field(w*vec2f(.137,.763)+1.761*hump,px*.763);
  let centre = vec2f(${(east + west) / 2}.,${(south + north) / 2}.);
  let extent = vec2f(${(east - west) / 2}.,${(south - north) / 2}.);
  let edge = abs(p-centre)-extent+292.;
  let inside = 292.-min(max(edge.x,edge.y),0.)-length(max(edge,vec2f(0.)));
  let reach = inside-9.-74.*sweep*sweep-25.*hump-13.*notch-3.*cut;
  let ground = 1.-smoothstep(.052,.084,h);
  if (ground>.999 && reach<0.) { discard; }

  let a = abs(p);
  let circuit = abs(a.x-95.);
  let crossway = abs(a.y-927.);
  let runway = 1.-smoothstep(771.,801.,a.y);
  let taxi = min(min(abs(a.y-218.),abs(a.y-105.)),a.y);
  let strip = 1.-smoothstep(38.6,44.1,a.x);
  let link = (1.-smoothstep(9.,13.,taxi))*(1.-smoothstep(121.,157.,a.x));
  let swept = max(max(strip*runway,link),max(1.-smoothstep(13.,17.3,crossway),1.-smoothstep(9.5,12.6,circuit)));
  var tone = pigment;
#ifdef LANES
  let clear = .894*step(.06,h);
#else
  let clear = max(swept,1.-smoothstep(40.,47.,length(p)));
  if (a.y>798. || (a.x>74. && a.y>243.)) {
    let road = select(9.,13.,crossway<circuit);
    let track = min(crossway,circuit);
    let along = select(p.y,p.x,crossway<circuit);
    let line = max(rim(abs(track-road),.28,px),rim(track,.24,px)*step(.28,fract(along/8.2)));
    tone *= 1.15-.13*(1.-smoothstep(.74*road,road+1.74,track));
    tone += vec3f(.443,.328,.181)*line*(1.-smoothstep(.16,2.12,px));
  }
#endif
  let ridge = (1.-smoothstep(2.,4.6,abs(a.x-48.5)))*runway*(1.-link);
  let granule = field(p*2.365,px*2.365);
  let grains = .373*cut+.342*notch+.285*granule;
  let bank = .44*sweep+.37*hump+.28*grains+.782*(1.-smoothstep(-20.,185.,reach))+.489*ridge-.476*clear;
  let sediment = smoothstep(.461,.846,bank);
  let loose = select(select(.21,.69,uniforms.climate==2.),.98,uniforms.climate==1.);
  let powder = select(select(vec3f(.32,.3,.25),vec3f(.48,.345,.22),uniforms.climate==2.),vec3f(.77,.83,.88),uniforms.climate==1.);
  let cover = max(.947*ground*(1.-smoothstep(-6.,63.,reach)),loose*sediment);
  tone = mix(tone,powder*(.85+.22*hump+.12*granule),cover);
  let margin = ground*(1.-smoothstep(-.12,.12,reach/55.-.95*grains-.1));
  let gravel = vec3f(.37,.35,.32)*(.72+.34*noise(p*.09)+.24*field(p*1.7,1.7*px));
  return mix(tone,gravel,margin);
}
#endif

#ifdef COPPER
// Same radii and centres as ground traffic, including both return loops.
fn wheelLine(p: vec2f)->f32 {
  var d=5000.;
${circuits
  .map(
    (
      [c],
      i,
    ) => `  let d${i}=abs(p-vec2f(${c.x}.,${c.z}.))-vec2f(${c.width - c.radius}.,${c.depth - c.radius}.);
  d=min(d,abs(length(max(d${i},vec2f(0.)))+min(max(d${i}.x,d${i}.y),0.)-${c.radius}.));`,
  )
  .join('\n')}
  return d;
}
fn pressureTiles(p:vec2f, edge:vec3f, px:f32, pigment:vec3f)->vec3f {
  let grit = field(p*.237+23.67,px*.237);
  let sand = .59*field(p*.017,px*.017)+.41*field(p*.038+grit,px*.038);
  let w = wind(p);
  let plain = field(w*vec2f(.0019,.0048)+.37*sand,px*.0048);
  let braid = field(w*vec2f(.019,.117)+.61*plain,px*.117);
  let r = length(p);
  let d = wheelLine(p);
  let near = 1.-smoothstep(.09,1.,px);
  var c = pigment*(1.23+.15*plain)*(.927+.145*grit+.107*sand);
  c *= 1.-.273*(1.-smoothstep(12.,29.,r+grit));
  c += vec3f(.392,.291,.145)*rim(abs(r-39.8),.183,px);
  if (px<.6) {
    let angle=fract(atan2(p.x,p.y+.0001)*11.45916+.5)-.5;
    let bolts=rim(length(vec2f(angle*3.1,r-33.8)),.062,px);
    let aggregate=.67*field(p*vec2f(.991,1.723)+sand,px*1.41)+.33*field(p*vec2f(3.8,6.3)+sand,px*5.);
    c*=1.+near*(.67*(aggregate-.5)-.25*bolts);
  }
  if (d<6.+px && px<3.) {
    let rubber = abs(d-1.394+.21*(noise(p*vec2f(.24,.056))-.5));
    let tread = (1.-smoothstep(.17,.52+px,rubber))*(.17+.29*field(p*vec2f(8.94,.186),px*8.94));
    let paint = .42+.56*smoothstep(.07,.51,field(p*vec2f(5.113,23.5),px*14.));
    let dash = rim(abs(fract((abs(p.y)+.075*abs(p.x))/27.4)-.5)*27.4,3.27,px);
    c *= 1.-tread-.16*rim(abs(rubber-.222),.08,px)*near;
    c += (vec3f(.351,.218,.098)*rim(abs(d-4.138),.11,px)+vec3f(.35,.34,.31)*rim(d,.09,px)*dash)*paint;
  }
  let stone = field(w*vec2f(3.16,5.82)+.38*braid,px*5.82);
  let lee = .37*plain+.22*braid+.17*sand+.14*grit+.1*stone;
  let creep = smoothstep(.02,.92,edge.x+(.17+edge.x*.38)*(lee-.46));
  let drift = smoothstep(.026,1.01,length(p*vec2f(.00068,.00046))+.28*(plain-.5));
  let thin = (.18*edge.z+.321*drift)*(.38+smoothstep(.23,.82,lee));
  let swept = 1.-smoothstep(4.7,7.6,d);
  let cover = max(thin*min(1.-.96*swept,smoothstep(46.,54.,abs(p.x))),creep*(1.-.94*swept));
  let powder = mix(vec3f(.55,.446,.342),vec3f(.771,.637,.439),lee)*(.84+.19*grit+.07*stone);
  return mix(c,powder,saturate(cover));
}
#endif

#ifdef FROST
var salt: texture_2d<f32>;
var saltSampler: sampler;
fn brine(p:vec2f, edge:vec3f, px:f32, pigment:vec3f, dx:vec2f, dy:vec2f)->vec3f {
  let a = abs(p);
  let w = wind(p);
  let scale = vec2f(11.31,12.461);
  let lens = textureSampleGrad(salt,saltSampler,p/scale,dx/scale,dy/scale).rb;
  let shale = textureSampleGrad(salt,saltSampler,wind(p.yx)/36.491,wind(dx.yx)/36.491,wind(dy.yx)/36.491).b;
  let pack = vec2f(359.31,283.787);
  let crystals = textureSampleGrad(salt,saltSampler,p/pack,dx/pack,dy/pack).r;
  let swell = noise(w*vec2f(.0038,.0079));
  let floe = field(p*.016+swell,px*.016);
  let crust = field(w*vec2f(.021,.078)+1.38*floe,px*.078);
  let ridge = field(w*vec2f(.12,.54)+.46*crust,px*.54);
  let grit = field(p*.63,px*.63);
  let seeds = .373*lens.g+.348*shale+.279*crystals;
  let fresh = .211*swell+.196*floe+.236*crust+.189*ridge+.108*grit+.29*seeds-.122;
  let lee = field(w*vec2f(.0019,.0027)+floe*.136,px*.0027);
  let crossing = abs(fract((p.y+207.)/414.)-.5)*414.;
  let taxi = (1.-smoothstep(8.5,31.,crossing))*(1.-smoothstep(312.,716.,a.x));
  let express = abs(322.-length(max(a-vec2f(1718.,1338.),vec2f(0.))));
  let shoulder = 1.-smoothstep(39.6,49.,a.x);
  let runway = shoulder*(1.-smoothstep(1470.,1528.,a.y));
  let traffic = abs(abs(a.x-116.)-20.);
  let swept = (1.-smoothstep(5.5,7.36,traffic))*(1.-smoothstep(1451.,1480.,a.y));
  let clear = max(max(taxi,runway),max(1.-smoothstep(45.,51.,length(p)),max(swept,1.-smoothstep(6.,12.,express))));
  let edgeIce = edge.x+.31*(ridge-.5)+.22*(lee-.5)+.16*(grit-.5);
  let fetch = smoothstep(185.,1971.,a.x+131.*(floe-.53));
  let ridgeWidth = 1.43+3.11*crust+1.51*ridge+1.141*(seeds-.5);
  let edgeBank = 1.-smoothstep(.72*ridgeWidth,ridgeWidth,abs(a.x-54.-1.7*floe));
  let pressure = 1.-smoothstep(.72*ridgeWidth,ridgeWidth,abs(a.x-72.-ridge));
  let berm = 1.-smoothstep(.68*ridgeWidth,ridgeWidth,abs(abs(a.x-116.)-29.));
  let bank = max(edgeBank*(1.-taxi)*(.421+.86*floe),max(.39*pressure,.62*berm));
  let loose = smoothstep(.451,.693,fresh+.37*bank-.41*clear);
  let deposit = saturate(max(smoothstep(.05,.94,edgeIce),(.24*edge.z+.416*fetch)*lee))*(1.-.96*clear);
  let cover = mix(loose,.991,deposit);
  let saltiness = clamp(1.+.73*(lens.r-.5)+.64*(seeds-.5),.671,1.289);
  var c = pigment*1.31;
  if (a.x>162. || a.y>1550.) {
    let road = min(abs(a.x-116.),min(crossing,express));
    let roadReach = 1.-smoothstep(362.,486.,a.x);
    let dry = (1.-smoothstep(12.,14.,road))*roadReach;
    c = vec3f(.837,.914,.953)*(.523+.103*(swell-.5)+.076*(grit-.5)-.152*dry);
    c += vec3f(.391,.246,.112)*rim(abs(road-11.),.31,px)*roadReach;
  }
  let rut = (1.-smoothstep(.8,2.17,abs(a.x-7.4)))*runway*smoothstep(280.,650.,a.y);
  let tread = rim(abs(traffic-1.37),.32,px)*swept;
  c *= saltiness*(1.-.24*rut-.164*(crust-.5)+.134*(grit-.5)-.31*tread);
  let powder = mix(vec3f(.75,.824,.882),vec3f(.949,.966,.972),.39*swell+.61*floe);
  let brineShade = (.781+.177*crust+.161*ridge+.084*floe)*(.93*saltiness+.07+.144*(crystals-.5));
  return mix(c,powder*brineShade,cover*.97);
}
#endif

#ifdef BASALT
fn basalt(p:vec3f,n:vec3f,px:f32,pigment:vec3f)->vec3f {
  let q = mat2x2f(.851,.526,-.526,.851)*p.xz;
  let ridge = noise(q*vec2f(.00329,.00848));
  let dirt = noise(q*.079+ridge*5.91);
  let fracture = field(p.xz*.286+3.1*dirt,px*.286);
  let dry = noise(q*.026+vec2f(fracture,dirt));
  let h = p.y+33.*ridge+21.*dry+8.*dirt;
  let grade = smoothstep(.025,.286,1.-abs(n.y));
  let seam = noise(vec2f(.036*q.x,.108*h)+ridge);
  let shelf = noise(vec2f(.00281*q.y,.021*h));
  let scarp = mix(.91,1.14,shelf)-.42*smoothstep(.51,.92,seam)*grade;
  let ochre = mix(vec3f(.774,.713,.657),vec3f(1.057,.976,.871),dry);
  let basaltTone = mix(vec3f(.584,.713,.763),vec3f(.861,.904,.953),ridge);
  return pigment*mix(ochre,basaltTone,grade)*scarp*(.91+.19*dirt+.23*(fracture-.5));
}
#endif

#ifdef PAD
fn hardstand(p:vec2f, px:f32, pigment:vec3f)->vec3f {
  let d=length(p);
  let grain=field(p*.41,px*.41);
  let buff=noise(p*.095+vec2f(.137,.331));
  let dust=.44*grain+.43*buff+.13*field(p*3.41+grain*.34,px*3.41);
  let warm=1.-smoothstep(11.,35.,d);
  let x=abs(p.x);
  let line=max(rim(x,.33,px)*step(5.,fract((abs(p.y)-1.)/12.)*12.),rim(abs(x-15.46),.19,px));
  let strip=mix(vec3f(.205,.214,.22),vec3f(.699,.694,.64),line);
  return mix(pigment*(.83+.35*dust)*(1.-.27*warm*smoothstep(.44,.77,dust)),strip,smoothstep(128.,135.,abs(p.y)));
}
#endif
`
