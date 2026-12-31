import { contactAttributes, contactStride } from '../renderer/contactStreams.ts'
import { field, type PortTheme } from './reserve.ts'
import { backing, formation } from './formation.ts'
import { contactRows } from './contactRows.ts'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

// Clip the render triangles, not the height survey. A z-bias flips under
// a grazing lens and a raised platform alone still exposes ground inside
// the lift pit. Cut both geological LODs at the same surveyed outline. All
// material attributes are interpolated. The worker, rangefinder and terrain
// collision keep the original heights underneath engineered foundations.
type Point = [east:number,south:number]
type Plane = [nx:number,nz:number,offset:number]
export type Cut = {west:number,east:number,north:number,south:number, planes:Plane[]}
export function foundation(points:Point[]):Cut{
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  const planes=points.map(([x,z],i):Plane=>{
    const [u,v]=points[(i+1)%points.length], a=v-z,b=x-u
    const d=Math.hypot(a,b)
    if(d<1e-6)throw Error('Collapsed footing edge')
    return [a/d,b/d,(a*x+b*z)/d]
  })
  for(const [a,b,c] of planes){
    if(points.some(([x,z])=>a*x+b*z>c+.0001))throw Error('Footing must be convex and anticlockwise in plan coordinates')
  }
  return {west:Math.min(...xs),east:Math.max(...xs),north:Math.min(...zs),south:Math.max(...zs),planes}
}
export function bed(x:number,z:number,u:number,v:number,k=0){
  const W=x-u,E=x+u,N=z-v,S=z+v
  return foundation(k>0?
    [[W+k,N],[E-k,N],[E,N+k],[E,S-k],[E-k,S],[W+k,S],[W,S-k],[W,N+k]]:
    [[W,N],[E,N],[E,S],[W,S]])
}
export function foundations(theme:PortTheme){
  const {bays,terraces,pads,capital,carrier}=field(theme)
  const n=theme==='ice'?24:theme==='badlands'?6:8
  const cuts=pads.map(([x,z])=>foundation(Array.from({length:n},(_,i):Point=>{
    const a=2*Math.PI*i/n
    return [x+72.85*Math.sin(a),z-72.85*Math.cos(a)]
  })))
  // Inset every boundary into solid retaining material: never cut under
  // an unbacked grille, translucent glass panel or weathered apron edge.
  for(const [x,z] of bays)cuts.push(bed(x,z,66,66))
  for(const [x,z,u,v,k] of terraces)cuts.push(bed(x,z,u-6,v-6,k))
  if(capital)cuts.push(bed(capital.x,capital.z,capital.u+26,capital.v+23))
  if(carrier)cuts.push(bed(carrier[0],carrier[1],193,146,28))
  // The ends of the landing strip break up into gravel (port/weathering.ts), up
  // to 124 m from their edge, and show the ground there.
  if(theme==='alpine')cuts.push(bed(0,0,244.95,1030))
  // Leave the native geology in every negative space. These are the
  // actual surveyed apron pieces, including the runway and gate throats.
  for(const slab of formation(theme))cuts.push(foundation(backing(slab)))
  return cuts
}

type Column={data:ArrayLike<number>,width:number}
type Surface={position:Column;[key:string]:Column}
type Grid={vertices:Surface,indices:ArrayLike<number>}
type Split={i:number,j:number,t:number}
const meets=(r:Cut,w:number,e:number,n:number,s:number)=>r.west<e&&r.east>w&&r.north<s&&r.south>n
// Large terrain meshes would otherwise test every face against every
// individual apron segment. Query by the northwest corner of the face.
// Include one further cell east and south to catch straddling faces.
function neighbourhood(all:Cut[]){
  const rows=new Map<number,Map<number,Cut[]>>()
  const empty:Cut[]=[]
  const west=Math.min(...all.map(c=>c.west)),east=Math.max(...all.map(c=>c.east))
  const north=Math.min(...all.map(c=>c.north)),south=Math.max(...all.map(c=>c.south))
  const cell=192
  return (w:number,e:number,n:number,s:number)=>{
    if(w>=east||e<=west||n>=south||s<=north)return empty
    if(e-w>cell||s-n>cell)return all
    const i=Math.floor(w/cell),j=Math.floor(n/cell)
    let row=rows.get(j)
    if(!row){
      row=new Map<number,Cut[]>()
      rows.set(j,row)
    }
    let local=row.get(i)
    if(!local){
      local=all.filter(c=>meets(c,i*cell,(i+2)*cell,j*cell,(j+2)*cell))
      row.set(i,local)
    }
    return local
  }
}
export function excavate(grid:Grid,all:Cut[]){
  return clip(grid,all)
}
function clip({vertices,indices}:Grid,all:Cut[],rows?:ReturnType<typeof contactRows>){
  if(!all.length||!indices.length)return
  const nearby=!rows&&all.length>24&&indices.length>3072 ? neighbourhood(all) : undefined
  const points=vertices.position.data
  const N=points.length/3
  const xz:number[]=[]
  const cutsAt:Split[]=[]
  // New vertices are just a pair of source vertex references and a fraction.
  // Only intersections need storage; wholly buried triangles are skipped.
  const x=(k:number)=>k<N?points[3*k]:xz[2*(k-N)]
  const z=(k:number)=>k<N?points[3*k+2]:xz[2*(k-N)+1]
  function split(i:number,j:number,t:number){
    if(t<=1e-9)return i
    if(t>=1-1e-9)return j
    const k=N+cutsAt.length
    cutsAt.push({i,j,t})
    xz.push(x(i)+(x(j)-x(i))*t,z(i)+(z(j)-z(i))*t)
    return k
  }
  // Surviving convex pieces can be passed through the next footing too.
  // This also handles a narrow cut completely contained in one large face.
  const draw:number[]=[]
  function keep(cuts:Cut[],poly:number[],from:number,w:number,e:number,n:number,s:number){
    for(let c=from;c<cuts.length;c++){
      const cut=cuts[c]
      if(!meets(cut,w,e,n,s))continue
      let part=poly
      for(const [a,b,d] of cut.planes){
        if(part.length<3)return
        if(rows){
          // A residual polygon often passes many planes of a round pad
          // unchanged. Only a crossing needs two new arrays of vertices.
          const outside=a*x(part[0])+b*z(part[0])-d>0
          let p=1
          while(p<part.length&&(a*x(part[p])+b*z(part[p])-d>0)===outside)p++
          if(p===part.length){
            if(outside){keep(cuts,part,c+1,w,e,n,s);return}
            continue
          }
        }
        const out:number[]=[],inside:number[]=[]
        let i=part[part.length-1],r=a*x(i)+b*z(i)-d
        for(const j of part){
          const q=a*x(j)+b*z(j)-d
          if((r>0)!==(q>0)){
            const k=split(i,j,r/(r-q))
            inside.push(k);out.push(k)
          }
          if(q>0)out.push(j)
          else inside.push(j)
          i=j;r=q
        }
        if(out.length>2)keep(cuts,out,c+1,w,e,n,s)
        part=inside
      }
      return
    }
    const i=poly[0]
    for(let k=2;k<poly.length;k++){
      const j=poly[k-1],p=poly[k]
      const area=(x(j)-x(i))*(z(p)-z(i))-(z(j)-z(i))*(x(p)-x(i))
      if(Math.abs(area)>1e-7)draw.push(i,j,p)
    }
  }
  const ordered=rows?.(all,draw,keep)
  let changed=!!ordered
  if(!ordered)for(let k=0;k<indices.length;k+=3){
    const i=indices[k],j=indices[k+1],l=indices[k+2]
    const w=Math.min(x(i),x(j),x(l)), e=Math.max(x(i),x(j),x(l))
    const n=Math.min(z(i),z(j),z(l)), s=Math.max(z(i),z(j),z(l))
    const cuts=nearby ? nearby(w,e,n,s) : all
    let c=0
    while(c<cuts.length&&!meets(cuts[c],w,e,n,s))c++
    if(c===cuts.length){draw.push(i,j,l);continue}
    changed=true
    const shape=cuts[c]
    // Hot path for a high-resolution contact patch inside a chamber.
    if(w>=shape.west&&e<=shape.east&&n>=shape.north&&s<=shape.south){
      if(shape.planes.every(([a,b,d])=>a*(a>0?e:w)+b*(b>0?s:n)<=d))continue
    }
    keep(cuts,[i,j,l],c,w,e,n,s)
  }
  if(!changed)return
  const columns:Record<string,Float32Array>={}
  if(cutsAt.length)for(const [key,{data,width}] of Object.entries(vertices)){
    const dest=new Float32Array(data.length+width*cutsAt.length)
    dest.set(data)
    let p=data.length
    for(const {i,j,t} of cutsAt){
      for(let v=0;v<width;v++){
        const a=dest[width*i+v], b=dest[width*j+v]
        dest[p++]=a+(b-a)*t
      }
    }
    columns[key]=dest
  }
  return {indices:ordered??Uint32Array.from(draw),columns,cutsAt}
}

/** Excavate only the positional survey. Its ordered splits also describe
 * the material intersections, including a cut through a previous cut. */
export function contactCut(position: Float32Array, indices: Uint32Array, cuts?: Cut[]) {
  const end = position.length - 3
  if (cuts?.some(c => meets(c,position[0],position[end],position[2],position[end+2])))
    return clip({ vertices: { position: { data: position, width: 3 } }, indices }, cuts, contactRows(position,indices))
}

/** A static chart has already been authored by the worker. Clip its
 * positions and material bands once, using the same layout as local land. */
type Authored = Record<'position'|'normal'|'climate'|'grass'|'mineral'|'earth'|'state'|'burnt'|'uv',Float32Array>
export function bindSurface(mesh: Mesh, source: Authored & { indices: Uint32Array }, cuts?: Cut[]) {
  const fields = ['normal','uv','climate','grass','mineral','earth','state','burnt'] as const
  const vertices: Surface = { position: { data: source.position, width: 3 } }
  for (const kind of fields) vertices[kind] = {
    data: source[kind], width: kind === 'normal' ? 3 : kind === 'uv' ? 2 : 4,
  }
  const cut = cuts && excavate({ vertices, indices: source.indices }, cuts)
  const position = cut?.columns.position ?? source.position
  const count = position.length / 3, values = new Float32Array(count * contactStride)
  for (let band = 0; band < fields.length; band++) {
    const kind = fields[band], data = cut?.columns[kind] ?? source[kind]
    const width = vertices[kind].width
    for (let i = 0; i < count; i++)
      for (let c = 0; c < width; c++) values[i*contactStride + 4*band+c] = data[i*width+c]
  }
  mesh.setVerticesData('position',position,false,3)
  contactAttributes(mesh,values,count)
  mesh.setIndices(cut?.indices ?? source.indices)
}
