import { contactVectors } from '../renderer/contactStreams.ts'
import { field, type PortTheme } from './reserve.ts'
import { backing, formation } from './formation.ts'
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
export function excavate({vertices,indices}:Grid,all:Cut[]){
  if(!all.length||!indices.length)return
  const nearby=all.length>24&&indices.length>3072 ? neighbourhood(all) : undefined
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
  let changed=false
  for(let k=0;k<indices.length;k+=3){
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
  return {indices:Uint32Array.from(draw),columns}
}

// The legacy survey and close contact patch are authored as float grids.
// Cut these before upload, never by walking the scene. Streamed grids already
// cut their own holes before packing attributes and may have no CPU positions.
type Authored = Record<'position'|'normal'|'climate'|'grass'|'mineral'|'earth'|'state'|'burnt'|'uv',Float32Array>
// A whole window often has no lava and no arid cover. Only the last
// upload tells us what is in the buffer, since refine refills its CPU copy
// in place. Check the bits so even a -0 or the smallest weight is retained.
const emptyCover=new WeakSet<object>()
function empty(data:Float32Array){
  const words=new Uint32Array(data.buffer,data.byteOffset,data.length)
  for(let i=0;i<words.length;i+=4)
    if(words[i]|words[i+1]|words[i+2]|words[i+3])return false
  return true
}
export function bindSurface(mesh:Mesh,source:Authored & {indices:Uint32Array},cuts?:Cut[],moving=false,unchanged?:Readonly<Record<string,boolean>>){
  const four=(data:Float32Array)=>({data,width:4})
  const vertices={
    position:{data:source.position,width:3},
    normal:{data:source.normal,width:3},
    climate:four(source.climate),pasture:four(source.grass),arid:four(source.mineral),
    earth:four(source.earth),state:four(source.state),burnt:four(source.burnt),
    uv:{data:source.uv,width:2},
  }
  // A moving contact grid has increasing east and south axes. Most passes
  // over a port miss every pit: reject the whole grid before its triangles.
  const p=source.position, end=p.length-3
  const near=cuts?.length&&(!moving||cuts.some(c=>meets(c,p[0],p[end],p[2],p[end+2])))
  const cut=near?excavate({vertices,indices:source.indices},cuts):undefined
  // Only an unchanged grid shares topology. Keep buffers and layouts across
  // samples, update spatial bounds and retain CPU copies for context restore.
  const dynamic=moving&&!cut
  const geometry=mesh.geometry
  if(dynamic&&geometry&&!geometry.onGeometryUpdated&&mesh.getIndices()===source.indices&&mesh.isVertexBufferUpdatable('position')){
    // Mesh.updateVerticesData invalidates the layout of every attribute.
    // Here all layouts are identical; just replace the underlying samples.
    contactVectors(mesh,source.uv,source.normal,source.climate,true,true)
    for(const [kind,{data}] of Object.entries(vertices)){
      if(kind==='uv'||kind==='normal'||kind==='climate')continue
      const buffer=mesh.getVertexBuffer(kind)!
      // A proof belongs to this exact CPU array. A replacement or a
      // buffer missing its context-restore data needs the ordinary write.
      if(unchanged?.[kind]&&buffer.getData()===data)continue
      if(kind==='burnt'||kind==='arid'||kind==='pasture'){
        if(empty(data)){
          if(emptyCover.has(buffer)&&buffer.getData()===data)continue
          emptyCover.add(buffer)
        }else emptyCover.delete(buffer)
      }
      buffer.update(data)
    }
    geometry._resetPointsArrayCache()
    if(!geometry.boundingBias&&!mesh.getBoundingInfo().isLocked){
      // The two horizontal axes increase. The raw or feathered Y values
      // may have their extremes anywhere, including at the outside rim.
      let low=p[1],high=p[1]
      for(let k=4;k<p.length;k+=3){
        low=Math.min(low,p[k]);high=Math.max(high,p[k])
      }
      geometry.extend.minimum.set(p[0],low,p[2])
      geometry.extend.maximum.set(p[end],high,p[end+2])
      mesh._refreshBoundingInfoDirect(geometry.extend)
    }else{
      mesh.refreshBoundingInfo()
      const box=mesh.getBoundingInfo().boundingBox
      geometry.extend.minimum.copyFrom(box.minimum)
      geometry.extend.maximum.copyFrom(box.maximum)
    }
    return
  }
  for(const [kind,{data,width}] of Object.entries(vertices)){
    if(kind==='uv'||kind==='normal'||kind==='climate')continue
    mesh.setVerticesData(kind,cut?.columns[kind]??data,dynamic,width)
  }
  contactVectors(mesh,cut?.columns.uv??source.uv,cut?.columns.normal??source.normal,
    cut?.columns.climate??source.climate,dynamic)
  mesh.setIndices(cut?.indices??source.indices)
}
