import { elevations, pages, size } from './elevations'
import { roofIrradiance } from './lamps'
import type { Works } from '../../port/kit'
import type { Coating, V } from '../../vessel/geometry'

// One orthographic study per design. Four pixels of gutter protect the
// adjoining roofs down to a footprint of a few screen pixels.
import { side, count, margin, n, heightOffset } from './relief'
export { size, pages }
export type Study={width:number,depth:number,height:number,slot:number}
export const album=()=>new Uint8Array(size*size*4*pages)

/** Bake a vertical section through the same triangles used on approach.
 * Paint and sky access are stored separately so that orientation and the
 * time of day can still change. No district or address allocates a tile. */
export function survey(paper:Uint8Array,model:Works,study:Study) {
  const {width:u,depth:v,slot}=study
  elevations(paper,model,study)
  const {pos,idx,shades}=model.g
  const {finish}=model.g.content()
  const height=new Float32Array(n*n),color=new Int32Array(n*n).fill(-1)
  const kx=n/(2*u),kz=n/(2*v),mid=(n-1)*.5
  for(let k=0;k<idx.length;k+=3){
    const a=3*idx[k],b=3*idx[k+1],c=3*idx[k+2]
    const x=pos[a]*kx+mid,z=pos[a+2]*kz+mid
    const bx=(pos[b]-pos[a])*kx,bz=(pos[b+2]-pos[a+2])*kz
    const cx=(pos[c]-pos[a])*kx,cz=(pos[c+2]-pos[a+2])*kz
    const det=bx*cz-bz*cx
    if(Math.abs(det)<.0001)continue
    const left=Math.max(0,Math.ceil(x+Math.min(0,bx,cx)))
    const right=Math.min(n-1,Math.floor(x+Math.max(0,bx,cx)))
    const north=Math.max(0,Math.ceil(z+Math.min(0,bz,cz)))
    const south=Math.min(n-1,Math.floor(z+Math.max(0,bz,cz)))
    for(let j=north;j<=south;j++){
      for(let i=left;i<=right;i++){
        const t=((i-x)*cz-(j-z)*cx)/det,s=((j-z)*bx-(i-x)*bz)/det
        if(t<-.0001||s<-.0001||t+s>1.0001)continue
        const at=j*n+i,y=pos[a+1]+t*(pos[b+1]-pos[a+1])+s*(pos[c+1]-pos[a+1])
        if(y>=height[at]){height[at]=y;color[at]=idx[k]*4}
      }
    }
  }
  const ox=(slot%count)*side,oz=Math.floor(slot/count)*side
  const light=roofIrradiance(model,study,height,color)
  const reach=(h:number,j:number,run:number)=>Math.min(1,Math.max(0,height[j]-h)/run)
  const clamp=(v:number)=>Math.min(n-1,Math.max(0,v))
  for(let j=0;j<side;j++){
    const row=clamp(j-margin)
    for(let i=0;i<side;i++){
      const col=clamp(i-margin),p=row*n+col,h=height[p],shade=color[p]
      const q=((oz+j)*size+ox+i)*4
      const relief=q+heightOffset
      if(shade<0){
        paper.fill(0,relief,relief+4)
        // A light well or an empty corner in the simplified silhouette.
        paper[q]=50;paper[q+1]=55;paper[q+2]=56;paper[q+3]=0
        paper[relief+2]=255
        continue
      }
      let sky=0
      for(const d of [1,4,11]){
        sky+=reach(h,row*n+clamp(col+d),d/kx)+reach(h,row*n+clamp(col-d),d/kx)+
             reach(h,n*clamp(row+d)+col,d/kz)+reach(h,n*clamp(row-d)+col,d/kz)
      }
      // Decimetres, linearly decoded like cityLevels. Preserve near-field
      // enclosure as well. A parapet or duct shades the membrane along
      // its curb, even when its own top is sunlit.
      const level=Math.max(0,Math.min(65535,Math.round(h*10)))
      paper[relief]=level>>8
      paper[relief+1]=level&255
      paper[relief+2]=Math.round(255*Math.min(1,sky/8))
      const stock=finish[shade/2+1]
      paper[relief+3]=stock===71?255:stock===65||stock===66?155:stock===72?80:0
      for(let ch=0;ch<3;ch++)paper[q+ch]=Math.round(255*shades[shade+ch])
      // The top alpha is reserved for lamps and occupied glass. Shelter
      // lives on the height page, including through the mip chain.
      paper[q+3]=Math.round(255*light[p]/(.48+light[p]))
    }
  }
}

// A reserved part of the plain concrete UV range carries a roof lookup.
// The classic path can show the original material without the survey.
export function roofSurface(g:Works,upper:V[],paint:Coating,study?:Study){
  const start=g.g.pos.length/3
  for(const p of upper){
    let u=-1,v=-36
    if(study){
      const {width,depth,slot}=study
      const s=(slot%count*side+margin+(.5+p[0]/(2*width))*n)/size
      const t=(Math.floor(slot/count)*side+margin+(.5+p[2]/(2*depth))*n)/size
      u=-1.46+s*.43
      v=-32-t/pages
    }
    g.g.vertex(p,[0,1,0],paint,u,v)
  }
  g.g.idx.push(start,start+1,start+2,start,start+2,start+3)
}
