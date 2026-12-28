import type {AirLane} from './aviation.ts'
import type {SitePlan} from './sites.ts'
import type {Perimeter} from './perimeter.ts'
import type {WorldKey} from './worlds.ts'
import type {TileData,TileKey} from '../land/tile.ts'
import type {RubbleData,RubbleKey} from '../land/rubble.ts'
import type {Rocks} from '../land/rockface.ts'
import type {Groundwork} from '../land/groundwork.ts'

type Wave=[number,number,number,number,number]
export type Fire=readonly [number,number,number,number,number]
export type Region={
 east:Float64Array,south:Float64Array,vertices:Float32Array,biomes:Float32Array,
 /** Eight bytes a vertex, as `earth` and `state` of a tile. */
 soils:Uint8Array,
 /** Wind of the chart, east and south, m/s. */
 wind:[number,number],
 /** Ice on the sea in the middle of the chart: its share, how much that grows
  * per metre east and south, and its thickness in metres. Without it the weather decides. */
 ice?:readonly [number,number,number,number],
 /** Volcanoes around the middle of the chart: how crowded they are, 0 to 1, their age
  * there, 0 still burns and 1 went out long ago, how much that grows per metre east and
  * south, and how runny their lava is. Missing where there are none. */
 fire?:Fire,
 sea:number,waves:Wave[],site?:SitePlan,flights?:AirLane[],
 /** A settlement visible from this chart. It has its own axes and is never
  * a collision, approach or flight-management site on this chart. */
 nearby?:SitePlan
}
/** Plants and rocks reach 4.55 km from the middle of a survey. Their ground is a grid of
 * 16 m, every second contact vertex, `rows` to a side. */
export const seating={step:16,half:288,rows:577}
/** A moving survey may only need the columns along one side. */
export type SeatBand={from:number,strip?:readonly [column:number,width:number]}
export type Seat={heights:Float32Array,
 /** For each vertex moisture, bare rock, temperature from 200 to 327.5 K, still water,
  * the eight covers in the order of `LandData`, then `earth` and `state` of a tile, then
  * the still water half a step to the east, to the south and to both. */
 cover:Uint8Array}
/** Bytes that a seat holds for each vertex. */
export const grain=27
/** Bytes that say what the ground of one vertex is made of. */
export const soilBytes=12
export const emptySeat=(count:number):Seat=>({heights:new Float32Array(count),cover:new Uint8Array(grain*count)})
export function unseat(bytes:Uint8Array):Seat{
 const count=bytes.byteLength/(4+grain)
 if(count!==Math.floor(count)||bytes.byteOffset%4)throw Error('Unsupported ground grid')
 return {heights:new Float32Array(bytes.buffer,bytes.byteOffset,count),cover:bytes.subarray(4*count)}
}
/** Middle of a survey, metres east and south of the site. */
export type Spot=readonly [number,number]
/** `to` comes back with the answer. For pieces of ground it tells which of two
 * grounds asked, and for closer looks how often the chart had changed. */
export type SurveyRequest={world:WorldKey}&(
 {kind:'roads',plan?:Float64Array|null,terrain?:string,blocks?:string,perimeter?:Perimeter}|{kind:'paint',soilOnly?:boolean}|{kind:'ground',data:Region,at?:Spot}|
 {kind:'terrain',part:number,parts:number,at?:Spot}|{kind:'region',to?:number}|{kind:'detail',east:number,south:number,to?:number}|{kind:'tile',tile:TileKey,to?:number}|({kind:'seat',end:number,at?:Spot}&SeatBand)|{kind:'rocks'}|{kind:'gravel',x:number,z:number,to?:number}|{kind:'rubble',tile:RubbleKey,to?:number}
)
/** A crew crossing into woodland can already own the common maps. */
type PaintResult={kind:'paint',paint:Groundwork['paint']}|{kind:'paint',soil:NonNullable<Groundwork['paint']['soil']>}
export type SurveyResult={kind:'terrain',part:number,data:Region,made?:Groundwork}|PaintResult|{kind:'ground',geometry:Groundwork['geometry'],nearby?:SitePlan}|{kind:'detail'|'region',data:Region,to?:number}|{kind:'tile',tile:TileKey,data:TileData,to?:number}|({kind:'seat'}&SeatBand&Seat)|{kind:'rocks',rocks:Rocks}|{kind:'gravel',x:number,z:number,pixels:Uint8Array,to?:number}|{kind:'rubble',tile:RubbleKey,data:RubbleData,to?:number}|{kind:'failure',message:string}

// The worker returns typed views over a single transferred allocation. The
// lengths and alignment are checked here before we allocate any GPU resources.
// One share of the survey has all of the axes and some of the `rows`.
export function unpack(data:Uint8Array,share?:{part:number,parts:number}):Region{
 if(data.byteOffset%8||data.byteLength<112)throw Error('Truncated landscape')
 const h=new DataView(data.buffer,data.byteOffset,data.byteLength)
 const size=h.getUint32(4,true),count=h.getUint32(8,true)
 const edge=(k:number)=>Math.floor(size*k/share!.parts)
 const cells=size*(share?edge(share.part+1)-edge(share.part):size)
 if(h.getUint32(0,true)!==5||h.getUint32(12,true)!==8||size>513||count>32||
    data.byteLength!==112+40*count+16*size+60*cells)throw Error('Unsupported landscape format')
 let i=data.byteOffset+112
 const waves:Wave[]=[]
 for(let k=0;k<count;k++){
   const [e,s,a,l,p]=new Float64Array(data.buffer,i,5)
   waves.push([e,s,a,l,p]);i+=40
 }
 const east=new Float64Array(data.buffer,i,size);i+=8*size
 const south=new Float64Array(data.buffer,i,size);i+=8*size
 const vertices=new Float32Array(data.buffer,i,4*cells);i+=16*cells
 const biomes=new Float32Array(data.buffer,i,8*cells);i+=32*cells
 const soils=new Uint8Array(data.buffer,i,soilBytes*cells)
 const ice=[40,48,56,64].map(k=>h.getFloat64(k,true)) as [number,number,number,number]
 const fire=[72,80,88,96,104].map(k=>h.getFloat64(k,true)) as [number,number,number,number,number]
 return {east,south,vertices,biomes,soils,waves,fire:fire.every(Number.isFinite)?fire:undefined,sea:h.getFloat64(16,true),wind:[h.getFloat64(24,true),h.getFloat64(32,true)],ice:ice.every(Number.isFinite)?ice:undefined}
}

