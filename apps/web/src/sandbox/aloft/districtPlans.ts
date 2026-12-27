/** The release includes every port. During development, a flight can
 * extend its overview with one approached city at a time. */
// The signed, inverse-hyperbolic-sine chart samples the first roads at
// 10.7 m. A uniform grid at the same footprint cost would give 89.6 m.
export const districtSize = 2560
export const districtCore = 3200
export const districtExtent = 114688
// This overview is the second mip of each detailed survey. Distant
// orbits retain every city. Only a flight near one city reads the rest.
export const districtOverview = districtSize / 4
type Plan = { overview:string, sites:readonly string[], local?:boolean }
export const districts: Plan | undefined = undefined

// Radius of a detailed patch, plus the finest texel of the overview
// projected at the output lens. Include a short lead at 4x approach
// speed, and keep an incoming map through a shallow course reversal.
export function approachLayer(axes:readonly (readonly number[])[], below:readonly number[],
  altitude:number, radius:number, pixel:number, previous:number) {
  let distance=Infinity, layer=-1
  for (let i=0;i<axes.length;i++) {
    const v=axes[i]
    const d=Math.hypot((radius+altitude)*below[0]-radius*v[0],
      (radius+altitude)*below[1]-radius*v[1],(radius+altitude)*below[2]-radius*v[2])
    if(d<distance){distance=d;layer=i}
  }
  const cell=2*Math.asinh(districtExtent/districtCore)*districtCore/districtOverview
  const reach=Math.SQRT2*districtExtent+cell/Math.max(1e-6,pixel)+2140*6
  return distance < reach*(previous===layer?1.28:1)?layer:-1
}
