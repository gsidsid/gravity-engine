/// <reference lib="webworker" />
import init,{body_rows,planet_rows,planet_sky,planet_tile} from '../../pkg/gravity.js'
import {pieceName,pieces} from '../simulation/pieces.ts'
import type {AloftRequest,AloftResult} from './requests.ts'

const ready=init()
// See landscape.worker.ts: a build has the hash of all that makes a piece here.
const kept=pieces('aloft',import.meta.env?.PROD?self.location.pathname+new URL('../../pkg/gravity_bg.wasm',import.meta.url).pathname:'')
/** The weather passes, so it isn't worth keeping. Grass has the colour of the day. */
const nameOf=(q:AloftRequest)=>
 q.kind==='body'?pieceName({theme:'meadow',seed:0,port:false},'body-'+q.name,q.width,q.from,q.end):
 q.kind==='whole'?pieceName(q.world,'whole',q.width,q.from,q.end,q.world.day):
 q.kind==='tile'?pieceName(q.world,'above',q.face,q.level,q.x,q.y,q.world.day):undefined
self.onmessage=async({data:ask}:MessageEvent<AloftRequest>)=>{
 let result:AloftResult
 try{
  const name=nameOf(ask)
  let pixels=name?await kept.take<Uint8Array>(name):undefined
  if(!pixels){
   await ready
   const key=ask.kind==='body'?'':JSON.stringify(ask.world)
   pixels=ask.kind==='body'?body_rows(ask.name,ask.width,ask.from,ask.end):
     ask.kind==='whole'?planet_rows(key,ask.width,ask.from,ask.end):
     ask.kind==='tile'?planet_tile(key,ask.face,ask.level,ask.x,ask.y):
     planet_sky(key,ask.width,ask.from,ask.end,ask.seconds)
   if(name)await kept.keep(name,pixels)
  }
  result={ask,pixels}
 }catch(error){result={ask,fault:String(error)}}
 self.postMessage(result,{transfer:'pixels' in result?[result.pixels.buffer as ArrayBuffer]:[]})
}
