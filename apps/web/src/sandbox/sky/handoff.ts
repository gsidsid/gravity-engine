/** Bring a newly available weather map into the picture once. The first
 * frame starts at zero even if loading blocked the previous frame. Later
 * weather changes already interpolate the map itself. */
export function arrival() {
  let last: number | undefined, progress = 0
  return (available: boolean, seconds: number) => {
    if (!available) {
      last = undefined
      return (progress = 0)
    }
    if (last !== undefined) progress = Math.min(1, progress + Math.max(0, Math.min(0.1, (seconds - last) / 0.45)))
    last = seconds
    return progress * progress * (3 - 2 * progress)
  }
}

/** Cloud layers use the same ray length in kilometres on both sides of
 * the change from local weather to the planet chart. */
export const region = 'float localCloud(float t){return 1.-smoothstep(40.,60.,t);}'

/** Vary the length of a stride continuously, including when an extra
 * sample enters at the far end of the ray. */
export const bankWalk = `
float bankSamples(float seen,float slant){
  float regular=14.-5.*smoothstep(.62,1.28,seen)-4.*smoothstep(2.8,4.05,seen);
  return mix(24.,regular,smoothstep(.17,.26,slant));
}
`
