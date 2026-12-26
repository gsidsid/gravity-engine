import type {WorldKey} from '../simulation/worlds.ts'

export type AloftRequest={world:WorldKey}&(
 {kind:'whole',width:number,from:number,end:number}|
 {kind:'tile',face:number,level:number,x:number,y:number}|
 {kind:'sky',width:number,from:number,end:number,seconds:number})
export type AloftResult={ask:AloftRequest,pixels:Uint8Array}|{ask:AloftRequest,fault:string}
