import home from '../../../../../worlds/home.json' with {type:'json'}
import type {Place,Theme} from './worlds.ts'

// The home planet and what people put on it. The engine includes the same
// file. How to add something: docs/design/places.md.

/** The seed of the planet that flights land on. */
export const homeSeed:number=home.seed
/** A spaceport. Its layout names the files it is built from. */
export type Port={id:string,name:string,layout:Theme,seed:number,place:Place}
export const ports:readonly Port[]=home.places.filter(p=>p.kind==='spaceport').map(({id,name,at,data})=>
 ({id,name,layout:data.layout as Theme,seed:data.seed,place:at.map(v=>Math.round(v*1e6)) as Place}))
