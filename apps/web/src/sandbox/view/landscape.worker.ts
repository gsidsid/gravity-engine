/// <reference lib="webworker" />
import init,{landscape,atlas,site_plan,ground_seat,ground_tile} from '../../pkg/gravity.js'
import {planAirTraffic} from '../simulation/aviation.ts'
import {decodeSite} from '../simulation/sites.ts'
import {decode,woodland} from '../land/tile.ts'
import {seating,unpack,type RoadBed,type SurveyRequest,type SurveyResult} from '../simulation/survey.ts'

const ready=init()
const send=(message:SurveyResult,transfer:Transferable[]=[])=>self.postMessage(message,{transfer})
// Where trees grow depends on the site plan and the roads. Each worker lays
// them once, on the survey that arrives before the first tile of a port.
let bed:RoadBed|undefined
let wood:ReturnType<typeof woodland>|undefined
function woods(key:string,world:SurveyRequest['world']){
 if(world.port&&!bed)throw Error('Road survey missing')
 return wood??=woodland({...bed,theme:world.theme as Exclude<typeof world.theme,'ocean'>,seed:world.seed,port:world.port,
   districts:world.port?decodeSite(site_plan(key)).districts:undefined})
}
self.onmessage=async({data:q}:MessageEvent<SurveyRequest>)=>{
 try{
    await ready
    const key=JSON.stringify(q.world)
    if(q.kind==='roads'){
      bed=q.bed;wood=undefined
    }else if(q.kind==='atlas'){
      const pixels=atlas(key,q.width)
      send({kind:q.kind,pixels,width:q.width},[pixels.buffer])
    }else if(q.kind==='seat'){
      const heights=ground_seat(key,seating.step/8,seating.half,q.from,q.to)
      send({kind:q.kind,from:q.from,heights},[heights.buffer])
    }else if(q.kind==='tile'){
      const {level,x,z}=q.tile
      const data=decode(ground_tile(key,level,x,z),q.tile,woods(key,q.world))
      send({kind:q.kind,tile:q.tile,data},[data.position,data.normal,data.crest,data.climate,data.pasture,data.arid].map(a=>a.buffer as ArrayBuffer))
    }else{
      const detail=q.kind==='detail'
      const packed=landscape(key,detail,detail?q.east:0,detail?q.south:0)
      const data=unpack(packed)
      if(q.world.port&&!detail){
        data.site=decodeSite(site_plan(key))
        data.flights=planAirTraffic(data.site,data,q.world.seed)
      }
      send({kind:q.kind,data},[packed.buffer])
    }
 }catch(error){send({kind:'failure',message:String(error)})}
}

