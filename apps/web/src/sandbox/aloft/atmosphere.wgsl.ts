/** Sunlight in radii of the planet or local kilometres inside the air. */
export const sunlight = /* wgsl */ `
// Schueler, GPU Gems 3. Height and radius in scale heights. The
// downward half ray folds around its lowest point in the atmosphere.
fn column(x: f32, h: f32, c: f32) -> f32 {
  let k = sqrt(1.5707963*(x+h));
  let up = k/((k-1.)*abs(c)+1.)*exp(-h);
  if (c>=0.) { return up; }
  let low = sqrt(max(0.,1.-c*c))*(x+h);
  return 2.*sqrt(1.5707963*low)*exp(min(x-low,18.))-up;
}
const airy = rayleigh*.8;
const blueing = airy*8.;
fn sunAt(km: f32, c: f32, hazing: f32) -> vec3f {
  let air = column(uniforms.planetKm*.125,km*.125,c);
  let haze = column(uniforms.planetKm*.7,km*.7,c)*hazing;
  return exp(-air*(blueing+vec3f(.004,.012,.001))-haze);
}
`
