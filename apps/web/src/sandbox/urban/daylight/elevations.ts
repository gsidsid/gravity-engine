import type { Works } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'
import type { Study } from './roofs'

// Four elevations below the roof plan, in the same texture and draw call.
// Enough for features of 1–3 m at the nearest handover, some 7 km away.
// South and north share an axis, east and west share the other. A single
// projection can keep the front AND rear surface by testing both depths.
const nx = 32, ny = 64, inset = 2, w = nx - inset*2, h = ny - inset*2
export { w as faceColumns, h as faceRows }
const area = w*h, columns = 16
export const size = columns * nx * 2, pages = 4
const left = (slot:number, face:number) => slot%columns * nx*2 + (face&1)*nx
const top = (slot:number, face:number) => size + (slot>>4)*ny*2 + (face>>1)*ny

/** Material at the foremost triangle. Coverage is distinct from the
 * paint: an office recess, a blank party wall and an open frame resolve
 * differently at night, even after the mip chain has averaged many bays. */
function aperture(stock:number, u:number, v:number) {
  if (stock===71 || stock===75) return .79
  if (u<0 || u>=1 || v<0 || v>=1) return 0
  const sheet = Math.floor(v*8)*4 + Math.floor(u*4)
  switch(sheet) {
    case 3: return .83
    case 11: return .55
    case 18: return .75
    case 19: return .65
    case 27: return .39
    default: return 0
  }
}

export function elevations(paper:Uint8Array, model:Works, study:Study) {
  const { pos, norm, tint, finish, uv } = model.g.content()
  const idx = model.g.idx, { width, depth, height, slot } = study
  const z = new Float32Array(area*2), paint = new Int32Array(area*2)
  // Don't inherit the lighting of the nearest instance. Shadowed
  // reveals and projecting ribs are common to all copies of the drawing.
  for(let axis=0;axis<2;axis++){
    const along=axis*2, out=2-along
    const sx=.5*w/(axis?depth:width), sy=h/height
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
        const row=Math.min(h-1,Math.max(0,j-inset)), col=Math.min(w-1,Math.max(0,i-inset))
        const src=side*area+row*w+col, p=paint[src], q=((oy+j)*size+ox+i)*4
        if(p<0){
          // Any small overfill of the silhouette is an unlit return.
          paper[q]=42; paper[q+1]=47; paper[q+2]=51; paper[q+3]=0
          continue
        }
        const pane=aperture(finish[p*2+1],uv[p*2],uv[p*2+1])
        const lintel=row+1<h?z[src+w]-z[src]:0
        const cheek=Math.max(col?z[src-1]-z[src]:0,col+1<w?z[src+1]-z[src]:0)
        const sky=1-.21*Math.min(1,Math.max(0,lintel)*sy)-.12*Math.min(1,Math.max(0,cheek)*sx)
        const gain=sky*(.76+.24*Math.abs(norm[3*p+out]))
        for(let ch=0;ch<3;ch++){
          const shade=tint[p*4+ch]
          paper[q+ch]=Math.round(255*gain*(shade*(1-pane)+(.135+.054*ch)*pane))
        }
        paper[q+3]=Math.round(255*pane*sky)
      }
    }
  }
}

// The coordinates are measured in the signed plot, not per reduced box.
// This keeps the same lintel continuous over a stepped or split façade.
export function elevationFace(g: Works, corners: V[], normal: V, face: number, paint: Coating, study: Study){
  const {slot,width,depth,height}=study, first=g.g.pos.length/3
  const ox=left(slot,face)+inset, oy=top(slot,face)+inset
  for(const p of corners){
    const x=.5+.5*(face%2?p[2]/depth:p[0]/width)
    const y=Math.min(1,Math.max(0,p[1]/height))
    const u=(ox+x*w)/size, v=(oy+y*h)/(size*pages)
    g.g.vertex(p,normal,paint,-1.46+.43*u,-34-v)
  }
  g.g.idx.push(first,first+2,first+1,first,first+3,first+2)
}
