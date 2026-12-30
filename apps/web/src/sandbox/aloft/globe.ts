import {settlements} from './settlements'
import {firstGlobe,firstWeather,firstWidth,weatherWidth,weatherSpan} from './first.ts'
import {chartChange} from './chartChange.ts'
import firstPlan from './firstPlan.ts'
import {Constants} from '@babylonjs/core/Engines/constants'
import {device} from '../../gpu/device.ts'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {RawTexture2DArray} from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import type {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture'
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {Scene} from '@babylonjs/core/scene'
import type {Effect} from '@babylonjs/core/Materials/effect'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {RADIUS} from '../simulation/body.ts'
import {atlasEdge,horizonWeight} from '../view/handover.ts'
import {arrival} from '../sky/handoff.ts'
import {chartBuffer,chartWorkers,firstCorners,tileWriter} from '../sky/charts.ts'
import type {Triple} from '../simulation/schema.ts'
import {homeSeed} from '../simulation/home.ts'
import type {WorldKey} from '../simulation/worlds.ts'
import type {AloftRequest,AloftResult} from './requests.ts'
import {cellOf,corners,faceOf,faces,layers,layerShare,levelFor,onFace,side,span,stepOf,wanted,windowAt,type Tile} from './tiles.ts'

/** Widths of the chart of the whole planet, one after the other. */
const widths=[firstWidth,1024,2048]
/** Start the first map and weather slightly before the planet contributes. */
const under=atlasEdge-200
/** Three complete corners can show while the detailed chart is built. */
const earlyTiles=12

export const globeUniforms=['globeAxes','faceAxes','charts','bankView','banksDrawn']
export const globeSamplers=['tileColour','tileRelief','tileShare','baseColour','baseRelief','bankLight','bankPlace']

/** The planet as one world, wherever a flight has its chart. */
function whole(world?:WorldKey):WorldKey{
 if(!world)return {theme:'meadow',seed:homeSeed,port:false,globe:true}
 const {theme,seed,globe,day}=world
 // The theme says nothing about the land of a globe.
 return globe?{theme:'meadow',seed,port:false,globe,...day?{day}:{}}:{theme,seed,port:false}
}

type Held=Tile&{since:number}
/** Keeps the maps of the planet from above, and makes them finer around the
 * place below the eye. They come from a few workers and are drawn as they come. */
export function createGlobe(scene:Scene,shader:ShaderMaterial,reflected:(land:BaseTexture,sky:BaseTexture)=>void){
 // A flight goes on without a finer map, so none of this may stop it.
 const report=(s:string)=>console.error(s)
 const engine=scene.getEngine()
 const {TEXTUREFORMAT_RGBA:rgba,TEXTUREFORMAT_R:red,TEXTURETYPE_HALF_FLOAT:half,TEXTURETYPE_UNSIGNED_BYTE:byte}=Constants
 const cities=settlements(scene)
 const wide=side*span
 const array=(name:string,size:number,format:number,type:number)=>{
  const t=new RawTexture2DArray(null,size,size,layers,format,scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE,type)
  t.name='Planet • '+name;t.wrapU=t.wrapV=Constants.TEXTURE_WRAP_ADDRESSMODE
  return t
 }
 // A low flight can finish without a single orbital tile. Keep valid array
 // bindings for both ray passes while tileShare is zero. Allocate the 60 MiB
 // rolling window once, on the first accepted tile, and keep it across zooms.
 let colour=array('colour',1,rgba,byte),relief=array('relief',1,rgba,half)
 let upload:ReturnType<typeof tileWriter>|undefined
 const share=array('share',span,red,byte),shares=new Uint8Array(layers*span*span)
 share.update(shares)
 shader.setTexture('tileColour',colour).setTexture('tileRelief',relief).setTexture('tileShare',share)
 const chart=(data:ArrayBufferView,width:number,type:number,mips:boolean)=>{
  const t=new RawTexture(data,width,width/2,rgba,scene,mips,false,mips?Constants.TEXTURE_TRILINEAR_SAMPLINGMODE:Constants.TEXTURE_BILINEAR_SAMPLINGMODE,type)
  t.wrapU=Constants.TEXTURE_WRAP_ADDRESSMODE;t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE
  return t
 }
 // Open sea under a clear sky until something is known.
 const plain=(...v:number[])=>new Uint8Array(32).map((_,i)=>v[i%4])
 let base=chart(plain(20,45,70,0),4,byte,false),heights=chart(new Uint16Array(32).map((_,i)=>i%4?0:0xc000),4,half,false)
 let mirror=chart(plain(20,45,70,255),4,byte,false)
 let sky=chart(plain(0,0,0,0),4,byte,false)
 const show=()=>{
  shader.setTexture('baseColour',base).setTexture('baseRelief',heights)
  reflected(mirror,sky)
 }
 show()

 let world:WorldKey|undefined,name='',turn=0,issued=0,current=false
 let face=-1,top:number|undefined
 let held:(Held|undefined)[][]=Array.from({length:layers},()=>Array(span*span))
 const levels:(number|undefined)[]=Array(layers)
 /** What the workers are at, by name, and what waits for a place on the card. */
 const asked=new Set<string>(),arrived:Extract<AloftResult,{pixels:Uint8Array}>[]=[]
 let axes={globe:Array<number>(9).fill(0),face:Array<number>(9).fill(0),charts:Array<number>(4*layers).fill(0)}
 let stage=0,rows:ReturnType<typeof chartBuffer>|undefined,left=0
 const change=chartChange<RawTexture>()
 const received=new Set<number>()
 const retried=new Set<number>()
 let cancelFirst:(()=>void)|undefined,cancelWeather:(()=>void)|undefined
 const firstChart=arrival()
 let bankFade=0
 let weather:{next:Uint8Array,left:number,seconds:number,received:Set<number>}|undefined
 let shown:Uint8Array|undefined,from:Uint8Array|undefined,to:Uint8Array|undefined,mixed=1,fresh=NaN
 let queue:AloftRequest[]=[],checked=-1,faulty=0,closed=false,resting=true
 const capacity=chartWorkers(navigator.hardwareConcurrency||4)
 let detail=0
 const hands:{worker:Worker,busy:number}[]=[]
 const nameOf=(q:AloftRequest)=>q.kind==='tile'?[turn,q.face,q.level,q.x,q.y].join():''

 function hire(count=capacity){
  while(hands.length<count){
   const h={worker:new Worker(new URL('./aloft.worker.ts',import.meta.url),{type:'module'}),busy:0}
   h.worker.onmessage=({data}:MessageEvent<AloftResult>)=>{h.busy--;if(!closed){receive(data);hand()}}
   h.worker.onerror=e=>{if(!closed)report(e.message||'The planet could not be mapped')}
   hands.push(h)
  }
 }
 function hand(){
  if(resting)return
  for(const deep of [0,1])for(const [i,h] of hands.entries())if(h.busy===deep){
   // Cached tiles can arrive much faster than the frame can accept them.
   // Leave surplus jobs queued so a turn can still reprioritize them.
   if(queue[0]?.kind==='tile'&&(arrived.length>=16||!stage&&asked.size>=4))return
   // A 2048-wide band costs more than a near tile. Starting one on a
   // worker still reading that tile from disk can bury the cache hit
   // behind several seconds of calculation.
   if(asked.size&&queue[0]?.kind==='whole'&&queue[0].width===widths[2])return
   const first=stage===1&&issued<earlyTiles&&queue[0]?.kind==='whole'?queue.findIndex(t=>t.kind==='tile'):-1
   // Always serve the first maps. A low zoom can touch just the rim of
   // the planet while all three landscape workers still fill the view.
   // Limit follow-up work even on a retained, previously full crew.
   const next=queue[first>0?first:0]
   if(!next)return
   const urgent=next.kind==='sky'||next.kind==='whole'&&next.width===firstWidth
   if(!urgent&&(i>=detail||deep&&detail<capacity))return
   // Keep fast cache hits and the first corners pipelined. A detailed
   // chart strip can take seconds. Do not bury the next view behind two.
   if(deep&&first<=0&&queue[0]?.kind==='whole'&&queue[0].width>firstWidth)return
   const q=first>0?queue.splice(first,1)[0]:queue.shift()
   if(!q)return
   h.busy++
   if(q.kind==='tile'){asked.add(nameOf(q));issued++}
   h.worker.postMessage(q)
  }
 }
 function start(next:WorldKey,key:string,seconds:number){
  cancelFirst?.()
  cancelWeather?.()
  change.clear()
  world=next;name=key;turn++
  face=-1;top=undefined;levels.fill(undefined);held=held.map(()=>Array(span*span))
  arrived.length=0;asked.clear();weather=undefined;fresh=NaN;faulty=0
  // Charts from the previous world must not authorize an early handover.
  if(shown){sky.dispose();sky=chart(plain(0,0,0,0),4,byte,false);show()}
  shown=from=to=undefined;mixed=1;bankFade=firstChart(false,0)
  stage=issued=0;retried.clear();queue=[];survey()
  // Read both charts while the flight is being assembled, including
  // low starts. A pilot can pull out to orbit faster than a sky survey.
  cancelWeather=firstWeather(next,firstPlan,seconds,pixels=>{
   if(closed||key!==name||shown)return
   cancelWeather=undefined
   queue=queue.filter(q=>q.kind!=='sky')
   weather=undefined
   from=to=pixels;mixed=1;fresh=0
   overcast()
   hand()
  })
  // Read the small release map during the low flight. If a flight starts
  // high, the live worker strips can still finish first on a slow network.
  cancelFirst=firstGlobe(next,firstPlan,pixels=>{
   if(closed||key!==name||stage||!rows)return
   queue=queue.filter(q=>q.kind!=='whole'||q.width!==firstWidth)
   rows.fill(pixels)
   spread(firstWidth)
   hand()
  })
 }
 /** The whole planet in bands, at the next width. */
 function survey(){
  const width=widths[stage]
  if(!width||!world||stage&&!detail)return
  rows=chartBuffer(width*width/2);left=width/2;received.clear()
  const bands:AloftRequest[]=[]
  // The first map is needed as soon as possible. Allow workers on
  // its detailed successors to pause between smaller complete strips.
  const swath=width===firstWidth?32:8
  for(let y=0;y<width/2;y+=swath)bands.push({world,kind:'whole',width,from:y,end:Math.min(width/2,y+swath)})
  // Don't let a backlog of tiles delay the first detailed chart until
  // the next quarter-second view check. The finest pass can wait.
  if(!stage)queue.unshift(...bands)
  else if(stage===1){
   const firstTile=queue.findIndex(q=>q.kind==='tile')
   queue.splice(firstTile<0?queue.length:firstTile,0,...bands)
  }else queue.push(...bands)
 }
 function receive(reply:AloftResult){
  const {ask}=reply
  if(ask.kind==='body'||JSON.stringify(ask.world)!==name)return
  // A rapid return can have two jobs for the same world and strip in
  // flight. Either can supply the pixels, but only count one of them.
  if(ask.kind==='whole'&&(!rows||ask.width!==widths[stage]||received.has(ask.from)))return
  if(ask.kind==='sky'&&(!weather||ask.seconds!==weather.seconds||weather.received.has(ask.from)))return
  if('fault' in reply){
   // Re-request the missing band once before reporting a failed
   // first chart. A packaged map can also win while it is retried.
   if(ask.kind==='whole'){
    if(!retried.has(ask.from)){
     retried.add(ask.from);queue.unshift(ask);return
    }
   }
   // One bad piece leaves the coarser one below it on screen.
   if(!faulty++)report('A part of the planet could not be mapped: '+reply.fault)
   if(ask.kind==='tile')asked.delete(nameOf(ask))
   // The next weather comes in time. Waiting for this one would never end.
   if(ask.kind==='sky'){weather=undefined;queue=queue.filter(q=>q.kind!=='sky')}
   return
  }
  const {pixels}=reply
  if(ask.kind==='tile')arrived.push(reply)
  else if(ask.kind==='whole'&&rows){
   received.add(ask.from)
   rows.fill(pixels,ask.from*ask.width)
   left-=ask.end-ask.from
   if(!left)spread(ask.width)
  }else if(ask.kind==='sky'&&weather){
   weather.received.add(ask.from)
   weather.next.set(pixels,ask.from*ask.width*4)
   weather.left-=ask.end-ask.from
   if(!weather.left){
    cancelWeather?.();cancelWeather=undefined
    from=shown??weather.next;to=weather.next;mixed=shown?0:1
    weather=undefined
    overcast()
   }
  }
 }
 function spread(width:number){
  const parts=rows!
  // A cached final chart can finish while the first pair is changing.
  // Leave its rows in place until the outgoing slot is free.
  if(!change.retire(base,heights))return
  if(!stage){cancelFirst?.();cancelFirst=undefined;reflect(parts.colour,parts.relief,width)}
  base=chart(parts.colour,width,byte,true);heights=chart(parts.relief,width,half,true)
  rows=undefined;stage++;retried.clear()
  show()
  if(!resting)survey()
 }
 /** What a polished hull shows. Its map has the sea in place of the sea floor. */
 function reflect(land:Uint8Array,relief:Uint16Array,width:number){
  const pixels=land.slice()
  for(let i=0;i<pixels.length;i+=4){
   // The share of land, a number of 16 bits between 0 and 1. The colour holds it already.
   const v=relief[i+3],share=v<0x400?0:(1+(v&1023)/1024)*2**((v>>10)-15),ice=land[i+3]/255
   for(let k=0;k<3;k++)pixels[i+k]+=(1-share)*(([20,45,70])[k]*(1-ice)+([222,230,236])[k]*ice)
   pixels[i+3]=255
  }
  mirror.dispose();mirror=chart(pixels,width,byte,true)
 }
 function overcast(){
  if(!from||!to)return
  const k=mixed*mixed*(3-2*mixed),a=from,b=to
  shown=mixed<1?a.map((v,i)=>Math.round(v+(b[i]-v)*k)):b
  if(sky.getSize().width===weatherWidth)sky.update(shown)
  else{sky.dispose();sky=chart(shown,weatherWidth,byte,true);show()}
 }
 const inside=({x,y}:Tile,[a,b]:readonly [number,number])=>x>=a&&x<a+span&&y>=b&&y<b+span

 const turned=Array.from({length:3},()=>new Vector3()),lying=Array.from({length:3},()=>new Vector3())
 const forms=new Float32Array(4*layers)
 return {
  /** Call it in every frame. `east`, `up` and `south` are the axes of the picture in
   * those of the planet, and `below` is the place under the eye. */
  update({flight,frame:[east,up,south],below,height,pixel,look,cone,seconds,now,prime=false,preparing=false}:{flight?:WorldKey,prime?:boolean,preparing?:boolean,frame:readonly [Triple,Triple,Triple],
    below:Triple,height:number,pixel:number,look?:Triple,cone?:number,seconds:number,now:number}){
   const next=whole(flight),key=JSON.stringify(next)
   cities.update(!!next.globe&&next.seed===homeSeed,!!flight?.port||height*RADIUS>800,now,below,height*RADIUS,RADIUS,pixel)
   // Close to the ground nothing of this shows, and its workers need the time.
   const altitude=height*RADIUS,idle=altitude<under
   // A deliberate orbit gesture can cross the entire blend in one turn.
   // Otherwise admission follows the same weight as the final picture.
   detail=prime&&!idle?capacity:Math.ceil(capacity*horizonWeight(altitude))
   if(key!==name)start(next,key,seconds)
   if(cancelWeather&&!(seconds>=0&&seconds<weatherSpan)){cancelWeather();cancelWeather=undefined}
   if(idle)change.clear()
   else change.update(now)
   // In a non-default season there is no packaged map. As soon as
   // a pilot asks for orbit, fill its first chart in parallel with
   // camera travel. Detailed rings and weather still wait for height.
   const urgent=!stage||!shown||!!weather||!(Math.abs(seconds-fresh)<weatherSpan)
   resting=idle&&(!prime||stage>0)||!detail&&!urgent
   if(rows&&!left&&!change.prior)spread(widths[stage])
   // A later wheel gesture can start the crew while the camera is
   // still travelling. Wait for the correct view before issuing work.
   if(prime&&resting&&!hands.length&&(queue.length||stage<widths.length))hire()
   if(!resting){
    hire(urgent?capacity:detail)
    if(!rows)survey()
   }
   current=key===name
   const eye={below,height,pixel,look,cone}
   const nextFace=faceOf(below,face<0?undefined:face)
   if(nextFace!==face){face=nextFace;for(const l of held)l.fill(undefined);checked=-1;turn++;asked.clear()}
   const level=levelFor(eye,top)
   if(level!==top){top=level;checked=-1}
   const at=onFace(below,face)
   // Give up what the window has left behind.
   for(let l=Math.max(0,level-layers+1);l<=level;l++){
    const i=l%layers,window=windowAt(at,l)
    if(levels[i]!==l){levels[i]=l;held[i].fill(undefined)}
    else held[i].forEach((t,k)=>{if(t&&!inside(t,window))held[i][k]=undefined})
   }
   for(let i=0;i<layers;i++)if(levels[i]!==undefined&&(levels[i]!>level||levels[i]!<=level-layers)){levels[i]=undefined;held[i].fill(undefined)}
   // Flush a warm cache in batches of at most 1.5 MiB, keeping the
   // original three-tile pace when a driver stalls on the transfer.
   const began=arrived.length?performance.now():0
   for(let n=0;n<8&&arrived.length&&(n<3||performance.now()-began<1);){
    const {ask,pixels}=arrived.shift()!
    if(ask.kind!=='tile')continue
    asked.delete(nameOf(ask))
    const i=ask.level%layers
    if(ask.face!==face||levels[i]!==ask.level||!inside(ask,windowAt(at,ask.level)))continue
    if(!upload){
     const smallColour=colour,smallRelief=relief
     colour=array('colour',wide,rgba,byte)
     relief=array('relief',wide,rgba,half)
     shader.setTexture('tileColour',colour).setTexture('tileRelief',relief)
     upload=tileWriter(colour,relief)
     smallColour.dispose();smallRelief.dispose()
    }
    upload(device(engine).queue,ask.level,cellOf(ask),pixels);n++
    held[i][cellOf(ask)]={level:ask.level,x:ask.x,y:ask.y,since:now}
   }
   if(!idle&&!resting&&(checked<0||now-checked>.25)){
    checked=now
    const order=detail?wanted(eye,face,level):[]
    const tiles=(issued<earlyTiles?firstCorners(order,at,earlyTiles):order).filter(t=>{
     const h=held[t.level%layers][cellOf(t)]
     return !(h&&h.x===t.x&&h.y===t.y)&&!asked.has([turn,face,t.level,t.x,t.y].join())
    }).map(({level,x,y}):AloftRequest=>({world:world!,kind:'tile',face,level,x,y}))
    const others=queue.filter(q=>q.kind!=='tile')
    // First a rough planet and its weather, then what is close, then the rest.
    const first=others.filter(q=>q.kind==='sky'||q.kind==='whole'&&q.width<widths[2])
    queue=[...first,...tiles,...others.filter(q=>!first.includes(q))]
    if(!weather&&!(Math.abs(seconds-fresh)<weatherSpan)){
     fresh=seconds
     weather={next:new Uint8Array(weatherWidth**2*2),left:weatherWidth/2,seconds:Math.max(0,seconds),received:new Set()}
     // The first weather strips can run alongside the rough map. Do not
     // wait on an unrelated tile or a second view check to dispatch them.
     const sky:AloftRequest[]=[]
     for(let y=0;y<weatherWidth/2;y+=16)sky.push({world:world!,kind:'sky',width:weatherWidth,from:y,end:y+16,seconds:weather.seconds})
     // Keep two slots for the nearest tiles, including on a cache hit.
     queue.splice(stage?0:first.length+2,0,...sky)
    }
   }
   if(queue.length)hand()
   if(mixed<1){mixed=Math.min(1,mixed+.05);overcast()}
   // The first chart arrives all at once. Fade the finished light and
   // shadow without uploading a new 512 x 256 map every frame.
   bankFade=firstChart(!!shown,now,preparing)
   // Until the first upload all corners still have their initial zero weight.
   let changed=false
   for(let i=0;upload&&i<layers;i++){
    const l=levels[i],part=new Uint8Array(span*span)
    if(l!==undefined){
     const width=side*stepOf(l)
     corners(windowAt(at,l),(x,y)=>{
      const t=held[i][cellOf({x,y})]
      return t&&t.x===x&&t.y===y?Math.min(1,(now-t.since)/.5):0
     },part,[at[0]/width,at[1]/width],layerShare(eye,l))
    }
    const offset=i*span*span
    for(let k=0;k<part.length;k++)if(shares[offset+k]!==part[k]){shares[offset+k]=part[k];changed=true}
   }
   if(changed)share.update(shares)
   // The finest first. The window moves by whole tiles.
   forms.fill(0)
   for(let k=0;k<layers&&level-k>=0;k++){
    const l=level-k,wide=side*stepOf(l),[a,b]=windowAt(at,l)
    forms.set([stepOf(l),(a+span/2)*wide,(b+span/2)*wide,l%layers],4*k)
   }
   const turn3=(v:Triple,out:Vector3)=>out.set(v[0]*east[0]+v[1]*east[1]+v[2]*east[2],v[0]*up[0]+v[1]*up[1]+v[2]*up[2],v[0]*south[0]+v[1]*south[1]+v[2]*south[2])
   ;([[1,0,0],[0,1,0],[0,0,1]] as Triple[]).forEach((v,i)=>turn3(v,turned[i]))
   const f=faces[face]
   ;[f.up,f.east,f.south].forEach((v,i)=>turn3(v,lying[i]))
   axes={globe:turned.flatMap(v=>v.asArray()),face:lying.flatMap(v=>v.asArray()),charts:Array.from(forms)}
   shader.setArray3('globeAxes',axes.globe).setArray3('faceAxes',axes.face).setArray4('charts',axes.charts)
  },
  /** The heights that are on screen, for another shader, and with `all` the colours too. */
  lend(effect:Effect,all=false,visible=true){
   if(all){
    if(stage&&visible)change.shown()
    cities.bind(effect);effect.setTexture('tileColour',colour);effect.setTexture('baseColour',base)
    effect.setTexture('priorColour',change.prior?.colour??base)
   }
   effect.setFloat('chartMix',change.share).setTexture('priorRelief',change.prior?.relief??heights)
   effect.setTexture('tileRelief',relief);effect.setTexture('tileShare',share);effect.setTexture('baseRelief',heights)
   effect.setArray3('globeAxes',axes.globe).setArray3('faceAxes',axes.face).setArray4('charts',axes.charts)
  },
  /** The complete first map can take over from local terrain while its
   * finer levels, weather and off-screen neighbours are still arriving. */
  get available(){return current&&stage>0&&base.isReady()&&heights.isReady()},
  get forecast(){return !!shown&&bankFade===1&&sky.isReady()},
  /** For tests and pictures: whether all that is wanted now is on screen. */
  get settled(){
   return resting||stage>=2&&!change.prior&&bankFade>=1&&mixed>=1&&!arrived.length&&!queue.some(q=>q.kind!=='whole')&&hands.every(h=>!h.busy||stage<widths.length)&&!asked.size
  },
  get level(){return top??0},
  /** For the clouds, which have a pass of their own. */
  get weather(){return {axes:turned.flatMap(v=>v.asArray()),sky,bankFade}},
  // Messages carry the only copy of a partially completed chart. Keep
  // every in-flight request until it has replied, even far below orbit.
  rest(){
   if(!resting||!hands.length||hands.some(h=>h.busy))return
   for(const h of hands.splice(0))h.worker.terminate()
  },
  dispose(){
   closed=true
   cancelFirst?.()
   cancelWeather?.()
   change.clear()
   cities.dispose()
   for(const h of hands)h.worker.terminate()
   for(const t of [colour,relief,share,base,heights,mirror,sky])t.dispose()
  },
 }
}
