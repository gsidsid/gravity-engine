import { asset } from '../asset.ts'
import { yard } from './coachwork.ts'
import { dock } from './dock.ts'

export const exchange = asset('micro-transit','micro-transit-foldbike-exchange',[1.82,1.5,1.286],{
  use:'Put the lit reader on the sidewalk. Pull the folded cycle straight forward before releasing its hinge.',
  clearance:[.275,.26,1.65,.84],
  sockets:[
    {name:'power-in',at:[0,0,-.508],normal:[0,-1,0]},
    {name:'free-lock',at:[-.455,.58,-.094],normal:[0,0,1]},
  ],
},(w,theme,fine)=>dock(yard(w,theme,fine)))
