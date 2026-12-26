/// <reference lib="webworker" />
import init,{landscape,atlas,site_plan,regional_scan} from '../../pkg/gravity.js'
import {planAirTraffic} from '../simulation/aviation.ts'
import {decodeSite} from '../simulation/sites.ts'
import {unpack,type SurveyRequest,type SurveyResult} from '../simulation/survey.ts'

const ready=init()
const send=(message:SurveyResult,transfer:Transferable[]=[])=>self.postMessage(message,{transfer})
self.onmessage=async({data:q}:MessageEvent<SurveyRequest>)=>{
 try{
    await ready
    const key=JSON.stringify(q.world)
    if(q.kind==='atlas'){
      const pixels=atlas(key,q.width)
      send({kind:q.kind,pixels,width:q.width},[pixels.buffer])
    }else{
      const detail=q.kind==='detail'
      const packed=q.kind==='region'?regional_scan(key):landscape(key,detail,detail?q.east:0,detail?q.south:0)
      const data=unpack(packed)
      if(q.world.port&&q.kind==='terrain'){
        data.site=decodeSite(site_plan(key))
        data.flights=planAirTraffic(data.site,data,q.world.seed)
      }
      send({kind:q.kind,data},[packed.buffer])
    }
 }catch(error){send({kind:'failure',message:String(error)})}
}

