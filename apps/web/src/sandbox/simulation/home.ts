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

/** The ground and weather belong to the planet. A port's rail corridors,
 * street furniture and dispatch roster use the construction seed recorded
 * on its own lease, including on the globe shared with other ports. */
export function designSeed(world: {theme:Theme, seed:number, port:boolean, place?:Place, globe?:true}) {
 const at=world.place
 if (!world.globe || !world.port || !at) return world.seed
 return ports.find(p=>p.layout===world.theme&&p.place[0]===at[0]&&p.place[1]===at[1])?.seed??world.seed
}
