import {airframe} from '../../pkg/gravity.js'
import type {HullShape} from '../vessel/shape.ts'
import {partsOf,type Airframe,type Part} from './airframe.ts'

const built=new WeakMap<Part[],Airframe>()
/** Air model of a drawn hull. The WASM module must be ready. */
export function airframeOf(hull?:HullShape):Airframe{
  const parts=partsOf(hull)
  let found=built.get(parts)
  if(!found)built.set(parts,found={parts,...JSON.parse(airframe(JSON.stringify(parts))) as Omit<Airframe,'parts'>})
  return found
}
