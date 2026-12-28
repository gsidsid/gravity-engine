// Genuine Babylon probe matrices on a small contact-only fixture.
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { faces } from '../../src/sandbox/illumination/bounds.ts'
import { rowRange } from '../../src/sandbox/illumination/contactRows.ts'

const span=256, stride=span*6
const distance=(a,b)=>Math.max(0,a,-b)

// Two reusable X wedges per slack. Keep original triangles and their
// order. If the anchor has travelled outside the certificate use rows.
function wedge(face,slack,east,south,indices){
  const chosen=[]
  for(let j=0;j<span;j++)for(let i=0;i<span;i++){
    const forward=face===0?east[i+1]:-east[i]
    if(forward+slack<distance(south[j],south[j+1]))continue
    const k=(j*span+i)*6
    for(let n=0;n<6;n++)chosen.push(indices[k+n])
  }
  return Uint32Array.from(chosen)
}
export function addFaces(input,shots,{bytes,high,ledger,center,fall}){
  const {east,south,indices,position}=high
  if(east[128]||south[128]||indices.length!==span*stride)throw Error('Unexpected contact centre or topology')
  let low=Infinity,highY=-Infinity
  for(let i=1;i<position.length;i+=3){
    low=Math.min(low,position[i]-center)
    highY=Math.max(highY,position[i]-center)
  }
  const middle=(low+highY)/2,radius=Math.hypot(128,128,(highY-low)/2)+.5
  const bounds={low:Math.min(low,ledger.low-center)-fall(Math.hypot(128,128))*1.00001-1,
    high:Math.max(highY,ledger.high-center)+1}
  const wedges=input.contact.wedges={}
  for(const k of [12,28])for(const face of [0,1]){
    const subset=wedge(face,k,east,south,indices)
    wedges[k+'_'+face]={indices:bytes(subset),count:subset.length}
  }
  const engine=new NullEngine(),scene=new Scene(engine)
  scene.useRightHandedSystem=true
  const camera=scene.activeCamera=new FreeCamera('Probe near plane',Vector3.Zero(),scene)
  const probe=new ReflectionProbe('Forward observation',input.width,scene,true,false,false)
  camera.maxZ=52000
  const model=Matrix.Translation(0,-center,0)
  shots.length=0
  try{
    for(const [name,eye,share,near] of [
      ['parked',[0,3,0],1,.035],['approach',[4,9,-8],1,.12],
      ['turn',[-16,18,12],1,.12],['follow',[32,43,-22],.85,.12],
      ['rise',[0,105,37],.42,.12],['retreat',[-76,170,96],0,.18],
      ['seam',[108,28,110],.5,.12],['offset',[-119,14,-89],1,.035],
    ]){
      const [x,y,z]=eye,mask=faces(-x,middle-y,-z,radius)
      camera.minZ=near
      probe.position.copyFromFloats(x,y,z)
      for(let face=0;face<6;face++){
        probe.cubeTexture.onBeforeRenderObservable.notifyObservers(face)
        const view=scene.getTransformMatrix()
        const line=rowRange(face,x,y,z,east,south)
        const variants={rows:line,bounded:rowRange(face,x,y,z,east,south,bounds)}
        for(const k of [12,28]){
          const key=k+'_'+face,needed=Math.abs(z)+(face===0?-x:x)+1
          variants['wedge'+k]=face<2&&needed<=k&&wedges[key].count<line.count
            ?{key,start:0,count:wedges[key].count}:line
        }
        shots.push({label:name+' '+['+X','-X','-Y','+Y','-Z','+Z'][face],face,active:!!(mask&(1<<face)),
          light:0,fov:Math.PI/2,cameraPosition:eye,contactShare:share,near,world:Array.from(model.m),
          worldViewProjection:Array.from(model.multiply(view).m),eased:[0,0,0,0],
          detailGrain:1/input.width,glimpse:[.33,.31,.28,.25],variants})
      }
    }
  }finally{probe.dispose();scene.dispose();engine.dispose()}
}
