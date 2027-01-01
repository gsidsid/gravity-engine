// Both views use the same laminated impact profile. Bent radial lines
// and the edge of the spall narrow under a pixel before disappearing.
// q and px are in units of the damaged radius on this pane.
export const fracture = /* wgsl */ `
fn spall(q: vec2f, pixel: f32, seed: f32) -> f32 {
  let r = length(q);
  if (r>=1.) { return 0.; }
  let px = max(.003,pixel);
  let angle = atan2(q.y,select(q.x,.00001,r<.00001))*1.114085+seed;
  let k = floor(fract(angle/7.)*7.);
  let reach = .49+.48*hash(vec2f(k,seed));
  let split = .23+.27*hash(vec2f(k+12.,seed));
  let elbow = (hash(vec2f(k+7.,seed))-.5)*.76;
  let spoke = fract(angle)-.5+elbow*(max(0.,r-split)-1.32*max(0.,r-split-.18));
  let edge = abs(spoke)*r*.898;
  let line = (1.-smoothstep(.003,.01+.6*px,edge))*min(1.,.021/px);
  let nick = r+.035*cos(6.2831853*angle);
  let pit = 1.-smoothstep(.03,.13+.42*px,nick);
  let rim = 1.-smoothstep(.016,.085+px,abs(nick-.18));
  let chip = .67*pit+.21*rim+.64*line*(1.-smoothstep(.35,reach,r));
  return min(.76,chip)*min(1.,.4/px);
}
`
