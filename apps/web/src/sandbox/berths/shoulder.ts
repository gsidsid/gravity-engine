import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'

// A single interpolant measures coverage, physical shoulder width and
// residue. No channel is borrowed from the paint atlas or the normal map.
export class Shoulder extends MaterialPluginBase {
  constructor(mat:StandardMaterial){
    super(mat,'ApronShoulder',128,{},true,true)
  }
  override getClassName(){
    return 'ApronShoulder'
  }
  override getAttributes(attributes:string[]){
    attributes.push('vergeProfile')
  }
  override getCustomCode(stage:string): Record<string,string> {
    return stage==='vertex'?{
      CUSTOM_VERTEX_DEFINITIONS:'attribute vec3 vergeProfile;varying vec3 apronEdge;',
      CUSTOM_VERTEX_MAIN_END:'apronEdge=vergeProfile;',
    }:{
      CUSTOM_FRAGMENT_DEFINITIONS:'varying vec3 apronEdge;',
    }
  }
}
