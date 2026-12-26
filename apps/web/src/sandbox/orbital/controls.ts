import {clamp} from '../simulation/frames.ts'
import type {NodeSpec,Triple} from '../simulation/schema.ts'

export const limits=[5000,3000,3000]
export const labels=['Prograde','Radial','Normal']
export const positive=['Add speed','Outward','Along orbit normal']
export const negative=['Retrograde','Inward','Opposite orbit normal']

export function changeComponent(node:NodeSpec,index:number,value:number) {
 if(!Number.isFinite(value)||!Number.isInteger(index)||index<0||index>2)return node
 const dv=[...node.dv] as Triple
 dv[index]=Math.round(1000*clamp(value,-limits[index],limits[index]))/1000
 return {...node,dv}
}

export function precision(e:{shiftKey:boolean,altKey:boolean}){
 return e.altKey?.01:e.shiftKey?.1:1
}

// Integrate increments of the pull curve. Changing fine control in the
// middle of a drag must never rescale all the displacement already applied.
export function pull(start:number,limit:number) {
 const travel=(d:number)=>d*(.98+.014*Math.abs(d))
 let previous=0,current=start
 return (projected:number,gain=1)=>{
   const at=travel(projected)
   current=clamp(current+gain*(at-previous),-limit,limit)
   previous=at
   return current
 }
}
