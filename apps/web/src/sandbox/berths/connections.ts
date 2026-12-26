import type { LandData } from '../land/field.ts'
export type Point=[x:number,z:number]
export type Lane={path:Point[],half:number}
export type Plate=[x:number,z:number,u:number,v:number,corner:number]
export function pavement(data:LandData){
  const lanes:Lane[]=[],plates:Plate[]=[]
  return {plates,lanes,theme:data.theme}
}
