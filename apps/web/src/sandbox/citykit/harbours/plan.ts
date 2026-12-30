import type { Yard } from '../../urban/admiralty/works'

// Coordinates are metres from the shared touchdown plane in the gate frame.
// A split around a travelling route is also a split in the collision record.
// Neither the contact sampler nor the shadow map may span an empty mouth.
export type Volume = [x:number, z:number, u:number, v:number, floor:number, crown:number]
export type Contract = {
  name: string
  solid: Volume[]
  draw: (d:Yard) => void
}
export type Book = (name:string, solid:Volume[], draw:(d:Yard)=>void)=>void

export function interval(left:number,right:number,back:number,front:number,low:number,high:number):Volume {
  return [(left+right)/2,(front+back)/2,(right-left)/2,(front-back)/2,low,high]
}

export function union(rows:Volume[]):Volume {
  let l=Infinity,r=-Infinity,b=Infinity,f=-Infinity,t=-Infinity,a=Infinity
  for(const [x,z,u,v,lo,hi] of rows){
    l=Math.min(l,x-u);r=Math.max(r,x+u)
    b=Math.min(b,z-v);f=Math.max(f,z+v)
    t=Math.max(t,hi);a=Math.min(a,lo)
  }
  return interval(l,r,b,f,a,t)
}
