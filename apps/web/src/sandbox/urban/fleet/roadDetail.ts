import { flightDetail, type DetailTier } from '../../renderer/motionDetail'
import { reach } from '../../view/detail'
import { regionalLights, roadLights } from './roadLights'

// Preserve the body at contact and shadow ranges. Beyond that fence the
// measured bumper span, lens and speed together choose the silhouette.
// Zooming in restores the parked, approach and street drawings as well.
export function roadDetail(scene:object) {
  const { tier, preparing } = flightDetail(scene)
  const unit = reach(1,1)
  const scale = (level:DetailTier) => level === 0 ? 1 :
    Math.min(1,Math.max(level===1 ? .83 : .67,unit/(level===1 ? 1024 : 1270)))
  return {
    shown:scale(tier),
    warm:scale(preparing),
    far: (unit/(tier===2 ? 14 : tier===1 ? 11 : 8))**2,
  }
}

export function useSilhouette(distance2:number, id:number, far:number, regional=false) {
  if (distance2 <= 227**2) return false
  const lamp = (regional ? regionalLights : roadLights)[id]
  return distance2 > far * (lamp.front-lamp.back)**2
}
