import { metal } from '../../port/metalwork'
import type { Coating, Shell, V } from '../../vessel/geometry'
import { Y } from '../../vessel/geometry'
import type { Site } from '../../urban/fronts/site'
import { mix } from '../../urban/pavement/surface'
import { arcadeSeat } from './supports'
import { seal } from './supportsKit'

export const level=.0168
export const tar=metal.carbon(0x2e3436),cut=metal.carbon(0x494e4c)
export const sill=metal.satin(0x757873),bronze=metal.satin(0x9b764b)
export const bite=metal.elastic(0x1a1f23),pin=metal.turned(0xaaa99f)
export const rose=metal.enamel(0x8a4839),cold=metal.enamel(0x43616b)
export const zinc=metal.satin(0x989991),wet=metal.carbon(0x363936)

// Reuse the abrasion charts for actual plate faces, upright jackets and
// floor stock. The stock atlas already contains grain and the local axis.
// Move the complete fan by one integer chart, including vertex zero.
export function finish(b:Site,first:number,ground:boolean){
  if(!b.fine)return
  const {uv,pos,norm,finish}=b.t.content()
  for(let f=first;f<b.t.flats.length;f++){
    const [i,n]=b.t.flats[f],stock=finish[2*i+1]
    if(!((stock>=64&&stock<=68)||stock===72||stock===74))continue
    const y=pos[3*i+1],up=norm[3*i+1]
    if(!ground && (y>4.38||y<.029&&up<-.86))continue
    let ok=true
    for(let j=i;j<i+n;j++){
      const v=uv[2*j+1]
      if(finish[2*j+1]!==stock||uv[2*j]>=-.5||!(v===-1||v>4.05&&v<6.95)){
        ok=false
        break
      }
    }
    if(!ok)continue
    const chart=ground&&stock===74?3:ground||stock===65||stock===66?4:2
    // V=-1 or 4.1..6.9 on the original fan. Move by four more
    // units into the unused half of the same 16-unit chart.
    const delta=128+32*chart+4
    for(let j=i;j<i+n;j++)uv[2*j+1]-=delta
  }
}

// A bonded topping over the original ward at Y=0. Each joint, hinge
// and drain land owns its part of the walking surface. The slotted
// returns and the lips are cut into it, no stacked decal planes.
export function bedding(b:Site){
  const {ice,dry,fine,front}=b
  const t:Shell=Object.create(b.t)
  const aisle=arcadeSeat(b,1,false),end=arcadeSeat(b,1,true)
  const door=(b.side+b.edge)*.5+.2845*(b.edge-b.side)
  const body=ice?0x687274:dry?0x846a58:0x777674
  const sand=ice?0xa2a596:dry?0xb48860:0x9d886c
  const slab=ice?0x515a5d:dry?0x6c5146:0x535b56
  const top=ice?0x9da19b:dry?0xb3987d:0xa19e8f
  const stone=(j:number,line=0)=>metal.grit(mix(body,j%4===0?slab:top,
    .124+.094*Math.cos(j*2.738+line*1.87)))
  // The footfall takes two paths: under the covered side and across to
  // the doors. The lightest salts lodge in the wall and sleeve reveals.
  t.vertex=(p,n,m,u,v)=>{
    const x=Math.abs(p[0]),z=p[2]-front
    const edge=x<(end.x+aisle.x)*.5?aisle:end
    const socket=Math.max(0,Math.max(Math.abs(x-edge.x)-.744,Math.abs(z+front-edge.z)-.818))
    const gather=Math.max(0,1-.93*socket,1-1.53*z)
    const scrub=Math.abs(x-door+.15*Math.sin(z*1.3))
    const bend=Math.abs(z-1.449+.177*Math.cos(p[0]*.59))
    const track=Math.max(0,1-.72*bend,1-.85*scrub,1-.36*x)
    const grit=.49+.24*Math.sin(7.5*p[0]+13.1*z)+.19*Math.cos(21.7*z-p[0])
    const polish=track*(.72+.55*grit)
    const wash=gather*(.42+.69*grit)
    const mineral=m[2]===74
    const rgb=mix(mix(m[0],sand,(mineral?.21:.054)*wash),0x1a1e20,
      .12*polish+.286*gather+.079*grit)
    const rough=m[1]+.104*wash-.215*polish*(mineral?1:.46)
    return b.t.vertex(p,n,[rgb,Math.max(.16,Math.min(.93,rough)),m[2]],u,v)
  }
  const quad=(m:Coating,points:V[])=>t.face(points,m,Y)
  const tile=(m:Coating,l:number,r:number,a:number,d:number,h=level,k=h)=>
    quad(m,[[l,h,a],[r,h,a],[r,k,d],[l,k,d]])
  const row=(l:number,r:number,a:number,d:number,pitch:number,line:number,
    m?:(j:number)=>Coating)=>{
    const count=Math.max(1,Math.round((r-l)/(fine?pitch:pitch*3.1)))
    const step=(r-l)/count,sealW=fine?.012:.023
    let start=l
    for(let i=1;i<=count;i++){
      // Stagger only the inside joints. Keep the end closure full width.
      const stop=i===count?r:l+step*(i+.179*Math.sin(i*1.77+line*1.95))
      const stock=m?m(i+line):stone(i+line,line)
      tile(stock,start,stop-sealW,a,d)
      tile(i%6===0?cut:seal,stop-sealW,stop,a,d)
      start=stop
    }
  }
  return {b,t,fine,ice,dry,door,aisle,end,quad,tile,row,stone}
}
export type Bed=ReturnType<typeof bedding>
