import { fall } from '../land/curve'
import type { Addressed } from '../citykit/showrooms/survey'
import { galleryWindows } from './media/showrooms'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { PortTheme } from '../berths/reserve'
import { projectors } from '../citykit/projectors/survey'
import { cabinet } from '../citykit/products/housing'
import { commissions, posters } from '../citykit/products/survey'
import { pipelineOf } from '../light/pipeline'
import { Works } from '../port/kit'
import { worksMesh } from '../port/upload'
import type { UrbanLot } from '../simulation/sites'
import type { Slices } from '../view/slices'
import type { Capital } from './chart'
import { Batch, optics } from './media/optics'
import {
  monuments,
  monumentVertex,
  monumentFragment,
  monumentLineVertex,
  monumentLineFragment,
} from './media/monuments'
import { emit } from './media/spill'
import { art, printPosters } from './media/press'
import { afterglow, printing } from '../citykit/companies/afterglow'
import { project, projectorFragment, projectorVertex, surfaceFragment, surfaceVertex } from './media/projectors'
import { campaignRow, display, screenFragment, screenVertex } from './media/screens'

type Eye = { x: number; y: number; z: number }
type Media = { update(time: number, eye: Eye, sunHeight: number): void; dispose(): void }

const unit = (value: number) => Math.max(0, Math.min(1, value))

/** Address the walls and optical heads in the same survey frame as their
 * hosts. Only a cabinet has solid material. Its airspace is never occupied
 * by a second structure or a collision box for the projected light. */
export function* cityMedia(
  scene: Scene,
  parent: TransformNode,
  towers: UrbanLot[],
  theme: PortTheme,
  city?: Capital,
  metal?: StandardMaterial,
  showrooms:readonly Addressed[]=[],
): Slices<Media> {
  const sites=yield* commissions(towers,theme,city)
  const plazas=city?projectors(city,theme):[]
  if(!sites.length&&!plazas.length&&!showrooms.length&&!city)return { update() {}, dispose() {} }

  const root=new TransformNode('City • industrial concessions',scene)
  root.parent=parent
  root.setEnabled(false)
  const windows=galleryWindows(root,showrooms,theme)
  const lights=new Batch()
  const surfaces=new Batch()
  const edges=new Batch()
  for(const site of sites){
    const {lot,scale}=site
    const slots=posters[lot[8]]
    if(slots && metal){
      const works=new Works()
      for(const [i,slot] of slots.entries())cabinet(works,theme,lot,slot,art[campaignRow(site,i)])
      const frame=yield* worksMesh(works,metal,root,'City • service wall '+lot[8])
      frame.isPickable=false
      frame.metadata={city:true,skipRadiance:true}
    }
    display(lights,site,!!metal)
    if(scale)project(surfaces,edges,site,theme)
    yield
  }

  const print=yield* printPosters(theme)
  const atlas=RawTexture.CreateRGBATexture(print.data,print.width,print.height,scene,true,false)
  atlas.name='City • campaigns on glass'
  if(city)printing.set(city,atlas)
  const airLight=afterglow(root,lights,plazas,print,theme)
  atlas.wrapU=atlas.wrapV=Texture.CLAMP_ADDRESSMODE
  atlas.anisotropicFilteringLevel=4
  const glass=optics(scene,'City • luminous glass',screenVertex,screenFragment,['posters'])
  glass.setTexture('posters',atlas)
  lights.mount(root,glass,'City • commercial façades')
  const wire=edges.p.length?optics(scene,'City • projection lines',projectorVertex,projectorFragment):undefined
  const body=surfaces.p.length?optics(scene,'City • projected surfaces',surfaceVertex,surfaceFragment):undefined
  if(wire)edges.mount(root,wire,'City • optical shafts and contours',161)
  if(body)surfaces.mount(root,body,'City • rotating sectional products',146)
  const gallery=yield* monuments(plazas,theme)
  const silk=plazas.length?optics(scene,'City • light membranes',monumentVertex,monumentFragment):undefined
  const tracery=plazas.length?optics(scene,'City • projection filaments',monumentLineVertex,monumentLineFragment):undefined
  if(silk)gallery.body.mount(root,silk,'City • suspended commissions',215)
  if(tracery)gallery.lines.mount(root,tracery,'City • luminous contours',241)
  const release=city&&plazas.length?emit(city,plazas):undefined
  root.setEnabled(true)
  const air=new Vector4()
  const pipeline=pipelineOf(scene)
  const engine=scene.getEngine()
  return {
    update(time,eye,sunHeight){
      const night=unit((.19-sunHeight)/.27)
      airLight?.update(eye,night,time,fall(1))
      const haze=pipeline?.frame.haze
      let extinction=scene.fogMode?scene.fogDensity:0
      if(haze&&haze[0]){
        const km=Math.max(.05,haze[2])
        extinction=.001*(.072+.09*haze[1]+(3.9-2.55*unit((km-4)/16))/km)
      }
      air.set(time,night,extinction,.83+night*.56+.11*(pipeline?.frame.kindled??1))
      glass.setVector3('eye',eye).setVector4('air',air)
      windows?.setVector3('eye',eye).setVector4('air',air)
      body?.setVector3('eye',eye).setVector4('air',air)
      silk?.setVector3('eye',eye).setVector4('air',air)
      if(wire||tracery){
        const fov=scene.activeCamera?.fov??.9
        const pixel=(2*Math.tan(.5*fov))/Math.max(1,engine.getRenderHeight())
        wire?.setFloat('pixel',pixel).setVector3('eye',eye).setVector4('air',air)
        tracery?.setFloat('pixel',pixel).setVector3('eye',eye).setVector4('air',air)
      }
    },
    dispose(){
      release?.()
      airLight?.dispose()
      if(city&&printing.get(city)===atlas)printing.delete(city)
      root.dispose(false,false)
      tracery?.dispose()
      silk?.dispose()
      wire?.dispose()
      body?.dispose()
      windows?.dispose()
      glass.dispose()
      atlas.dispose()
    },
  }
}
