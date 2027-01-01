// The frame lighting pass already owns reflected light. This surface adds
// only the station's painted markings and local powered lights.
export const dock = /* wgsl */ `
var marks: texture_2d<f32>;
var marksSampler: sampler;

fn coatTexture(q: vec2f, dx: vec2f, dy: vec2f) -> vec4f {
  let uv = vec2f(.253,.753)+.244*fract(q);
  return textureSampleGrad(marks,marksSampler,uv,.244*dx,.244*dy)-.5;
}

fn stationAt(skin: Finish, p: vec3f, uv: vec2f, kind: f32, px: f32) -> Finish {
  var s = skin;
  let atlas = textureSample(marks,marksSampler,uv).rgb;
  let panel = uv*1024.;
  let signboard = all(floor(uv*4.)==vec2f(2.));
  let sheet = vec2f(1024.,1280.);
  let at = select(panel,vec2f((panel.x-512.)*3.359,panel.y+512.),signboard)/sheet;
  let label = readPrint(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,sheet,at,dpdx(at),dpdy(at));
  s.base *= atlas*atlas*(1.-label.a)+label.rgb;
  let q = vec2f(p.x+.317*p.y,p.z+.761*p.y)*.32;
  let dx = dpdx(q);
  let dy = dpdy(q);
  if (kind>3.5) {
    let signal = select(1.,.24+uniforms.beacon*1.35,kind>5.5);
    return Finish(vec3f(.1),.4,0.,1.,s.n,s.base*signal*4.,1.);
  }
  if (kind>2.5) {
    s.id = 2.;
    s.metal = 0.;
    s.base = vec3f(.01,.013,.016);
    s.rough = select(.12,.02,kind<3.125);
  } else {
    // At a distance, the porcelain and foil keep their mean reflectance
    // without the three additional trilinear reads per fragment.
    var fine = vec4f(0.);
    var broad = vec4f(0.);
    if (px<.14) {
      let f = vec2f(.47,.98);
      fine = coatTexture(q*f,dx*f,dy*f)*(1.-smoothstep(.04,.14,px));
    }
    if (px<.8) {
      broad = coatTexture(q*.073,dx*.073,dy*.073)*(1.-smoothstep(.24,.8,px));
    }
    let grain = fine.g*s.metal+fine.r*.51;
    let weather = dot(broad.ba,vec2f(.6,.7));
    s.rough = clamp(s.rough+.087*grain+.126*weather,.116,.86);
    s.base *= .978+.123*grain+.154*weather;
    s.n += vec3f(fine.r,broad.g,fine.g)*(.035+.04*s.metal);
    if (kind>1.5) {
      var pleats = vec4f(0.);
      if (px<.32) {
        pleats = coatTexture(q*.243,dx*.243,dy*.243)*(1.-smoothstep(.1,.32,px));
      }
      s.n += vec3f(fine.b+pleats.a,pleats.b-fine.a,pleats.a+fine.a)*.88;
      s.base *= vec3f(1.25,.75,.295)*(1.08+.37*pleats.a);
      s.rough = clamp(.32+.21*pleats.b,.22,.53);
      s.metal = .95;
    } else if (kind<1.) {
      let cell = fract(uv*4.);
      let d = min(cell,1.-cell);
      let joint = exp(-min(d.x,d.y)*28.);
      let stain = smoothstep(-.15,.388,weather+.32*grain);
      let oxide = (.13+.261*stain)*joint+.17*(1.-s.ao);
      s.base *= 1.-vec3f(.707,.836,.895)*oxide;
      s.rough = clamp(s.rough+.164*oxide-.093*stain,.22,.719);
      s.n += vec3f(fine.a,fine.b,weather)*joint*.084;
    }
  }

  let radius = length(p.xy);
  let port = exp(-abs(radius-5.23)*.66-abs(p.z-39.8)*.34);
  let band = exp(-abs(radius-81.2)*.61)*smoothstep(6.,9.,abs(p.z));
  let axis = abs(p.xy);
  let lobe = vec3f(max(axis.x,axis.y),min(axis.x,axis.y),p.z);
  let light = lamp(lobe,vec3f(8.88,0.,40.34),1.498);
  let latch = vec3f(.196,.351,.491)+uniforms.beacon*vec3f(.846,.143,.058);
  s.glow = .6*(vec3f(.038,.153,.22)*port+vec3f(.078,.044,.019)*band+latch*light*(.316+.91*s.base));
  return s;
}
`
