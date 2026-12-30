import { lettering } from '../port/exterior/ink.wgsl.ts'
import { surfaceNoise } from './noise.wgsl.ts'
import { encodeNormal } from './normal.wgsl.ts'
import { layers, metresPerTile, slopeRange } from './substance.ts'

// Lift craft rotate and scale uniformly. Resolve all weathering, slopes and
// joints in model space and rotate the finished normal once for the camera.
const varyings = /* wgsl */ `
varying local: vec3f;
varying outward: vec3f;
varying finish: vec4f;
varying base: vec4f;
`

const vertexSource = /* wgsl */ `
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
attribute uv2: vec2f;
uniform worldViewProjection: mat4x4f;
${varyings}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.local = input.position;
  vertexOutputs.outward = input.normal;
  vertexOutputs.finish = vec4f(input.uv,input.uv2);
  vertexOutputs.base = input.color;
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(input.position,1.);
}
`

const fragmentSource = /* wgsl */ `
${varyings}
uniform world: mat4x4f;
uniform seconds: f32;
uniform serial: f32;
uniform size: f32;
uniform body: f32;
uniform rows: f32;
uniform wear: vec4f;
uniform coats: array<vec3f,4>;
uniform fans: array<vec3f,2>;
uniform plate: vec3f;
var grainMap: texture_2d_array<f32>;
var grainMapSampler: sampler;
var finishMap: texture_2d_array<f32>;
var finishMapSampler: sampler;
${surfaceNoise}
${encodeNormal}
${lettering}

fn cloudy(p: vec2f) -> f32 {
  return noise(p)*.55+noise(p*2.17+19.)*.3+noise(p*4.61+7.)*.15;
}

struct Skin { tint: vec3f, slope: vec2f, rough: f32 }
fn skin(steel: bool, p: vec2f, mx: vec2f, my: vec2f) -> Skin {
  let layer = select(${layers.enamel},${layers.steel},steel);
  let tile = select(${metresPerTile[layers.enamel]},${metresPerTile[layers.steel]},steel);
  let relief = select(${slopeRange[layers.enamel].toFixed(3)},${slopeRange[layers.steel].toFixed(3)},steel);
  let k = 1./(tile*.55);
  let uv = (p+uniforms.serial*3.1)*k;
  let dx = mx*k;
  let dy = my*k;
  // Use a rotated choice of adjacent tiles while their grain is distinct.
  let phase = noise(uv*.17)*6.;
  let angle = vec2f(3.,7.)*floor(phase)+vec2f(1.3,4.1);
  let a = uv+sin(angle)*3.7;
  let spread = smoothstep(.015,.03,min(length(dx),length(dy)));
  var grain = textureSampleGrad(grainMap,grainMapSampler,a,layer,dx,dy);
  var finish = textureSampleGrad(finishMap,finishMapSampler,a,layer,dx,dy);
  if (spread<1.) {
    let b = uv+sin(angle+vec2f(3.,7.))*3.7;
    let g = textureSampleGrad(grainMap,grainMapSampler,b,layer,dx,dy);
    let t = smoothstep(.2,.8,fract(phase)-.25*(grain.a-g.a))*(1.-spread);
    grain = mix(grain,g,t);
    finish = mix(finish,textureSampleGrad(finishMap,finishMapSampler,b,layer,dx,dy),t);
  }
  let wide = noise(uv*.21+7.)*.6+noise(uv*.067+3.)*.4;
  return Skin(grain.rgb*(1.72+.56*wide),(finish.rg*2.-1.)*relief,finish.b);
}

struct Sheet { seam: f32, rivets: f32, id: f32, at: vec2f, extent: vec2f }
// Repeatedly split a bay along its longer axis. Retain the closest joint,
// including diagonal cuts, without generating vertices or a seam atlas.
fn sheets(point: vec2f, bay: vec2f, seed: f32, px: f32) -> Sheet {
  let row = floor(point.y/bay.y);
  let p = point+vec2f(bay.x*hash(vec2f(row,seed+2.3)),0.);
  let cell = vec2f(floor(p.x/bay.x),row);
  var lo = cell*bay;
  var hi = lo+bay;
  let e = min(p-lo,hi-p);
  var edge = min(e.x,e.y);
  var along = select(p.x,p.y,e.x<e.y);
  var id = hash(cell*1.7+seed);
  for (var i=0; i<5; i++) {
    let span = hi-lo;
    let a = hash(vec2f(id*91.7,f32(i)+3.1));
    if (i>1 && a<.3) { break; }
    let c = hash(vec2f(id*73.9,f32(i)+5.7));
    let axis = select(1,0,span.x*(.55+.9*c)>span.y*1.5);
    if (span[axis]<.42) { break; }
    let cut = mix(.27,.73,hash(vec2f(id*57.3,f32(i)+9.4)));
    let mid = lo[axis]+span[axis]*cut;
    let slant = select(0.,(a-.65)*.9,c>.86);
    let over = p[1-axis]-.5*(lo[1-axis]+hi[1-axis]);
    let d = (p[axis]-mid-slant*over)/sqrt(1.+slant*slant);
    if (abs(d)<edge) { edge = abs(d); along = p[1-axis]; }
    if (d>0.) { lo[axis] = mid; } else { hi[axis] = mid; }
    id = hash(vec2f(id*37.1+f32(i),select(1.3,7.7,d>0.)));
  }
  let seam = (1.-smoothstep(.004,.008+px,edge))*min(1.,.011/(.004+px)+.2);
  var rivets = 0.;
  if (px<.012 && fract(id*7.1)>=.33) {
    let pitch = mix(.07,.15,fract(id*13.7));
    let r = length(vec2f(fract(along/pitch)-.5,(edge-.04)/pitch))*pitch;
    rivets = (1.-smoothstep(.006,.008+px,r))*(1.-smoothstep(.004,.012,px));
  }
  return Sheet(seam,rivets,id,p-.5*(lo+hi),.5*(hi-lo));
}

fn fanPoint(p: vec3f, fan: vec3f) -> vec2f { return (vec2f(p.x,abs(p.z))-fan.xy)/fan.z; }
fn lamp(p: vec3f, base: vec3f, kind: f32, px: f32) -> vec3f {
  if (kind>7.5) {
    let a = fanPoint(p,uniforms.fans[0]);
    let b = fanPoint(p,uniforms.fans[1]);
    let c = select(b,a,dot(a,a)<dot(b,b));
    let blades = .5+.5*sin(atan2(c.y,c.x+1e-12)*22.);
    let power = (.12+.88*smoothstep(.12,.62,length(c)))*mix(.55+.45*blades,.78,smoothstep(.02,.2,px));
    return vec3f(.16,.47,.9)*2.2*power;
  }
  let flash = pow(max(0.,cos(uniforms.seconds*4.72+uniforms.serial)),36.);
  let power = select(select(4.,5.+3.*flash,kind>5.5),.15+26.*flash,kind>6.5);
  return base*power;
}

fn coatIndex(kind: f32) -> i32 {
  if (abs(kind-.166)<.003) { return 0; }
  if (abs(kind-.25)<.003) { return 1; }
  if (abs(kind-.086)<.003) { return 2; }
  if (abs(kind-.174)<.003) { return 3; }
  return -1;
}

struct Finish {
  base: vec3f, normal: vec3f, glow: vec3f,
  rough: f32, metal: f32, sky: f32, kind: f32,
}
fn coat(p: vec3f, n: vec3f, color: vec4f, finish: vec4f) -> Finish {
  // X runs to the nose, Y up, Z to starboard. Take the footprint in
  // metres before any divergent path (including the registration).
  let at = p*uniforms.size;
  let dx = dpdx(at);
  let dy = dpdy(at);
  let px = .5*(length(dx)+length(dy));
  let panel = max(fwidth(finish.xy),vec2f(.00001));
  let plate = uniforms.plate;
  let q = vec2f((p.x-plate.x)*sign(n.z)*.25,plate.y-p.y)/plate.z+.5;
  let mx = dpdx(q);
  let my = dpdy(q);
  let kind = finish.w;
  let serial = uniforms.serial;
  let wear = uniforms.wear;
  var base = pow(max(color.rgb,vec3f(0.)),vec3f(2.2));
  if (kind>3.8) {
    return Finish(vec3f(.03),n,lamp(p,base,kind,px),.25,0.,1.,1.);
  }
  if (kind>2.9) {
    let fog = cloudy(at.xz*1.7+serial);
    return Finish(vec3f(.008,.011,.012),n,vec3f(0.),.03+.05*fog*wear.y,0.,1.,2.);
  }

  let index = coatIndex(kind);
  let painted = index>=0;
  if (painted) { base = uniforms.coats[index]; }
  var metal = select(smoothstep(.3,.75,kind),0.,painted);
  var rough = finish.z;
  var ao = color.a;
  let w = abs(n);
  let axis = select(select(2,1,w.y>w.z),0,w.x>w.y && w.x>w.z);
  let u = select(vec3f(1.,0.,0.),vec3f(0.,0.,1.),axis==0);
  let v = select(vec3f(0.,1.,0.),vec3f(0.,0.,1.),axis==1);
  let st = vec2f(dot(at,u),dot(at,v));
  let grain = skin(metal>.4,st,vec2f(dot(dx,u),dot(dx,v)),vec2f(dot(dy,u),dot(dy,v)));
  let close = 1.-smoothstep(.02,.3,px);
  let fine = 1.-smoothstep(.002,.02,px);
  let visible = 1.-smoothstep(.05,.5,px);
  var seam = 0.;
  var rivets = 0.;
  var shade = 0.;
  var hatch = 0.;
  var slope = grain.slope*select(.8,.45,painted)*close;
  if (visible>0.) {
    let join = select(vec2f(.6,.1),vec2f(.37,.21),painted);
    let bay = select(vec2f(2.9,1.9),vec2f(5.4,3.6),painted);
    let seed = select(serial*5.1+f32(axis)*7.,serial*7.3+f32(axis)*3.,painted);
    let part = sheets(st+join,bay,seed,px);
    let cell = vec2f(part.id*211.,part.id*97.);
    let curve = clamp(part.at/max(part.extent,vec2f(.1)),vec2f(-1.),vec2f(1.));
    let bow = curve*(1.-curve*curve)*close;
    seam = part.seam*visible*select(.6,.5,painted);
    rivets = part.rivets*select(1.,.7,painted);
    if (painted) {
      shade = (hash(cell+11.)-.5)*visible;
      slope += bow*(.05+.06*hash(cell+41.))+.026*(vec2f(hash(cell+31.),hash(cell+57.))-.5)*close;
      let lot = hash(cell+23.);
      if (lot>.9) {
        base *= mix(vec3f(1.),mix(vec3f(.8),vec3f(1.22,1.2,1.14),hash(cell+5.)),visible);
      } else if (lot<.018*wear.w) { base = mix(base,vec3f(.2,.21,.12),visible); }
      // Service doors with rounded outlines, paired latches and vents.
      let door = hash(cell*1.31+17.);
      let h = min(vec2f(.22+.3*hash(cell+61.),.13+.13*hash(cell+67.)),part.extent-.09);
      if (door>.6 && min(h.x,h.y)>.1) {
        let d = abs(part.at)-h+.045;
        let edge = length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.)-.045;
        hatch = (1.-smoothstep(.003,.006+px,abs(edge)))*min(1.,.008/(.003+px)+.15)*close;
        let latch = abs(vec2f(abs(part.at.x)-h.x*.55,part.at.y+h.y-.035))-vec2f(.028,.007);
        hatch = max(hatch,.8*(1.-smoothstep(.002,.005+px,length(max(latch,vec2f(0.)))))*fine);
        if (door>.93 && edge<0.) {
          let slat = fract(part.at.y/.045);
          let detail = 1.-smoothstep(.008,.03,px);
          slope.y += (slat-.4)*1.4*detail;
          ao *= mix(1.,mix(.62,.35+.65*slat,detail),visible);
        }
      }
    } else {
      shade = (hash(vec2f(cell.x,11.))-.5)*visible;
      slope += bow*.05;
    }
  }

  let broken = cloudy(st*3.3+serial*1.7);
  if (painted) {
    // Stencils occur only on the fuselage, clear of the outer engine pods.
    if (axis==2 && abs(p.z)<2.7 && all(q>vec2f(0.)) && all(q<vec2f(1.))) {
      let row = vec2f(1.,1./uniforms.rows);
      let uv = (q+vec2f(0.,serial))*row;
      var ink = readPrint(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,
                          vec2f(512.,uniforms.rows*128.),uv,mx*row,my*row).a;
      let wide = max((abs(mx.y)+abs(my.y))*128.,.01);
      ink *= 1.-saturate((1.5-abs(q.y*128.-43.5))/wide+.5)*min(1.,3./wide);
      ink *= .72+.28*smoothstep(.25,.6,broken);
      let dark = select(vec3f(.52,.51,.47),vec3f(.018,.02,.022),dot(base,vec3f(.3,.6,.1))>.16);
      base = mix(base,dark,ink*.92);
    }
    let fade = wear.w*(.25+.75*max(0.,n.y))*(.6+.8*cloudy(st*.31+serial));
    let g = dot(base,vec3f(.3,.6,.1));
    base = mix(base,vec3f(g*1.18+.012),.3*fade)*(1.+.12*shade);
    rough = .3+.24*fade+.42*(grain.rough-.3);
  } else {
    rough = clamp(mix(rough,grain.rough,.5)+.22*(cloudy(st*1.3+serial)-.5)+.1*shade,.12,1.);
    base *= .82+.4*cloudy(st*.9+serial*3.)+.25*shade;
  }
  base *= mix(vec3f(1.),grain.tint,select(.8,.55,painted))*(1.-.3*seam)*(1.-.26*hatch)*(1.-.16*rivets);
  ao *= 1.-.25*seam-.2*hatch;

  if (painted && finish.x< -1.5 && close>0.) {
    let edge = vec2f(-finish.x-2.,finish.y);
    let m = min(edge,1.-edge)/panel*px;
    let rim = min(m.x,m.y)-.035*(broken-.62)*wear.x;
    let bare = (1.-smoothstep(0.,.05*wear.x,rim))*smoothstep(.45,.62,broken)*close;
    base = mix(base,vec3f(.3,.31,.31),bare*.85);
    metal = mix(metal,.85,bare);
    rough = mix(rough,.42,bare);
  }
  if (painted && fine>0.) {
    let chipped = smoothstep(.66-.1*wear.x,.7-.1*wear.x,noise(st*23.+serial));
    let chip = chipped*max(rivets,max(seam,hatch))*fine*wear.x;
    base = mix(base,vec3f(.27,.26,.2),chip);
    rough = mix(rough,.6,chip);
  }

  // Water carries dirt down the flanks, wind carries it along the belly.
  let run = st*select(vec2f(3.4,.34),vec2f(.22,2.6),axis==1);
  let streak = smoothstep(.38,.72,cloudy(run+serial*2.3))*(.35+.65*smoothstep(.3,.7,cloudy(st*.6+3.)));
  let pocket = 1.-smoothstep(.25,.85,color.a);
  let film = clamp(wear.y*(.8*streak*(1.-abs(n.y))+.7*streak*max(0.,-n.y)
                  +.8*pocket*(.5+broken)+.3*max(0.,n.y)*broken+.35*seam*broken),0.,.85);
  base = mix(base,vec3f(.062,.054,.044),film*.72);
  rough = mix(rough,.86,film*.8);
  metal *= 1.-.6*film;
  var bump = u*slope.x+v*slope.y;
  var soot = 0.;
  if (p.x< -5.6) {
    soot = (1.-smoothstep(-9.4,-5.6,p.x))*(.45+.55*cloudy(st*vec2f(.35,3.1)+serial));
  }
  for (var i=0; i<2; i++) {
    let fan = uniforms.fans[i];
    let offset = fanPoint(p,fan);
    let ring = length(offset);
    if (ring>=1.5) { continue; }
    let angle = atan2(offset.y,offset.x+1e-12);
    let low = 1.-smoothstep(-.55,.25,p.y);
    let dirt = .35+.65*noise(vec2f(angle*7.,p.y*.8)+serial);
    soot = max(soot,(1.-smoothstep(1.,1.5,ring))*low*dirt);
    if (ring<.655 && abs(p.y-.37-.225*fan.z)<.02 && n.y>.5) {
      let turn = fract((angle+.9*ring-uniforms.seconds*31.)*2.8648);
      let gap = smoothstep(.1,.5,turn)*(1.-smoothstep(.8,1.,turn));
      let blade = mix(.5,gap,.35*(1.-smoothstep(.01,.06,px)));
      base = vec3f(.27,.28,.29)*(.35+blade);
      metal = .8;
      rough = .38;
      ao = .25+.4*ring;
      soot = 0.;
      bump = vec3f(-offset.y,0.,offset.x)*.35/max(.05,ring);
    }
  }
  soot *= wear.z;
  base = mix(base,vec3f(.02,.019,.018),soot*.78);
  rough = mix(rough,.8,soot*.7);
  metal *= 1.-.7*soot;

  let r1 = cross(dy,n);
  let r2 = cross(n,dx);
  let det = dot(dx,r1);
  var normal = n;
  if (dot(bump,bump)>1e-7 && abs(det)>1e-12) {
    let grad = (r1*dot(bump,dx)+r2*dot(bump,dy))/det;
    normal = normalize(n+grad*min(1.,1.2/max(1e-5,length(grad))));
  }
  return Finish(clamp(base,vec3f(.004),vec3f(.9)),normal,vec3f(0.),rough,metal,mix(.4,1.,ao),1.);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let s = coat(input.local,normalize(input.outward),input.base,input.finish);
  let n = normalize((uniforms.world*vec4f(s.normal,0.)).xyz);
  let nx = dpdx(n);
  let ny = dpdy(n);
  var rough = s.rough;
  if (input.finish.w<=2.9) {
    let r = clamp(rough,.1,1.);
    rough = sqrt(sqrt(saturate(r*r*r*r+min(.18,.25*(dot(nx,nx)+dot(ny,ny))))));
  }
  fragmentOutputs.fragData0 = vec4f(pow(s.glow,vec3f(1./2.2)),0.);
  fragmentOutputs.fragData1 = encodeNormal(n);
  fragmentOutputs.fragData2 = vec4f(sqrt(s.base),rough);
  fragmentOutputs.fragData3 = vec4f(s.metal,1.,s.sky,(s.kind+8.*uniforms.body)/255.);
}
`

export const craft = { vertexSource, fragmentSource }
