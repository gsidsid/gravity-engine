import { windows } from '../citykit/nightfall/windows'
import { roofStudy } from './daylight/relief'
import { printing } from '../citykit/companies/afterglow'
import { bindSpill } from './media/spill'
import { contact } from './daylight/contact'
import {album,size,pages} from './daylight/roofs'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { pipelineOf } from '../light/pipeline'
import type { Eye } from '../metropolis/intercity'
import type { Capital } from './chart'
import { cells, paint, steps, tile, width, type Field, type Profile } from './daylight/plan'

const layers=['canopyNear','canopyMid','canopyFar']
type Job={index:number,field:Field,lines:Generator<void,void>}

export type Daylight=NonNullable<ReturnType<typeof daylight>>

/** A bounded, camera-following survey, independent of how many wards the
 * planet contains. Pages are published only after the last building has
 * been plotted, so a camera move can't drag a shadow along the pavement. */
export function daylight(root:TransformNode,city:Capital,profiles:Profile[],templates:Uint16Array,archived?:Uint8Array){
  const scene=root.getScene()
  const lighting=pipelineOf(scene)
  if(!lighting||!city.wards.length)return
  const shadows=contact(root,lighting.frame.sunward)
  const paper=archived??album()
  let roofs:RawTexture|undefined
  // One extra page shares the nearest height field's metric transform.
  // It is ready before the first nightfall, even if flight starts at noon.
  const near={sheet:new Uint8Array(4*cells),read:windows(paper,size,roofStudy)}
  const rows=steps.length+1
  const data=new Uint8Array(4*cells*rows)
  const page=new Uint8Array(4*cells)
  const fields:(Field|undefined)[]=[]
  let job:Job|undefined
  const texture=RawTexture.CreateRGBATexture(data,width,width*rows,scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
  texture.name='City • Light wells'
  texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE
  const engine=scene.getEngine()
  return {
    paper,
    blocks:shadows.blocks,
    publish(){
      roofs=RawTexture.CreateRGBATexture(paper,size,size*pages,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
      roofs.name='City • Roofs and elevations'
      roofs.wrapU=roofs.wrapV=Texture.CLAMP_ADDRESSMODE
    },
    update(eye:Eye){
      shadows.update(eye)
      // A jump to another port or a flight across a province may invalidate
      // work in flight. Prefer a new view to finishing a page no longer seen.
      if(job&&Math.max(Math.abs(job.field.x-eye.x),Math.abs(job.field.z-eye.z))>job.field.unit*width*.29)job=undefined
      if(!job){
        for(let index=0;index<steps.length;index++){
          const old=fields[index],unit=steps[index]
          // Hysteresis across a snap boundary, including camera vibration.
          if(old&&Math.max(Math.abs(eye.x-old.x),Math.abs(eye.z-old.z))<width*unit*.097)continue
          const field=tile(unit,eye.x,eye.z)
          job={index,field,lines:paint(city,profiles,page,field,templates,index===0?near:undefined)}
          break
        }
        if(!job)return
      }
      const until=performance.now()+2.3
      do{
        if(job.lines.next().done){
          const {index,field}=job
          fields[index]=field
          job=undefined
          // Keep the complete CPU image available for context restoration.
          data.set(page,index*4*cells)
          // Publish the height and its corresponding window records in
          // the same update. A cancelled survey cannot expose half a page.
          if(!index)data.set(near.sheet,steps.length*4*cells)
          const gpu=texture.getInternalTexture()
          if(gpu&&'updateTextureData' in engine&&typeof engine.updateTextureData==='function'){
            engine.updateTextureData(gpu,page,0,index*width,width,width)
            if(!index)engine.updateTextureData(gpu,near.sheet,0,steps.length*width,width,width)
          }else texture.update(data)
          return
        }
      }while(performance.now()<until)
    },
    bind(ubo:UniformBuffer){
      shadows.bind(ubo,texture)
      bindSpill(city,ubo)
      // Each commissioned terminal is across its runway (±90 degrees).
      const g=city.gate
      if(g)ubo.updateFloat4('terminalOrigin',g[0],g[2],g[1],g[5])
      else ubo.updateFloat4('terminalOrigin',0,0,0,0)
      ubo.setTexture('citySurvey',texture)
      if(roofs)ubo.setTexture('cityRoofs',roofs)
      ubo.setTexture('cityPosters',printing.get(city)??texture)
      for(let i=0;i<steps.length;i++){
        const f=fields[i]
        if(f)ubo.updateFloat4(layers[i],f.x,f.z,1/(width*f.unit),f.unit)
        else ubo.updateFloat4(layers[i],0,0,0,0)
      }
    },
    dispose(){job=undefined;texture.dispose();roofs?.dispose();shadows.dispose()}
  }
}
