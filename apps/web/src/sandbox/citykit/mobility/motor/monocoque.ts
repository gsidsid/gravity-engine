import { tractionFloor } from './pressworkFloor'
import { drawnWing } from './pressingWing'
import { type Car, sides, down, seal, iron, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating, Y, dot, unit, sub, cross } from '../../../vessel/geometry'
import { sheet, mix, nrm, black, rubber, edge, panel } from './die'

// Datum at a pressed body station. The outer line folds under the sill
// below the doors and flares over the wheels. Glass lands on the inner
// rail, independent of the crown of a wheelhouse.
export type Rib = [z:number, heel:number, width:number, ledge:number, shoulder:number,
                   rail:number, sill:number, recess:number]
export type Frame = {
  ribs: Rib[]
  rear: number
  front: number
  arch: number
  welt: number
  // Optional passenger floor over the battery, independent of the
  // nominal height of the high-deck estate that shares the chassis.
  floor?: number
  // Optional top plane of the traction pack under a fitted floor.
  pack?: number
  // A folded lid can close both wings on its own, including the crown.
  formedEnds?: boolean
  // Individual coachworks may own the entire side pressing. Keep this
  // on the supplied frame, since several bodies share the same chassis.
  wing?: (b:Car,f:Frame,s:number,section:(frame:Frame,z:number)=>Rib)=>void
}
const at = (s:number,x:number,y:number,z:number):V => [s*x,y,z]

export function rib(f: Frame,z: number) {
  const i = Math.max(1,f.ribs.findIndex(v=>v[0]>=z-1.e-8))
  if (z>f.ribs.at(-1)![0]) return f.ribs.at(-1)!
  const a = f.ribs[i-1], c = f.ribs[i], k = (z-a[0])/(c[0]-a[0])
  return a.map((v,j)=>v+(c[j]-v)*k) as Rib
}

// Pressed shoulders change section at whole body stations, independently
// of tyre tessellation. Share the longitudinal tangent along each fold.
// Between the folds the 45-degree catchlight stays sharp.
function shoulder(b:Car,f:Frame,s:number,a:Rib,c:Rib) {
  const tram=b.model===3
  const rail=([z,,,x,y,w,h]:Rib)=>{
    const cut=Math.min(tram?.037:.021,(x-w)*.72)
    return [at(s,x,y,z),at(s,x-cut,y+cut,z),at(s,w,h,z)]
  }
  const start=rail(a),end=rail(c)
  const tangent=(z:number)=>{
    const p=rail(rib(f,Math.max(f.ribs[0][0],z-.078)))
    return rail(rib(f,z+.078)).map((v,j)=>sub(v,p[j]))
  }
  const u=tangent(a[0]),v=tangent(c[0])
  for(let i=0;i<2;i++) {
    const j=i+1, l=start[i],r=end[i],e=end[j],g=start[j]
    const coat=tram && i===1?black:b.ink
    const hint:V=[s,1,0]
    const local=(d:V,h:V)=>{const n=unit(cross(d,h));return dot(n,hint)>0?n:[-n[0],-n[1],-n[2]] as V}
    const l0=sub(g,l),r0=sub(e,r)
    const ns=[local(l0,u[i]),local(r0,v[i]),local(r0,v[j]),local(l0,u[j])]
    const n=nrm(l,r,e,hint),m=nrm(l,e,g,hint)
    if(ns.every(p=>dot(n,p)>.74 && dot(m,p)>.74))b.t.face([l,r,e,g],coat,hint,ns)
    else sheet(b,coat,l,r,e,g,hint)
  }
}

// A wing is cut along true radial stations in the tyre plane. Normals
// are blended only *along* a panel. Chines stay crisp across its section.
function wing(b: Car, f: Frame, s: number, z: number) {
  const { r, mid, fine, t, model, track, halfTyre } = b
  const wall = track - halfTyre - 0.53*r
  const n = fine ? 32 : mid ? 16 : 10
  const ax: V = [s,0,0]
  const outer = f.arch+f.welt
  const profile = (i:number) => {
    const a = Math.PI*Math.min(n,Math.max(0,i))/n
    const u=-Math.cos(a), v=Math.sin(a)
    const row=rib(f,z+outer*u)
    const [,low,bottom,top,h] = row
    const make = (distance:number, height:number, liner=false):V => {
      const radius=f.arch+height
      const y=i<0||i>n ? low : r+radius*v
      const k=Math.max(y-r,0)/(h-r)
      // The rolled rim stands out over the wheel crown, then returns
      // to the original surveyed corner at the kick panel and sill.
      const lift=(model===3?.021:model===4?.014:z>0?.026:.023)*v*v
      const crown=bottom+(top-bottom)*k+lift*(1-height/f.welt*.31)
      return at(s,liner?wall:crown+distance,y,z+radius*u)
    }
    const lip=[make(0,0,true),make(-.012,0)]
    if(fine)lip.push(make(.004,0),make(.012,.008))
    if(mid)lip.push(make(.012,f.welt*.66))
    lip.push(make(0,f.welt))
    return {lip, row, edge:at(s,top,h,row[0])}
  }
  const finish = model===0 ? b.ink : model===4 ? panel : iron
  const band = fine ? [seal,black,edge,finish,model===3?steel:b.ink] :
    mid ? [seal,finish,b.ink] : [seal,finish]
  const caps=(lip:V[])=>{
    const back=at(s,wall,lip[0][1],lip.at(-1)![2])
    for(let j=1;j<lip.length;j++)t.face([back,lip[j-1],lip[j]],iron,down)
  }
  let last=profile(-1)
  caps(last.lip)
  for(let i=0;i<=n+1;i++){
    const next=profile(i)
    const l=last.lip, o=next.lip
    const inward:V=[0,l[0][2]-o[0][2],o[0][1]-l[0][1]]
    for(let j=0;j<band.length;j++)
      sheet(b,band[j],l[j],o[j],o[j+1],l[j+1],j===0||(fine&&j===1)?inward:ax)
    if(i>0&&i<=n) {
      const a=l.at(-1)!, c=o.at(-1)!, e=last.edge, g=next.edge
      const n0=nrm(a,c,g,ax), n1=nrm(a,g,e,ax)
      const skin=(row:Rib,p:V)=>{
        const d=(j:number)=>{
          const [z,,,x,y]=rib(f,row[0]+j*.061)
          return at(s,x,y,z)
        }
        const tangent=sub(d(1),d(-1))
        const slope=sub(d(0),p)
        const n=unit(cross(tangent,slope))
        return dot(n,ax)<0?sub([0,0,0],n):n
      }
      const l0=skin(last.row,a),r0=skin(next.row,c)
      if([l0,r0].every(v=>dot(v,n0)>.79 && dot(v,n1)>.79))
        t.face([a,c,g,e],b.ink,ax,[l0,r0,r0,l0])
      else sheet(b,b.ink,a,c,g,e,ax)
      shoulder(b,f,s,last.row,next.row)
    }
    last=next
  }
  caps(last.lip)
}

function span(b:Car,f:Frame,s:number,lo:number,hi:number,first:boolean,last:boolean) {
  const { t,model,r }=b
  const wall=b.track-b.halfTyre-.53*r, out:V=[s,0,0]
  const rails:Rib[]=[rib(f,lo),...f.ribs.filter(q=>q[0]>lo+.0001&&q[0]<hi-.0001),rib(f,hi)]
  const edge=(row:Rib,atWell:boolean)=>{
    const [z,h,x,w,y,,,cut]=row
    const recess=atWell?0:cut
    const p=(u:number,v:number)=>at(s,u,v,z)
    const l=p(x,r),e=p(w,y)
    const chamfer = mix(l,e,.177), crest=mix(l,e,.535)
    chamfer[0]-=s*recess*.52
    crest[0]-=s*recess
    return [
      p(x-(atWell?0:.043),h),p(x,h+.034),l,chamfer,crest,e,
    ]
  }
  const paint:Coating[]=[rubber,model===0?iron:panel,b.ink,b.ink,b.ink]
  let prev=edge(rails[0],!first)
  for(let i=1;i<rails.length;i++){
    const row=rails[i]
    const next=edge(row,!last && i===rails.length-1)
    const a=prev[0], c=next[0]
    sheet(b,iron,a,c,at(s,wall,c[1],c[2]),at(s,wall,a[1],a[2]),down)
    for(let k=0;k<paint.length;k++)
      sheet(b,paint[k],prev[k],next[k],next[k+1],prev[k+1],out)
    shoulder(b,f,s,rails[i-1],row)
    prev=next
  }
  if(!first&&!last)return
  const u = first?rails[0]:rails.at(-1)!
  const p = edge(u,false)
  p.push(at(s,u[3]-(model===3?.037:.021),u[4]+(model===3?.037:.021),u[0]),at(s,u[5],u[6],u[0]))
  const n:V=[0,0,first?-1:1]
  for(let j=1;j<p.length;j++) {
    const a=p[j-1],c=p[j]
    t.face([a,c,[0,c[1],u[0]],[0,a[1],u[0]]],seal,n)
  }
}

// The axle spine stops below the top of the wheel arch. A return
// pressed into that spine closes the uncovered crescent behind the
// steering envelope. Share the real chord endpoints with the liner,
// so the fit holds on the wide draw as well as the close-up shell.
function wellBack(b:Car,s:number,radius:number,wall:number,height:number){
  const n=b.fine?32:b.mid?16:10
  for(const axle of b.axles){
    const rim=(i:number):V=>{
      const turn=Math.PI*i/n
      return [s*wall,b.r+radius*Math.sin(turn),axle-radius*Math.cos(turn)]
    }
    const back:V=[s*(wall-.044),height-.117,axle]
    let a=rim(0)
    for(let j=1;j<=n;j++){
      const c=rim(j)
      if(Math.max(a[1],c[1])>height-.033)b.t.face([a,c,back],rubber,[s,0,0])
      a=c
    }
  }
}

export function monocoque(b:Car,f:Frame) {
  const {t,sill,axles,model}=b
  const [rear,front]=axles
  const end=f.ribs.at(-1)![0],start=f.ribs[0][0]
  const wall=b.track-.53*b.r-b.halfTyre
  const k=f.arch+f.welt
  tractionFloor(b,Math.min(-rear,front)-k,f.pack)
  const height=f.floor!==undefined?f.floor-.024:model===3?.48:model===4?.654:.629
  // Keep the 117 mm longitudinal tubes below the lower passenger mat.
  // The Nami shares the estate axles but sets the rail on the pack skid.
  const bottom=sill+(f.pack!==undefined?.018:model===4?.074:.033)
  t.box(iron,[0,(height+bottom)*.5,(end+start)*.5],[2*wall,height-bottom,end-start-.055],b.mid?.021:0)
  for(const s of sides) {
    if(f.wing)f.wing(b,f,s,rib)
    else if(b.mid&&model!==3)drawnWing(b,f,s,rib)
    else {
      span(b,f,s,start,rear-k,true,false)
      wing(b,f,s,rear)
      span(b,f,s,rear+k,front-k,false,false)
      wing(b,f,s,front)
      span(b,f,s,front+k,end,false,true)
    }
    if(model===0||model===4)wellBack(b,s,f.arch,wall,height)
    // Rails key into the axles and end impact cassettes. Their narrow
    // section leaves real daylight under the rockers and corner shields.
    t.box(black,[s*wall*.692,bottom+.067,0],[.157,.117,end-start+.114],b.mid?.027:0)
    if(b.fine) for(const z of axles) {
      t.box(panel,[s*(wall-.044),b.r-.046,z],[.191,.159,.246],.031)
      t.box(steel,[s*(wall-.053),bottom+.026,z-.076],[.17,.066,.092],.011)
    }
  }
  // Cabin floor between the wheel towers, separate end closures below
  // the bonnet and hatch. The bench and driving position sit above it.
  const [a,c]=f.floor!==undefined?[f.floor-.041,f.floor]:
    model===3?[.34,.454]:model===4?[.481,.624]:[.468,.594]
  t.box(black,[0,(a+c)/2,0],[model===3?1.848:1.497,c-a,(front-rear)-2*k+.068])
  if(f.formedEnds)return
  const rows=[...f.ribs]
  for(const z of [f.front,f.rear])if(!rows.some(v=>Math.abs(v[0]-z)<.001))rows.push(rib(f,z))
  rows.sort((a,c)=>a[0]-c[0])
  for(let i=1;i<rows.length;i++) {
    const [z,,,,,x,y]=rows[i-1], [w,,,,,u,h]=rows[i]
    if(z>=f.rear-.0001&&w<=f.front+.0001)continue
    sheet(b,b.ink,[-x,y,z],[x,y,z],[u,h,w],[-u,h,w],Y)
  }
}
