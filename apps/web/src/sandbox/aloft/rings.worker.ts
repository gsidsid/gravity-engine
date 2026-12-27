/// <reference lib="webworker" />
import init,{ring_cover,ring_pieces,ring_planet,ring_shape} from '../../pkg/gravity.js'
import type {RingAsk,RingAnswer} from './ringed.ts'

const ready=init()
self.onmessage=async({data:ask}:MessageEvent<RingAsk>)=>{
 let reply:RingAnswer
 try{
  await ready
  reply=ask.kind==='pieces'?{ask,rows:ring_pieces(...ask.from,ask.sight,ask.time_s,ask.loosened)}:
   ask.kind==='shape'?{ask,corners:ring_shape(ask.outline,[1,2,4][ask.level])}:
   ask.kind==='cover'?{ask,pixels:ring_cover(ask.count)}:{ask,pixels:ring_planet(ask.width)}
 }catch(error){reply={ask,fault:String(error)}}
 const data='rows' in reply?reply.rows:'corners' in reply?reply.corners:'pixels' in reply?reply.pixels:undefined
 self.postMessage(reply,{transfer:data?[data.buffer as ArrayBuffer]:[]})
}
