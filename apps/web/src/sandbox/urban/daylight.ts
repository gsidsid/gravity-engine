import { printing } from '../citykit/companies/afterglow'
import { bindSpill } from './media/spill'
import {album,size,pages} from './daylight/roofs'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { pipelineOf } from '../light/pipeline'
import type { Capital } from './chart'
import { Field } from '../../gpu/fields'
import type { Profile, Catchment } from './daylight/plan'
import { lightWells } from './daylight/projection'
import { lightWellKernel, steps, width } from './daylight/wells'

const layers=['canopyNear','canopyMid','canopyFar']

export type Daylight=NonNullable<ReturnType<typeof daylight>>

/** A bounded, camera-following survey, independent of how many wards the
 * planet contains. Pages are published only after the last building has
 * been plotted, so a camera move can't drag a shadow along the pavement. */
export function daylight(root:TransformNode,city:Capital,profiles:Profile[],templates:Uint16Array,archived?:Uint8Array,catchment?:Catchment){
  const scene=root.getScene()
  const pipeline=pipelineOf(scene)
  if(!pipeline||!city.wards.length)return
  const paper=archived??album()
  let roofs:RawTexture|undefined
  const image=new Field(scene,pipeline.fields,lightWellKernel,width)
  const { fields, update }=lightWells(image,city,profiles,templates,catchment)
  const texture=image.texture
  const engine=scene.getEngine()
  return {
    paper,
    publish(){
      roofs=RawTexture.CreateRGBATexture(paper,size,size*pages,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
      roofs.name='City • Roofs and elevations'
      roofs.wrapU=roofs.wrapV=Texture.CLAMP_ADDRESSMODE
    },
    update,
    bind(ubo:UniformBuffer){
      bindSpill(city,ubo)
      // Each commissioned terminal is across its runway (±90 degrees).
      const g=city.gate
      if(g)ubo.updateFloat4('terminalOrigin',g[0],g[2],g[1],g[5])
      else ubo.updateFloat4('terminalOrigin',0,0,0,0)
      ubo.setTexture('citySurvey',texture)
      // A hidden draw can warm the city pipeline while the survey is
      // still being painted. Every declared WebGPU binding must exist.
      if(roofs)ubo.setTexture('cityRoofs',roofs)
      else ubo.bindTexture('cityRoofs',engine.emptyTexture)
      ubo.setTexture('cityPosters',printing.get(city)??texture)
      for(let i=0;i<steps.length;i++){
        const f=fields[i]
        if(f)ubo.updateFloat4(layers[i],f.x,f.z,1/(width*f.unit),f.unit)
        else ubo.updateFloat4(layers[i],0,0,0,0)
      }
    },
    dispose(){image.dispose();roofs?.dispose()}
  }
}
