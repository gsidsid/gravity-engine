import plots from '../../urban/commons.json' with { type: 'json' }
import { type District, install, signs, zinc } from '../../urban/commons/district'
import type { Plan } from '../../urban/commons/plans'
import { type V, Y } from '../../vessel/geometry'
import { gate } from './gate'

export const platform = .119
export const halfApron = .825

// The public lane has its own datum. Signs on a private tenancy stay
// at that shop. A single wayfinding mark identifies the entire court
// from the street, even where the shopfront is around a blind corner.
export function entrance(plan:Plan, role:number) {
  const [court, form, face] = plan.entry
  const [x,z,r] = plan.courts[court]
  const from = r * halfApron
  const end = face === 3 ? plots[role][0] + x : plots[role][1] - z
  const cos = face === 3 ? 0 : 1, sin = face === 3 ? -1 : 0
  return {x,z,from,end,cos,sin,form}
}

// A shallow fall towards the street takes runoff to the roadside catch
// basin. Seams are separate strips in the paving, never coplanar paint.
function path(d: District, start:number, end:number) {
  const {t,p,ice,mid,fine} = d
  const n = fine ? Math.ceil((end-start)/3.71) : 1
  const height = (z:number) => platform * (end-z)/(end-start)
  const slab = (l:number,r:number,z:number,w:number): V[] =>
    [[l,height(z),z],[r,height(z),z],[r,height(w),w],[l,height(w),w]]
  if(!mid) {
    t.face(slab(-2.853,2.853,start,end),d.concrete,Y)
    return
  }
  const line = (z:number,w:number,k:number) => {
    const field = d.dry ? d.deck : d.concrete
    if (!fine) t.face(slab(-2.309,2.309,z,w),field,Y)
    else {
      const a = k % 2 ? -.718 : .618
      t.face(slab(-2.309,a,z,w-.039),field,Y)
      t.face(slab(a,a+.052,z,w-.039),d.shadow,Y)
      t.face(slab(a+.052,2.309,z,w-.039),field,Y)
      t.face(slab(-2.309,2.309,w-.039,w),d.iron,Y)
    }
  }
  for(let i=0;i<n;i++)line(start+(end-start)*i/n,start+(end-start)*(i+1)/n,i)
  for(const s of signs) {
    const u = s*2.309, v = s*2.591, edge = s*2.853
    t.face(slab(u,v,start,end),ice ? p.trim : d.trellis,Y)
    if(!fine)t.face(slab(v,edge,start,end),d.iron,Y)
    t.face([[edge,platform,start],[edge,0,start],[edge,0,end]],d.shadow,[s,0,0])
    if(!fine) continue
    const m=Math.max(2,Math.round((end-start)/2.05))
    const a=s*2.648,b=s*2.787
    t.face(slab(v,a,start,end),d.iron,Y)
    t.face(slab(b,edge,start,end),d.iron,Y)
    for(let i=0;i<m;i++) {
      const lo=start+(i+.19)*(end-start)/m,hi=start+(i+.81)*(end-start)/m
      t.face(slab(a,b,start+i*(end-start)/m,lo),d.iron,Y)
      t.face(slab(a,b,lo,hi),i%3?zinc:p.rib,Y)
      t.face(slab(a,b,hi,start+(i+1)*(end-start)/m),d.iron,Y)
    }
  }
}

export function approach(d:District) {
  const {x,z,from,end,cos,sin,form}=entrance(d.plan,d.role)
  install(d,x,z,cos,sin,()=>{
    if(d.ice)d.g.heatedFloor(()=>path(d,from,end))
    else path(d,from,end)
    // Retain the full clear width from the pavement edge to the garden.
    // A shorter plot gets a shallower hood, never a smaller person-scale bay.
    const depth=Math.min((end-from)*.72,form==='covered'?9.7:form==='works'?5.87:4.68)
    const middle=end-Math.min((end-from)*.51,depth*.5+1.24)
    install(d,0,middle,1,0,()=>gate(d,form,depth))
  })
}
