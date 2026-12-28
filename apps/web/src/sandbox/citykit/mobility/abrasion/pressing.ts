import type { Works } from '../../../port/kit'
import { type Coating, type V, X, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { roll, type Trace } from './places'

// The material belongs to the edge *leaving* the vertex. The last
// vertex returns to the first, including the back of the closed web.
export type Fold=[z:number,h:number,m:Coating]
type Machine={
  at:(x:number,z:number,y:number)=>V
  tangent:(x:number)=>V
  each:(a:number,b:number,draw:(u:number,v:number)=>void)=>void
  begin:number,end:number
}
type Seat={x:number,pitch:number,depth:number,drop:number}
const zinc=metal.turned(0xb7b6a4),zincDust=metal.satin(0x92948d)
const forge=metal.carbon(0x383c3e),scale=metal.enamel(0x734837)
const plate=metal.satin(0x667276),tar=metal.elastic(0x2a2928)

/** The collision is bounded by two fixed stanchions. Move an entire
 * closed pressing and leave its brackets and the cuts at ±span in place.
 * A repair replaces the skin from one lap to the next, with the original
 * material inside the returns. No extra shell superimposed on the beam. */
export function rollGuard(t:Works['g'],event:Trace,fine:boolean,profile:Fold[],
                          seat:Seat,machine:Machine){
  const {seed,hand:s,damage}=event
  const {x,pitch}=seat
  const {at,tangent,begin,end,each}=machine
  const r=(n:number)=>roll(seed,n)
  const inner=Math.min(...profile.map(p=>p[0]))
  const low=Math.min(...profile.map(p=>p[1]))
  const high=Math.max(...profile.map(p=>p[1]))
  const span=pitch*(.256+.09*r(35))
  const hit=damage==='dent'
  const lean=(r(33)-.5)*.12*pitch,centre=x+lean
  const depth=seat.depth*(.58+.42*r(37)),drop=seat.drop*(.55+.45*r(38))
  const dye=r(39)>.47?plate:zincDust
  type Kink=[station:number,indent:number]
  const l=centre-span,h=centre+span
  // A long bow followed by a tighter wrinkle where the load came off.
  const knots:Kink[]=hit?
    [[begin,0],[l,0],[centre-.58*span,.14],[centre-.27*span,.52],
     [centre-.07*span,.981],[centre+.09*span,1],[centre+.27*span,.52],
     [centre+.55*span,.106],[h,0],[end,0]]:
    [[begin,0],[l,0],[l+.09,0],[h-.069,0],[h,0],[end,0]]
  if(hit&&s<0)for(let i=1;i+1<knots.length;i++)knots[i][0]=
    centre+[-1,-.55,-.27,-.09,.07,.27,.58,1][i-1]*span
  for(let j=1;j<knots.length;j++){
    const [a,k]=knots[j-1],[b,d]=knots[j]
    const replaced=!hit&&j>1&&j<knots.length-1
    each(a,b,(p,q)=>{
      const u=k+(d-k)*(p-a)/(b-a),v=k+(d-k)*(q-a)/(b-a)
      const first=(z:number,y:number)=>at(p,z+depth*u,y-drop*u)
      const last=(z:number,y:number)=>at(q,z+depth*v,y-drop*v)
      const along=tangent((p+q)/2)
      for(let i=0;i<profile.length;i++){
        const [z,y,stock]=profile[i],[w,f]=profile[(i+1)%profile.length]
        const normal:V=[along[2]*s*(f-y),w-z,-along[0]*s*(f-y)]
        const front=z<=inner+.001&&w<=inner+.001
        function sheet(m:Coating,lo:number,hi:number,a:number,b:number){
          t.face([first(lo,a),last(lo,a),last(hi,b),first(hi,b)],m,normal)
        }
        if(hit&&front&&Math.max(k,d)>.2){
          // A transfer of lacquer, dark rubber and exposed silver on
          // the projecting rib. The recessed parts stay unpolished.
          const shiny=r(44+i+j)>.29?zinc:zincDust
          if(fine){
            const one=y+(f-y)*(.088+.241*r(i+42+j)),two=y+.72*(f-y)
            sheet(tar,z,z,y,one)
            sheet(shiny,z,z,one,two)
            sheet(r(49+j)>.44?scale:stock,z,z,two,f)
          }else sheet(shiny,z,w,y,f)
        }else{
          const repair=j===2||j===knots.length-2?forge:front?zinc:dye
          const heat=hit&&Math.max(k,d)>.83&&Math.min(z,w)<inner+.008&&r(i+50)>.56
          sheet(replaced?repair:heat?scale:stock,z,w,y,f)
        }
      }
    })
  }
  if(hit)return
  // Stagger the lap under the traffic-facing plate. A single cast
  // washer at each end covers a slotted expansion hole. The fasteners
  // are deliberately absent on a bent, unrepaired length of stock.
  for(const strike of [l,h]){
    const u=tangent(strike),inward:V=[u[2]*s,0,-u[0]*s]
    const front=inner-.025,y=(high+low)*.5
    const half=Math.min(.226,(high-low)*.452),halfWidth=.194
    const cut=Math.min(.038,half*.49)
    t.loft(r(53)>.31?dye:forge,fine?
      [[-.061,halfWidth,half,cut],[-.009,halfWidth,half,cut],[0,halfWidth-.009,half-.009,cut-.005]]:
      [[-.061,halfWidth,half,cut],[0,halfWidth,half,cut]],
      at(strike,front,y),[inward,u,Y])
    if(!fine)continue
    for(const h of half>.16?[-.112,.112]:[0])for(const d of [-.115,.115]){
      // All the bolts are normal to this plate, even on the outer edge
      // of a bend. Sample longitudinal slope only once at the clamp.
      const [ax,ay,az]=at(strike,front,y+h)
      const point=(l:number):V=>[ax+d*u[0]+l*inward[0],ay,az+d*u[2]+l*inward[2]]
      t.pipe(forge,point(-.009),point(.011),.033,8)
      t.pipe(zinc,point(.003),point(.032),.023,6)
    }
  }
}

export function mill(t:Works['g'],event:Trace,fine:boolean,span:number,seat:Seat,
                     z:number,y:number,path:Fold[],rows?:{x:number}[]){
  const contour:Fold[]=[]
  for(const [w,h,m] of path){
    contour.push([z,y,m])
    z=w;y=h
  }
  rollGuard(t,event,fine,contour,seat,{
    at:(x,v,h)=>[x,h,event.hand*v],tangent:()=>X,begin:-span,end:span,
    each(a,b,draw){
      if(rows)for(const {x} of rows){
        if(x>=b)break
        if(x>a){draw(a,x);a=x}
      }
      draw(a,b)
    },
  })
}
