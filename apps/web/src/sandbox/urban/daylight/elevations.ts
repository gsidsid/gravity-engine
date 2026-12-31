import type { Works } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'
import type { Study } from './roofs'
import { measuredWindows, glazing, transmission, ground } from './panes'

// Four elevations below the roof plan, in the same texture and draw call.
// A house on approach borrows the long edge of the same cell for its
// street frontage, while towers keep it vertical. No atlas enlargement.
// South and north share an axis, east and west share the other. A single
// projection can keep the front AND rear surface by testing both depths.
const nx = 32, ny = 64, inset = 2, short = nx - inset*2, long = ny - inset*2
export { short as faceColumns, long as faceRows }
const columns = 16
export const size = columns * nx * 2, pages = 4
const left = (slot:number, face:number) => slot%columns * nx*2 + (face&1)*nx
const top = (slot:number, face:number) => size + (slot>>4)*ny*2 + (face>>1)*ny

const landscape = (extent: number, height: number) => 2*extent>height

/** Material at the foremost triangle. Coverage is distinct from the
 * paint: an office recess, a blank party wall and an open frame resolve
 * differently at night, even after the mip chain has averaged many bays. */
export function elevations(paper:Uint8Array, model:Works, study:Study) {
  const { pos, norm, tint, finish, uv } = model.g.content()
  const idx = model.g.idx, { width, depth, height, slot } = study
  // Two samples per dimension on small leases keep flashings, balcony
  // slabs and shadowed reveals between rooms. One study per design.
  const rate = slot < 36 ? 2 : 1, area = short * long * rate * rate
  const windows = measuredWindows(model)
  const z = new Float32Array(area*2), paint = new Int32Array(area*2)
  // Don't inherit the lighting of the nearest instance. Shadowed
  // reveals and projecting ribs are common to all copies of the drawing.
  for(let axis=0;axis<2;axis++){
    const along=axis*2, out=2-along
    const extent = axis ? depth : width, turn = landscape(extent,height)
    const w = rate * (turn ? long : short), h = rate * (turn ? short : long)
    const sx=.5*w/extent, sy=h/height
    z.fill(-Infinity)
    paint.fill(-1)
    for(let k=0;k<idx.length;k+=3){
      const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3
      const ax=pos[a+along]*sx+(w-1)*.5, ay=pos[a+1]*sy-.5
      const bx=(pos[b+along]-pos[a+along])*sx, by=(pos[b+1]-pos[a+1])*sy
      const cx=(pos[c+along]-pos[a+along])*sx, cy=(pos[c+1]-pos[a+1])*sy
      const det=bx*cy-by*cx
      if(Math.abs(det)<.0001)continue
      const x0=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)))
      const x1=Math.min(w-1,Math.floor(ax+Math.max(0,bx,cx)))
      const y0=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)))
      const y1=Math.min(h-1,Math.floor(ay+Math.max(0,by,cy)))
      if(x0>x1||y0>y1)continue
      const az=pos[a+out],bz=pos[b+out]-az,cz=pos[c+out]-az
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const t=((i-ax)*cy-(j-ay)*cx)/det, s=((j-ay)*bx-(i-ax)*by)/det
        if(t<-.0001||s<-.0001||t+s>1.0001)continue
        const q=j*w+i, d=az+t*bz+s*cz
        if(-d>z[q]){ z[q]=-d; paint[q]=idx[k] }
        if(d>z[q+area]){ z[q+area]=d; paint[q+area]=idx[k] }
      }
    }
    for(let side=0;side<2;side++){
      const face=axis ? (side?1:3) : (side?2:0)
      const ox=left(slot,face), oy=top(slot,face)
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const row=Math.min(h/rate-1,Math.max(0,(turn?i:j)-inset))
        const col=Math.min(w/rate-1,Math.max(0,(turn?j:i)-inset))
        const q=((oy+j)*size+ox+i)*4
        let r=0,g=0,b=0,a=0
        for (let y=row*rate;y<(row+1)*rate;y++)for(let x=col*rate;x<(col+1)*rate;x++) {
          const src=side*area+y*w+x, p=paint[src]
          if(p<0){
            // Any small overfill of the silhouette is an unlit return.
            r+=42; g+=47; b+=51
            continue
          }
          const u=uv[p*2], v=uv[p*2+1]
          const sheet=u>=0&&u<1&&v>=0&&v<1 ? Math.floor(v*8)*4+Math.floor(u*4) : -1
          const frame=windows.get(p)
          let pane=glazing(sheet,finish[p*2+1])
          if(frame && frame.axis===along)
            pane*=transmission(frame,(x+.5)/sx-extent,(y+.5)/sy,1/sx,1/sy)
          const lintel=y+1<h?z[src+w]-z[src]:0
          const cheek=Math.max(x?z[src-1]-z[src]:0,x+1<w?z[src+1]-z[src]:0)
          const sky=1-.21*Math.min(1,Math.max(0,lintel)*sy)-.12*Math.min(1,Math.max(0,cheek)*sx)
          const gain=sky*(.76+.24*Math.abs(norm[3*p+out]))*255
          const wall=gain*ground(sheet)*(1-pane)
          r+=tint[p*4]*wall+.135*gain*pane
          g+=tint[p*4+1]*wall+.189*gain*pane
          b+=tint[p*4+2]*wall+.243*gain*pane
          a+=255*pane*sky
        }
        paper[q]=Math.round(r/(rate*rate))
        paper[q+1]=Math.round(g/(rate*rate))
        paper[q+2]=Math.round(b/(rate*rate))
        paper[q+3]=Math.round(a/(rate*rate))
      }
    }
  }
}

// The coordinates are measured in the signed plot, not per reduced box.
// This keeps the same lintel continuous over a stepped or split façade.
function projection(face:number, study:Study) {
  const {slot,width,depth,height}=study
  const ox=left(slot,face)+inset, oy=top(slot,face)+inset
  const along=face%2?2:0, extent=along?depth:width, turn=landscape(extent,height)
  return (x:number,y:number,z:number):[number,number]=>{
    const a=Math.min(1,Math.max(0,.5+.5*(along?z:x)/extent))
    const b=Math.min(1,Math.max(0,y/height))
    const u=(ox+(turn?b:a)*short)/size, v=(oy+(turn?a:b)*long)/(size*pages)
    return [u,v]
  }
}

function project(face:number, study:Study) {
  const at = projection(face,study)
  return (x:number,y:number,z:number):[number,number]=>{
    const [u,v] = at(x,y,z)
    return [-1.46+.43*u,-34-v]
  }
}

export function elevationFace(g: Works, corners: V[], normal: V, face: number, paint: Coating, study: Study){
  const first=g.g.pos.length/3, uv=project(face,study)
  for(const p of corners)g.g.vertex(p,normal,paint,...uv(...p))
  g.g.idx.push(first,first+2,first+1,first,first+3,first+2)
}

/** Restore the measured outside elevations of a low-rise approach
 * drawing. Omit jambs, clerestories, foundations, narrow party walls and
 * sloping sides. The doors and window sheets with their own room shader
 * are separate quads and never enter the flat-face list. */
export function mapElevations(works: Works, study:Study) {
  const {pos,norm,uv,finish}=works.g.content()
  const views=[0,1,2,3].map(face=>project(face,study))
  for(const [first,length] of works.g.flats){
    const n=3*first, m=finish[first*2+1]
    if(m<64 || m>74 || m===67 || m===70 || m===71 || m===73 || uv[first*2]>=0) continue
    const face=norm[n+2]<-.999 ? 0 : norm[n]>.999 ? 1 : norm[n]<-.999 ? 3 : -1
    if(face<0) continue
    const axis=face?0:2, span=face?study.width:study.depth
    if(pos[n+axis]*norm[n+axis]<.36*span)continue
    let l=Infinity,r=-Infinity,lo=Infinity,hi=-Infinity
    for(let i=first;i<first+length;i++){
      const x=pos[i*3+2-axis], y=pos[i*3+1]
      l=Math.min(l,x); r=Math.max(r,x); lo=Math.min(lo,y); hi=Math.max(hi,y)
    }
    if(hi-lo<2.15 || r-l<2.6)continue
    for(let i=first;i<first+length;i++){
      const [u,v]=views[face](pos[i*3],pos[i*3+1],pos[i*3+2])
      uv[i*2]=u;uv[i*2+1]=v
    }
  }
}

/** The profile and street drawings keep their own glazing, UVs and stock.
 * Record the corresponding point on the distant wall on the same vertices.
 * After baking, opaque alpha is free. Two 12-bit coordinates fit exactly in
 * one float, to a quarter texel horizontally and a half vertically, with
 * the elevation pages starting at v=.25. A negative value identifies them. */
export function chartWalls(works:Works, study:Study, pos:ArrayLike<number>, stock:Float32Array, paint:Float32Array) {
  const { norm, uv } = works.g.content()
  const views = [0,1,2,3].map(face=>projection(face,study))
  function wall(first:number, length:number, sheet:boolean){
    const n = first*3
    const face = norm[n+2]<-.999 ? 0 : norm[n]>.999 ? 1 : norm[n+2]>.999 ? 2 : norm[n]<-.999 ? 3 : -1
    if(face<0)return
    const axis = face%2 ? 0 : 2, span = axis ? study.depth : study.width
    if(pos[n+axis]*norm[n+axis]<.32*span)return
    let left=Infinity, right=-Infinity, bottom=Infinity, top=-Infinity
    for(let i=first;i<first+length;i++){
      const x=pos[i*3+2-axis], y=pos[i*3+1]
      if(paint[4*i+3]!==1 || norm[3*i+axis]*norm[n+axis]<.998)return
      left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y)
    }
    if(!sheet && (right-left<2.6 || top-bottom<1.8))return
    for(let i=first;i<first+length;i++){
      const [u,v] = views[face](pos[3*i],pos[3*i+1],pos[3*i+2])
      paint[4*i+3] = -(Math.round(u*4096)+4096*Math.round((v-.25)*8192))
    }
  }
  for(const [at,length] of works.g.flats){
    const m=stock[4*at+2]
    // Leave signs, glass displays, old mapped walls, heated faces and
    // custom manufacturing charts to their own shaders.
    if(m && (m<64 || m>74 || m===67 || m===70 || m===71 || m===73))continue
    if(stock[4*at] || stock[4*at+1] || uv[2*at]>=0 || uv[2*at+1]<-1.87)continue
    wall(at,length,false)
  }
  for(const { at } of works.faces)wall(at,4,true)
}
