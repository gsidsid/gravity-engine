import {designSeed} from '../simulation/home.ts'
import {paving as drawingOf,requestPaving} from './paving.ts'
import {planAirTraffic} from '../simulation/aviation.ts'
import {emptySeat,soilBytes,seating,type Region,type Seat,type Spot,type SurveyRequest,type SurveyResult} from '../simulation/survey.ts'
import {putSeat,seatBands} from './seating.ts'
import {plantingAt} from './seatTiles.ts'
import {cell,quads,surveyLevel,type TileKey} from '../land/tile.ts'
import {wooded,type Groundwork} from '../land/groundwork.ts'
import type {WorldKey} from '../simulation/worlds.ts'
import {sameChart} from '../simulation/stations.ts'
import {roadSite,roadsOf} from '../simulation/roadPlan.ts'

/** Lower goes first. The pictures of rock and soil are one long job that the
 * ground can't be drawn without. Tiles are on screen, the ground under plants
 * can wait, and loose rock waits for both. */
const urgency={roads:0,detail:0,ground:0,terrain:1,paint:.5,region:4,tile:2,seat:4,rubble:5,rocks:5,gravel:3.5}
/** Jobs that each worker holds before anyone looks at the results. The page is
 * busy for seconds then and can't hand out the next one in time. */
const ahead=4
// Prime complete sibling groups. The renderer can only split when all
// four children are ready. Generating just the tile under the ship cannot
// advance a level. Keep this bounded to one path through the quadtree.
export function launchTiles([east,south]:Spot,port = false):TileKey[]{
 const top=surveyLevel(port)
 const path:TileKey[]=[]
 for(let level=top;level>=0;level--){
   const span=2*cell*quads*2**level
   // The chart consists of four roots around (0,0). Unlike all other
   // sibling groups they do not share a single parent. A regular group
   // would put three jobs outside the chart and starve the real roots.
   const x=level===top?-1:2*Math.floor(east/span),z=level===top?-1:2*Math.floor(south/span)
   for(let i=0;i<4;i++)path.push({level,x:x+(i&1),z:z+(i>>1)})
 }
 return path
}

/** Several landscape workers behind the face of one. It asks for the survey by
 * itself, shares it out in bands, and sends each result on when it is whole.
 * The bands meet at the contact vertices, so who made which never shows. */
export function crew(first:WorldKey,receive:(reply:SurveyResult)=>void,fail:(message:string)=>void,start?:Spot,blind=false,contact?:Spot){
 const land=first.theme!=='ocean'
 // The chart of the survey. Another one comes with `move`.
 let world=first,newest=0
 let traffic:Region['flights']|undefined,trafficAt:WorldKey|undefined
 let paintWithSoil:Groundwork['paint']|undefined,paintWithoutSoil:Groundwork['paint']|undefined
 const size=land?Math.max(3,Math.min(7,(navigator.hardwareConcurrency||4)-2)):1
 const bands=land?2*size:1
 const queue:SurveyRequest[]=[]
 const hands:{worker:Worker,busy:number,tiles:number,short:number,paints?:boolean,seating?:boolean}[]=[]
 // The first tiles are the same for every camera, so they are asked for early.
 const early=new Map<string,Extract<SurveyResult,{kind:'tile'}>|'asked'>()
 const nameOf=({level,x,z}:{level:number,x:number,z:number})=>`${level}:${x}:${z}`
 // The moving surveys overlap. Ground and rock packets both use fixed
 // chart coordinates, so each pending address only needs one worker.
 type TileJob=Extract<SurveyRequest,{kind:'tile'|'rubble'}>
 const pending=new Map<TileJob,Set<number|undefined>>()
 const current=(q:TileJob)=>(q.to??0)===newest||pending.get(q)?.has(newest)
 const sameTile=(a:TileKey,b:TileKey)=>a.level===b.level&&a.x===b.x&&a.z===b.z
 let region:Region|undefined,missing=bands,centre:Spot|undefined
 let paint:Groundwork['paint']|undefined,geometry:Groundwork['geometry']|undefined
 let awaitingGround=land
 let seat=emptySeat(land?seating.rows**2:0)
 let carry:(()=>boolean)|undefined
 let copying:{seat:Seat,at?:Spot}|undefined
 let unseated=seat.heights.length,moved=false,closed=false,bare=4,covered=false
 // Foresee and summon can deserialize the same opening world separately.
 // Only its exact chart may copy sample rows or reuse them in tile work.
 const sameSurvey=(other:WorldKey)=>other===world||!moved&&JSON.stringify(other)===JSON.stringify(world)

 // A moving launch can replace a third of its initial footprint before
 // the first quiet frame. Empty queues still release the extra workers.
 const footprint=384,advance=128,paths=2*4*(surveyLevel(first.port)+1)
 let opening=contact&&land?footprint:0
 let passing=false,departing=false
 let stones=0,flightUntil=0,contactUntil=0
 // Two late 80 ms render frames. A stop or a trip above the contact
 // surface releases both preferences even if travel stops being called.
 const recent=160
 let idle:ReturnType<typeof setTimeout>|undefined
 function hand(){
   if(!queue.length)return
   if(idle!==undefined){clearTimeout(idle);idle=undefined}
   // A worker can finish a close tile during a single scene upload.
   // First use every free hand, then let each take ONE more requested
   // tile from the same eight already in flight. The contact hand
   // accepts only an actual contact request behind a short tile.
   const now=performance.now(),flying=now<flightUntil
   const launching=opening&&covered&&!first.port&&!passing&&!moved
   // No fine tile can be shown before its opening ancestors. Don't let
   // the contact worker leapfrog a still-queued coarse sibling. Only
   // prepare() seeds packets without a pending subscriber set.
   const parents=launching&&now<contactUntil&&queue.some(q=>q.kind==='tile'&&q.tile.level>0&&!pending.has(q))
   const depth=blind?ahead:departing||launching||flying?2:1
   for(let deep=0;deep<depth;deep++)hands.forEach((h,i)=>{
     // Nothing waits behind the pictures, which take seconds.
     if(h.busy>deep||h.busy&&h.paints)return
     if(!blind&&h.busy!==h.tiles)return
     if(!blind&&!departing&&h.busy){
       // Keep a single unassigned request easy to redirect. A short
       // tile (2–8 m) will normally finish before a distant one.
       if(!i){
         // The short tile often finishes while the main thread is drawing.
         // Post the requested window now so it can start without a round
         // trip through the next frame. Never prefetch another tile here.
         if(!flying||h.short!==1||now>=contactUntil)return
       }else if(flying&&queue.length<2)return
       if(!h.short&&hands.some((w,j)=>j&&w.busy===1&&w.short))return
     }
     // One worker keeps the ground around the ship, so that a new window near
     // the last one is quick.
     // Once four roots cover the view, make progress on the forest
     // and nearby stones even if forward motion fills the tile queue.
     const rank=(q:SurveyRequest)=>{
       // Keep one seat worker on a small machine. Larger crews can
       // sustain up to three strips alongside the live terrain.
       // A fast opening needs two complete paths across a chart axis.
       // Keep one seat worker until both paths fit, then use three.
       if(q.kind==='seat'&&i){
         const extra=!passing||opening<=footprint+advance-paths
         if(i===1||covered&&(!opening||extra&&(i===3||i===4)))return 1.5
       }
       if(covered&&i===2&&stones<3&&(q.kind==='rocks'||q.kind==='rubble'||q.kind==='gravel'))return 1.75
       if(q.kind==='tile'){
         // During a move keep one worker on visible ground. A rapid
         // flight can use the two extra hands as well. The others still
         // build the next survey, and close contact always wins.
         if(moved&&hands.length>1&&(!i||passing&&i>=5))return .75
         if(q.tile.level===surveyLevel(q.world.port))return 1.25
         if(!q.to&&early.has(nameOf(q.tile)))return 2.4
         // The opening jobs were issued before the first chart id (0)
         // existed. Once claimed they must compete as current work.
         return current(q)?1.8:2
       }
       return urgency[q.kind]
     }
     let best=-1
     queue.forEach((q,k)=>{
       if(!blind&&departing&&h.busy&&q.kind!=='tile')return
       // A contact patch only extends 120 m. Between its requests use
       // this worker for short tiles, leaving longer jobs to the others.
       // During a survey move it can be the ONLY hand on visible tiles.
       if(!i&&(flying||launching)&&now<contactUntil&&!departing&&hands.length>1){
         if(q.kind==='tile'){
           if(parents||(launching||!missing&&!unseated)&&q.tile.level>0)return
         }else if(q.kind!=='detail'&&q.kind!=='ground')return
       }
       // Don't queue a second planting strip behind a potentially slow first one.
       if(h.seating&&q.kind==='seat')return
       if(i&&q.kind==='detail')return
       // The first worker never makes a new tile of ground wait for rock.
       if(!i&&(q.kind==='rubble'||q.kind==='gravel'))return
       if(best<0||rank(q)<rank(queue[best]))best=k
     })
     if(best<0)return
     // Respect the same ordering as an idle hand. If the next task is
     // a survey strip or stones, let the tile finish before dispatching
     // it. Continually filling the reserve would otherwise starve it.
     if(!blind&&h.busy){
       const next=queue[best]
       if(!i&&!departing){
         if(next.kind!=='detail'||!sameSurvey(next.world))return
       }else{
         if(next.kind!=='tile')return
         if(!departing&&(!current(next)||!next.to&&early.has(nameOf(next.tile))))return
       }
     }
     const [job]=queue.splice(best,1)
     if(i===2)stones=job.kind==='rubble'||job.kind==='rocks'||job.kind==='gravel'?stones+1:0
     if(job.kind==='seat')h.seating=true
     if(job.kind==='tile'){
       h.tiles++
       if(job.tile.level<=0)h.short++
     }
     h.busy++;h.paints=job.kind==='paint'
     if(job.kind==='tile'&&job.tile.level===1&&sameSurvey(job.world)){
       const planting=plantingAt(seat,centre,job.tile)??(copying&&plantingAt(copying.seat,copying.at,job.tile))
       if(planting){
         h.worker.postMessage({...job,planting},[planting.buffer])
         return
       }
     }
     h.worker.postMessage(job)
   })
 }
 function prepare(){
   const path=launchTiles(contact??start??[0,0],world.port)
   for(const tile of path){
     if(!contact&&tile.level<surveyLevel(world.port))break
     early.set(nameOf(tile),'asked');queue.push({world,kind:'tile',tile})
   }
 }
 function gather(reply:Extract<SurveyResult,{kind:'terrain'}>){
   const {data,part}=reply
   if(!region){
     const n=data.east.length
     region=bands===1?data:{...data,vertices:new Float32Array(4*n*n),biomes:new Float32Array(8*n*n),soils:new Uint8Array(soilBytes*n*n)}
   }
   if(bands>1){
     const row=Math.floor(data.east.length*part/bands)*data.east.length
     region.vertices.set(data.vertices,4*row)
     region.biomes.set(data.biomes,8*row)
     region.soils.set(data.soils,soilBytes*row)
   }
   if(data.site)region.site=data.site
   if(--missing)return
   if(world.port&&drawing&&matches(world))region.site=drawing.site
   if(region.site){
     if(!trafficAt||!sameChart(trafficAt.place,world.place)||trafficAt.theme!==world.theme){
       trafficAt=world
       traffic=planAirTraffic(region.site,region,designSeed(world))
     }
     region.flights=traffic
   }
   // The worker already has the matching perimeter, roads and districts.
   if(land)queue.push({world,kind:'ground',data:{...region,site:region.site&&region.site!==drawing?.site?{...region.site,capital:undefined}:undefined,flights:undefined},at:centre})
   else receive({kind:'terrain',part:0,data:region})
 }
 /** The survey goes on once all that is drawn of it is prepared. */
 function pass(){
   if(!region||!geometry||!paint)return
   const made={geometry,paint}
   geometry=undefined;awaitingGround=false
   // The first contact request can only be made after this result.
   if(!moved&&opening&&!first.port)contactUntil=performance.now()+recent
   receive({kind:'terrain',part:0,data:region,made})
 }
 function settle(reply:SurveyResult){
   if(carry?.()){carry=undefined;copying=undefined}
   if(reply.kind==='tile'){
     if(opening)opening--
     if(reply.tile.level===surveyLevel(world.port)&&bare&&!--bare)covered=true
   }
   if(reply.kind==='terrain')gather(reply)
   else if(reply.kind==='ground'){
     if(region&&world.town){
       // A paving worker only has the ward perimeters. Keep that packet
       // small and rejoin the flight's addresses on this side. The crew
       // can be moved to a chart whose port is a different settlement.
       region.nearby=drawing&&matches(roadSite(world))?drawing.site:reply.nearby
     }
     geometry=reply.geometry;pass()
   }
   else if(reply.kind==='paint'){
     // Leave the earlier survey's maps intact while both are on screen.
     if('paint' in reply)paint=reply.paint
     else{
       if(!paintWithoutSoil)throw Error('Woodland floor arrived without its ground maps')
       paint={...paintWithoutSoil,soil:reply.soil}
     }
     if(wooded(world.theme)){
       paintWithSoil=paint
       paintWithoutSoil??={...paint,soil:undefined}
     }
     else paintWithoutSoil=paint
     pass()
   }
   else if(reply.kind==='seat'){
     putSeat(seat,reply)
     unseated-=reply.heights.length
     if(unseated)return
     receive({kind:'seat',from:0,heights:seat.heights,cover:seat.cover})
   }else if(reply.kind==='tile'||reply.kind==='rubble'){
     for(const [job,targets] of pending){
       if(job.kind!==reply.kind||job.to!==reply.to||!sameTile(job.tile,reply.tile))continue
       pending.delete(job)
       // A window writes its own cover coordinates into stone rows.
       // Keep the mesh shared and give the last reader the original rows.
       let left=targets.size
       for(const to of targets){
         left--
         if(left&&reply.kind==='rubble'){
           const data=reply.data
           receive({...reply,to,data:{...data,stones:data.stones.slice()}})
         }else receive(to===reply.to?reply:{...reply,to})
       }
       return
     }
     if(reply.kind==='tile'&&early.get(nameOf(reply.tile))==='asked')early.set(nameOf(reply.tile),reply)
     else receive(reply)
   }else receive(reply)
 }
 /** Three workers handle ordinary tracking. The opening pool can also help
  * on a rapid pass. Let busy workers finish the job the renderer expects. */
 function retire(){
   for(const h of hands.splice(3)){
     if(h.busy)leaving.add(h.worker)
     else h.worker.postMessage({kind:'retire'})
   }
 }
 function rest(afterPause=false){
   if(closed||unseated||hands.length<=3)return
   if(opening){
     if(queue.length||hands.some(h=>h.busy))return
     // Shared samples can finish a whole family between scene frames.
     // Let the next visible children arrive before dismissing the
     // launch crew. A full footprint still releases them immediately.
     if(!afterPause&&!first.port&&!passing&&!moved&&!blind){
       idle??=setTimeout(()=>{idle=undefined;rest(true)},recent)
       return
     }
     opening=0
   }
   if(timer===undefined&&!departing)retire()
 }
 let until=0,lastStart=-Infinity,timer:ReturnType<typeof setTimeout>|undefined
 const coast=2000
 function slow(){
   const left=until-performance.now()
   if(left>0&&!closed){timer=setTimeout(slow,left);return}
   timer=undefined
   if(!closed&&!opening&&!unseated&&!departing)retire()
 }
 const leaving=new Set<Worker>()
 let source=roadSite(first)
 const roads=source?roadsOf(source):undefined
 const waiting=!roads
 function matches(port?:WorldKey){
   return !!source&&!!port&&source.theme===port.theme&&source.seed===port.seed&&
     source.globe===port.globe&&source.day===port.day&&sameChart(source.place,port.place)
 }
 // The renderer needs the exact flight lease book. Terrain workers only
 // need the surveyed perimeter of each block for foliage and rubble.
 let drawing:ReturnType<typeof drawingOf>
 let releasePaving:(()=>void)|undefined
 function sendPaving(){
   // A retiring worker may still be waiting for a cache miss.
   for(const worker of [...hands.map(h=>h.worker),...leaving])worker.postMessage(paving)
 }
 function pavingFor(plan:ReturnType<typeof roadsOf>|null):SurveyRequest{
   releasePaving?.()
   releasePaving=undefined
   drawing=undefined
   const chart=source??world
   // A complete cut carries every road. Only older flight workers need
   // the independent numbers when no terrain recipe is present.
   const packed=():SurveyRequest=>({world:chart,kind:'roads',plan:drawing?null:plan?plan.numbers:plan,
     terrain:plan?.terrain,blocks:drawing?.blocks,perimeter:drawing?.perimeter})
   if(plan){
     const cancel:(()=>void)|undefined=requestPaving(plan,{
       // The first hand is reserved for contact and opening paint.
       send:q=>(hands[1]??hands[0]).worker.postMessage(q,[q.port]),
       ready:result=>{
         if(closed||releasePaving!==cancel)return
         releasePaving=undefined
         drawing=result
         paving=packed()
         sendPaving()
       },
       fail:message=>{if(!closed&&releasePaving===cancel){releasePaving=undefined;fail(message)}},
     })
     if(cancel){
       releasePaving=cancel
       // The usual blind-survey gate. No worker may grade its own city.
       return {world:chart,kind:'roads',plan:undefined}
     }
     drawing=drawingOf(plan)
   }
   return packed()
 }
 let paving=source&&(roads||blind)?pavingFor(roads):undefined
 // An IndexedDB write stays open until its byte count callback runs.
 // Running that callback on a busy terrain worker stalls the other
 // workers' reads behind a chain of unrelated WASM calls.
 let writer:Worker|undefined
 if(land&&import.meta.env?.PROD&&typeof MessageChannel!=='undefined'){
   try{
     writer=new Worker(new URL('./shelf.worker.ts',import.meta.url),{type:'module'})
     writer.onerror=e=>{
       e.preventDefault()
       writer?.terminate()
       writer=undefined
       if(!closed)for(const {worker} of hands)worker.postMessage({kind:'shelf'})
     }
   }catch{}
 }
 function hire(){
   const worker=new Worker(new URL('./landscape.worker.ts',import.meta.url),{type:'module'})
   if(writer){
     try{
       const {port1,port2}=new MessageChannel()
       writer.postMessage({kind:'attach',port:port1},[port1])
       worker.postMessage({kind:'shelf',port:port2},[port2])
     }catch{} // This worker can still keep pieces locally.
   }
   const h:typeof hands[number]={worker,busy:0,tiles:0,short:0}
   hands.push(h)
   worker.onmessage=({data}:MessageEvent<SurveyResult>)=>{
     if(closed)return
     h.busy--
     if(data.kind==='tile'){
       h.tiles--
       if(data.tile.level<=0)h.short--
     }
     if(data.kind==='seat')h.seating=false
     if(!h.busy&&leaving.delete(worker))worker.postMessage({kind:'retire'})
     try{settle(data)}catch(error){fail(String(error))}
     rest()
     hand()
   }
   worker.onerror=e=>{if(!closed)fail(e.message||'Terrain worker unavailable')}
   if(paving)worker.postMessage(paving)
 }
 for(let i=0;i<size;i++)hire()
 function survey(at?:Spot,previous?:Seat){
   const before=centre
   centre=at
   for(let part=0;part<bands;part++)queue.push({world,kind:'terrain',part,parts:bands,at})
   if(!land)return
   const plan=seatBands(seat,at,world.port,job=>queue.push({world,kind:'seat',...job}),previous,before)
   unseated=plan.missing;carry=plan.carry
   // Until its last row has moved, the old grid can still answer the
   // first requests over the overlap. Its lifetime is the same as carry.
   copying=carry&&previous?{seat:previous,at:before}:undefined
   if(!unseated)receive({kind:'seat',from:0,heights:seat.heights,cover:seat.cover})
 }
 survey(start)
 if(land){prepare();queue.push({world,kind:'paint'})}
 hand()
 return {
  // The first port camera has a bounded corridor beyond its contact
  // mesh. Avoid firing, then immediately rebuilding, the opening crew
  // just as those families arrive. Idle ships still return the threads.
  departure(preparing:boolean){
    if(closed||preparing===departing)return
    departing=preparing
    if(preparing||hands.length<=3)return
    until=performance.now()+coast
    timer??=setTimeout(slow,coast)
  },
  /** Crossing two 512 m tiles per second saturates three workers before
   * the visible shoulders are ready. Launch at most one extra hand per
   * interval, including after a long stop or a return from orbit. */
  travel(speed:number){
    if(speed>cell*quads)flightUntil=performance.now()+recent
    if(!passing&&speed>cell*quads){
      if(opening)opening+=advance
      passing=true
    }
    // Some of the speed goes into a climb while crossing a ridge. Let
    // the already active pool coast through that change. Recreating the
    // same workers would put their first packets behind the city's plan.
    if(closed||size<=3||!(speed>cell*quads*(timer===undefined?1:.5)))return
    // A second survey can occupy all but one worker with long strips.
    // Retain the opening crew while flying a 512 m family per second.
    // Once parked, only a real survey or a faster pass can start new
    // workers. Never churn the pool on intermittent low-speed motion.
    const tracking = speed > 2*cell*quads || moved && (missing || unseated)
    if(!tracking&&hands.length<=3)return
    const now=performance.now()
    until=now+coast
    timer??=setTimeout(slow,coast)
    if(!tracking||hands.length+leaving.size>=size||now-lastStart<120)return
    lastStart=now
    // A browser that cannot start another worker still has the original
    // three. Avoid retrying on every frame under memory pressure.
    try{hire()}catch{lastStart=now+coast;return}
    hand()
  },
  /** The page is ready for the results. By now the flight worker has planned the
   * roads, or nobody will. */
  meet(){
    if(!blind)return
    blind=false
    if(source&&waiting){
      paving=pavingFor(roadsOf(source)??null)
      sendPaving()
    }
  },
  /** Another survey, around a new place, maybe on another chart of the same
   * world. Only once the one before is whole. */
  move(at:Spot,chart=world){
    // Paint and the final grid can arrive after the survey and seat bands.
    // Their replies belong to this world until pass() publishes it.
    if(closed||missing||unseated||awaitingGround)throw Error('A survey is still under way')
    // Future charts own their own request IDs. Release unrequested
    // prefetch results and withdraw pending guesses for this window.
    for(let i=queue.length-1;i>=0;i--){
      const job=queue[i]
      if(job.kind==='tile'&&early.has(nameOf(job.tile)))queue.splice(i,1)
    }
    early.clear()
    let previous=sameSurvey(chart)?seat:undefined
    awaitingGround=land
    if(land&&(world.seed!==chart.seed||world.theme!==chart.theme)){
      if(world.seed!==chart.seed)paintWithSoil=paintWithoutSoil=undefined
      paint=wooded(chart.theme)?paintWithSoil:paintWithoutSoil
      if(!paint)queue.push({world:chart,kind:'paint',soilOnly:!!paintWithoutSoil})
    }
    world=chart
    // A crew can begin over wilderness and later enter a port province.
    // Flight has already selected the authoritative roads for the tick
    // that moved us. Lay those cuts before dispatching any new survey.
    const port=roadSite(chart)
    if(port&&(!drawing||!matches(port))){
      const plan=roadsOf(port)
      if(plan?.terrain&&plan.site){
        previous=undefined
        source=port
        paving=pavingFor(plan)
        sendPaving()
      }
    }
    moved=true;region=undefined;missing=bands
    seat=emptySeat(land?seating.rows**2:0)
    survey(at,previous);hand()
  },
  ask(q:SurveyRequest){
    if(closed)return
    if(q.kind==='detail')contactUntil=performance.now()+recent
    if(q.kind==='tile')newest=Math.max(newest,q.to??0)
    if(q.kind==='tile'&&!q.to&&sameChart(q.world.place,first.place)){
      const name=nameOf(q.tile),known=early.get(name)
      if(known){
        early.delete(name)
        // Asked from inside a frame, so answer after it, as a worker would.
        if(typeof known==='object')queueMicrotask(()=>{if(!closed)receive(known)})
        // One still on its way is passed on when it comes.
        return
      }
    }
    if(q.kind==='tile'||q.kind==='rubble'){
      for(const [job,targets] of pending){
        // Only share on the same world instance. Adjacent charts can use
        // identical tile numbers for entirely different terrain.
        if(job.kind!==q.kind||job.world!==q.world||!sameTile(job.tile,q.tile))continue
        targets.add(q.to)
        return
      }
      pending.set(q,new Set([q.to]))
    }
    queue.push(q);hand()
  },
  dispose(){
    closed=true
    releasePaving?.()
    releasePaving=undefined
    drawing=undefined
    paving=undefined
    clearTimeout(idle)
    clearTimeout(timer)
    pending.clear()
    for(const w of [...hands.map(h=>h.worker),...leaving])w.terminate()
    writer?.postMessage({kind:'retire'})
    writer=undefined
  },
 }
}

let waiting:{key:string,start:Spot,team:ReturnType<typeof crew>,meet(receive:(reply:SurveyResult)=>void,fail:(message:string)=>void):void}|undefined
/** Start on a world as soon as its name is known, long before there is a scene
 * to put it in. The results wait for `summon`. Without a world, what waits is let go. */
export function foresee(world?:WorldKey,start?:Spot,contact?:Spot){
 waiting?.team.dispose()
 waiting=undefined
 if(!world)return
 const held:SurveyResult[]=[],faults:string[]=[]
 let receive=(reply:SurveyResult)=>{held.push(reply)},fail=(message:string)=>{faults.push(message)}
 const team=crew(world,reply=>receive(reply),message=>fail(message),start,true,contact)
 waiting={key:JSON.stringify(world),start:start??[0,0],team,meet(to,report){
   // Whoever asks for the crew has yet to be told of it.
   queueMicrotask(()=>{
     receive=to;fail=report
     faults.forEach(report);held.forEach(to)
     team.meet()
   })
 }}
}
/** Let the crew go that was foreseen for this world, because the ground at hand serves it. */
export function spare(world?:WorldKey,start?:Spot){
 if(waiting&&waiting.key===JSON.stringify(world)&&(!start||waiting.start[0]===start[0]&&waiting.start[1]===start[1]))foresee()
}
/** The crew that is already at work on this world, or a new one. */
export function summon(world:WorldKey,receive:(reply:SurveyResult)=>void,fail:(message:string)=>void,start?:Spot){
 const known=waiting
 waiting=undefined
 if(!known||known.key!==JSON.stringify(world)||known.start[0]!== (start?.[0]??0)||known.start[1]!== (start?.[1]??0)){
   known?.team.dispose()
   return crew(world,receive,fail,start)
 }
 known.meet(receive,fail)
 return known.team
}
