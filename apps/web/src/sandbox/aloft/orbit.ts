import moon from '../../../../../worlds/moon.json' with {type:'json'}
import type {Triple} from '../simulation/schema.ts'

/** Where the Moon stands when a flight begins, in turns from the axis that
 * longitudes start at, and how far its path leans from the equator. */
const start=.07,lean=.21

/** The Moon as seen from a place in open space, `from` in metres from the
 * middle of the planet: its direction, the sine of its half width, and its own
 * axes. It turns once in an orbit, so its prime meridian faces the planet. */
export function moonAt(seconds:number,from:Triple){
 const turn=2*Math.PI*(start+seconds/moon.orbit.period_s),[s,c]=[Math.sin(turn),Math.cos(turn)]
 const [tilt,level]=[Math.sin(lean),Math.cos(lean)]
 const out:Triple=[-c,-s*level,-s*tilt],north:Triple=[0,-tilt,level]
 const east:Triple=[north[1]*out[2]-north[2]*out[1],north[2]*out[0]-north[0]*out[2],north[0]*out[1]-north[1]*out[0]]
 const way=out.map((v,i)=>-v*moon.orbit.radius_m-from[i]) as Triple
 const far=Math.hypot(...way)
 return {way:way.map(v=>v/far) as Triple,radius:moon.radius_m/far,axes:[east,north,out] as [Triple,Triple,Triple]}
}
