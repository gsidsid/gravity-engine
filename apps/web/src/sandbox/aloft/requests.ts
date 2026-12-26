import type {WorldKey} from '../simulation/worlds.ts'

/** Another body of the sky, by the name of its file in `worlds`. */
export type BodyRequest={kind:'body',name:string,width:number,from:number,end:number}
export type AloftRequest=BodyRequest|{world:WorldKey}&(
 {kind:'whole',width:number,from:number,end:number}|
 {kind:'tile',face:number,level:number,x:number,y:number}|
 {kind:'sky',width:number,from:number,end:number,seconds:number})
export type AloftResult={ask:AloftRequest,pixels:Uint8Array}|{ask:AloftRequest,fault:string}
