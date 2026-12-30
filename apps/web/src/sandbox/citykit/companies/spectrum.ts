import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { campaignRows } from './aperture'
import { house } from './houses'
import { luminous } from './phosphor'

// One registered second plate for each commission. The house stays with
// the aperture as the message changes. Never rotate unrelated advertisers
// into a sponsored repair counter, a pharmacy or a tower's crown.
export const clients = [0,1,2,0,1,2,3,4,5,6,7,0] as const

/** Normalized radiance averaged over the installed ink and coloured neon.
 * A house's two real spot colours tint its catchlight in the pavement.
 * Cache per drawing. No atlas readback, player-centred or frame-sized work.
 */
function powder(row:number) {
  const h=house(clients[row])
  const accent=parseInt(h.accent.slice(1),16),white=parseInt(h.light.slice(1),16)
  const band=(s:number)=>.76*(((accent>>>s)&255)/255)**2+.24*(((white>>>s)&255)/255)**2
  return luminous(band(16),band(8),band(0),1)
}
const inks=clients.map((_,row)=>powder(row))

// Ad glass uses its own UV band and four consecutive vertices per pane.
// Identify it once in the uploaded Works drawing. Read the normal instead
// of assuming all faces are aimed along Z. The bank's two separate glass
// strips have distinct centres, including in the 90-degree side mount.
export function appendSignLights(rows:number[],mesh:Mesh) {
  if(mesh.name && !/(?:shelter|shopfront|pavilion)/i.test(mesh.name))return
  const uv=mesh.getVerticesData('uv')
  if(!uv)return
  const p=mesh.getVerticesData('position'),n=mesh.getVerticesData('normal')
  if(!p||!n)return
  for(let k=0;k+7<uv.length;k+=2){
    if(uv[k+1]>-40||uv[k+1]<-41||uv[k]>-1.06||uv[k]<-1.46)continue
    const row=Math.floor((-40-uv[k+1])*campaignRows)
    if(!inks[row]||Math.floor((-40-uv[k+5])*campaignRows)!==row)continue
    const j=3*k/2, nx=n[j],nz=n[j+2]
    const u=p[j+6]-p[j],v=p[j+8]-p[j+2]
    const width=Math.hypot(u,v),height=Math.abs(p[j+7]-p[j+1])
    const area=width*height
    if(area<.16||area>14||Math.abs(n[j+1])>.015)continue
    const [y,r,g,b]=inks[row]
    const watts=(height<.9?396:281)*area*y
    rows.push((p[j]+p[j+6])*.5+.072*nx,(p[j+1]+p[j+7])*.5,
      (p[j+2]+p[j+8])*.5+.072*nz,watts,r,g,b,
      Math.min(.95,.43*Math.min(width,height)),nx,0,nz,0)
    k+=6
  }
}
