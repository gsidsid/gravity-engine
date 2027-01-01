// Finish.shutter is the fraction of a frame covered by the streak.
// Convert a fixed 2 ms exposure at each draw. The SDK limits the half
// streak in display pixels, independently of temporal reconstruction.
export const halfStreak = 1.1

export class FlightShutter {
  private width = 0
  private height = 0
  private open = false

  advance(width: number, height: number, ms: number, active: boolean, cut: boolean) {
    const usable = active && ms > 0 && ms <= 100
    const continuous = this.open && usable && !cut && this.width === width && this.height === height
    this.open = usable
    this.width = width
    this.height = height
    return continuous ? Math.min(8, 2 / ms) : 0
  }
}

export function exterior(mode: string | undefined, band: string | undefined, running: boolean,
                         cabin: number, view: number, reduced: boolean) {
  return running && mode === 'flight' && band === 'ship' && !cabin && !view && !reduced
}

// resolve.slang's standard opticsGather searches eight nearby surfaces
// and takes sixteen samples for a wide streak. For this short exposure,
// approximate the same centred box by matching its variance (r² / 3)
// between the axial and diagonal neighbours. A stationary or invalid
// centre never borrows motion from a foreground surface. Both ends must
// belong to a compatible depth and movement in both frames.
const shortExposure = /* wgsl */ `
fn flightPair(p: vec2i, axis: vec2i, motion: vec4f, raw: vec3f, sharp: vec3f) -> vec3f {
  let va = jf(p - axis);
  let vb = jf(p + axis);
  let depth = max(abs(va.zw - motion.zw), abs(vb.zw - motion.zw)) / motion.zw;
  let velocity = max(abs(va.xy - motion.xy), abs(vb.xy - motion.xy)) * b.aa.xy;
  let matchDepth = 1. - smoothstep(.008, .035, max(depth.x, depth.y));
  let matchMotion = 1. - smoothstep(.35, 1.5, max(velocity.x, velocity.y));
  let a = textureLoad(eN, p - axis, 0);
  let c = textureLoad(eN, p + axis, 0);
  let opaque = smoothstep(.96, 1., min(a.w, c.w));
  // Only attenuate contrast supported by both the sharp reconstruction
  // and the current sample. Never blur a perpendicular detail merely
  // because it falls between two rows of the reduced raster.
  let average = gM(.5 * (a.xyz + c.xyz));
  let delta = average - raw;
  let change = clamp(average - sharp, min(delta, vec3f(0.)), max(delta, vec3f(0.)));
  return change * (matchDepth * matchMotion * opaque);
}

fn flightStreak(p: vec2i, motion: vec4f, raw: vec4f, sharp: vec3f) -> vec3f {
  // Gravity uses 65000 for the open sky. The support of the jittered
  // scene sample must stay on the image, including both ends of a pair.
  let path = motion.xy * b.aa.xy * (.5 * b.gH.z);
  let size2 = dot(path, path);
  let scale = ro();
  if (size2 <= .01 * scale * scale || b.bt.x <= 0. || raw.w < .995 ||
      any(motion.zw <= vec2f(0.)) || any(motion.zw > vec2f(63000.)) ||
      any(p <= vec2i(0)) || any(p >= vec2i(b.aa.xy) - 1)) { return sharp; }
  let major = abs(path.x) >= abs(path.y);
  let axis = select(vec2i(0,1), vec2i(1,0), major);
  let diagonal = vec2i(1, select(-1, 1, path.x * path.y >= 0.));
  let slope = min(abs(path.x), abs(path.y)) / max(abs(path.x), abs(path.y));
  let along = flightPair(p, axis, motion, raw.xyz, sharp);
  let across = flightPair(p, diagonal, motion, raw.xyz, sharp);
  let limit = qV();
  let variance = min(size2, limit * limit) / 3.;
  // At 45° the samples are sqrt(2) pixels away. Interpolate to that
  // direction continuously, with no whole-screen speed threshold.
  return sharp + mix(along, .5 * across, slope) * (variance * smoothstep(.01, .09, size2 / (scale * scale)));
}
`

/** Specialize only the pinned linear temporal resolve, downstream of
 * its sharp history write. Keep the SDK path for defocus or longer lenses. */
export function shutterShader(name: string, source: string) {
  if (name !== 'physical-temporal-linear-resolve-ps.wgsl') return source
  const site = 'q.mv=vec4<f32>(aB,gD);if(qH()){aB=qz(io,aB).xyz;}'
  const grid = 'var im:bool=((b.ak.w)>=4.0f);'
  if (source.indexOf(site) < 0 || source.indexOf(site) !== source.lastIndexOf(site) ||
      source.indexOf(grid) < 0 || source.indexOf(grid) !== source.lastIndexOf(grid) ||
      !source.includes('fn qV()->f32{return clamp(b.gH.w,1.0f,32.0f)*ro();}') ||
      source.includes('fn flightStreak('))
    throw Error('Review the RaySynapse short shutter resolve')
  // Zero preserves the dynamic camera for first use, long streaks and
  // defocus. Otherwise the driver can drop the unused reconstruction
  // program from this full-screen fragment, even on paused frames.
  return 'override flightGrid: u32 = 0u;\n' + shortExposure + source
    .replace(grid, 'let im = flightGrid == 2u || (flightGrid == 0u && b.ak.w >= 4.);')
    .replace(site, /* wgsl */ `
    q.mv = vec4f(aB, gD);
    if (qH()) {
      if (flightGrid != 0u || (b.gH.y == 0. && b.gH.w <= 1.5)) { aB = flightStreak(H, ac, cG, aB); }
      else { aB = qz(io, aB).xyz; }
    }
  `)
}
