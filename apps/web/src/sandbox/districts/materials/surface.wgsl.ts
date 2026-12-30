import { curveWGSL } from '../../land/curve.ts'
import { encodeNormal } from '../../light/normal.wgsl.ts'
import { decalColumns, decalRows, decalHeight, decalWidth, swatchSize } from './plates.ts'
import { equipment } from './equipment.wgsl.ts'
import { inspection } from './inspection.wgsl.ts'
import { rooms } from './rooms.wgsl.ts'
import { survey } from './survey.wgsl.ts'

const varyings = /* wgsl */ `
varying coat: vec4f;
varying local: vec3f;
varying eye: vec3f;
varying site: vec3f;
varying normalWS: vec3f;
varying body: vec3f;
varying panel: vec2f;
varying grade: vec4f;
varying profile: vec2f;
varying wall: vec4f;
varying spot: vec2f;
flat varying finish: vec4f;
flat varying interval: vec2f;
flat varying allocation: f32;
`

const vertexSource = /* wgsl */ `
${varyings}
${curveWGSL}
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform cameraPosition: vec3f;
uniform radius: f32;
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
attribute uv2: vec2f;
attribute stamp: vec4f;
attribute wallSpan: vec3f;
attribute wallAt: vec2f;
#ifdef INSTANCES
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
#endif

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var model = uniforms.world;
#ifdef INSTANCES
  model = mat4x4f(input.world0,input.world1,input.world2,input.world3);
#ifdef THIN_INSTANCES
  model = uniforms.world*model;
#endif
#endif
  let frame = mat3x3f(model[0].xyz,model[1].xyz,model[2].xyz);
  let offset = frame*input.position;
  // Subtract translations first. Millimetre offsets on etched plates
  // must survive a chart rebase even kilometres from the origin.
  var eye = (uniforms.cameraPosition-model[3].xyz)-offset;
  eye.y += fall(model[3].xz+offset.xz);
  vertexOutputs.position = uniforms.viewProjection*vec4f(-eye,0.)+uniforms.projection[3];
  vertexOutputs.eye = eye;
  vertexOutputs.site = (model[3].xyz-uniforms.world[3].xyz)+offset;
  let span = max(vec3f(.00001),vec3f(length(frame[0]),length(frame[1]),length(frame[2])));
  let cofactors = mat3x3f(cross(frame[1],frame[2]),cross(frame[2],frame[0]),cross(frame[0],frame[1]));
  vertexOutputs.normalWS = normalize(cofactors*input.normal);
  vertexOutputs.body = input.normal/span;
  vertexOutputs.allocation = fract(dot(floor(model[3].xz-uniforms.world[3].xz),vec2f(.10717,.038871)));
  vertexOutputs.local = input.position*span;
  vertexOutputs.profile = vec2f((input.position.y+uniforms.radius)*span.y,step(1.5,input.stamp.z));
  vertexOutputs.coat = input.color;
  vertexOutputs.panel = input.uv;
  vertexOutputs.finish = vec4f(input.uv2,input.stamp.z-2.*vertexOutputs.profile.y,-input.stamp.w);
  let bits = floor(input.stamp.xy);
  vertexOutputs.interval = vec2f(bits.x/256.,1.-bits.y/256.);
  vertexOutputs.grade = vec4f(fract(input.stamp.xy)+input.position.xz*input.stamp.w,span.xz*uniforms.radius);
  // Flat walls carry a metric abscissa. Cylinders carry the radius and
  // relative position, so their last and first bays meet at the seam.
  let rise = (input.wallSpan.yz+uniforms.radius)*span.y;
  if (input.wallSpan.x > 0.) {
    let scale = length(normalize(vec2f(input.normal.z,-input.normal.x))*span.xz);
    vertexOutputs.wall = vec4f(input.wallSpan.x*scale,rise,1.);
    vertexOutputs.spot = vec2f(input.wallAt.x*scale,0.);
  } else if (input.wallSpan.x < 0.) {
    let scale = .5*(span.x+span.z);
    vertexOutputs.wall = vec4f(-input.wallSpan.x*scale,rise,-1.);
    vertexOutputs.spot = (input.position.xz-input.wallAt)*scale;
  } else {
    vertexOutputs.wall = vec4f(input.wallAt.x*min(span.x,span.z),rise,0.);
    vertexOutputs.spot = vec2f(0.);
  }
}
`

const fragmentSource = /* wgsl */ `
${varyings}
uniform sun: vec3f;
uniform mist: vec3f;
uniform season: vec2f;
uniform signalPaint: vec3f;
uniform clockSeconds: f32;
uniform portShare: f32;
var alloy: texture_2d<f32>;
var alloySampler: sampler;
var contact: texture_2d<f32>;
var contactSampler: sampler;
var enamel: texture_2d<f32>;
var enamelSampler: sampler;
${encodeNormal}
${survey}

fn hash(q: vec2f) -> f32 {
  var a = fract(q.xyx*.1031);
  a += dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}

fn pigment(display: vec3f) -> vec3f {
  let c = pow(max(display,vec3f(0.)),vec3f(2.2));
  return max(mix(vec3f(dot(c,vec3f(.2126,.7152,.0722))),c,.9)*.78,vec3f(.02));
}

// Integrate a repeated interval over a pixel. As the pitch goes below
// a pixel even a grazing view converges to the correct area of glass.
fn primitive(x: vec2f, a: vec2f, b: vec2f) -> vec2f {
  return floor(x)*(b-a)+clamp(fract(x)-a,vec2f(0.),b-a);
}
fn coverage(x: vec2f, a: vec2f, b: vec2f, width: vec2f) -> vec2f {
  let w = clamp(width,vec2f(.0001),vec2f(6.));
  return saturate((primitive(x+.5*w,a,b)-primitive(x-.5*w,a,b))/w);
}
fn seams(q: vec2f, halfWidth: vec2f, px: vec2f) -> f32 {
  let pair = coverage(q+.5,.5-halfWidth,.5+halfWidth,px);
  return max(pair.x,pair.y);
}
fn rect(delta: vec2f, extent: vec2f, px: vec2f) -> f32 {
  let c = saturate((extent-abs(delta))/px+.5);
  return c.x*c.y;
}
fn line(offset: f32, radius: f32, px: f32) -> f32 {
  return min(1.,radius*2./px)*saturate(.5+(radius-abs(offset))/px);
}
fn ink(id: f32, q: vec2f, px: f32) -> f32 {
  let grid = vec2f(${decalColumns}.,${decalRows}.);
  let cell = vec2f(id%grid.x,floor(id/grid.x));
  let at = (cell+clamp(.5-q,vec2f(.002),vec2f(.998)))/grid;
  let mip = log2(max(.001,px*${decalWidth / decalColumns}.));
  return textureSampleLevel(enamel,enamelSampler,at,mip).r*rect(q,vec2f(.5),vec2f(px));
}

struct Surface {
  base: vec3f, rough: f32, metal: f32, sun: f32, sky: f32,
  slope: vec2f, glass: f32, light: vec3f,
}

${rooms}
${equipment}
#ifdef INSPECTION
${inspection}
#endif

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let n = normalize(input.normalWS);
  let bn = normalize(input.body);
  let upright = abs(bn.y) < .74;
  let baseAxis = normalize(vec3f(bn.z,0.,-bn.x)+vec3f(1e-6,0.,0.));
  let axis = normalize(vec3f(n.z,0.,-n.x)+vec3f(1e-6,0.,0.));
  let up = cross(n,axis);
  let px = vec2f(length(vec2f(dot(dpdx(input.local),baseAxis),dot(dpdy(input.local),baseAxis))),
                 length(vec2f(dot(dpdx(input.local),cross(bn,baseAxis)),dot(dpdy(input.local),cross(bn,baseAxis)))))+.0001;
  let wide = max(px.x,px.y);
  let slopeX = -dpdx(input.eye);
  let slopeY = -dpdy(input.eye);
  let decal = vec2f(-input.panel.x-2.,input.panel.y);
  let du = dpdx(decal);
  let dv = dpdy(decal);
  let chartX = dpdx(input.grade.xy);
  let chartY = dpdy(input.grade.xy);
  let threshold = fract(52.982*fract(dot(floor(input.position.xy),vec2f(.06711056,.00583715))));
  if (threshold < input.interval.x || threshold >= min(input.interval.y,uniforms.portShare)) { discard; }

  let kind = i32(round(input.finish.y));
  let seed = input.finish.z;
  let part = i32(round(input.finish.w));
  let hall = (kind < 6 || kind == 9) && part < 4;
  let metal = select(.08,.5,kind==0 && input.finish.x<.5);
  let facing = max(n.y,0.);
  let frost = uniforms.season.x;
  let oxide = uniforms.season.y;
  var paint = input.coat.rgb*mix(.88,1.06,seed);
  if (kind == 5) { paint = uniforms.signalPaint*mix(.88,1.08,seed); }
  if (hall) {
    var tone = mix(vec3f(.713,.745,.739),vec3f(.844,.781,.682),fract(seed*22.71));
    tone = mix(mix(tone,vec3f(.62,.7,.76),frost*.7),vec3f(.68,.45,.33),oxide*.8);
    let id = fract(seed*191.313);
    if (kind == 1) { paint = mix(paint,tone,.8); }
    if (kind == 0 || kind == 2) { paint = mix(paint,tone,.4*id); }
    if (kind == 5) {
      paint = select(mix(uniforms.signalPaint*.86,tone,smoothstep(.43,.72,id)),vec3f(.26,.334,.386),id<.162);
    }
  }
  var s = Surface(pigment(paint),clamp(input.finish.x,.12,.95),metal,1.,.39+.61*input.coat.a,vec2f(0.),0.,vec3f(0.));
  let basis = mat3x3f(axis,up,n);
  let eye = normalize(input.eye)*basis;
  let sun = uniforms.sun*basis;
  let q = select(input.local.xz,vec2f(dot(input.local,baseAxis),input.local.y),upright);
  let ring = input.wall.w < -.5;
  let size = max(vec2f(.01),vec2f(select(2.,6.2831853,ring)*input.wall.x,input.wall.z-input.wall.y));
  var p = vec2f(input.spot.x+input.wall.x,input.profile.x-input.wall.y);
  if (ring) { p.x = (atan2(-input.spot.y,input.spot.x)+3.14159265)*input.wall.x; }
  let variation = floor(seed*977.);
  let look = vec4f(hash(vec2f(variation,1.)),hash(vec2f(variation,2.)),hash(vec2f(variation,3.)),hash(vec2f(variation,4.)));
  let window = hall && upright && ((kind==1 && (ring || min(size.x,size.y)>1.9)) ||
    (kind==2 && !ring && part<2 && size.x>5. && size.y>7.) || kind==9);
  let clear = !hall && upright && part!=6 && (kind==20 || kind==1 || kind==13 || kind==2);
  let weather = textureSampleLevel(alloy,alloySampler,(q+seed*17.)/4.33,log2(wide*${swatchSize}./4.33));
  let streak = textureSampleLevel(alloy,alloySampler,q*vec2f(.063,.008)+seed,log2(wide*${swatchSize}.*.063));
  if (!hall) {
#ifdef STREETS
    let ambient = exposure(input.site,n);
    s.sun = ambient.x;
    s.sky *= ambient.y;
#endif
  }
  if (window || clear) {
    let side = floor(atan2(bn.z,bn.x)*1.273+.5);
    s = glazing(s,p,size,eye,sun,px,kind,part,select(variation+3.*side,variation,ring),look,clear);
    if (kind==20 && wide<.22) {
      // A laminated pressure window frosts around its perimeter first.
      // Frost accumulates on the bottom seal, independently of the lens.
      let at = input.local.xy-vec2f(0.,.11);
      let fine = textureSampleLevel(alloy,alloySampler,at/.57,log2(wide*${swatchSize}./.57));
      let noise = .72*weather.a+.48*fine.b+.35*streak.a-.76;
      let edge = vec2f(1.269,1.15)-abs(at);
      let gap = min(edge.x,edge.y);
      let radius = max(.007,.007+(.043+.15*noise)*frost+.09*frost*smoothstep(.78,1.11,-at.y));
      let focus = 1.-smoothstep(.037,.22,wide);
      let rim = 1.-smoothstep(.54*radius,radius+.028+wide,gap);
      let grime = (.078+.24*oxide)*smoothstep(-.02,.48,noise);
      let marks = ink(7.,(at-vec2f(.997,-1.023))/vec2f(.308,.127),wide/.27);
      let crust = focus*saturate(rim*(.23+.59*frost)+grime+.93*marks);
      let powder = mix(vec3f(.36,.31,.235),vec3f(.66,.79,.87),frost);
      s.base = mix(s.base,powder,crust);
      s.rough += .33*crust;
      s.slope += .008*(weather.rg-.5)*focus;
      s.light *= 1.-.84*crust;
    }
  } else if (hall && upright && kind==1) {
    // Short glazed returns have no room for a full bay.
    s.base = vec3f(.11,.12,.125);
    s.rough = .08;
    s.metal = .9;
    s.glass = 1.;
  } else if (kind == 4 || kind == 16) {
    let grid = q/vec2f(1.05,1.72);
    let frame = seams(grid,vec2f(.018,.011),px/vec2f(1.05,1.72));
    let cells = seams(grid*vec2f(6.,10.),vec2f(.015),px*5.75);
    s.base = mix(mix(vec3f(.012,.016,.03),vec3f(.06),.6*cells),vec3f(.42),frame);
    s.metal = .2;
    s.rough = .16+.3*frame;
  } else if (hall) {
    let coord = select(q,p,upright);
    var pitch = select(vec2f(2.6,1.5),vec2f(5.6,1.05),kind==2);
    if (!upright) { pitch = vec2f(2.4,4.8); }
    if (kind==3) { pitch = vec2f(7.5,10.); }
    if (ring) { pitch = vec2f(8.5,2.7); }
    let cell = size/max(vec2f(1.),round(size/pitch));
    let fit = select(pitch,cell,min(size.x,size.y)>1.);
    var at = coord/fit;
    if (ring) { at.x += .37*floor(at.y); }
    let joint = seams(at,vec2f(.014)/fit,px/fit);
    let fade = 1.-smoothstep(.3,1.,wide/min(fit.x,fit.y));
    let cut = (fract(at)-.5)*fit;
    let side = .5*fit-abs(cut);
    s.base *= (1.-.55*joint)*(1.+.11*(hash(floor(at)+variation)-.5)*fade);
    s.rough += .12*joint;
    s.sky *= 1.-.31*joint;
    s.slope = -.38*sign(cut)*(1.-smoothstep(vec2f(0.),vec2f(.03),side))*(1.-smoothstep(.008,.03,wide));
    if (ring) { s.slope += .05*(fract(at)-.5)*fade; }
    if (kind==3 && upright) {
      let rib = fract(coord.x/.32);
      let close = 1.-smoothstep(.04,.18,px.x);
      s.slope.x += .8*close*(step(.1,rib)-step(.25,rib)-step(.55,rib)+step(.7,rib));
      s.base *= 1.+.37*line(side.x,.2,px.x);
      // Service cabinets and their risers stay fixed to a particular
      // section of cladding. Dissolve each when the opening is unresolved.
      let boxGrid = coord/vec2f(5.1,6.8);
      let cabinet = hash(floor(boxGrid)+variation);
      let show = step(.63,cabinet)*(1.-smoothstep(.12,.51,wide));
      if (show>0.) {
        let offset = (fract(boxGrid)-vec2f(.36+.3*fract(cabinet*19.),.28+.43*fract(cabinet*13.)))*vec2f(5.1,6.8);
        let face = rect(offset,vec2f(.38,.29),px);
        let inside = rect(offset,vec2f(.32,.23),px);
        let grill = stripe(offset.y/.058,.24,px.y/.058);
        let vent = mix(vec3f(.119,.14,.156),vec3f(.091,.10,.113)*(.48+grill),inside);
        let conduit = line(abs(offset.x)-.183,.025,px.x)*step(.0,offset.y);
        s.base *= 1.-.49*conduit*show;
        s.base = mix(s.base,vent,face*show);
        s.sky *= 1.-.27*show*rect(offset+vec2f(.019,.085),vec2f(.429,.32),px);
      }
      s.metal = .25;
      s.rough = .55;
    }
  } else {
    var chart = vec2f(1.);
    if (kind==8) { chart = textureSampleGrad(contact,contactSampler,input.grade.xy,chartX,chartY).rg; }
    // Signs span arbitrary dimensions. Choose the atlas mip from the
    // authored UVs, independently of the metre scale of the backing plate.
    let ratio = vec2f(1.,${decalHeight / (decalWidth / decalColumns)}.);
    let footprint = max(length(du*ratio),length(dv*ratio));
    s = equipment(s,q,px,kind,part,paint,chart,max(footprint,.0001));
  }

  // Two filtered scales of runoff, dust on upward faces, and mineral
  // bloom at foot level. Actual wetness is applied by the lighting pass.
  let dirt = smoothstep(.38,.84,streak.b+.3*(weather.a-.5));
  let foot = 1.-smoothstep(.05,1.2,input.profile.x);
  let mineral = weather.a-.5;
  let ageing = 1.-s.glass;
  s.base *= 1.+(.22*mineral+.34*(streak.a-.5)-.19*dirt)*ageing;
  s.base = mix(s.base,vec3f(.2,.085,.045),oxide*(.12+.25*facing+.2*foot)*ageing);
  let snow = frost*(.42*facing+.14*foot)*ageing;
  s.base = mix(s.base,vec3f(.62,.66,.7),snow);
  s.rough += (.14*mineral+.09*dirt)*ageing+.27*snow;
  s.slope += (weather.rg-.5)*.081*ageing*(1.-smoothstep(.004,.06,wide));
  var normal = n+axis*s.slope.x+up*s.slope.y;

  // The signed UV frame only exists on real panel boundaries. Project it
  // back to metres before rolling the return into the side of the sheet.
  if (input.panel.x < -1.5 && wide < .035) {
    let x = cross(slopeY,n);
    let y = cross(n,slopeX);
    let gx = x*du.x+y*dv.x;
    let gy = x*du.y+y*dv.y;
    let extent = max(vec2f(1e-12),vec2f(length(gx),length(gy)));
    let edge = min(decal,1.-decal)*(abs(dot(x,slopeX))/extent);
    let u = edge.x < edge.y;
    let bevel = line(min(edge.x,edge.y),select(.0047,.008,kind==14),wide)*(1.-smoothstep(.005,.035,wide));
    let direction = select(gy/extent.y,gx/extent.x,u)*sign(select(decal.y,decal.x,u)-.5);
    normal += direction*sign(dot(x,slopeX))*.72*bevel;
    s.light *= 1.-.46*bevel;
  }
#ifdef INSPECTION
  fragmentOutputs.color = vec4f(inspect(s,normalize(normal)),1.);
#else
  fragmentOutputs.fragData0 = vec4f(pow(max(s.light,vec3f(0.)),vec3f(1./2.2)),0.);
  fragmentOutputs.fragData1 = encodeNormal(normalize(normal));
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(s.base)),clamp(s.rough,.04,1.));
  fragmentOutputs.fragData3 = vec4f(s.metal,s.sun,s.sky,select(1.,2.,s.glass>.5)/255.);
#endif
}
`

export const industrialSurface = { vertexSource, fragmentSource }
