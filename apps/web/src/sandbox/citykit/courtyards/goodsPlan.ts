import type { PortTheme } from '../../berths/reserve'
import { courtDrive, driveTop } from './parcels.ts'

export type Load='wheel-stop'|'charging'|'porter'|'cage'|'pump'|'stillage'
export type Seat={x:number;y:number;z:number;kind:Load}

// The floor and runoff are part of the permanent building. Address-specific
// equipment starts at the finished pavement, and is selected only after the
// street survey knows which of these bays actually has a kerb opening.
export function goodsSeats(theme:PortTheme,family:number,edition:number,motor:boolean):Seat[]{
  const d=courtDrive(family,edition)
  const seats:Seat[]=[]
  if(!d)return seats
  const {x,rear,pitch,cars,half}=d
  if(motor){
    for(const [i,id] of cars.entries()){
      const powered=id===7||id===4||theme==='ice'&&i===0
      seats.push({x:x+pitch*(i-(cars.length-1)*.5),z:rear,y:driveTop,kind:powered?'charging':'wheel-stop'})
    }
    return seats
  }
  // Side pockets keep the centreline open for a second cart or chair.
  // The porter's truck has a small front basket and a nested toe. Goods
  // requiring a fork lift take the opposite side to the returnable rack.
  const kind=cars.some(id=>id===5||id===2||id===9)?'pump':
    cars.some(id=>id===6||id===7)?'cage':'porter'
  const side=(family+edition)%2?1:-1
  const lane=side*(half-.646)
  seats.push({x:x+lane,z:rear+(kind==='pump'?1.718:1.419),y:driveTop,kind})
  const stagger=2.037+((family+edition*3)%5)*.437
  if(cars.length>1||kind==='pump'||family===82)
    seats.push({x:x-lane,z:rear+stagger,y:driveTop,kind:'stillage'})
  return seats
}
