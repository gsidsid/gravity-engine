import {concoursePlan, type Interchange, signs} from './survey'

type Chart = {
 ground:(x:number,z:number)=>number
 clear:(x:number,z:number,r:number)=>boolean
 landside?:(x:number,z:number,r:number)=>boolean
 supports?:(x:number,z:number,r:number)=>boolean
 clearance:(x:number,z:number)=>number
}
type Road={a:readonly number[],b:readonly number[],half:number,endHalf:number,deck?:readonly number[]}
type Town={roads?:readonly Road[],urban?:readonly (readonly number[])[]}
type Stock={half:readonly number[],heights:readonly number[],court:number}
type Point=[number,number]
type Disc=(x:number,z:number,r:number)=>boolean
export type UrbanLot=[number,number,number,number,number,number,number,number,number,number,number,number,number,number]
export type Collision=[number,number,number,number,number,number,number,number]
export type DriveNode={x:number,z:number,y:number,c:number,s:number,d:number,ground:number}
export type Court={
 site:Interchange,side:number,frame:Interchange,deck:number,embed:number,
 posts:[number,number,number][],lots:UrbanLot[],path:DriveNode[],branch:number,score:number
}
export type StationAccess=ReturnType<typeof planStationAccess>
export const laneHalf=3.8
export const roadCenter=32
export const street=4.24
export const cornerX=27
export const cornerZ=11
export const radius=9
export const end=roadCenter+cornerZ+radius+laneHalf
export const flank=cornerX+radius+laneHalf
export const nose=roadCenter-cornerZ-radius-laneHalf

export function local(frame:Interchange,u:number,v:number):Point{
 const c=Math.cos(frame.turn),s=Math.sin(frame.turn)
 return [frame.x+c*u-s*v,frame.z+s*u+c*v]
}

function footprint([x,z,u,v,,,,]:readonly number[],c:number,s:number,e:number,n:number){
 const a=e-x,b=n-z
 return Math.max(Math.abs(a*c-b*s)-u,Math.abs(a*s+b*c)-v)
}
function gradeAt(rail:Chart,frame:Interchange,x:number,z:number,rx:number,rz:number,free?:Disc){
 let lo=Infinity,hi=-Infinity
 const a=Math.ceil(rx/2.5),b=Math.ceil(rz/2.5)
 for(let i=-a;i<=a;i++)for(let j=-b;j<=b;j++){
   const [e,n]=local(frame,x+rx*i/a,z+rz*j/b)
   if(free&&!free(e,n,3.63))return
   const h=rail.ground(e,n)
   if(!Number.isFinite(h))return
   lo=Math.min(lo,h)
   hi=Math.max(hi,h)
 }
 return {lo,hi}
}

// A possible connection is a side entrance into a surveyed road. Enter
// normal to its shoulder and keep the passenger path off the traffic lane.
// Curvature and grade are checked across the *whole* road, not its centre.
function connection(rail:Chart,frame:Interchange,branch:number,roads:readonly Road[],free:Disc,domain:Disc){
 const {turn,base}=frame
 const c=Math.cos(turn),s=Math.sin(turn)
 const [x,z]=branch?local(frame,branch*flank,roadCenter):local(frame,0,end)
 const dx=branch?branch*c:-s,dz=branch?branch*s:c
 const list=[]
 for(const road of roads){
  const {a,b,half,endHalf}=road
  const du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv)
  if(length<.1||half<4.2||endHalf<4.2)continue
  const t=Math.min(1,Math.max(0,((x-a[0])*du+(z-a[1])*dv)/(length*length)))
  const e=a[0]+t*du,n=a[1]+t*dv
  const direction=Math.sign(dv*(e-x)-du*(n-z))
  if(!direction)continue
  const ex=dv/length*direction,ez=-du/length*direction
  const offset=half+t*(endHalf-half)-.11
  const u=e-ex*offset,v=n-ez*offset,span=Math.hypot(u-x,v-z)
  if(span<44||span>1250)continue
  const start=(dx*(u-x)+dz*(v-z))/span,finish=(ex*(u-x)+ez*(v-z))/span
  if(start<.525||finish<.433)continue
  const y=road.deck?road.deck[0]+t*(road.deck[1]-road.deck[0]):rail.ground(u,v)
  if(!Number.isFinite(y)||Math.abs(y-base)>span*.102)continue
  list.push({u,v,y,ex,ez,span,cost:span*(2.04-start*.57-finish*.47)+Math.abs(y-base)*2})
 }
 list.sort((a,b)=>a.cost-b.cost)
 for(const {u,v,y,ex,ez,span} of list.slice(0,9)){
  const steps=Math.ceil(span/6.8),nodes:DriveNode[]=[]
  let safe=true
  for(let i=0;i<=steps;i++){
   const t=i/steps,q=1-t,blend=t*t*(3-2*t),r=span*t*q
   const east=x+(u-x)*blend+r*(q*dx-t*ex)
   const north=z+(v-z)*blend+r*(q*dz-t*ez)
   const along=(u-x)*6*t*q+span*(dx*q*(1-3*t)+ex*t*(3*t-2))
   const across=(v-z)*6*t*q+span*(dz*q*(1-3*t)+ez*t*(3*t-2))
   const mag=Math.hypot(along,across)
   const c=along/mag,s=across/mag
   const prev=nodes[i-1]
   const delta=prev?Math.hypot(east-prev.x,north-prev.z):0
   const clear=span*(1-t)>27?free:domain
   if(!clear(east,north,street+.92)||prev&&prev.s*s+prev.c*c<.824){safe=false;break}
   const ground=rail.ground(east,north)
   const terrain=Math.max(ground,rail.ground(east-street*s,north+street*c),rail.ground(east+street*s,north-street*c))
   if(!Number.isFinite(terrain)){safe=false;break}
   const floor=i===steps?y+.019:i===0?base:terrain+Math.min(.27,.022*(steps-i)*6)
   nodes.push({x:east,z:north,y:Math.max(floor,prev?prev.y-.106*delta:floor),c,s,d:(prev?.d??0)+delta,ground})
  }
  if(!safe)continue
  for(let i=steps-1;i>=0;i--){
   const a=nodes[i],b=nodes[i+1]
   a.y=Math.max(a.y,b.y-.106*(b.d-a.d))
  }
  if(nodes[0].y>base+.012||nodes[steps].y>y+.031||nodes.some(p=>p.y-p.ground>22))continue
  return nodes
 }
 return []
}

// A forecourt is a real parcel of its own. Its +Z lobby faces the near
// edge of the loop. The half dimensions, court length and floor bands
// come from the city's actual stock, including the matching collision data.
function frontage(frame:Interchange,branch:number,rail:Chart,free:Disc,stock:readonly Stock[],seed:number){
 const families=branch?[8,0,4,7]:[1,7,2,0,4]
 for(let j=0;j<families.length;j++){
  const family=families[(j+seed)%families.length],model=stock[family]
  if(!model)continue
  const [u,v]=model.half,walk=model.court
  const axis=branch?branch*(flank+walk+v):0
  const distance=branch?roadCenter:end+walk+v
  const [x,z]=local(frame,axis,distance)
  const turn=frame.turn+(branch?branch*Math.PI/2:Math.PI)
  const face={...frame,x,z,turn}
  const range=gradeAt(rail,face,0,walk/2,u+1.3,v+walk/2,free)
  if(!range)continue
  const base=Math.max(frame.base,range.hi+.34)
  const lift=base-frame.base
  if(base-range.lo>39||lift>walk*.163)continue
  const variant=(seed+j*5)%model.heights.length
  const embed=Math.ceil(base-range.lo+2)
  const lot:UrbanLot=[x,z,u,v,base,model.heights[variant],Math.cos(turn),-Math.sin(turn),family,variant,embed,walk,frame.base,0]
  return lot
 }
}

// Returns the physical obstacle volumes, in the survey equipment convention.
// Keep deck, roof and towers separate so the exposed concourse is not a solid
// city-sized collision. Main rail hardware belongs to the intercity planner.
export function concourseCollisions(site:Interchange){
 const volumes:Collision[]=[]
 const c=Math.cos(site.turn),s=-Math.sin(site.turn),arc=site.design==='arcade'
 const box=(u:number,v:number,rx:number,rz:number,start:number,height:number)=>{
  const [x,z]=local(site,u,v)
  volumes.push([x,z,rx,rz,site.base+start,height,c,s])
 }
 box(46,31.025,16.57,12.13,0,arc?78.66:127.24)
 box(-48,-31.025,16.57,12.13,0,arc?32.72:74.49)
 box(-27,0,3.27,17.2,19.16,2.62)
 box(0,0,69.5,17.14,arc?29.38:23.83,arc?14.36:11.63)
 for(const dir of signs){
   box(0,dir*11.93,64,5.27,10.28,2.32)
   box(-27,dir*20.69,3.88,4.02,0,28.11)
   box(22.45,dir*19.79,5.49,2.63,11.92,5.32)
   for(const t of signs)for(let i=0;i<3;i++)box(t*12.65,dir*(21.4+i*9),2.81,4.4,0,13.64-4.2*i)
 }
 return volumes
}

function candidate(site:Interchange,side:number,rail:Chart,roads:readonly Road[],stock:readonly Stock[],free:Disc,domain:Disc):Court|undefined{
 const {halfZ}=concoursePlan[site.design]
 const [x,z]=local(site,0,side*halfZ)
 const frame={...site,x,z,turn:site.turn+(side===1?0:Math.PI)}
 const grade=gradeAt(rail,frame,0,roadCenter,flank,end-roadCenter,free)
 const portal=gradeAt(rail,frame,0,nose/2,8,nose/2,free)
 if(!grade||!portal)return
 const deck=frame.base=Math.max(site.base,grade.hi+.32)
 const rise=deck-site.base
 if(rise>4.2||deck-grade.lo>43||portal.hi>deck)return
 for(let row=0;row<=16;row++){
   const v=nose*row/16
   for(const u of [-7,0,7]){
    const [a,b]=local(frame,u,v)
    if(rail.ground(a,b)>site.base+rise*v/nose+.02)return
   }
 }
 const branches=[0,-1,1]
 const routes=branches.map(k=>({k,points:connection(rail,frame,k,roads,free,domain)}))
    .filter(r=>r.points.length).sort((a,b)=>a.points.at(-1)!.d-b.points.at(-1)!.d)
 const branch=routes[0]?.k??2,path=routes[0]?.points??[]
 const lots:UrbanLot[]=[]
 for(const b of branches){
  if(b===branch)continue
  const lot=frontage(frame,b,rail,free,stock,(site.seed+b*49)>>>0)
  if(lot)lots.push(lot)
 }
 const posts:[number,number,number][]=[]
 let embed=1
 for(const x of [-31.4,-15,0,15,31.4])for(const z of [13.24,31.85,50.77]){
  const [a,b]=local(frame,x,z)
  const length=deck-rail.ground(a,b)+.86
  posts.push([x,z,length])
  embed=Math.max(embed,length)
 }
 const score=(path.length?8-path.at(-1)!.d/430:0)+2.53*lots.length-.7*rise-.046*(deck-grade.lo)
 return {site,side,frame,deck,embed,posts,lots,path,branch,score}
}

export function planStationAccess(data:{seed:number},town:Town,rail:Chart,sites:readonly Interchange[],stock:readonly Stock[]=[]){
 const courts:Court[]=[],lots:UrbanLot[]=[],collisions:Collision[]=[],paths:DriveNode[][]=[]
 const urban=town.urban??[]
 const clearance=(x:number,z:number)=>{
   let offset=Infinity
   for(const b of collisions){
    offset=Math.min(offset,footprint(b,b[6],b[7],x,z))
   }
   for(const row of lots){
    const a=x-row[0],b=z-row[1],c=row[6],s=row[7]
    offset=Math.min(offset,Math.max(Math.abs(c*a-s*b)-row[2],Math.abs(s*a+c*b-row[11]/2)-row[3]-row[11]/2))
   }
   return offset
 }
 for(const site of sites){
  const domain:Disc=(x,z,r)=>{
   if(rail.clearance(x,z)<r+3||!(rail.landside?.(x,z,r)??true)||!(rail.supports?.(x,z,r)??true))return false
   if(clearance(x,z)<r+1)return false
   for(const row of urban)if(Math.abs(x-row[0])<r+48&&Math.abs(z-row[1])<r+48&&footprint(row,row[6],row[7],x,z)<r+1)return false
   return true
  }
  const free:Disc=(x,z,r)=>rail.clear(x,z,r)&&domain(x,z,r)
  const choices=signs.map(side=>candidate(site,side,rail,town.roads??[],stock,free,domain))
   .filter((p):p is Court=>!!p).sort((p,q)=>q.score-p.score)
  const court=choices[0]
  collisions.push(...concourseCollisions(site))
  if(!court)continue
  courts.push(court)
  lots.push(...court.lots)
  const {frame,deck,path}=court
  const c=Math.cos(frame.turn),s=-Math.sin(frame.turn)
  const box=(x:number,z:number,u:number,v:number,b:number,h:number)=>{
   const [east,north]=local(frame,x,z)
   collisions.push([east,north,u,v,b,h,c,s])
  }
  box(0,roadCenter,flank,end-roadCenter,deck-1.26,1.26)
  box(0,nose*.5,7.04,nose*.5,site.base-.63,deck-site.base+.63)
  box(0,5.944,14.31,2.118,deck+3.28,.55)
  if(path.length)paths.push(path)
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],u=b.x-a.x,v=b.z-a.z,d=Math.hypot(u,v)
    collisions.push([(a.x+b.x)*.5,(a.z+b.z)*.5,d*.5,street,Math.min(a.y,b.y)-.74,Math.abs(a.y-b.y)+.74,u/d,-v/d])
  }
 }
 return {courts,lots,paths,collisions,clearance,seed:data.seed}
}
