/** The visible marker, its halo and the light on nearby walls pulse together. */
export const lampPulse = /* wgsl */ `
fn lampLevel(mode: f32, t: f32) -> f32 {
  if (mode > 2.5) {
    let pulse = max(0.,cos((mode-3.)*18.84956+t*9.));
    return .72+1.02*pow(pulse,9.);
  }
  if (mode > 1.5) { return .89+.145*cos(t*3.); }
  if (mode > .5) { return .28+.82*pow(max(0.,cos(t*4.+(mode-1.)*12.56637)),8.); }
  return 1.;
}
`
