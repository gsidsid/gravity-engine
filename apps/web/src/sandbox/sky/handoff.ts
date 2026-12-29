/** A first chart behind the opaque launch cover can light the very
 * first flight frame. In an exposed flight ease it in, even after a
 * stall. Later weather changes already interpolate the map itself. */
export function arrival() {
  let last: number | undefined, progress = 0
  return (available: boolean, seconds: number, preparing = false) => {
    if (!available) {
      last = undefined
      return (progress = 0)
    }
    if (preparing) progress = 1
    else if (last !== undefined) progress = Math.min(1, progress + Math.max(0, Math.min(0.1, (seconds - last) / 0.45)))
    last = seconds
    return progress * progress * (3 - 2 * progress)
  }
}

/** Cloud layers use the same ray length in kilometres on both sides of
 * the change from local weather to the planet chart. */
export const region = 'float localCloud(float t){return 1.-smoothstep(40.,60.,t);}'

/** Keep terrain clipping independent of motion reprojection. The latter
 * may follow a cloud once it becomes more opaque than the ground. */
export const terrainClip = `
float groundSeat(bool ground,float km,float b,float distanceKm){
  if(!ground)return 0.;
  // Store the range only well inside the disc. At 50 km even the
  // smaller planet has b*b-c > .07 here, safely away from the limb.
  return km<50.&&b>.42?1.+distanceKm:1.;
}
float terrainLimit(float visibleKm,float seat){return max(visibleKm,seat-1.);}
`

/** The orbital camera meters the sunlit cloud tops. Its view of the
 * column must still match the light and shadow seen below the deck. */
export const cloudExposure = `
// Follow the rain thresholds used for storm formation in the planet view.
// Retain the original exposure in dry air and light rain.
float stormExposure(float rain){return smoothstep(.25,.75,rain);}
vec4 cloudTop(vec4 bank,float altitude,float roof,float up,float rain){
  // Rain in the pilot's column cuts up to 70% of direct light in
  // cloudLight. Ease out that loss in the upper camera's exposure,
  // leaving the physical light, density and transmission alone.
  float above=altitude-max(12.,roof);
  float open=.7*rain*stormExposure(rain)*smoothstep(0.,18.,above)*smoothstep(0.,.3,up);
  if(open>0.){
    // The shoulder is on the cloud colour, before coverage. Highlights
    // stay in range. Leave traces that round to clear in half precision
    // untouched up to the planet's .004 threshold for a visible bank.
    float body=1.-bank.a;
    vec3 value=clamp(bank.rgb/max(.001,body),0.,1.);
    bank.rgb/=1.-open*smoothstep(.001,.004,body)*(1.-value);
  }
  return bank;
}
vec3 betweenSkies(vec3 globe,vec3 local,float share,float rain){
  // Both skies are display colours. Crossfade their intensities to
  // avoid artificially darkening an overcast sky at twilight.
  vec3 color=mix(globe,local,share);
  if(share>=1.||rain<=.25)return color;
  vec3 exposed=sqrt(mix(globe*globe,local*local,share));
  return mix(color,exposed,stormExposure(rain));
}
`

/** Vary the length of a stride continuously, including when an extra
 * sample enters at the far end of the ray. */
export const bankWalk = `
float bankSamples(float seen,float slant){
  float regular=14.-5.*smoothstep(.62,1.28,seen)-4.*smoothstep(2.8,4.05,seen);
  return mix(24.,regular,smoothstep(.17,.26,slant));
}
`

/** A smooth zoom can cross hundreds of metres between frames. Permit an
 * extended shutter only when the last two displacements agree. A change
 * of half the shorter step, a stop or a reversal has no support. */
export function cloudContinuity(current: ArrayLike<number>, previous: ArrayLike<number>) {
  let delta = 0, a = 0, b = 0
  for (let i = 0; i < 3; i++) {
    delta += (current[i] - previous[i]) ** 2
    a += current[i] ** 2
    b += previous[i] ** 2
  }
  const shorter = Math.min(a, b)
  return shorter > 0 ? Math.max(0, 1 - 4 * delta / shorter) ** 2 : 0
}

/** A point every third pixel along each axis. At 1080p this traces the
 * same number of rays as every fourth pixel, with nine frames between
 * direct samples of a point instead of sixteen. The planet itself uses
 * its own four-phase reconstruction and retains its resolution. */
export const cloudBlock = 3
export const cloudTurns = (block: number) =>
  block === 2
    ? ([[0, 0], [1, 1], [1, 0], [0, 1]] as const)
    : ([[0, 0], [2, 2], [0, 2], [2, 0], [1, 1], [0, 1], [2, 1], [1, 0], [1, 2]] as const)

export function cloudGrid(width: number, height: number, block: number) {
  const maxPixels = block === 2 ? 2.1e6 : 1440 * 810
  const share = Math.min(1, Math.sqrt(maxPixels / (width * height))) / block
  return [width, height].map((v) => Math.max(4, Math.ceil(v * share)))
}
