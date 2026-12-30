import type { PortTheme } from '../../berths/reserve'
import { address, building, type Capital, type Ward } from '../../urban/chart'
import type { Seat } from '../../urban/fittings'
import type { V } from '../../vessel/geometry'
import { branchPlan } from '../branches/survey'
import { beltWalk, postalPlan, postalPoint, postService, postTransfer, postWalk } from '../courtyards/postSurvey'
import { garagePlot, salesPlan } from '../garages/plan'
import { salesLayout } from '../garages/salesPlan'
import { postAccess, type PostAction } from '../merchants/postAccess'
import { fastCharge } from '../mobility/marques/registry'
import { circulation, type Path } from './routes'

export type ServicePoint={
  action:PostAction|'weigh'|'door'|'account'|'safe'|'drawer'|'connect'|'transfer'|'enquire'
  at:V
  target:V
}
export type Service={
  id:string
  kind:'bank'|'postal'|'deposit'|'cabinet'|'courier'|'ev'|'showroom'
  name:string
  address?:number
  /** A horizontal unit vector pointing from the service to the street. */
  front:V
  points:ServicePoint[]
  /** Sidewalk-to-door paths or, for street machines, a reserved approach. */
  walks:V[][]
  cargo?:{loading:V[],transfer:V[],sorter:V[]}
  vehicle?:{bay:V,charger:V,turnIn:V[],turnOut:V[]}
  /** Customer-side paths end outside the display turntables. The car
   * coordinates and heading are for looking at the exhibit, never a
   * destination for a character controller or a place to park. */
  exhibits?:{slot:number,model:string,at:V,front:V,approach:V[]}[]
}

type Transform=(p:V)=>V
const cos=[1,0,-1,0],sin=[0,1,0,-1]
function frame(a:number,b:number,h:number,c:number,s:number):Transform{
  return ([x,y,z])=>[a+x*c+z*s,h+y,b-x*s+z*c]
}
const machine=(action:ServicePoint['action'],at:V,target:V):ServicePoint=>({action,at,target})

// A query, not a second city generation pass. Supply the very same
// street and seats returned by furnish(), including the applied plaza
// plan. Omit seats for just fixed premises. Chart coordinates in metres.
// No new world-space cache and no extra work on airborne frames.
export function servicesAt(city:Capital,w:Ward,theme:PortTheme,seats:readonly Seat[]=[]):Service[]{
  const [a,b,,,h,,c,s,first,count,use]=w
  if(use<4||use>=12)return []
  const output:Service[]=[]
  const place=frame(a,b,h,c,s),id=theme+'/'+first
  const route=(i:number,src:Path['source'],kind:Path['kind'])=>{
    const path=circulation(city,w).paths.find(p=>p.address===i&&p.source===src&&p.kind===kind)
    return path?.steps.map(([u,v])=>place([u,0,v])).reverse()??[]
  }
  const premise=(i:number)=>{
    const [x,z,,,floor,,p,q]=building(w,address(city,i))
    return {point:frame(x,z,floor,p,q),front:[q,0,p] as V}
  }

  const bay=garagePlot(city,w)
  if(bay){
    const {i,ev}=bay
    const {point,front}=premise(i)
    // The accessible route beside the post is on the edge of the
    // forecourt. It must never send a visitor through the turning circle.
    const station=point(ev.interaction)
    const edge=ev.interaction[2]+2.121
    const at=ev.interaction[0]
    output.push({id:id+'/ev/'+i,kind:'ev',address:i,name:fastCharge(theme,bay.family),front,
      points:[machine('connect',station,point(ev.connector))],
      walks:[[point([at,0,edge+bay.edge-7.68]),point([at,0,edge]),point([at,.038,edge-1.24]),station]],
      vehicle:{bay:point(ev.bay),charger:point(ev.charger),turnIn:ev.turnIn.map(point),turnOut:ev.turnOut.map(point)}})
    // The charger and the dealer have separate approaches. The latter
    // starts at the second kerb gap, clear of both the fee lane and the
    // moving vehicles. Use the same approved site and poses as parking.
    const site=salesPlan(city).get(i)
    if(site){
      const plan=salesLayout(site.family,site.variant)
      const exhibits=plan.cars.map((q,j)=>({
        slot:q.id,model:q.model,at:site.displays[j],
        front:[q.s*front[2]+q.c*front[0],0,q.c*front[2]-q.s*front[0]] as V,
        approach:[site.walk[0],...plan.viewing[j].map(point)],
      }))
      output.push({id:id+'/showroom/'+i,kind:'showroom',name:site.owner,address:i,front,
        points:[machine('enquire',point(plan.desk),site.reader)],
        walks:[site.walk,...exhibits.map(q=>q.approach)],exhibits})
    }
  }
  const bank=branchPlan(city).get(w)
  if(bank){
    const {i,room:{owner,sockets:q}}=bank
    const {front,point}=premise(i)
    const lobby=route(i,'branch','walk'),teller=route(i,'branch','door')
    output.push({id:id+'/bank/'+i,kind:'bank',name:owner,address:i,front,
      walks:[lobby.concat([point(q.welcome)]),teller.concat([point(q.teller)])],
      points:[machine('door',point(q.welcome),point(q.entrance)),
        machine('account',point(q.teller),point(q.display)),
        machine('safe',point(q.teller),point(q.reader)),
        machine('drawer',point(q.teller),point(q.drawer))]})
  }
  const post=postalPlan(city)
  for(let i=first;i<first+count;i++){
    const branch=post.get(i)
    if(!branch)continue
    const p=(v:V)=>postalPoint(branch,v)
    const desk=route(i,'post','walk').concat(postWalk.slice(1).map(p))
    output.push({id:id+'/postal/'+i,kind:'postal',name:'City Post',address:i,front:[branch.s,0,branch.c],
      points:[machine('weigh',p(branch.balance),p(branch.scale)),
        machine('collect',p(branch.service),p(branch.pickup)),
        machine('transfer',p(branch.belt),p(branch.dispatch))],
      walks:[desk.concat([p(branch.balance)]),desk.concat(postService.slice(1).map(p),[p(branch.service)])],
      cargo:{loading:route(i,'post','drive').concat([p(branch.loads)]),transfer:postTransfer.map(p),sorter:beltWalk.map(p)}})
  }
  for(const seat of seats){
    const post=postAccess(theme,seat.piece.id)
    if(!post)continue
    const u=cos[seat.turn],v=sin[seat.turn]
    const front:V=[v*c+s*u,0,u*c-v*s]
    const q=place([seat.x,seat.y,seat.z])
    const p=frame(q[0],q[2],q[1],front[2],front[0])
    const kind=post.kind==='branch'?'cabinet':post.kind==='drop'?'deposit':'courier'
    output.push({id:id+'/'+kind+'/'+seat.x+'/'+seat.z,kind,name:post.name,front,
      points:post.points.map(({action,at,target})=>machine(action,p(at),p(target))),
      walks:post.points.map(({at})=>[p([at[0],0,seat.piece.depth*.5+seat.piece.clear[2]]),p(at)])})
  }
  return output
}
