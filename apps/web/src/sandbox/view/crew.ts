import {planAirTraffic} from '../simulation/aviation.ts'
import {emptySeat,grain,seating,type Region,type Spot,type SurveyRequest,type SurveyResult} from '../simulation/survey.ts'
import type {Groundwork} from '../land/groundwork.ts'
import type {WorldKey} from '../simulation/worlds.ts'
import {sameChart} from '../simulation/stations.ts'
import {roadsOf} from '../simulation/roadPlan.ts'

/** Lower goes first. The pictures of rock and soil are one long job that the
 * ground can't be drawn without. Tiles are on screen, the ground under plants
 * can wait, and loose rock waits for both. */
const urgency={roads:0,detail:0,ground:0,terrain:1,paint:.5,region:4,tile:2,atlas:3,seat:4,rubble:5,rocks:5,gravel:3.5}
/** Rows of the ground under plants in one job, about 0.15 s of work. */
const swath=48
/** Jobs that each worker holds before anyone looks at the results. The page is
 * busy for seconds then and can't hand out the next one in time. */
const ahead=4
const tops=[[-1,-1],[0,-1],[-1,0],[0,0]]

/** Several landscape workers behind the face of one. It asks for the survey by
 * itself, shares it out in bands, and sends each result on when it is whole.
 * The bands meet at the contact vertices, so who made which never shows. */
export function crew(first:WorldKey,receive:(reply:SurveyResult)=>void,fail:(message:string)=>void,start?:Spot,blind=false){
 const land=first.theme!=='ocean'
 // The chart of the survey. Another one comes with `move`.
 let world=first,newest=0
 const size=land?Math.max(3,Math.min(6,(navigator.hardwareConcurrency||4)-2)):1
 const bands=land?2*size:1
 const queue:SurveyRequest[]=[]
 const hands:{worker:Worker,busy:number,paints?:boolean,seating?:boolean}[]=[]
 // The first tiles are the same for every camera, so they are asked for early.
 const early=new Map<string,Extract<SurveyResult,{kind:'tile'}>|'asked'>()
 const nameOf=({level,x,z}:{level:number,x:number,z:number})=>`${level}:${x}:${z}`
 let region:Region|undefined,missing=bands,centre:Spot|undefined
 let paint:Groundwork['paint']|undefined,geometry:Groundwork['geometry']|undefined
 let seat=emptySeat(land?seating.rows**2:0)
 let unseated=seat.heights.length,moved=false,closed=false,bare=tops.length,covered=false
 let stones=0

 function hand(){
   for(let deep=0;deep<(blind?ahead:1);deep++)hands.forEach((h,i)=>{
     // Nothing waits behind the pictures, which take seconds.
     if(h.busy>deep||h.busy&&h.paints)return
     // One worker keeps the ground around the ship, so that a new window near
     // the last one is quick.
     // Another prefers the seats, or tiles would hold up the plants for long.
     // Once all the ground is there, coarse, both others do.
     // A moving camera can keep the tile queue full for seconds. After
     // coarse cover, share one worker between the next terrain tile and
     // the three in-flight rock requests. The other two still prefer land.
     const rank=(q:SurveyRequest)=>{
       if(i&&(i===1||covered)&&q.kind==='seat')return 1.5
       // Zooming out needs the global map, not the next hundred valley
       // pages. Keep the long orbit bake off the contact worker.
       if(covered&&q.kind==='atlas')return 1.6
       if(covered&&i===2&&stones<3&&(q.kind==='rocks'||q.kind==='rubble'||q.kind==='gravel'))return 1.75
       // A replacement ground has to catch up with the one on display.
       return urgency[q.kind]-(q.kind==='tile'&&q.to===newest ? .2 : 0)
     }
     let best=-1
     queue.forEach((q,k)=>{
       // Leave the next band for whichever worker finishes first. One slow
       // queue of bands would hold up the entire forest.
       if(h.seating&&q.kind==='seat')return
       if(i&&q.kind==='detail')return
       if(q.kind==='atlas'&&i!==(land?1:0))return
       // The first worker never makes a new tile of ground wait for rock.
       if(!i&&(q.kind==='rubble'||q.kind==='gravel'))return
       if(best<0||rank(q)<rank(queue[best]))best=k
     })
     if(best<0)return
     const [job]=queue.splice(best,1)
     if(i===2)stones=job.kind==='rubble'||job.kind==='rocks'||job.kind==='gravel'?stones+1:0
     h.busy++;h.paints=job.kind==='paint'
     if(job.kind==='seat')h.seating=true
     h.worker.postMessage(job)
   })
 }
 function prepare(){
   for(const [x,z] of tops){
     const tile={level:6,x,z}
     early.set(nameOf(tile),'asked');queue.push({world,kind:'tile',tile})
   }
 }
 function gather(reply:Extract<SurveyResult,{kind:'terrain'}>){
   const {data,part}=reply
   if(!region){
     const n=data.east.length
     region=bands===1?data:{...data,vertices:new Float32Array(4*n*n),biomes:new Float32Array(8*n*n),soils:new Uint8Array(8*n*n)}
   }
   if(bands>1){
     const row=Math.floor(data.east.length*part/bands)*data.east.length
     region.vertices.set(data.vertices,4*row)
     region.biomes.set(data.biomes,8*row)
     region.soils.set(data.soils,8*row)
   }
   if(data.site)region.site=data.site
   if(--missing)return
   if(region.site&&!moved)region.flights=planAirTraffic(region.site,region,world.seed)
   if(land)queue.push({world,kind:'ground',data:region,at:centre})
   else receive({kind:'terrain',part:0,data:region})
 }
 /** The survey goes on once all that is drawn of it is prepared. */
 function pass(){
   if(!region||!geometry||!paint)return
   const made={geometry,paint}
   geometry=undefined
   receive({kind:'terrain',part:0,data:region,made})
 }
 function settle(reply:SurveyResult){
   if(reply.kind==='tile'&&reply.tile.level===6&&!--bare)covered=true
   if(reply.kind==='terrain')gather(reply)
   else if(reply.kind==='ground'){geometry=reply.geometry;pass()}
   else if(reply.kind==='paint'){paint=reply.paint;pass()}
   else if(reply.kind==='seat'){
     seat.heights.set(reply.heights,reply.from*seating.rows)
     seat.cover.set(reply.cover,grain*reply.from*seating.rows)
     unseated-=reply.heights.length
     if(unseated)return
     receive({kind:'seat',from:0,...seat})
     if(!moved)retire()
   }else if(reply.kind==='tile'&&early.get(nameOf(reply.tile))==='asked')early.set(nameOf(reply.tile),reply)
   else receive(reply)
 }
 /** Three workers follow the camera. More only help while a world loads. */
 function retire(){
   for(const h of hands.splice(3)){
     if(h.busy)leaving.add(h.worker)
     else h.worker.postMessage({kind:'retire'})
   }
 }
 const leaving=new Set<Worker>()
 const roads=first.port?roadsOf(first):undefined
 for(let i=0;i<size;i++){
   const worker=new Worker(new URL('./landscape.worker.ts',import.meta.url),{type:'module'})
   const h:typeof hands[number]={worker,busy:0}
   hands.push(h)
   worker.onmessage=({data}:MessageEvent<SurveyResult>)=>{
     if(closed)return
     h.busy--
     if(data.kind==='seat')h.seating=false
     if(!h.busy&&leaving.delete(worker))worker.postMessage({kind:'retire'})
     try{settle(data)}catch(error){fail(String(error))}
     hand()
   }
   worker.onerror=e=>{if(!closed)fail(e.message||'Terrain worker unavailable')}
   if(roads||blind&&world.port)worker.postMessage({world,kind:'roads',plan:roads} satisfies SurveyRequest)
 }
 function survey(at?:Spot){
   centre=at
   for(let part=0;part<bands;part++)queue.push({world,kind:'terrain',part,parts:bands,at})
   if(land)for(let from=0;from<seating.rows;from+=swath)
     queue.push({world,kind:'seat',from,end:Math.min(seating.rows,from+swath),at})
 }
 survey(start)
 if(land){prepare();queue.push({world,kind:'paint'})}
 hand()
 return {
  /** The page is ready for the results. By now the flight worker has planned the
   * roads, or nobody will. */
  meet(){
    if(!blind)return
    blind=false
    if(world.port&&!roads){
      const plan=roadsOf(world)??null
      // Cached seats can finish while a departing worker still needs roads
      // to make a missing terrain band.
      for(const worker of [...hands.map(h=>h.worker),...leaving])
        worker.postMessage({world,kind:'roads',plan} satisfies SurveyRequest)
    }
  },
  /** Another survey, around a new place, maybe on another chart of the same
   * world. Only once the one before is whole. */
  move(at:Spot,chart=world){
    if(closed||missing||unseated)throw Error('A survey is still under way')
    world=chart
    moved=true;region=undefined;missing=bands
    seat=emptySeat(land?seating.rows**2:0);unseated=seat.heights.length
    survey(at);hand()
  },
  ask(q:SurveyRequest){
    if(closed)return
    if(q.kind==='atlas'){
      const k=queue.findIndex(p=>p.kind==='atlas')
      if(k>=0)queue.splice(k,1)
    }
    if(q.kind==='tile')newest=Math.max(newest,q.to??0)
    if(q.kind==='tile'&&sameChart(q.world.place,first.place)){
      const name=nameOf(q.tile),known=early.get(name)
      if(known){
        early.delete(name)
        // Asked from inside a frame, so answer after it, as a worker would.
        if(typeof known==='object')queueMicrotask(()=>{if(!closed)receive(known)})
        // One still on its way is passed on when it comes.
        return
      }
    }
    queue.push(q);hand()
  },
  dispose(){
    closed=true
    for(const w of [...hands.map(h=>h.worker),...leaving])w.terminate()
  },
 }
}

let waiting:{key:string,team:ReturnType<typeof crew>,meet(receive:(reply:SurveyResult)=>void,fail:(message:string)=>void):void}|undefined
/** Start on a world as soon as its name is known, long before there is a scene
 * to put it in. The results wait for `summon`. */
export function foresee(world:WorldKey,start?:Spot){
 waiting?.team.dispose()
 const held:SurveyResult[]=[],faults:string[]=[]
 let receive=(reply:SurveyResult)=>{held.push(reply)},fail=(message:string)=>{faults.push(message)}
 const team=crew(world,reply=>receive(reply),message=>fail(message),start,true)
 waiting={key:JSON.stringify([world,start??[0,0]]),team,meet(to,report){
   // Whoever asks for the crew has yet to be told of it.
   queueMicrotask(()=>{
     receive=to;fail=report
     faults.forEach(report);held.forEach(to)
     team.meet()
   })
 }}
}
/** The crew that is already at work on this world, or a new one. */
export function summon(world:WorldKey,receive:(reply:SurveyResult)=>void,fail:(message:string)=>void,start?:Spot){
 const known=waiting
 waiting=undefined
 if(known?.key!==JSON.stringify([world,start??[0,0]])){known?.team.dispose();return crew(world,receive,fail,start)}
 known.meet(receive,fail)
 return known.team
}
