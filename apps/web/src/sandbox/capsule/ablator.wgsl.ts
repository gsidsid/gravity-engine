// Rings of blocks on the spherical nose. A missing layer exposes laminate.
// Local +X is forward. The shape holds centre, radius and pitch in metres.
export const ablator = /* wgsl */ `
struct Ablator {
  albedo: vec3f, rough: f32, ao: f32, bump: vec3f, lag: f32,
}
fn ablatorAt(p: vec3f, n: vec3f, shape: vec3f, left: f32, px: f32) -> Ablator {
  let radius = shape.y;
  let pitch = shape.z;
  let r = max(length(p.yz),.0001);
  let bend = atan2(r,p.x-shape.x);
  let m = bend*radius/pitch;
  let ring = floor(m+.5);
  let girth = 6.2831853*sin(min(ring*pitch/radius,1.5708))*radius;
  let count = max(1.,floor(girth/(pitch*1.22)+.5));
  let turn = atan2(p.z,p.y)*.15915494+.5+hash(vec2f(ring,3.7));
  let a = fract(turn)*count;
  let id = vec2f(ring,floor(a));
  let uv = vec2f(m-ring,fract(a)-.5);
  var side = (.5-abs(uv))*vec2f(pitch,6.2831853*r/count);
  if (count<1.5) { side.y = 1.; }
  let gap = .0022+.0016*hash(id+9.1);
  let seen = 1.-smoothstep(.004,.03,px);
  let joint = min(side.x,side.y);
  let filler = (1.-smoothstep(gap,gap+.0012+px,joint))*mix(min(1.,3.*gap/(px+gap)),1.,seen);
  let batch = hash(id+21.3);
  let other = hash(id+47.9);

  // Streaks widen as the nose flares. Attenuate their highest frequencies
  // before sampling so distant shields skip all unresolved fibre detail.
  let radial = p.yz/r;
  let broad = weathered(p*vec3f(2.3,2.9,2.9)+3.1,px*2.6);
  let pole = smoothstep(.02,.3,r/radius);
  let drag = mix(.5,mottling(vec3f(radial*13.,bend*radius*1.7)),pole);
  let trail = mix(.5,mottling(vec3f(radial*47.,bend*radius*2.3)),pole);
  var hair = .5f;
  var fibre = .5f;
  var pores = .5f;
  if (px<.014) {
    hair = mix(.5,mottling(vec3f(radial*139.,bend*radius*3.1)),pole*(1.-smoothstep(.003,.014,px)));
  }
  if (px<.004) { fibre = mix(mottling(p*vec3f(410.,330.,370.)),.5,smoothstep(.0008,.004,px)); }
  if (px<.01) { pores = mix(mottling(p*137.+5.),.5,smoothstep(.002,.01,px)); }
  let dragged = .4*drag+.35*trail+.25*hair;
  let spent = 1.-saturate(left);
  let front = 1.-smoothstep(.25,2.1,bend);
  let burn = saturate(spent*(1.35+.75*front)+(broad-.5)*.55*smoothstep(0.,.15,spent)
    +(drag-.5)*.3*smoothstep(0.,.2,spent)+.12*(other-.5)*spent);

  let tan = mix(vec3f(.27,.205,.14),vec3f(.34,.28,.21),batch)*(.76+.2*other+.28*broad)*(.93+.14*fibre);
  let fresh = mix(tan,vec3f(.15,.11,.08),.45*smoothstep(.62,.8,broad)*(1.-front));
  let baked = vec3f(.13,.066,.032)*(.8+.4*batch);
  let coal = mix(vec3f(.026,.023,.022),vec3f(.052,.047,.044),.6*batch+.4*pores);
  var c = mix(fresh,baked,smoothstep(.03,.28,burn));
  c = mix(c,coal,smoothstep(.2,.52,burn));
  let grey = smoothstep(.4,.78,dragged+.1*(pores-.5)+.22*(broad-.5))*smoothstep(.3,.8,burn);
  c = mix(c,vec3f(.23,.215,.2)*(.7+.5*fibre),grey*.42);
  let putty = mix(vec3f(.17,.145,.12),vec3f(.045,.04,.038),smoothstep(.05,.4,burn));
  c = mix(c,putty,filler);
  var craze = 0.f;
  if (px<.016 && burn>.45) {
    let seam = abs(mottling(p*vec3f(31.,37.,34.)+batch*9.)-.5);
    craze = (1.-smoothstep(0.,.028+px*9.,seam))*smoothstep(.45,.8,burn)*(1.-smoothstep(.004,.016,px));
  }
  c *= 1.-.6*craze;
  let bare = 1.-smoothstep(.02,.1,left+.3*(broad-.5)+.12*(dragged-.5)+.05*(batch-.5));
  c = mix(c,vec3f(.07,.058,.047)*(.75+.5*fibre)*(.6+.8*dragged),bare);
  let rough = mix(mix(.72,.93,smoothstep(.1,.5,burn)),.62,bare)+.05*(pores-.5);
  let ao = 1.-.42*filler*(1.-smoothstep(.3,.8,burn))-.35*craze;

  let lip = .011+.012*burn;
  var slope = -sign(uv)*(1.-smoothstep(vec2f(gap),vec2f(lip),side))*(1.-filler)
              *mix(.55,.3,smoothstep(.2,.6,burn));
  if (count<1.5) { slope.y = 0.; }
  slope = slope*seen+(vec2f(batch,other)-.5)*.02+vec2f(pores-.5,fibre-.5)*mix(.1,.34,burn);
  let down = normalize(vec3f(-sin(bend),cos(bend)*radial));
  let around = vec3f(0.,-radial.y,radial.x);
  let bump = -(down*slope.x+around*slope.y)*smoothstep(0.,.35*pitch,r);
  let lag = (batch-.5)*.04+(broad-.5)*.2+(dragged-.5)*.16+.06*filler*seen+.05*craze-.04*grey;
  return Ablator(c,rough,ao,bump-n*dot(bump,n),lag);
}
`
