import home from '../../../../../worlds/home.json' with {type:'json'}
import type {Place,Theme} from './worlds.ts'

// The home planet and what people put on it. The engine includes the same
// file. How to add something: docs/design/places.md.

/** The seed of the planet that flights land on. */
export const homeSeed:number=home.seed
/** A spaceport. Its layout names the files it is built from. */
export type Port={id:string,name:string,layout:Theme,seed:number,place:Place}
type Entry={id:string,kind:string,name:string,at:number[],data?:{layout:string,seed:number}}
export const ports:readonly Port[]=(home.places as Entry[]).flatMap(({id,kind,name,at,data})=>
 kind==='spaceport'&&data?[{id,name,layout:data.layout as Theme,seed:data.seed,place:at.map(v=>Math.round(v*1e6)) as Place}]:[])
