import type { PortTheme } from '../../berths/reserve'

export type PlantSeat=[xMin:number,xMax:number,zMin:number,zMax:number,yMin:number,yMax:number]
export type ServiceFlight={
  x:number; front:number; back:number; half:number; level:number
  count:number; tread:number; end:number; frame:PlantSeat; approach:number
}
/** Width of the concrete cut, then the clear width inside both handrails.
 * The doors face +Z. All risers ascend into the existing service block. */
export const opening=.946,gauge=.702,headroom=2.345
export const serviceFlights:Record<PortTheme,ServiceFlight>={
  alpine:{
    x:10.706,front:-9.922,back:-16.84,half:14.37,level:.68,
    count:4,tread:.303,end:-13.584,approach:-8.904,
    frame:[9.573,14.075,-14.2475,-10.2205,.568,5.328],
  },
  ice:{
    x:-8.922,front:-9.7585,back:-17.0755,half:14.496,level:.952,
    count:6,tread:.314,end:-15.269,approach:-8.7405,
    frame:[-14.234,-5.712,-15.865,-10.081,.873,5.615],
  },
  badlands:{
    x:-12.944,front:-10.14,back:-16.918,half:14.372,level:1.008,
    // Centre the crosswalk between the rear block and the west pylon.
    count:6,tread:.295,end:-14.215,approach:(-9.74-7.93)/2,
    frame:[-14.15,-9.788,-14.769,-10.453,.7645,4.4875],
  },
}

/** Partition the reserved rear block. Nothing changes beyond its original
 * outer planes. The occupied head space stops at the second pressure door. */
export function stepSeats(rear:PlantSeat,flight:ServiceFlight):PlantSeat[]{
  const [l,r,d,f,y,h]=rear,{x,level,front,end,count,tread}=flight
  const a=x-gauge,b=x+gauge
  const seats:PlantSeat[]=[
    [l,a,d,f,y,h],[b,r,d,f,y,h],
    [a,b,d,end,y,h],[a,b,end,f,level+headroom,h],
  ]
  for(let j=0;j<count;j++)
    seats.push([a,b,j+1===count?end:front-(j+1)*tread,front-j*tread,y,level*(j+1)/count])
  return seats
}
