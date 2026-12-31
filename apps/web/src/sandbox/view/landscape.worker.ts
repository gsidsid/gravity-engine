/// <reference lib="webworker" />
import init,{landscape,landscape_share,site_plan,lay_terrain,lay_roads,ground_seat,planting_rows,planted_tile,ground_tile,ground_gravel,ground_rocks,ground_stones,regional_scan} from '../../pkg/gravity.js'
import {decodeSite,supplyPerimeter} from '../simulation/sites.ts'
import {gridTile,woodland} from '../land/tile.ts'
import {groundOf} from '../land/groundwork.ts'
import {paintFor} from './paint.ts'
import {grid,type LandData} from '../land/field.ts'
import {offSite,unpackRubble} from '../land/rubble.ts'
import {farStones} from '../land/farStones.ts'
import {pieceName,pieces} from '../simulation/pieces.ts'
import {outgoing} from '../simulation/opening.ts'
import {portSeen} from '../simulation/worlds.ts'
import {goTo} from '../simulation/body.ts'
import {unpack,unseat,type SurveyRequest,type SurveyResult} from '../simulation/survey.ts'
import {prepareContact} from '../land/contactPacket.ts'
import {seatGrid} from './seating.ts'
import {splitPlanting} from './seatTiles.ts'
import {sendPaving,type PavingJob} from './paving.ts'

const ready=init()
// Both the engine and this file make the pieces, and both have the hash of what
// is in them in their names. A development server has no such names.
const version=import.meta.env?.PROD?self.location.pathname+new URL('../../pkg/gravity_bg.wasm',import.meta.url).pathname:''
const kept=pieces('land',version,true)
const writer=outgoing(version,kept)
/** Send a piece away, and keep it for the next visit. */
async function send(message:SurveyResult,transfer:Transferable[]=[],name?:string){
 if(name)await writer.keep(name,message)
 self.postMessage(message,{transfer})
}
/** Names of pieces worth keeping. The finest ground around the ship is not:
 * its place is never quite the same again. */
function nameOf(q:SurveyRequest){
 const {world}=q
 switch(q.kind){
   case 'terrain':return pieceName(world,'terrain',q.parts,q.part,...q.at??[0,0])
   case 'seat':return pieceName(world,'seat',q.from,q.end,...q.at??[0,0],...q.strip??[])
   case 'tile':case 'rubble':return pieceName(world,q.kind,q.tile.level,q.tile.x,q.tile.z)
   case 'gravel':return pieceName(world,'gravel',q.x,q.z)
   case 'rocks':case 'region':return pieceName(world,q.kind)
 }
}
const arrays=(v:unknown):ArrayBuffer[]=>ArrayBuffer.isView(v)?[v.buffer as ArrayBuffer]:v&&typeof v==='object'?Object.values(v).flatMap(arrays):[]
// Where trees and stones lie depends on the parcels and roads of the site plan,
// and trees on the chart. A flight uses two charts for a while.
type Site={wood:ReturnType<typeof woodland>,clear:ReturnType<typeof offSite>}
const sites=new Map<string,Site>()
const plans=new Map<string,ReturnType<typeof decodeSite>>()
const towns=new Map<string,NonNullable<LandData['town']>&{site:ReturnType<typeof decodeSite>}>()
/** The port that this land was levelled for, if it shows from here. */
function townOf(world:SurveyRequest['world']){
 const port=portSeen(world)
 if(!port)return
 const key=JSON.stringify(port),{theme,seed,place}=port
 let data=towns.get(key)
 if(!data){
  // A neighbouring chart sees the same settlement. Reuse the perimeter
  // supplied by flight instead of asking this worker to build the city.
  const site=plans.get(key)??decodeSite(site_plan(key))
  const nearby={theme:theme as LandData['theme'],seed,port:true as const,place,site,districts:site.districts,roads:site.roads}
  towns.set(key,data=nearby)
 }
 return data
}
function siteOf(key:string,world:SurveyRequest['world']){
 let site=sites.get(key)
 if(!site){
  const plan=world.port?plans.get(key)??decodeSite(site_plan(key)):undefined
  const town=townOf(world)
  const data={theme:world.theme as Exclude<typeof world.theme,'ocean'>,seed:world.seed,port:world.port,place:world.place,globe:world.globe,town,
   site:plan,districts:plan?.districts,roads:plan?.roads}
  if(sites.size>3)sites.clear()
  sites.set(key,site={wood:woodland(data),clear:world.port||town?offSite(data):undefined})
 }
 return site
}
/** Open while the road plan of a port may still come. */
let laid:Promise<void>|undefined,settle=()=>{},paved=false,province=''
// A blind crew starts loading artwork immediately. Wait for the flight
// survey before touching the terrain so every worker uses identical cuts.
async function pave(q:Extract<SurveyRequest,{kind:'roads'}>){
 const key=JSON.stringify(q.world)
 // The next town can be on a different coast from the first survey.
 // A moving crew sends a complete recipe before the new chart's jobs.
 if(province!==key||paved&&(q.plan===undefined||q.terrain)&&!plans.has(key)){
   province=key
   paved=false
   laid=new Promise<void>(done=>{settle=done})
 }
 if(q.plan===undefined)return
 await ready
 if(paved||province!==key)return
 if(q.terrain&&q.blocks){
   lay_terrain(key,q.terrain)
   const plan=decodeSite(q.blocks)
   if(q.perimeter)supplyPerimeter(plan,q.perimeter)
   // WASM retains only one graded terrain. Its JS perimeter and the
   // derivative clearance tables must travel with that same survey.
   plans.clear();towns.clear();sites.clear()
   plans.set(key,plan)
   // Other charts know the port by its theme and seed alone.
   if(!q.world.globe)plans.set(JSON.stringify({theme:q.world.theme,seed:q.world.seed,port:true}),plan)
 }else if(q.plan)lay_roads(key,q.plan)
 paved=true
 settle()
}
/** What is made here, one piece after another. Several jobs wait in this worker,
 * and each pauses to be kept. Without this line the next one would start in that
 * pause, and all of them would be sent only when the last is done. */
let line=Promise.resolve()
self.onmessage=async({data:q}:MessageEvent<SurveyRequest|PavingJob|{kind:'retire'}|{kind:'shelf',port?:MessagePort}>)=>{
 if(q.kind==='paving'){sendPaving(q);return}
 if(q.kind==='shelf'){writer.connect(q.port);return}
 if(q.kind==='retire'){kept.retire(()=>self.close());return}
 let name:string|undefined
 try{
    if(q.kind==='roads'){goTo(q.world);await pave(q);return}
    name=nameOf(q)
    const known=name?await kept.take<SurveyResult>(name):undefined
    if(known){
      // A saved section may omit the capital because flight had supplied it.
      // Its last part still needs to wait for the current survey to arrive.
      if(known.kind==='terrain'&&q.world.port){
        await laid
        // A survey-less launch can reuse the heights, but still needs the
        // lease book when the saved terrain was built by a blind crew.
        const key=JSON.stringify(q.world)
        if(plans.has(key))known.data.site=undefined
        else if(!known.part&&!known.data.site){
          await ready
          known.data.site=decodeSite(site_plan(key))
        }
      }
      // It was kept with the ground that asked for it then.
      if(known.kind==='tile'||known.kind==='rubble'||known.kind==='gravel'||known.kind==='region')known.to='to' in q?q.to:undefined
      self.postMessage(known,{transfer:[...new Set(arrays(known))]})
      return
    }
 }catch(error){send({kind:'failure',message:String(error)});return}
 const task=q
 line=line.then(()=>make(task,name))
}
async function make(q:Exclude<SurveyRequest,{kind:'roads'}>&{planting?:Uint8Array},name?:string){
 try{
    // These two need no engine.
    if(q.kind==='paint'){
      const reply=await paintFor(q,kept.take,writer.keep)
      await send(reply,arrays(reply))
      return
    }
    if(q.kind==='ground'){
      if(q.world.town)await ready
      if(q.world.port||q.world.town)await laid
      // Crew omits the capital from this job. The local perimeter still
      // keeps trees off the terraces in the coarse ground, just as on tiles.
      goTo(q.world)
      const site=q.world.port?plans.get(JSON.stringify(q.world))??q.data.site:q.data.site
      const town=townOf(q.world)
      const data={...groundOf(q.world,site?{...q.data,site}:q.data,q.at,town),site}
      const geometry=grid(data)
      // A paved site came from this crew's main thread. Its perimeter can
      // be 60,000 arrays, and that thread still has the original addresses.
      // Self-planned ports must send their survey back as before.
      const near=town&&portSeen(q.world)
      const nearby=near&&plans.get(JSON.stringify(near))===town.site?undefined:town?.site
      await send({kind:q.kind,geometry,nearby},arrays(geometry))
      return
    }
    await ready
    await laid
    // Not before the waits, in which a road plan for another planet may come.
    goTo(q.world)
    const key=JSON.stringify(q.world)
    if(q.kind==='terrain'){
      const {part,parts}=q
      const packed=parts>1?landscape_share(key,part,parts,...(q.at??[0,0]) as [number,number]):landscape(key,false,0,0)
      const data=unpack(packed,parts>1?q:undefined)
      if(q.world.port&&!part&&!plans.has(key))data.site=decodeSite(site_plan(key))
      await send({kind:q.kind,part,data},[packed.buffer],name)
    }else if(q.kind==='seat'){
      const [stride,half,start,end,x,z]=seatGrid(q)
      if(stride!==2||x%16||z%16){
        const {heights,cover}=unseat(ground_seat(key,stride,half,start,end,x,z))
        await send({kind:q.kind,from:q.from,strip:q.strip,heights,cover},[heights.buffer as ArrayBuffer],name)
        return
      }
      const {heights,cover,field}=splitPlanting(planting_rows(key,half,start,end,x,z))
      const message={kind:q.kind,from:q.from,strip:q.strip,heights,cover}
      if(name)await writer.keep(name,message)
      self.postMessage({...message,field},{transfer:[heights.buffer as ArrayBuffer,field.buffer]})
    }else if(q.kind==='rocks'){
      await send({kind:q.kind,rocks:JSON.parse(ground_rocks(key))},[],name)
    }else if(q.kind==='gravel'){
      const pixels=ground_gravel(key,q.x,q.z)
      await send({kind:q.kind,x:q.x,z:q.z,pixels,to:q.to},[pixels.buffer as ArrayBuffer],name)
    }else if(q.kind==='rubble'){
      const {level,x,z}=q.tile
      const data=farStones(unpackRubble(ground_stones(key,level,x,z),siteOf(key,q.world).clear))
      await send({kind:q.kind,tile:q.tile,data,to:q.to},[...new Set(arrays(data))],name)
    }else if(q.kind==='tile'){
      const {level,x,z}=q.tile
      const bytes=level===1&&q.planting?planted_tile(key,x,z,q.planting):ground_tile(key,level,x,z)
      const data=gridTile(bytes,q.tile,siteOf(key,q.world).wood)
      await send({kind:q.kind,tile:q.tile,data,to:q.to},[...new Set(arrays(data))],name)
    }else{
      const packed=q.kind==='region'?regional_scan(key):landscape(key,true,q.east,q.south)
      const data=unpack(packed)
      const contact=q.kind==='detail'?prepareContact(data):undefined
      await send({kind:q.kind,data,to:q.to},contact?[packed.buffer,contact]:[packed.buffer],name)
    }
 }catch(error){send({kind:'failure',message:String(error)})}
}

