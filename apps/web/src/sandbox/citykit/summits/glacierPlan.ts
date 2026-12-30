/** Gate-local survey in metres. A clear interval begins at the apron
 * surface, continues to the indicated stop, and is never built across.
 * Pressure seals, hoists and gate returns lie outside that interval. */
export type GlacierBox = [x:number,z:number,u:number,v:number,low:number,top:number]
export const slab=-174
export const lanes=[
  {id:1,x:-1630,u:171,head:61,stop:-1465,lip:-950},
  {id:2,x:-1060,u:142,head:145,stop:-1593,lip:-914},
  {id:3,x:-549,u:147,head:26,stop:-1395,lip:-1021},
].map(l=>({
  ...l, left:l.x-l.u-51, right:l.x+l.u+51, roof:l.head+96,
  rear:l.stop-56, rock:l.lip-45,
}))
export type Lane=typeof lanes[number]

export const cells=[
  {x:-1897,u:29,back:-1204,front:-976,top:97},
  {x:-1333,u:53,back:-1181,front:-891,top:297},
  {x:-810,u:46,back:-1203,front:-917,top:231},
  {x:-302,u:34,back:-1252,front:-1019,top:119},
]

export const box=(l:number,r:number,a:number,b:number,back:number,front:number):GlacierBox=>
  [(l+r)/2,(back+front)/2,(r-l)/2,(front-back)/2,a,b]

// The rectangular survey admits the complete protected passage. Keep
// the wall recesses and the canopy as independent volumes so a shallow
// entry does not collide with a phantom wall across all three docks.
export function* ringBoxes():Iterable<GlacierBox> {
  for(const {x,u,head,lip,left,right,roof,rear,stop} of lanes){
    yield box(left-8,right+8,slab,roof+3,rear-7,stop-1)
    yield box(left-8,x-u-1,slab,roof+3,rear-7,lip+58)
    yield box(x+u+1,right+8,slab,roof+3,rear-7,lip+58)
    yield box(left-8,right+8,head+1,roof+3,rear-7,lip+58)
  }
  for(const {x,u,back,front,top} of cells){
    yield box(x-u,x+u,slab,top,back,front)
  }
}
