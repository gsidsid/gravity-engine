// Past 1 km forestLight() already shades the continuous canopy with
// seasonal colour, relief, glades, bank coverage and crown shadows. Hand
// small closed crowns over to it by projected size. Give even a sapling
// the full transition. Telephoto views retain the original survey edge.
export const standDetail = /* wgsl */ `
fn standEnd(heightInPixelsAtOneMetre: f32) -> f32 {
  return clamp(heightInPixelsAtOneMetre/3.5,1350.,3860.);
}

// Shoreline sedge is authored as dense, overlapping cards. At the
// smallest size, one in four represents its neighbours. Use the
// permanent scatter seed, never a draw index or a frame sample.
const reedLimit = 1.4;
fn reedGroup(seed: f32) -> bool {
  return fract(seed * 113.913) < .25;
}
`

// RaySynapse v0.1.0-alpha.14 engine/device/shaders/clusters.slang::fits,
// specialised for a rigid site and a perspective lens. See assets/LICENSE.
// Gravity grows its trees in flight. The coarse representation is an
// existing survey of the same tree, so changing detail never uploads a
// new model, changes its depth plane or requires a worker round trip.
export const crownDetail = /* wgsl */ `
${standDetail}
fn reedShare(height: f32, grain: f32, d: f32) -> f32 {
  return 1. - smoothstep(reedLimit,2.6,height/max(1e-7,grain*d));
}

fn standShare(tall: f32, grain: f32, d: f32) -> f32 {
  let pixels = tall/max(1e-7,grain);
  let begin = clamp(pixels/12.,720.,2900.);
  return smoothstep(begin,standEnd(pixels),d);
}

fn profileShare(centreW: f32, radius: f32, height: f32, grain: f32, elevation: f32) -> f32 {
  // Nearest point on the bounding sphere. Inverse pixels per metre is
  // grain * depth. The smallest lobe we drop is about 1/30 of a tree.
  let depth = max(0.,abs(centreW) - radius);
  let footprint = grain*depth/max(.001,height);
  // Fade over the error band. Overhead views can see through the crown
  // and need the original volume even at a small projected size.
  return smoothstep(1./36.,1./25.,footprint)*(1. - smoothstep(.55,.75,elevation));
}
`

// Sample one measured side instead of tracing the entry point through
// the crown and growing subpixel leaves. Retain the species, seasonal
// colour, stem, wind, neighbour shadows and the two different radii.
export const crownProfile = /* wgsl */ `
fn profile(grain: f32, dx: vec2f, dy: vec2f) -> Crown {
  let plane = fragmentInputs.plane;
  let form = fragmentInputs.form;
  let hue = fragmentInputs.hue;
  let wood = fragmentInputs.wood;
  let nearby = fragmentInputs.nearby;
  let kind = fragmentInputs.kind;
  let span = fragmentInputs.span;
  let view = fragmentInputs.view;
  let side = fragmentInputs.cardAt;
  let right = normalize(vec2f(view.z + 1e-5,-view.x));
  let pixel = max(1e-6,max(length(dx),length(dy)));
  let cone = kind.y > .5;
  let genes = kind.w > .5;
  let h = span.y + plane.y*side.y;
  if (h < -.01 || h > span.x) { discard; }
  let x = plane.x - dot(axisAt(h),right);
  let level = Detail(u32(form.w + .5)*40503u,pixel,0.,0.);
  let found = crownAtSide(side.x + select(.5,0.,x > 0.),h,level);
  let edge = found.x - abs(x);
  let third = fract(grain*13.7 + .71);
  let trunk = wood.w*max(0.,1. - h);
  var stem = false;
  if ((edge <= 0. || third < .8*hue.w) && abs(x) < trunk + .5*pixel) {
    // Use the volume's 64-tap strip for stems narrower than one pixel.
    let row = select(fragmentInputs.position.x,fragmentInputs.position.y,abs(dx.x) > abs(dy.x));
    let tap = fract((27.*row + 25.*uniforms.tick + form.w)/64.) - .5;
    stem = abs(x + tap*pixel) < trunk;
  }
  // Integrate broadleaf gaps while the spread of a spray is still
  // visible. The volume also drops its final spray at .071 per pixel.
  let measured = fragmentInputs.own.x > .5;
  let gaps = select(0.,select(.12,.16,measured),kind.x < .5 && !cone)*(1. - smoothstep(.035,.071,pixel));
  let total = smoothstep(-.6*pixel,.6*pixel,edge)*mix(.72,1.,min(1.,found.y*2.))*(1. - hue.w*.62)*(1. - gaps);
  if (!stem && total <= third*.98 + .01) { discard; }
  let rim = saturate(found.x/max(.02,form.x*select(select(.27,kind.z,genes),.165,cone)));
  let arc = clamp(x/max(.005,found.x),-1.,1.);
  let face = view*sqrt(max(0.,1. - arc*arc));
  let lift = select(.34 + 1.7*(h - .4),.52,cone);
  let rounded = normalize(face + vec3f(right.x*arc,lift,right.y*arc));
  let rough = vec3f(fract(grain*31.7),fract(grain*57.3),fract(grain*83.1)) - .5;
  let normal = normalize(rounded + .5*rough);
  let twig = !stem && fract(grain*7.31 + .37) < hue.w;
  let ink = crownInk(h,rim,0.,stem,twig);
  let neighbours = mix(mix(nearby.x,nearby.y,saturate((h - .25)/.3)),nearby.z,saturate((h - .55)/.3));
  let shade = span.w*(1. - smoothstep(.08,.72,h));
  // Measured crowns can include hollows through which we see the
  // shaded interior. Mean species profiles carry a solid exterior.
  let direct = select(.436,.32,measured) + .24*rim + .2*dot(rounded,uniforms.sun);
  let body = mix(vec2f(direct,(.55 + .45*rim)*(.62 + .38*h)),vec2f(1.),.65*hue.w);
  let light = fragmentInputs.lightAt*body*vec2f((1. - .57*shade)*neighbours,1. - .18*shade);
  let bare = stem || twig;
  return Crown(Plant(normal,ink,select(.55,.9,bare),light,!bare,1.),Frost());
}
`
