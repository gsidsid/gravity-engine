import type {Triple} from '../simulation/schema.ts'

/** The planet from above is made of square tiles that lie on the six faces of
 * a cube around it, as `apps/worker/src/planet/aloft.rs` makes them. Level 0
 * has 8 tiles from edge to edge of a face, and each level doubles that. */
export const side=128
/** Tiles to a side of the window around the place below the eye. */
export const span=8
/** Levels held at once. Finer and coarser ones share their places in turn. */
export const layers=5
/** The finest level that the engine makes. */
export const finest=8
/** Bytes of one sample: colour and ice, then four halves. */
export const grain=12

/** Distance of two samples of a level, in radii. */
export const stepOf=(level:number)=>1/(4*side*2**level)
export type Face={up:Triple,east:Triple,south:Triple}
export const faces:Face[]=[
 {up:[1,0,0],east:[0,1,0],south:[0,0,-1]},
 {up:[0,1,0],east:[-1,0,0],south:[0,0,-1]},
 {up:[-1,0,0],east:[0,-1,0],south:[0,0,-1]},
 {up:[0,-1,0],east:[1,0,0],south:[0,0,-1]},
 {up:[0,0,1],east:[0,1,0],south:[1,0,0]},
 {up:[0,0,-1],east:[0,1,0],south:[-1,0,0]},
]
const dot=(a:Triple,b:Triple)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

/** The face below a direction. One that is in use stays in use for a while past
 * its edge, or a flight along an edge would keep changing it. */
export function faceOf(n:Triple,now=-1){
 if(now>=0&&dot(n,faces[now].up)>.62)return now
 let best=0
 faces.forEach(({up},i)=>{if(dot(n,up)>dot(n,faces[best].up))best=i})
 return best
}
/** Where a direction meets the plane of a face, in radii east and south. */
export function onFace(n:Triple,face:number):[number,number]{
 const {up,east,south}=faces[face],k=1/dot(n,up)
 return [dot(n,east)*k,dot(n,south)*k]
}

export type Eye={
 /** Direction of the place below it, turning with the planet. */
 below:Triple,
 /** Height over the sea in radii. */
 height:number,
 /** Angle of one pixel. */
 pixel:number,
 /** Where it looks, and the angle from there to a corner of the picture. */
 look?:Triple,
 cone?:number,
}
export type Tile={level:number,x:number,y:number}
/** Samples may be this many pixels wide before a finer level is worth its work. */
const coarse=1.5
const margin=.15
const wantedLevel=({height,pixel}:Eye)=>Math.log2(stepOf(0)/(coarse*Math.max(1e-6,height)*pixel))
const ease=(value:number)=>{
 const t=Math.max(0,Math.min(1,value))
 return t*t*(3-2*t)
}

/** The finest level that shows in the middle of the picture. */
export function levelFor(eye:Eye,now?:number){
 const need=wantedLevel(eye)
 // Between two levels keep the one in use.
 if(now!==undefined&&Math.abs(need-now+.5)<.5+margin)return now
 return Math.max(0,Math.min(finest,Math.ceil(need)))
}
/** A layer can still be drawing the entire nadir when its slot is reused.
 * Let both ends of the stack fade over the same interval in which either
 * level can be resident, without fading the last map at either extreme. */
export function layerShare(eye:Eye,level:number){
 const need=wantedLevel(eye)
 const up=level>0?(need-level+1+margin)/(2*margin):1
 const down=level+layers<=finest?(level+layers-1+margin-need)/(2*margin):1
 return ease(Math.min(up,down))
}
/** First tile of the window of a level, east and south. */
export const windowAt=([east,south]:[number,number],level:number)=>
 [east,south].map(v=>Math.round(v/(side*stepOf(level)))-span/2) as [number,number]

/** Tiles worth having now, the most needed first. Those outside the picture wait
 * for all the others. */
export function wanted(eye:Eye,face:number,top:number){
 const at=onFace(eye.below,face),{up,east,south}=faces[face]
 // Land up to 4 thousandths of a radius high shows from behind the horizon.
 const horizon=Math.acos(1/(1+eye.height))+Math.acos(1/1.004)
 const list:(Tile&{need:number})[]=[]
 for(let level=Math.max(0,top-layers+1);level<=top;level++){
  const wide=side*stepOf(level),most=span<<level,[left,first]=windowAt(at,level)
  for(let y=first;y<first+span;y++)for(let x=left;x<left+span;x++){
   if(x<-most||x>=most||y<-most||y>=most)continue
   const e=(x+.5)*wide,s=(y+.5)*wide,long=Math.hypot(1,e,s)
   const n=up.map((u,i)=>(u+e*east[i]+s*south[i])/long) as Triple
   const reach=.71*wide/long
   const angle=Math.max(0,Math.acos(Math.min(1,dot(n,eye.below)))-reach)
   if(angle>horizon)continue
   // How many pixels a sample of the next coarser level takes up here.
   const away=Math.hypot(eye.height,2*Math.sin(angle/2))
   const need=2*stepOf(level)/long/(away*eye.pixel)
   if(need<=coarse)continue
   let seen=1
   if(eye.look){
    const to=n.map((v,i)=>v-(1+eye.height)*eye.below[i]) as Triple,far=Math.hypot(...to)
    const off=Math.acos(Math.max(-1,Math.min(1,dot(to,eye.look)/far)))-Math.atan(reach/far)
    if(off>(eye.cone??0))seen=.02
   }
   list.push({level,x,y,need:seen*need/(1+angle/(eye.height+.02))})
  }
 }
 return list.sort((a,b)=>b.need-a.need)
}
/** Place of a tile among those of its layer. A window never holds two tiles
 * with the same one. */
export const cellOf=({x,y}:{x:number,y:number})=>(y&span-1)*span+(x&span-1)

/** How much each corner between tiles may show, from how far each tile has
 * faded in. A corner next to a missing tile shows nothing, so the edge of what
 * is known is never a line. `known` gives 0 for tiles that aren't there. */
export function corners([left,first]:[number,number],known:(x:number,y:number)=>number,out:Uint8Array,
  centre?:readonly [number,number],share=1){
 for(let y=first;y<first+span;y++)for(let x=left;x<left+span;x++){
  const edge=x===left||y===first
  const v=edge?0:Math.min(known(x,y),known(x-1,y),known(x,y-1),known(x-1,y-1))
  // A window slides when its centre crosses half a tile. Taper only
  // the outgoing row of corners, which will be the new outer edge.
  const rim=v&&centre?ease(2*(span/2-.5-Math.max(Math.abs(x-centre[0]),Math.abs(y-centre[1])))):1
  out[cellOf({x,y})]=Math.round(255*v*rim*share)
 }
}
