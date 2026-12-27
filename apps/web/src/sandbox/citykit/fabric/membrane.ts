import { roofPlan } from '../../urban/roofs'
import type { Drawing, Point } from '../../urban/estates/drawing'
import { metal } from '../../port/metalwork'
import { type V, type Coating, Y } from '../../vessel/geometry'

const mastic = metal.carbon(0x302e2c)
const rubber = metal.elastic(0x302f2c)
const seam = metal.enamel(0x54514f)
const foil = metal.satin(0x787471)
const pitched = metal.grit(0x4f4642)

// Intersect one convex field with u >= k. Reject duplicate points at a
// vertex lying exactly on a panel break. Work in roof coordinates, so
// bends, end cheeks and channel grates share the same measured edges.
function crop(p:Point[],axis:number,k:number,sign:number) {
  const out:Point[]=[]
  if(!p.length)return out
  let a=p[p.length-1],previous=(a[axis]-k)*sign
  for(const b of p) {
    const next=(b[axis]-k)*sign
    if((next<-.000001 && previous>.000001)||(previous<-.000001 && next>.000001)) {
      const t=previous/(previous-next)
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
    if(next>=-.000001)out.push(b)
    a=b
    previous=next
  }
  // A cut can graze the end of a previous cut. Suppress zero-width
  // fragments before making either the cap or a vertical return.
  for (let i=out.length-1;i>=0&&out.length>=3;--i){
    const l=out[(i+out.length-1)%out.length], m=out[i], r=out[(i+1)%out.length]
    const twice=(m[0]-l[0])*(r[1]-l[1])-(m[1]-l[1])*(r[0]-l[0])
    if(Math.abs(twice)<1e-7 || Math.hypot(m[0]-l[0],m[1]-l[1])<1e-5)out.splice(i,1)
  }
  return out
}

// Slab and elastomeric joints occupy the same envelope as the survey.
// The exposed walking surface is always at y. Neither a rack nor a pad
// can acquire a floating offset from the membrane below it.
export function membrane(site: Drawing, border:V[], material:Coating, y:number) {
  const {g:{g},hot,cold,near,index,lease} = site
  const xs=border.map(p=>p[0]),zs=border.map(p=>p[2])
  const xspan=Math.max(...xs)-Math.min(...xs), zspan=Math.max(...zs)-Math.min(...zs)
  const narrow=Math.min(xspan,zspan)
  if(narrow<4.74||xspan*zspan<(near?53:151)){
    g.face(border,material,Y)
    return
  }
  // Rainwater runs down the longer side. On cold estates the heat
  // trace crosses the short span so its runs remain independently fed.
  const along=(xspan>=zspan)!==(cold&&narrow>9.217)
  const local=border.map(([x,,z]):Point=>along?[x,z]:[z,-x])
  const point=(u:number,v:number,h:number):V=>along?[u,y+h,v]:[-v,y+h,u]
  const lo=Math.min(...local.map(p=>p[0])),hi=Math.max(...local.map(p=>p[0]))
  const v0=Math.min(...local.map(p=>p[1])),v1=Math.max(...local.map(p=>p[1]))
  const L=hi-lo, D=v1-v0
  const rows=Math.min(near?11:6,Math.max(2,Math.round(D/(hot?4.71:cold?3.48:4.12))))
  const pitch=D/rows
  const industrial=lease.use===3
  const gap=industrial?.148:cold?.081:hot?.073:.094
  const invert=-Math.min(.103,gap*.674)
  const center=Math.max(1,Math.floor(rows*(industrial?.48:hot?.358:.618)))
  const slot=cold?.376:hot?.278:.415
  // A load-bearing equipment bed must stay flush across the entire
  // footprint. Neither a drain nor a transverse joint can run under
  // one of its feet. Cut back the slabs and flashing to a sealed joint
  // outside the maintenance envelope, without a double skin at y.
  type Bed = [left:number, right:number, back:number, front:number]
  const beds:Bed[]=[]
  const cast=(p:Point[],m:Coating,top:number,base:number,join?:Bed)=>{
    if(p.length<3)return
    const cap=p.map(([x,z])=>point(x,z,top))
    g.face(cap,m,Y)
    for(let j=0;j<p.length;j++){
      const i=(j+1)%p.length
      if(join){
        // No internal faces where the cuts rejoin on either side of a bed.
        const [l,r,b,f]=join, u=p[j][0], mid=(p[j][1]+p[i][1])*.5
        if(Math.abs(u-p[i][0])<1e-6&&(Math.abs(u-l)<1e-6||Math.abs(u-r)<1e-6)
          &&(mid<b||mid>f))continue
      }
      const a=cap[j], b=cap[i]
      g.face([a,b,point(...p[i],base),point(...p[j],base)],seam,
        [a[2]-b[2],0,b[0]-a[0]])
    }
  }
  if(index<30)for(const [x,z,level,u,v,turn] of roofPlan(index+16)){
    if(Math.abs(y-level)>.001)continue
    const cx=along?x:z, cz=along?z:-x
    const swap=along ? turn%2===1 : turn%2===0
    const dx=(swap?v:u)+.107, dz=(swap?u:v)+.107
    if(cx-dx>=hi||cx+dx<=lo||cz-dz>=v1||cz+dz<=v0)continue
    const bed=crop(crop(crop(crop(local,0,cx-dx,1),0,cx+dx,-1),1,cz-dz,1),1,cz+dz,-1)
    if(bed.length<3)continue
    cast(bed,material,0,invert)
    const joint=.027
    beds.push([cx-dx-joint,cx+dx+joint,cz-dz-joint,cz+dz+joint])
  }
  const slab=(p:Point[],m:Coating,top:number,base:number,first=0,join?:Bed):void=>{
    if(p.length<3)return
    for(let j=first;j<beds.length;j++){
      const [l,r,b,f]=beds[j]
      if(p.every(q=>q[0]<=l)||p.every(q=>q[0]>=r)||p.every(q=>q[1]<=b)||p.every(q=>q[1]>=f))continue
      const part=(q:Point[])=>slab(q,m,top,base,j+1,beds[j])
      part(crop(p,0,l,-1))
      part(crop(p,0,r,1))
      const middle=crop(crop(p,0,l,1),0,r,-1)
      part(crop(middle,1,b,-1))
      part(crop(middle,1,f,1))
      return
    }
    cast(p,m,top,base,join)
  }
  const underside:V[]=border.map(([x,,z])=>[x,y+invert,z])
  g.face(underside,mastic,Y)
  for(let j=0;j<border.length;j++){
    const i=(j+1)%border.length
    const a=border[j],b=border[i]
    g.face([a,b,underside[i],underside[j]],rubber,[b[2]-a[2],0,a[0]-b[0]])
  }
  const width=Math.min(7,Math.max(1,Math.round(L/(near?8.217:16.1))))
  const bay=L/width
  // Leave a mechanical perimeter joint. Offset the transverse laps to
  // prevent four panel corners meeting at the same waterproofing seal.
  const mill=hot?metal.grit(0x6d584e):cold?metal.grit(0x737f8a):metal.grit(0x5e6661)
  const aged=hot?pitched:cold?metal.grit(0x626b74):metal.grit(0x525758)
  for(let row=0;row<rows;row++){
    const a=v0+row*pitch+(row===center?slot:gap)*.5
    const b=v0+(row+1)*pitch-(row===center-1?slot:gap)*.5
    const strip=crop(crop(local,1,a,1),1,b,-1)
    const start=lo+gap*.5,end=hi-gap*.5
    const m=industrial?0:((row+index)%3-1)*bay*.226
    for(let j=0;j<width;j++) {
      const left=j===0?start:lo+bay*j+m+gap*.5
      const right=j===width-1?end:lo+bay*(j+1)+m-gap*.5
      const q=crop(crop(strip,0,left,1),0,right,-1)
      const replacement=(row*5+j*7+index)%11
      const paint=replacement===0?aged:replacement===2||replacement===4?mill:material
      slab(q,paint,0,invert)
    }
  }
  // Recessed linear drain with returned steel margins. The bars sit
  // below the datum and run to the slot floor. The grate can lift out
  // without disturbing the lap of the adjacent roofing.
  const centerZ=v0+center*pitch
  const strip=crop(crop(local,1,centerZ-slot*.5+.012,1),1,centerZ+slot*.5-.012,-1)
  const a=Math.min(...strip.map(p=>p[0])), b=Math.max(...strip.map(p=>p[0]))
  const end=Math.min(L*.125,Math.max(.64,L*.064))
  if(b-a<=2*end+.312)return
  const run=b-a-2*end
  const top=invert*.36
  const edge=(l:number,r:number,back:number,front:number,coat:Coating,dy=top)=>
    slab([[l,front],[r,front],[r,back],[l,back]],coat,dy,invert)
  for(const n of [-1,1]){
    const v=centerZ+n*slot*.35
    edge(a+end,b-end,v-.019,v+.019,foil)
  }
  if(!near)return
  const count=Math.max(2,Math.min(42,Math.round(run/(cold?1.473:.936))))
  for(let i=0;i<count;i++){
    const u=a+end+run*(i+.5)/count
    const length=i%5===0?.272:.082
    edge(u-length*.5,u+length*.5,centerZ-slot*.227,centerZ+slot*.227,i%5?seam:foil,top*.813)
  }
}
