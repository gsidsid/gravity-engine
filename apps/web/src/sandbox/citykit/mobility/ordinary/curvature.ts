import type { Works } from '../../../port/kit'
import type { Road } from '../../../urban/motorways/section'
import { type Coating, type V, dot, unit, mul } from '../../../vessel/geometry'

// Each surveyed chord has an exact 36 m drawing in the avenue frame,
// sheared by its instance. Store just the signed change of tangent on
// that drawing. Adjacent carriageways can share the same fabrication.
export const bends=[0,.066,.145,.26,.43,.63,.85,1.072] as const

export function profiles(road:Road,c:number,s:number){
  const n=road.length,slope=new Float64Array(n),step=new Float64Array(n)
  const result=new Int8Array(n)
  for(let i=1;i<n;i++){
    const x=road[i][0]-road[i-1][0],z=road[i][2]-road[i-1][2]
    const dx=step[i]=x*c-z*s,dz=x*s+z*c
    if(dx>1&&Math.abs(dz)>.003)slope[i]=dz/dx
  }
  const direction=(i:number)=>{
    // The first and last occupied blocks remain straight, including
    // the lift throat, crossover cut and gantry footing at each end.
    if(!slope[i]||!slope[i+1])return 0
    return (slope[i]*step[i+1]+slope[i+1]*step[i])/(step[i]+step[i+1])
  }
  for(let i=2;i<n-1;i++){
    if(!slope[i]||step[i]>36.01)continue
    const arc=.5*step[i]*(direction(i-1)-direction(i))
    let j=0
    while(j+1<bends.length&&2*Math.abs(arc)>bends[j]+bends[j+1])j++
    result[i]=Math.sign(arc)*j
  }
  return result
}

function shape(k:number){
  const limit=.104
  // Extra cuts cluster near the joints, where the tangent turns fastest.
  const stops=[0,9,18]
  if(Math.abs(k)>.15)stops.splice(-1,0,13.5)
  if(Math.abs(k)>.43)stops.splice(-1,0,15.75)
  if(Math.abs(k)>.85)stops.splice(-1,0,16.875)
  const rows=stops.slice(1).reverse().map(x=>-x).concat(stops).map(x=>{
    const f=(x+18)/36,raw=k*f*(1-f),scale=limit/Math.hypot(limit,raw)
    return {x,offset:raw*scale,slope:k*(1-2*f)*scale**3/36}
  })
  return {rows,sign:Math.sign(k)}
}
export type Bend=ReturnType<typeof shape>
const positive=bends.map(k=>shape(k)),negative=bends.map(k=>shape(-k))
export function bend(code:number):Bend|undefined{
  return code>0?positive[code]:code<0?negative[-code]:undefined
}

// Use a common set of cuts on the slab, folded guard, median, paint
// inlays and duct bores. Partial panels end at their original station.
export function ribbon(g:Works,curve:Bend|undefined,m:Coating,l:number,r:number,
  z:number,y:number,v:number,h:number,out:V,start?:V,end?:V){
  let normals:V[]|undefined
  if(start&&end)normals=[start,start,end,end]
  else if(curve){
    const q=unit([0,v-z,y-h]),n=dot(q,out)<0?mul(q,-1):q
    normals=[n,n,n,n]
  }
  const face=(a:number,b:number)=>g.g.face(
    [[a,y,z],[b,y,z],[b,h,v],[a,h,v]],m,out,normals)
  if(!curve){face(l,r);return}
  for(const row of curve.rows){
    if(row.x>=r)break
    if(row.x>l){face(l,row.x);l=row.x}
  }
  face(l,r)
}

// Deform *before* the shared instance shear. The surveyed endpoints
// never move. A second soft limit keeps even the outboard bolt heads
// inside the 13.18 m collision half-width without a flat clipped edge.
// Hardware is seated on the actual linear facets between cuts. Use the
// normal of the smooth parent surface to shade a continuous rolled edge.
export function finish(g:Works,curve:Bend,first:number){
  const {pos,norm}=g.g,{rows,sign}=curve
  for(let i=first;i<pos.length;i+=3){
    const x=pos[i],z=pos[i+2]
    let j=1
    while(j+1<rows.length&&x>rows[j].x)j++
    const a=rows[j-1],b=rows[j],f=(x-a.x)/(b.x-a.x)
    const room=13.177-sign*z
    // Keep the full lane and inlay widths rigid all the way out to
    // the 12.4 m edge. Only the outboard fittings need compression.
    const taper=Math.max(0,1-(room/.777)**2),ratio=taper/room
    const s=1/Math.sqrt(1+(ratio*a.offset)**2)
    const t=1/Math.sqrt(1+(ratio*b.offset)**2)
    const shift=(1-f)*a.offset*s+f*b.offset*t
    pos[i+2]+=shift
    if(!norm[i+2])continue
    const slope=(1-f)*a.slope*s**3+f*b.slope*t**3
    const nz=norm[i+2]/(1-taper*(2-taper)*Math.abs(shift/room)**3)
    const nx=norm[i]-slope*nz,ny=norm[i+1]
    const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    norm[i]=nx*inv
    norm[i+1]=ny*inv
    norm[i+2]=nz*inv
  }
}
