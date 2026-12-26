/// <reference lib="webworker" />
import init,{landscape,landscape_share,atlas,site_plan,ground_seat,ground_tile,ground_gravel,ground_rocks,ground_stones} from '../../pkg/gravity.js'
import {decodeSite} from '../simulation/sites.ts'
import {decode,woodland} from '../land/tile.ts'
import {offSite,unpackRubble} from '../land/rubble.ts'
import {seating,unpack,type RoadBed,type SurveyRequest,type SurveyResult} from '../simulation/survey.ts'

const ready=init()
const send=(message:SurveyResult,transfer:Transferable[]=[])=>self.postMessage(message,{transfer})
// Where trees grow depends on the site plan and the roads. Each worker lays
// them once, on the survey that arrives before the first tile of a port.
let bed:RoadBed|undefined
let wood:ReturnType<typeof woodland>|undefined
let clear:ReturnType<typeof offSite>
function plan(key:string,world:SurveyRequest['world']){
 if(world.port&&!bed)throw Error('Road survey missing')
 return {...bed,theme:world.theme as Exclude<typeof world.theme,'ocean'>,seed:world.seed,port:world.port,
   districts:world.port?decodeSite(site_plan(key)).districts:undefined}
}
const woods=(key:string,world:SurveyRequest['world'])=>wood??=woodland(plan(key,world))
self.onmessage=async({data:q}:MessageEvent<SurveyRequest>)=>{
 try{
    await ready
    const key=JSON.stringify(q.world)
    if(q.kind==='roads'){
      bed=q.bed;wood=undefined;clear=undefined
    }else if(q.kind==='terrain'){
      const {part,parts}=q
      const packed=parts>1?landscape_share(key,part,parts):landscape(key,false,0,0)
      const data=unpack(packed,parts>1?q:undefined)
      if(q.world.port&&!part)data.site=decodeSite(site_plan(key))
      send({kind:q.kind,part,data},[packed.buffer])
    }else if(q.kind==='atlas'){
      const pixels=atlas(key,q.width)
      send({kind:q.kind,pixels,width:q.width},[pixels.buffer])
    }else if(q.kind==='seat'){
      const heights=ground_seat(key,seating.step/8,seating.half,q.from,q.to)
      send({kind:q.kind,from:q.from,heights},[heights.buffer])
    }else if(q.kind==='rocks'){
      send({kind:q.kind,rocks:JSON.parse(ground_rocks(key))})
    }else if(q.kind==='gravel'){
      const pixels=ground_gravel(key,q.x,q.z)
      send({kind:q.kind,x:q.x,z:q.z,pixels},[pixels.buffer as ArrayBuffer])
    }else if(q.kind==='rubble'){
      const {level,x,z}=q.tile
      if(q.world.port)clear??=offSite(plan(key,q.world))
      const data=unpackRubble(ground_stones(key,level,x,z),clear)
      send({kind:q.kind,tile:q.tile,data},[data.stones,data.indices,data.ranges].map(a=>a.buffer as ArrayBuffer))
    }else if(q.kind==='tile'){
      const {level,x,z}=q.tile
      const data=decode(ground_tile(key,level,x,z),q.tile,woods(key,q.world))
      send({kind:q.kind,tile:q.tile,data},[data.position,data.normal,data.crest,data.climate,data.pasture,data.arid].map(a=>a.buffer as ArrayBuffer))
    }else{
      const packed=landscape(key,true,q.east,q.south)
      send({kind:q.kind,data:unpack(packed)},[packed.buffer])
    }
 }catch(error){send({kind:'failure',message:String(error)})}
}

