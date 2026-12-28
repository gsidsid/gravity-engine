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
function bake(mesh:AbstractMesh,bounds:Relief){
  const size=768
  const buffer=projectParts(mesh.getVerticesData('position')!,mesh.getIndices()!,bounds,size)
  const texture=RawTexture.CreateRGBATexture(buffer,size,size,mesh.getScene(),false,false,Texture.BILINEAR_SAMPLINGMODE)
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE
  texture.name=mesh.name+' • detail contact'
  return texture
}
export function transfer(mesh:AbstractMesh,bounds:Relief){
  // The deferred port never samples this 768² map. Keep the immutable
  // mesh and survey available if a forward material ever takes its place.
  // Unknown materials still get their texture before the first draw.
  const metal=mesh.material?.pluginManager?.getPlugin('PortMetal')
  const deferred=metal && 'usesPartRelief' in metal && metal.usesPartRelief===false
  let texture=deferred?undefined:bake(mesh,bounds)
  reliefs.set(mesh,{bounds,get texture(){return texture??=bake(mesh,bounds)}})
  mesh.onDisposeObservable.addOnce(()=>{texture?.dispose();reliefs.delete(mesh)})
}
export const transferShader=String.raw`
#ifdef SURVEYED_PARTS
  uniform highp sampler2D portHeights;
  float crest(vec2 coord){
    vec2 z=texture2D(portHeights,coord).rg;
    return mix(partSpan.z,partSpan.w,dot(z,vec2(.99610895,.00389105)));
  }
  vec3 relief(vec3 p,float px) {
    vec2 uv=p.xy/partSpan.xy+vec2(.5,0.);
    float hollow=0., polished=0.;
    // Compare at both the width of a bead and a little beyond the width
    // of a mounting rail. Neighbouring parts shade each other. Exposed
    // lips lose enamel first. A return visible from an acute angle must
    // not be mistaken for an exposed front panel.
    float inFront=1.-smoothstep(.015,.22,crest(uv)-p.z);
    for(int i=0;i<4;i++){
      vec2 n=i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(-1.,0.):vec2(0.,-1.);
      vec2 stepM=n/partSpan.xy;
      float edge=crest(uv+.013*stepM)-p.z;
      float join=crest(uv+.048*stepM)-p.z;
      float pocket=crest(uv+.139*stepM)-p.z;
      hollow+=smoothstep(.005,.025,edge)+.66*smoothstep(.031,.094,join)+.42*smoothstep(.057,.16,pocket);
      polished+=smoothstep(.006,.033,-edge);
    }
    vec2 runoff=vec2(.0012,.12)/partSpan.xy;
    float drip=smoothstep(.024,.114,crest(uv+runoff)-p.z);
    float weight=1.-smoothstep(.006,.027,px);
    return vec3(min(.784,(.054+inFront*.211)*hollow),min(1.,polished)*inFront,drip*inFront)*weight;
  }
#endif
`
