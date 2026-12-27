import { formation, type Course, type Point } from './formation.ts'
import { excavate, foundation, type Cut } from './foundations.ts'
import type { PortTheme } from './reserve.ts'

// Make one non-overlapping upper surface, even at intersections. The
// surveyed grade remains untouched. A runway chart takes precedence over
// an access lane, and any working slab over a neighbour's soft shoulder.
export function pressing(theme:PortTheme,level:number) {
  const p:number[]=[], n:number[]=[], uv:number[]=[], idx:number[]=[], weather:number[]=[]
  const plans=formation(theme)
  const clips:Cut[]=[]
  function lay(part:Course,skirt:boolean,own=-1){
    const loop=skirt?part.boundary:part.core
    const hull=foundation(loop)
    const before=clips.filter((c,i)=>i!==own&&c.east>hull.west&&c.west<hull.east&&
      c.south>hull.north&&c.north<hull.south)
    const count=loop.length
    const vertices:number[]=[],taper:number[]=[],indices:number[]=[]
    const add=(points:Point[],edge:number)=>{
      for(const [x,z] of points) {
        vertices.push(x,level,z)
        taper.push(edge)
      }
    }
    if(skirt){
      add(loop,1)
      add(part.core,0)
      for(let i=0;i<count;i++){
        const j=(i+1)%count
        indices.push(i,j,j+count,i,j+count,i+count)
      }
    }else{
      add(loop,0)
      for(let i=1;i<count-1;i++)indices.push(0,i,i+1)
    }
    const left=excavate({vertices:{
      position:{data:vertices,width:3}, shoulder:{data:taper,width:1},
    }, indices},before)
    clips.push(hull)
    // Clip and check in GPU precision, including uncut arcs.
    const data=left?.columns.position??Float32Array.from(vertices)
    const edge=left?.columns.shoulder??taper
    const draw=left?.indices??indices
    // Drop hidden vertices after clipping, without merging the two sides
    // of a UV cut. The active runway keeps its original atlas density.
    const used=new Map<number,number>()
    const emit=(i:number)=>{
      let next=used.get(i)
      if(next!==undefined)return next
      next=p.length/3
      used.set(i,next)
      const x=data[3*i],z=data[3*i+2]
      p.push(x,level,z)
      n.push(0,1,0)
      weather.push(edge[i],part.width,part.residue)
      if(theme==='badlands')uv.push(x/3310+.5,z/3110+.5)
      else {
        const f=(x+162)/324
        switch(part.chart){
          case 1:uv.push((1.6+1116.8*f)/2048,(1.6+1116.8*(z+162)/324)/2048);break
          case 2:uv.push((1121.6+460.8*f)/2048,(1.6+2044.8*(z+1550)/1388)/2048);break
          case 3:uv.push((1585.6+460.8*f)/2048,(1.6+2044.8*(z-162)/1388)/2048);break
          default:uv.push((10+.4*x/2150)/2048,(1213+.4*z/1810)/2048)
        }
      }
      return next
    }
    for(let i=0;i<draw.length;i+=3){
      const a=3*draw[i],b=3*draw[i+1],c=3*draw[i+2]
      const area=(data[b]-data[a])*(data[c+2]-data[a+2])-(data[b+2]-data[a+2])*(data[c]-data[a])
      // Intersected, collinear points can coalesce on the GPU.
      if(area>1e-6)idx.push(emit(draw[i]),emit(draw[i+1]),emit(draw[i+2]))
    }
  }
  for(const part of plans)lay(part,false)
  for(const [i,part] of plans.entries())if(part.width)lay(part,true,i)
  return {p,n,idx,uv,weather}
}
