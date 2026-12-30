import type { Drawing } from '../../urban/estates/front'
import { toolroom } from './rigBench'
import { exchange } from './rigCore'
import { chiller } from './rigChiller'
import { intake as scavenge } from './rigIntake'

export function flightMotor(b:Drawing,x:number,near:boolean){
  exchange(toolroom(b,x,near))
}
export function coldLoop(b:Drawing,x:number,near:boolean){
  chiller(toolroom(b,x,near))
}
export function intake(b:Drawing,x:number,near:boolean){
  scavenge(toolroom(b,x,near))
}
