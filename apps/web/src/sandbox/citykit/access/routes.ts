import { address, type Address, type Capital, type Ward } from '../../urban/chart'
import { commissionsForStreet } from '../../urban/commons/commission'
import { across, way } from '../../urban/pavement/surface'
import type { Plan } from '../../frontage/inlay'
import { reservePiers } from '../../urban/motorways/section'
import { courtEntries, type CourtEntry } from '../courtyards/parcels'
import { postalPlan } from '../courtyards/postSurvey'
import { branchPlan } from '../branches/survey'
import { garagePlot, type Driveway } from '../garages/plan'
import { salesFloor, salesLayout } from '../garages/salesPlan'
import { reserves } from '../mobility/survey'
import { plazaPlan } from '../projectors/survey'
import { retired } from '../projectors/plan'

export type Rect = {x:number; z:number; u:number; v:number}
export type Path = {
  address:number
  source:'door'|'commons'|'garage'|'post'|'branch'
  kind:'drive'|'walk'|'door'
  half:number
  steps:Plan[]
}
export type Network = {paths:Path[]; openings:Driveway[]; clear:Rect[]}
export type GroundLot = Rect & {paths?:Path[]}
const cos=[1,0,-1,0],sin=[0,1,0,-1]
const covered=new WeakMap<Ward,GroundLot[]>()
const lanes=new WeakMap<Ward,Network>()

// Access is drawn and reserved in the same metre space as the road. Do
// not send an entrance to the nearest side of the lot if its real door
// is on a return. The plot itself is solid except for its signed gates.
export function plotPoint([x,z,,,,,,t]:Address,a:number,b:number):Plan{
  return [x+cos[t]*a+sin[t]*b,z-sin[t]*a+cos[t]*b]
}

function corridor(a:Plan,b:Plan,r:number,end=0):Rect{
  return {x:(a[0]+b[0])*.5,z:(a[1]+b[1])*.5,
    u:Math.abs(a[0]-b[0])*.5+(a[0]===b[0]?r:end),
    v:Math.abs(a[1]-b[1])*.5+(a[1]===b[1]?r:end)}
}
function conflict(box:Rect,other:Rect){
  return Math.abs(box.x-other.x)<box.u+other.u-.0001&&Math.abs(box.z-other.z)<box.v+other.v-.0001
}
const distance=(a:Plan,b:Plan)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])
function compact(chain:Plan[]){
  const points:Plan[]=[]
  for(const p of chain){
    const a=points.at(-2),b=points.at(-1)
    if(b&&distance(b,p)<.001)continue
    if(a&&b&&((a[0]===p[0]&&a[0]===b[0])||(a[1]===p[1]&&a[1]===b[1]))&&
      distance(a,p)>=distance(a,b))points.pop()
    points.push(p)
  }
  return points
}

// Every plot has two possible collectors. An inward gate usually has a
// straight walk. Recessed courts borrow a clear passage down one side of
// the blocking lot, also where that side belongs to a different lease.
// Search only the useful boundary coordinates in this quadrant.
function walk(start:Plan,normal:Plan,r:number,owner:Rect,sites:Rect[],w:Ward) {
  const sx=Math.sign(start[0]),sz=Math.sign(start[1])
  const along=sz*(way+r+.34), cross=sx*(across+r+.34)
  const to=(p:Plan):Plan=>[p[0],along]
  const reach=(p:Plan):Plan=>[cross,p[1]]
  function clear(a:Plan,b:Plan,first=false){
    if(Math.abs(b[0])+r>w[2]-1.28||Math.abs(b[1])+r>w[3]-1.28)return false
    const h=corridor(a,b,r,first?0:r-.02)
    for(const q of sites)if(!(first&&q===owner)&&conflict(h,q))return false
    return true
  }
  if(start[1]*normal[1]<0&&Math.abs(start[1])>Math.abs(along)&&clear(start,to(start),true))
    return [start,to(start)]
  if(start[0]*normal[0]<0&&Math.abs(start[0])>Math.abs(cross)&&clear(start,reach(start),true))
    return [start,reach(start)]
  const step:Plan=[start[0]+normal[0]*(r+.14),start[1]+normal[1]*(r+.14)]
  if(!clear(start,step,true))return
  const direct=[to(step),reach(step)].sort((a,b)=>distance(a,step)-distance(b,step))
  for(const q of direct)if(clear(step,q))return compact([start,step,q])
  let best=Infinity,result:Plan[]|undefined
  function tryVia(p:Plan,q:Plan){
    const d=distance(step,p)+distance(p,q)
    if(d>=best||!clear(step,p)||!clear(p,q))return
    best=d
    result=compact([start,step,p,q])
  }
  for(const o of sites)for(const sign of [-1,1]){
    const x=o.x+sign*(o.u+r+.112),z=o.z+sign*(o.v+r+.112)
    if(x*sx>Math.abs(cross))tryVia([x,step[1]],[x,along])
    if(z*sz>Math.abs(along))tryVia([step[0],z],[cross,z])
  }
  if(result||r>.83)return result
  return detour(start,step,along,cross,r,sites,clear)
}

// An aligned motorway stem or a pair of offset courts can require a
// second dogleg. Only after the three preferred widths have failed,
// connect the free runs between the offset edges of the obstacles.
// Every cell is a walkable centre point, including around a corner.
function detour(start:Plan,step:Plan,along:number,cross:number,r:number,sites:Rect[],
                clear:(a:Plan,b:Plan)=>boolean){
  const xs=new Set([cross,step[0]]),zs=new Set([along,step[1]])
  for(const o of sites)for(const q of [-1,1]){
    const x=o.x+q*(o.u+r+.112),z=o.z+q*(o.v+r+.112)
    if(x/cross>1)xs.add(x)
    if(z/along>1)zs.add(z)
  }
  const x=[...xs].sort((a,b)=>a-b),z=[...zs].sort((a,b)=>a-b)
  const w=x.length,seed=x.indexOf(step[0])+z.indexOf(step[1])*w
  const n=w*z.length,parent=new Int32Array(n).fill(-1)
  const score=new Float64Array(n).fill(Infinity)
  const pt=(k:number):Plan=>[x[k%w],z[Math.floor(k/w)]]
  const open=new Set([seed])
  score[seed]=0
  while(open.size){
    let next=seed,best=Infinity
    for(const k of open){
      const a=pt(k),cost=score[k]+Math.min(Math.abs(a[0]-cross),Math.abs(a[1]-along))
      if(cost<best){best=cost;next=k}
    }
    open.delete(next)
    const a=pt(next)
    if(a[0]===cross||a[1]===along){
      const back:Plan[]=[]
      for(let k=next;k!==-1;k=parent[k])back.push(pt(k))
      return compact([start,...back.reverse()])
    }
    for(const d of [-w,w,-1,1]){
      const j=next+d
      if(j<0||j>=n||(d===-1&&next%w===0)||(d===1&&j%w===0))continue
      const b=pt(j)
      const cost=score[next]+distance(a,b)
      if(cost>=score[j]-.0001||!clear(a,b))continue
      score[j]=cost
      parent[j]=next
      open.add(j)
    }
  }
}

function plan(city:Capital,w:Ward){
  const [,,,,,,,,first,count,use]=w,select=commissionsForStreet()
  const plot=plazaPlan(city).at.get(w)
  const garage=garagePlot(city,w)
  const branch=branchPlan(city).get(w)
  const all:GroundLot[]=[],sites:Rect[]=[],book:Address[]=[],indices:number[]=[]
  const net:Network={paths:[],openings:[],clear:[]}
  const commons=new Map<number,number>()
  for(let j=first;j<first+count;j++){
    if(plot&&retired(plot,j))continue
    const a=address(city,j)
    const [x,z,half,depth,h,f,,t]=a
    if(h<=0)continue
    if(f>=82&&f<=89)commons.set(j,select(w,a))
    const lot={x,z,u:t%2?depth:half,v:t%2?half:depth}
    sites.push(lot)
    all.push(lot)
    book.push(a)
    indices.push(j)
  }
  if(use>=4&&use<12){
    reservePiers(city,w,sites,true)
    const rail=reserves(city,w)
    if(rail)for(const pier of rail)sites.push(pier.walk?{x:pier.x,z:pier.z,...pier.walk}:pier)
    for(let j=0;j<all.length;j++){
      const owner=all[j],a=book[j],index=indices[j]
      const [,,,depth,,family,,turn]=a
      const ct=cos[turn],st=sin[turn]
      const edition=commons.get(index)
      function record(source:Path['source'],kind:Path['kind'],half:number,steps:Plan[]){
        const p={source,address:index,kind,half,steps}
        ;(owner.paths??=[]).push(p)
        net.paths.push(p)
        for(let i=1;i<steps.length;i++){
          const widen=kind==='drive'?.85:.08
          net.clear.push(corridor(steps[i-1],steps[i],half+widen))
        }
      }
      function gate(e:CourtEntry,source:Path['source']){
        const a0=plotPoint(a,e.x,e.z),nx=e.s*ct+e.c*st,nz=e.c*ct-e.s*st
        const [x,z]=a0
        if(e.kind==='drive'&&!nz){
          // The perpendicular street is a promenade. Its loading door
          // takes handcarts. The same decision controls parking and marks.
          gate({...e,half:1.39,kind:'walk'},source)
          return
        }
        if(e.kind==='drive'){
          const curb=way,edge=Math.abs(z)
          if(nx*x+nz*z>=0||edge<curb+.43)return
          const end:Plan=[x,-nz*curb]
          const lane=corridor(a0,end,e.half+.18)
          if(sites.some(l=>owner!==l&&conflict(lane,l)))return
          record(source,'drive',e.half,[a0,end])
          net.openings.push({x,side:z>0?1:-1,half:e.half+.79,edge})
          return
        }
        for(const r of [Math.min(e.half,1.51),1.011,.826]){
          const steps=walk(a0,[nx,nz],r,owner,sites,w)
          if(!steps||steps.length<2)continue
          record(source,e.kind,r,steps)
          break
        }
      }
      if(edition!==undefined){
        for(const e of courtEntries(family,edition))gate(e,'commons')
        if(family===86&&edition===3)for(const e of postalPlan(city).get(index)?.entries??[])gate(e,'post')
      }else gate({x:0,z:depth,s:0,c:1,half:1.61,kind:'walk'},'door')
      if(branch?.i===index)for(const e of branch.room.gates)gate(e,'branch')
      if(garage?.i===index){
        const {x,edge,side,half}=garage
        if(salesFloor(family,garage.variant)){
          const {gate:entry,mullions}=salesLayout(family,garage.variant)
          gate(entry,'door')
          // A clear view across the low sill from the through-walk.
          // Leave the outer kerb available to lights and transit stops.
          const left=mullions[0],right=mullions[mullions.length-1]
          net.clear.push({x:a[0]-side*(left+right)*.5,z:side*(edge-1.81),u:(right-left)*.5,v:1.81})
        }
        net.openings.push({x,edge,side,half})
        record('garage','drive',half-.81,[[x,side*edge],[x,side*way]])
      }
    }
  }
  covered.set(w,all)
  lanes.set(w,net)
  return {all,net}
}

// Only nearby wards get this plan. The reusable airborne road model
// resolves just the original dimensions, without walking distant plots.
export function driveReady(city:Capital,w:Ward,i:number){
  return circulation(city,w).paths.some(p=>p.address===i&&p.source==='commons'&&p.kind==='drive')
}
export const accessLots=(c:Capital,w:Ward)=>covered.get(w)??plan(c,w).all
export const circulation=(c:Capital,w:Ward)=>lanes.get(w)??plan(c,w).net
