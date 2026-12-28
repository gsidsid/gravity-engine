import type { MotorLink } from '../mobility/arterial'
import type { Route } from '../mobility/lines'
import type { V } from '../../vessel/geometry'

// All dimensions are measured in true metres, independently of the chord
// tessellation. In the forecourt drawing the carriageway lies along +Z.
export const courtX=83, courtZ=-26, levelEnd=116
export const cutStart=courtX-13, cutEnd=courtX+13
export const gateBay:V=[6.5,0,1.73], source:V=[9.551,0,5.7]
export const socket:V=[source[0]-.256,1.151,source[2]+.468]
export const operator:V=[source[0]+.065,0,source[2]+1.569]
export const isArrival=(line:Route)=>line.mode===1&&!!(line as MotorLink).atrium
export const clearLamp=(at:number)=>at>cutStart-2.08&&at<cutEnd+2.08

/** Keep the assembly outside the swept bumper, including the rubber end
 * shoes. Convert the two mouth ends back to the unscaled 64 m drawing. */
export type GateCut={a:number,b:number}
export function gateCut(line:Route,at:number,length:number):GateCut|undefined{
  if(!isArrival(line)||at-length*.5>=cutEnd||at+length*.5<=cutStart)return
  return {a:(cutStart-at)*64/length,b:(cutEnd-at)*64/length}
}

export type CarSeat={x:number,y:number,z:number,c:number,s:number}
// Lane centres are 9.90 m off the median. Ranges are car centres, not
// front wheel positions, with +Z forward and (s,c) the tangent in XZ.
function drive(){
  const poses:CarSeat[]=[]
  function push(x:number,z:number,s:number,c:number){
    poses.push({x,y:0,z,s,c})
  }
  const quarter=Math.PI*.5
  const contact=Math.acos(1.9/6.2)
  for(let j=0;j<26;j++)push(22.45-j*.375,16.1,-1,0)
  const edgeIndex=poses.length+32
  for(let j=0;j<40;j++){
    const q=j<=32?contact*j/32:contact+(quarter-contact)*(j-32)/8
    const s=Math.sin(q),c=Math.cos(q)
    push(12.7-6.2*s,9.9+6.2*c,-c,-s)
  }
  for(let j=0;j<32;j++)push(6.5,9.9-(9.9-gateBay[2])*j/32,0,-1)
  const stop=poses.length
  for(let j=0;j<5;j++)push(6.5,gateBay[2]-(gateBay[2]-.6)*j/5,0,-1)
  for(let j=0;j<80;j++){
    const q=Math.PI*j/80,s=Math.sin(q),c=Math.cos(q)
    push(.15+6.35*c,.6-6.35*s,-s,-c)
  }
  for(let j=0;j<36;j++)push(-6.2,.6+9.3*j/36,0,1)
  const exitIndex=poses.length+8-stop
  for(let j=0;j<40;j++){
    const q=j<=8?(quarter-contact)*j/8:quarter-contact+contact*(j-8)/32
    const s=Math.sin(q),c=Math.cos(q)
    push(-12.4+6.2*c,9.9+6.2*s,-s,c)
  }
  for(let j=0;j<=26;j++)push(-12.4-j*.375,16.1,-1,0)
  return {poses,stop,edgeIndex,exitIndex}
}
export const driveway=drive()

function register(line:MotorLink){
  const {x:a,z:b,dx,dz,profile}=line
  const x=a+courtX*dx-courtZ*dz,y=profile[0],z=b+courtX*dz+courtZ*dx
  const point=([u,h,v]:V):V=>[x+u*dx-v*dz,y+h,z+u*dz+v*dx]
  const {stop,edgeIndex,exitIndex}=driveway
  const poses=driveway.poses.map(p=>{
    const [x,y,z]=point([p.x,p.y,p.z])
    return {x,y,z,c:p.c*dx+p.s*dz,s:p.s*dx-p.c*dz}
  })
  const path=poses.map(({x,y,z}):V=>[x,y,z])
  return {x,y,z,dx,dz,bay:path[stop],charger:point(source),connector:point(socket),
    interaction:point(operator),turnIn:path.slice(0,stop+1),turnOut:path.slice(stop),
    approach:path.slice(edgeIndex,stop+1),edgeIndex,exitIndex,poses,stop}
}
const instances=new WeakMap<MotorLink,ReturnType<typeof register>>()

/** Absolute chart metres at the actual upper landing, shared by driving,
 * collision and the street renderer. There is no socket on an orbital. */
export function portEV(line?:MotorLink){
  if(!line||!isArrival(line))return
  let site=instances.get(line)
  if(!site){site=register(line);instances.set(line,site)}
  return site
}
