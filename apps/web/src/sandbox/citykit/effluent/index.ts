import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector4, type Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import { fall } from '../../land/curve'
import { overlay } from '../../renderer/overlay.ts'
import { column } from '../../streetscape/emissions'
import type { Streets } from '../../urban/batches'
import { uploadShell } from '../../vessel/upload'
import type { Air } from './ports'
import { selection, climate } from './selection'
import { vertexSource, fragmentSource, rollingField } from './vapour'

// One transparent draw. Keep the gallery exchangers' own instance list,
// timing and pressure independent of the rooftops that share this ward.
export function discharges(root:TransformNode,streets:Streets,theme:PortTheme,entry?:{share:number}){
  const scene=root.getScene()
  const valves=selection(theme,streets.visible.bind(streets))
  const draft=new Vector4(),dose=new Vector4()
  let mesh:Mesh|undefined,mat:ShaderMaterial|undefined,texture:RawTexture|undefined
  let count=0
  function publish(){
    count=valves.finish()
    if(!count){
      mesh?.setEnabled(false)
      return
    }
    if(!mesh){
      texture=RawTexture.CreateRGBATexture(rollingField(),64,64,scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
      texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE
      texture.anisotropicFilteringLevel=1
      texture.name='City • condensate mixing'
      mat=overlay('City • return air',scene,{vertexSource,fragmentSource},{
        attributes:['position','duty'],
        uniforms:['world','viewProjection','projection','cameraPosition','draft','airDose','sun','mist','clock','share','outputHeight'],
        samplers:['field'],
      },Constants.ALPHA_COMBINE)
      mat.setTexture('field',texture)
      mesh=uploadShell(column(),'City • roof exhaust',root,scene,mat)
      mesh.isPickable=false
      mesh.metadata={skipRadiance:true}
      mesh.alwaysSelectAsActiveMesh=true
      mesh.doNotSyncBoundingInfo=true
      mesh.thinInstanceSetBuffer('matrix',valves.matrices,16,false)
      mesh.thinInstanceSetBuffer('duty',valves.duty,4,false)
      mesh.thinInstanceCount=count
    }else{
      mesh.thinInstanceCount=count
      mesh.thinInstanceBufferUpdated('matrix')
      mesh.thinInstanceBufferUpdated('duty')
    }
    mesh.setEnabled(true)
  }
  return {
    begin:valves.begin,offer:valves.offer,publish,
    update(time:number,sun:Vector3,wind:readonly number[],air?:Air){
      if(!mat||!count)return
      draft.copyFromFloats(wind[0]||0,wind[2]||0,theme==='ice'?1:theme==='badlands'?-1:0,fall(1))
      dose.copyFromFloats(...climate(theme,air))
      const engine=scene.getEngine()
      const height=(engine.getRenderingCanvas()?.height??engine.getRenderHeight(true))*(scene.activeCamera?.viewport.height??1)
      mat.setFloat('outputHeight',height)
        .setVector4('draft',draft)
        .setVector4('airDose',dose)
        .setVector3('sun',sun)
        .setColor3('mist',scene.fogColor)
        .setFloat('clock',time%2048)
        .setFloat('share',entry?.share??1)
    },
    dispose(){
      mesh?.dispose()
      mat?.dispose()
      texture?.dispose()
    },
  }
}
