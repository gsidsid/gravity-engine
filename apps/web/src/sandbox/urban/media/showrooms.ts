import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { PortTheme } from '../../berths/reserve'
import type { Addressed } from '../../citykit/showrooms/survey'
import { insulate, curtainVertex, curtainFragment } from '../../citykit/fitout/rigCurtain'
import { Batch, optics } from './optics'

export function galleryWindows(root:TransformNode,sites:readonly Addressed[],theme:PortTheme='alpine'){
  if(!sites.length)return
  const glass=optics(root.getScene(),'City • exhibition glazing',curtainVertex,curtainFragment)
  glass.alphaMode=Constants.ALPHA_COMBINE
  const batch=new Batch()
  for(const site of sites)insulate(batch,site,theme)
  batch.mount(root,glass,'City • showroom curtain walls')
  return glass
}
