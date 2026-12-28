import type { Capital } from '../../urban/chart'
import type { V } from '../../vessel/geometry'

/** Service vehicles arrive from the outboard side of the receiving
 * road. This datum is the turn centre behind the converter. All local
 * signs and stowed plugs face the incoming crew, toward negative Z. */
export const apronX=-294.45,apronZ=213.5
export const apronBay:V=[-6.35,0,-2.83]
export const apronSource:V=[-9.479,0,-6.8]
export const apronPlug:V=[apronSource[0]+.245,1.16,apronSource[2]-.497]
export const apronStance:V=[apronSource[0]-.065,0,apronSource[2]-1.569]
export const apronWalk:V[]=[[-8.091,0,-2.83],[-8.091,0,apronStance[2]],apronStance]
export const apronPoint=(x:number,y:number,z:number):V=>[x+apronX,y,z+apronZ]

/** Tight contacts for the low tension cabinet, cable drum and two
 * independent guard posts. The recessed feeder closes at deck level.
 * Preserve both the reader stance and the marked crew crossing. */
export const apronSeats:[number,number,number,number,number,number][]=[
  [-10.292,-8.661,-7.412,-4.035,0,2.642],
  [-10.539,-10.165,-7.631,-7.257,0,.973],
  [-9.011,-8.637,-7.631,-7.257,0,.973],
  [-13.676,-10.653,-5.795,-1.207,0,2.17],
  [-10.72,-9.4,-5.468,-4.511,0,1.238],
  [-2.774,2.776,-9.837,-.117,0,2.492],
]

type Pose={x:number,y:number,z:number,s:number,c:number}
function circuit(){
  const poses:Pose[]=[]
  const move=(x:number,z:number,s:number,c:number)=>poses.push({x,y:0,z,s,c})
  const half=Math.PI*.5,shoulder=Math.acos(1.5/6.2)
  // The intake and exit arcs are tangent to the same flight-yard
  // service lane. Stop the incoming trace shy of the marker at X−316.
  for(let i=0;i<20;i++)move(-17.55+i*.25,-17.2,1,0)
  const edgeIndex=poses.length+34
  for(let i=0;i<40;i++){
    const a=i<34?shoulder*i/34:shoulder+(half-shoulder)*(i-34)/6
    const s=Math.cos(a),c=Math.sin(a)
    move(-12.55+6.2*c,-11-6.2*s,s,c)
  }
  for(let i=0;i<33;i++)move(-6.35,-11+(11+apronBay[2])*i/33,0,1)
  const stop=poses.length
  for(let i=0;i<12;i++)move(-6.35,apronBay[2]*(1-i/12),0,1)
  for(let i=0;i<80;i++){
    const a=Math.PI*i/80,s=Math.sin(a),c=Math.cos(a)
    move(-6.35*c,6.35*s,s,c)
  }
  for(let i=0;i<44;i++)move(6.35,-.25*i,0,-1)
  const exitIndex=poses.length+6-stop
  for(let i=0;i<40;i++){
    const a=i<6?(half-shoulder)*i/6:half-shoulder+shoulder*(i-6)/34
    const s=Math.sin(a),c=-Math.cos(a)
    move(12.55+6.2*c,-11-6.2*s,s,c)
  }
  for(let i=0;i<=20;i++)move(12.55+i*.25,-17.2,1,0)
  return {poses,stop,edgeIndex,exitIndex}
}
export const apronDrive=circuit()

function register([a,b,y,,dx,s]:NonNullable<Capital['gate']>){
  const dz=-s,x=a+apronX*dx+apronZ*s,z=b+apronX*dz+apronZ*dx
  const point=([u,h,v]:V):V=>[x+u*dx-v*dz,y+h,z+u*dz+v*dx]
  const {stop,edgeIndex,exitIndex}=apronDrive
  const poses=apronDrive.poses.map(p=>{
    const [x,y,z]=point([p.x,p.y,p.z])
    return {x,y,z,c:p.c*dx+p.s*dz,s:p.s*dx-p.c*dz}
  })
  const path=poses.map(({x,y,z}):V=>[x,y,z])
  return {x,y,z,dx,dz,bay:path[stop],charger:point(apronSource),connector:point(apronPlug),walk:apronWalk.map(point),
    interaction:point(apronStance),turnIn:path.slice(0,stop+1),turnOut:path.slice(stop),
    approach:path.slice(edgeIndex,stop+1),edgeIndex,exitIndex,poses,stop}
}
const saved=new WeakMap<NonNullable<Capital['gate']>,ReturnType<typeof register>>()
/** Secured U1 stand in chart metres. Its origin is independent of the
 * public expressway. Only issue this route to equipment on the apron. */
export function apronEV({gate}:Pick<Capital,'gate'>){
  if(!gate)return
  let ev=saved.get(gate)
  if(!ev){ev=register(gate);saved.set(gate,ev)}
  return ev
}
