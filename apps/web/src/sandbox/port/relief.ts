import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'

// Object-space depth of the actual installed parts. A fine outward facing
// assembly can request this bake for the seams between independently machined
// pieces. Keeping it on the prototype makes it independent of screen size,
// light angle, instance count and the viewer's position.
export type Relief={width:number,height:number,top:number,bottom:number}
type Bake={texture:RawTexture;bounds:Relief}
export const reliefs=new WeakMap<AbstractMesh,Bake>()
export function projectParts(positions:ArrayLike<number>,indices:ArrayLike<number>,drawing:Relief,size:number){
  const {width,height,top,bottom}=drawing
  const view=new Uint16Array(size*size)
  const x=(i:number)=>size*(.5+positions[i*3]/width)-.5
  const y=(i:number)=>size*positions[i*3+1]/height-.5
  const z=(i:number)=>(positions[i*3+2]-bottom)*65535/(top-bottom)
  for(let t=0;t<indices.length;t+=3){
    const i=indices[t],j=indices[t+1],k=indices[t+2]
    const x0=x(i),x1=x(j),x2=x(k)
    const y0=y(i),y1=y(j),y2=y(k)
    const a=x1-x0,b=y1-y0,c=x2-x0,d=y2-y0
    const det=a*d-b*c
    if(det>=-.0001)continue
    const lo=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),hi=Math.min(size-1,Math.floor(Math.max(x0,x1,x2)))
    const south=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),north=Math.min(size-1,Math.floor(Math.max(y0,y1,y2)))
    const base=z(i),u=(z(j)-base)/det,v=(z(k)-base)/det
    for(let row=south;row<=north;row++){
      let s=(lo-x0)*d-(row-y0)*c,r=(row-y0)*a-(lo-x0)*b
      for(let col=lo;col<=hi;col++,s+=d,r-=b){
        if(s>1e-5||r>1e-5||s+r<det-1e-5)continue
        const depth=base+s*u+r*v
        const at=row*size+col
        if(depth>view[at])view[at]=Math.min(65535,depth+.5)
      }
    }
  }
  // Split into two channels for submillimetre precision and portable
  // hardware interpolation. A one-channel float would require float
  // filtering capabilities on every supported GPU.
  const data=new Uint8Array(size*size*4)
  for(let i=0;i<view.length;i++){
    data[i*4]=view[i]>>8
    data[i*4+1]=view[i]&255
    data[i*4+3]=255
  }
  return data
}
export function transfer(mesh:AbstractMesh,bounds:Relief){
  const size=768
  const buffer=projectParts(mesh.getVerticesData('position')!,mesh.getIndices()!,bounds,size)
  const texture=RawTexture.CreateRGBATexture(buffer,size,size,mesh.getScene(),false,false,Texture.BILINEAR_SAMPLINGMODE)
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE
  texture.name=mesh.name+' • detail contact'
  reliefs.set(mesh,{texture,bounds})
  mesh.onDisposeObservable.addOnce(()=>{texture.dispose();reliefs.delete(mesh)})
}
