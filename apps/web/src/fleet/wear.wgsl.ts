import { wear } from '../sandbox/light/wear.wgsl.ts'

export const MARKS = 16

// A row contains the wear and membership of each part, followed by a
// bounded number of impacts. The texture holds data, never filtered colour.
const shared = /* wgsl */ `
${wear}
varying vWearAt: vec3f;
varying vWearPart: vec4f;
varying vWear: vec4f;
varying vWearRow: f32;
var wearRows: texture_2d<f32>;
fn wearTexel(x: i32, row: f32) -> vec4f {
  return textureLoad(wearRows,vec2i(x,i32(row+.5)),0);
}
fn marksAt() -> i32 { return i32(textureDimensions(wearRows).x)-${2*MARKS}; }
`

const vertex = /* wgsl */ `
attribute wearPart: vec4f;
attribute wearRow: f32;
${shared}
`

const place = /* wgsl */ `
{
  let part = vertexInputs.wearPart;
  let row = vertexInputs.wearRow;
  let state = wearTexel(i32(part.x+.5),row);
  let p = positionUpdated;
  vertexOutputs.vWearAt = p;
  vertexOutputs.vWearPart = part;
  vertexOutputs.vWearRow = row;
  vertexOutputs.vWear = state;
  if (state.w<.5) {
    positionUpdated = vec3f(0.);
  } else if (part.w>0. && state.x>.01) {
    let buckle = mottling(p*1.3+7.)*.65+mottling(p*3.7)*.35;
    var deep = state.x*part.w*.62*buckle;
    for (var i=0; i<${MARKS}; i++) {
      let mark = wearTexel(marksAt()+2*i,row);
      if (mark.w<=0.) { break; }
      let r = length(p-mark.xyz)/mark.w;
      deep += mark.w*.3*exp(-2.2*r*r);
    }
    positionUpdated -= normalUpdated*min(deep,part.w*.8);
  }
}
`

const surface = /* wgsl */ `
var wearGlow = vec3f(0.);
{
  let p = fragmentInputs.vWearAt;
  let part = fragmentInputs.vWearPart;
  let state = fragmentInputs.vWear;
  let worn = saturate(state.x);
  let kind = floor(part.y+.0001);
  let frame = kind>8.5;
  let wall = kind>4.5 && !frame;
  let inside = !frame && dot(fragmentInputs.vNormalW,viewDirectionW)<0.;
  let plate = vec2f((part.y-kind)*18.,part.z*.5+.5);
  let w = max(fwidth(plate),vec2f(.00001));
  let px = dpdx(fragmentInputs.vPositionW);
  let py = dpdy(fragmentInputs.vPositionW);
  let footprint = max(length(px),length(py));
  let broad = mottling(p*.9+3.);
  let mid = mottling(p*3.1);
  let fine = weathered(p*11.,footprint*11.);
  let pattern = smoothstep(.16,.84,broad*.4+mid*.35+fine*.25);
  var hit = 0.f;
  var soot = 0.f;
  var hot = 0.f;
  if (worn>0. || state.y>0.) {
    for (var i=0; i<${MARKS}; i++) {
      let at = marksAt()+2*i;
      let mark = wearTexel(at,fragmentInputs.vWearRow);
      if (mark.w<=0.) { break; }
      let q = p-mark.xyz;
      let r = length(q)/mark.w;
      if (r>3.2) { continue; }
      let rays = mottling(q/max(length(q),.001)*6.+mark.xyz);
      let heat = wearTexel(at+1,fragmentInputs.vWearRow).w;
      hit = max(hit,1.-smoothstep(.25,1.05,r+(pattern-.5)*.8));
      soot = max(soot,1.-smoothstep(.5,2.7,r+(rays-.5)*1.5+(mid-.5)*.6));
      hot = max(hot,heat*(1.-smoothstep(.2,1.5,r+(fine-.5)*.7)));
    }
  }
  let torn = i32(round(state.w))-1;
  let edge = max(f32(torn&1)*smoothstep(-.1,1.,part.z),f32((torn>>1u)&1)*smoothstep(-.1,1.,-part.z));
  let dent = smoothstep(.45,1.,worn)*.62+hit*smoothstep(.12,.75,worn)*.95;
  let cover = max(dent,select(edge*edge*1.02,edge*.42,wall));
  let rim = select(0.,1.-smoothstep(0.,.085,pattern-cover),!frame && cover>.001);
  var paint = vec3f(.62,.64,.66);
  if (kind>.5) { paint = vec3f(.66,.17,.055); }
  if (kind>1.5) { paint = vec3f(.085,.095,.11); }
  if (kind>2.5) { paint = vec3f(.012,.02,.03); }
  if (kind>3.5) { paint = vec3f(.07,.2,.34); }
  if (wall) {
    paint = vec3f(.16,.17,.12)*(.8+.4*step(.5,fract((p.x+p.y+p.z)*1.7)));
  } else if (frame) {
    let rib = abs(fract(vec2f(p.x,p.y+p.z)*2.2)-.5);
    paint = mix(vec3f(.03),vec3f(.12,.115,.1),step(.38,max(rib.x,rib.y)));
  } else {
    let f = fract(plate);
    let joint = min(f,1.-f)/w;
    let line = 1.-smoothstep(.4,1.4,min(select(9.,joint.x,w.x<.2),joint.y));
    let shade = grain(floor(vec3f(plate.x,part.x,kind)));
    paint *= (.92+.14*shade)*(1.-.38*line)*(.93+.1*fine);
  }
  var lift = 0.f;
  let grit = weathered(p*37.,footprint*37.);
  if (inside) {
    normalW = -normalW;
    let ribs = smoothstep(.38,.46,abs(fract(p.x*1.6)-.5));
    paint = mix(vec3f(.045,.043,.04),vec3f(.11,.1,.085),ribs);
  } else if (!frame) {
    let chip = smoothstep(1.02,1.1,fine*.38+pattern*.62+hit*.3+worn*.92);
    let bare = max(chip*step(.02,worn),rim);
    paint = mix(paint,vec3f(.34,.33,.32)*(.6+.6*grit),bare);
    lift = (worn*(pattern*.16+fine*.035)-hit*.07-bare*.012)*step(.005,worn);
  }
  let hx = dpdx(lift);
  let hy = dpdy(lift);
  if (!frame && pattern<cover) { discard; }
  let burn = smoothstep(1.02,1.3,mid*.45+broad*.4+fine*.15+.2+state.y*1.2)*step(.01,state.y);
  let dirt = max(max(burn*.95,soot*.86),smoothstep(.55,1.,worn)*(.35+.5*mid));
  let charred = max(dirt,max(rim*.55,edge*(.45+.75*mid)*(.6+.6*broad)));
  surfaceAlbedo = mix(paint,vec3f(.014,.012,.011)*(.7+.7*grit),saturate(charred));
  let a = cross(py,normalW);
  let area = dot(px,a);
  let bent = abs(area)*normalW-sign(area)*(hx*a+hy*cross(normalW,px));
  if (worn>.005 && dot(bent,bent)>1e-20) { normalW = normalize(bent); }
  let warm = select(.5+.5*mid,edge*edge*edge*(.25+.75*rim),torn>0);
  let heat = max(hot*(.25+.75*rim+.3*hit),state.z*warm);
  wearGlow = (vec3f(1.,.2,.03)*heat*heat*1.7+vec3f(1.,.5,.16)*pow(heat,5.)*2.6)*(.55+.7*fine);
}
`

export const hullVertex = { CUSTOM_VERTEX_DEFINITIONS: vertex, CUSTOM_VERTEX_UPDATE_POSITION: place }
export const hullFragment = {
  CUSTOM_FRAGMENT_DEFINITIONS: shared,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS: surface,
  CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: 'finalEmissive += wearGlow;',
}
