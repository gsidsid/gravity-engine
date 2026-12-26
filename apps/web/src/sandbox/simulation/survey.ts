import type {AirLane} from './aviation.ts'
import type {SitePlan} from './sites.ts'
import type {WorldKey} from './worlds.ts'
import type {TileData,TileKey} from '../land/tile.ts'
import type {RubbleData,RubbleKey} from '../land/rubble.ts'
import type {Rocks} from '../land/rockface.ts'

type Wave=[number,number,number,number,number]
export type Region={
 east:Float64Array,south:Float64Array,vertices:Float32Array,biomes:Float32Array,
 sea:number,waves:Wave[],site?:SitePlan,flights?:AirLane[]
}
/** Plants and rocks reach 4.55 km from the site. Their ground is a grid of
 * 16 m, every second contact vertex, `rows` to a side. */
export const seating={step:16,half:288,rows:577}
/** The ground that roads are laid on, for the workers that draw tiles. Trees
 * keep off the roads, so every thread must lay them on the same heights. */
export type RoadBed={axis:Float64Array,vertices:Float32Array,seat:{step:number,heights:Float32Array}}
export type SurveyRequest={world:WorldKey}&(
 {kind:'terrain',part:number,parts:number}|{kind:'detail',east:number,south:number}|{kind:'atlas',width:number}|{kind:'tile',tile:TileKey}|{kind:'seat',from:number,to:number}|{kind:'roads',bed:RoadBed}|{kind:'rocks'}|{kind:'gravel',x:number,z:number}|{kind:'rubble',tile:RubbleKey}
)
export type SurveyResult={kind:'terrain',part:number,data:Region}|{kind:'detail',data:Region}|{kind:'atlas',pixels:Uint8Array,width:number}|{kind:'tile',tile:TileKey,data:TileData}|{kind:'seat',from:number,heights:Float32Array}|{kind:'rocks',rocks:Rocks}|{kind:'gravel',x:number,z:number,pixels:Uint8Array}|{kind:'rubble',tile:RubbleKey,data:RubbleData}|{kind:'failure',message:string}

// The worker returns typed views over a single transferred allocation. The
// lengths and alignment are checked here before we allocate any GPU resources.
// One share of the survey has all of the axes and some of the `rows`.
export function unpack(data:Uint8Array,share?:{part:number,parts:number}):Region{
 if(data.byteOffset%8||data.byteLength<24)throw Error('Truncated landscape')
 const h=new DataView(data.buffer,data.byteOffset,data.byteLength)
 const size=h.getUint32(4,true),count=h.getUint32(8,true)
 const edge=(k:number)=>Math.floor(size*k/share!.parts)
 const cells=size*(share?edge(share.part+1)-edge(share.part):size)
 if(h.getUint32(0,true)!==1||h.getUint32(12,true)!==8||size>513||count>32||
    data.byteLength!==24+40*count+16*size+48*cells)throw Error('Unsupported landscape format')
 let i=data.byteOffset+24
 const waves:Wave[]=[]
 for(let k=0;k<count;k++){
   const [e,s,a,l,p]=new Float64Array(data.buffer,i,5)
   waves.push([e,s,a,l,p]);i+=40
 }
 const east=new Float64Array(data.buffer,i,size);i+=8*size
 const south=new Float64Array(data.buffer,i,size);i+=8*size
 const vertices=new Float32Array(data.buffer,i,4*cells);i+=16*cells
 const biomes=new Float32Array(data.buffer,i,8*cells)
 return {east,south,vertices,biomes,waves,sea:h.getFloat64(16,true)}
}

