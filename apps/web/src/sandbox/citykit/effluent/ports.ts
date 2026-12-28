import type { V } from '../../vessel/geometry'

// The three supplies are spent heating air, a lined flue and industrial
// discharge. Coordinates are metric *after* the local shop transformations
// and *before* instance placement or visibility baking.
export type Supply=0|1|2
export type Outlet=[x:number,y:number,z:number,radius:number,source:Supply]
export type Air={
  cloud:number
  precipitation:number
  visibility_m:number
  humidity?:number
  temperature:number
}

// The weather and finish decorators present several views of a shell but
// share the same vertex array. Using that identity also makes Works.clear()
// a hard boundary. No optical records or marker vertices are manufactured.
const tables=new WeakMap<object,Outlet[]>()
export function outlet(positions:object,point:V,radius:number,source:Supply){
  if(radius<.145)return
  let ports=tables.get(positions)
  if(!ports)tables.set(positions,ports=[])
  ports.push([point[0],point[1],point[2],radius,source])
}

// Small tuples travel with both the worker order and direct installation.
// An unrelated prepared shape keeps its original set of properties.
export function terminals(positions:object):{outlets?:Outlet[]}|undefined{
  const outlets=tables.get(positions)
  if(!outlets)return
  tables.delete(positions)
  return {outlets}
}
