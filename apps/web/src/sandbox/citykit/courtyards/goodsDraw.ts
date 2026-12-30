import type { PortTheme } from '../../berths/reserve'
import type { Prototype,Streets } from '../../urban/batches'
import { equipment } from './goods'
import { goodsSeats,type Seat,type Load } from './goodsPlan'

// The district floor is permanent. These six movable fittings use their
// own small instance lists, shared across every commission. A drive on a
// promenade becomes a working hand-delivery point, never a parked vehicle.
export function goodsDraw(streets:Streets,theme:PortTheme,templates:Uint16Array){
  const allotments=new Map<number,Seat[]>()
  const stock:[Map<Load,Prototype>,Map<Load,Prototype>]=[new Map(),new Map()]
  function part(kind:Load,level:1|2){
    const rows=stock[level-1]
    let model=rows.get(kind)
    if(!model){
      model=streets.part('commons handling '+kind+'/'+level,g=>equipment(g,theme,level,kind),true)
      rows.set(kind,model)
    }
    return model
  }
  return (i:number,stakes:Float32Array,distance:number,level:number,driveReady:boolean,offset=i*16):boolean=>{
    const key=templates[i],f=key>>2,k=key&3
    const code=key*2+(driveReady?1:0)
    let seats=allotments.get(code)
    if(!seats){
      seats=goodsSeats(theme,f,k,driveReady)
      allotments.set(code,seats)
    }
    // Includes the separately surveyed postal dispatch van at f86 k3.
    if(!seats.length)return true
    const a=offset,c=stakes[a],s=stakes[a+8]
    const x=stakes[a+12],y=stakes[a+13],z=stakes[a+14]
    for(const q of seats){
      const near=level===2?2:1
      let model=part(q.kind,near)
      if(!streets.request(model,distance)){
        if(near!==2)continue
        model=part(q.kind,1)
        if(!streets.request(model,distance+4))continue
      }
      streets.stand(model,x+c*q.x+s*q.z,y+q.y,z-s*q.x+c*q.z,c,s)
    }
    return driveReady
  }
}
