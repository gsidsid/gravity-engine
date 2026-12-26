import chart from './survey.json' with {type:'json'}
import type { PortTheme } from '../../berths/reserve'
import type { V } from '../../vessel/geometry'

export { chart }
export type Point=readonly [x:number,y:number,z:number]
export type Box=[x:number,z:number,halfX:number,halfZ:number,floor:number,roof:number,cos:number,sin:number]
export type Plan=[x:number,z:number]

function finite(...coordinates:number[]){
  if(!coordinates.every(Number.isFinite))throw Error('Invalid civic transport coordinates')
}

export function bridgeFrame(start:Point,end:Point,theme:PortTheme){
  finite(...start,...end)
  const [x,y,z]=start
  const dx=end[0]-x,dy=end[1]-y,dz=end[2]-z
  const span=Math.hypot(dx,dz)
  const grade=dy/span
  const {minimum,maximum,grade:limit}=chart.bridge
  if(span<minimum-1e-7||span>maximum+1e-7||Math.abs(grade)>limit+1e-8)
    throw RangeError('Invalid civic bridge span or slope')
  const length=Math.hypot(span,dy)
  const turn=Math.atan2(dx,dz)*2/Math.PI
  const [half,floor,roof]=chart[theme].bridge
  return {x,y,z,turn,grade,length,span,half,floor,roof,c:dz/span,s:dx/span}
}

// Absolute elevations. A world-space point is inside a box if the dot
// products with (cos,-sin) and (sin,cos) are within the two half extents.
// Include the pitch of the frame and its small return into the facade.
export function skybridgeBounds(start:Point,end:Point,theme:PortTheme){
  const {x,y,z,turn,grade,length,span,half,floor,roof,c,s}=bridgeFrame(start,end,theme)
  const cos=span/length,sin=grade*cos
  const boxes:Box[]=[]
  const n=grade===0?1:Math.ceil(span/8)
  for(let i=0;i<n;i++){
    const a=i*span/n,b=(i+1)*span/n
    const u=a-Math.max(sin*floor,sin*roof)
    const v=b-Math.min(sin*floor,sin*roof)
    const bottom=y+Math.min(a*grade,b*grade)+floor*cos
    const top=y+Math.max(a*grade,b*grade)+roof*cos
    boxes.push([x+(u+v)*.5*s,z+(u+v)*.5*c,half,(v-u)*.5,bottom,top,c,s])
  }
  return {turn,span,length,grade,half,floor,roof,boxes}
}

// The landing surface is the exact clipped deck, a solid prism down
// to base. Only the five inhabited or serviced areas project above it.
// The rest of the plan is flush. Turn is in quarter turns, like Yard.
export function skyportBounds(x:number,y:number,z:number,turn:number,theme:PortTheme){
  finite(x,y,z,turn)
  const a=turn*Math.PI*.5,c=Math.cos(a),s=Math.sin(a)
  const point=(u:number,h:number,v:number):V=>[x+u*c+v*s,y+h,z-u*s+v*c]
  const plan=chart[theme]
  const deck=plan.deck.map(([u,v]):Plan=>[x+u*c+v*s,z-u*s+v*c])
  const boxes:Box[]=[]
  for(const [u,v,w,d,lo,hi] of [plan.hall,plan.stairs,plan.tower,plan.service,plan.crew]){
    const [east,,south]=point(u,0,v)
    boxes.push([east,south,w,d,y+lo,y+hi,c,s])
  }
  return {deck,boxes,base:y+chart.base,y,radius:chart.clearRadius,point}
}
