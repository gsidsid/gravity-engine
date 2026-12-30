import type { Works } from '../port/kit'
import type { PortTheme } from '../berths/reserve'
import type { V } from '../vessel/geometry'
import type { CityAsset, CityDetail } from './asset.ts'
import type { CityTransform } from './manifest.ts'
import { postalDrop } from './merchants/drop.ts'
import { vergeRegister } from './streetside/verge.ts'
import { serviceRegister } from './streetside/register.ts'
import { civic } from './civic/index.ts'
import { foundry } from './foundry.ts'
import { infrastructure } from './infrastructure/index.ts'
import { placementManifest } from './manifest.ts'
import { market } from './market/index.ts'
import { mobility } from './mobility/index.ts'
import { rail } from './rail/index.ts'
import { workshop } from './workshop/index.ts'

export { worldSocket, type CityExample, type CityTransform } from './manifest.ts'
export type { CityAsset, CityCategory, CityDetail, CityPlacement, CitySocket } from './asset.ts'

/** Local metres, Y up, Z toward the customer. Origin is the footprint centre on the deck. */
export const cityKit: CityAsset[] = [...market, ...civic, ...infrastructure, ...mobility, ...rail, ...workshop, ...foundry, ...serviceRegister, ...vergeRegister, postalDrop]

export const cityKitManifest = placementManifest(cityKit)
/**
 * Append one entry from a manifest example to a Works in district space.
 * Only the new ranges move. Keep light records, openings and fitting
 * centres with the mesh. Do not mutate the local points stored by builders.
 */
export function drawCityPlacement(
  w: Works,
  { id, at: [x,y,z], yaw }: CityTransform & { id: string },
  theme: PortTheme,
  detail: CityDetail,
) {
  const asset = cityKit.find(item => item.id === id)
  if (!asset) throw new RangeError('Unknown CityKit asset ' + id)
  const { g, lamps, faces } = w
  const start = g.pos.length, ring = g.rounds.length, lamp = lamps.length, face = faces.length
  asset.draw(w, theme, detail)
  if (!x && !y && !z && !yaw) return

  const c = Math.cos(yaw), s = Math.sin(yaw)
  const point = ([u,v,r]: V): V => [x+c*u+s*r,y+v,z+c*r-s*u]
  const vector = ([u,v,r]: V): V => [c*u+s*r,v,c*r-s*u]
  const { pos, norm } = g
  for (let i=start; i<pos.length; i+=3) {
    const u=pos[i], r=pos[i+2], nx=norm[i], nz=norm[i+2]
    pos[i]=x+c*u+s*r
    pos[i+1]+=y
    pos[i+2]=z+c*r-s*u
    norm[i]=c*nx+s*nz
    norm[i+2]=c*nz-s*nx
  }
  for (let i=ring; i<g.rounds.length; i++) g.rounds[i].at=point(g.rounds[i].at)
  for (let i=lamp; i<lamps.length; i++) lamps[i].at=point(lamps[i].at)
  for (let i=face; i<faces.length; i++) {
    const f = faces[i]
    f.p = f.p.map(point)
    f.normal = vector(f.normal)
  }
}
