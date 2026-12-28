import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { bayFrame, liftX, slab, spur, trunk, alloy, glow } from './bayframe'
import { hands, boot, steel, tie, ochre, rim } from './section'
import { shaftHouse } from './bayhouse'
import { bayRoad } from './bayroad'
import { passenger } from './baymetro'
import { bayMouth } from './baymouth'
import { headworks } from './headworks'

/** Lane order follows increasing local Z. Progress measures travel
 * downward from the interurban deck to the municipal street. */
export function bayPose(mode: number, lane: number, height: number, progress: number) {
  const z = (mode === 3 ? spur : trunk)[lane]
  const y = -height * Math.max(0, Math.min(1, progress))
  return { x: liftX, y, z, direction: Math.sign(z) }
}

/** One reusable moving platform. An 8 m vehicle clears both yokes.
 * The 280 mm steel tray descends into the sump below the lower sill. */
export function bayPlaten(g: Works, theme: PortTheme, lod: number, mode: number) {
  const { t, p, block, post, mid, fine, trim } = bayFrame(g, theme, lod, mode, 0)
  t.box(tie, [0, -slab / 2, 0], [9.532, slab, 4.724])
  for (const s of hands) {
    const z = s * 2.217
    block(trim, 0, .177, z, 9.329, .412, .377, .067)
    for (const a of hands) {
      const x = a * 4.083
      post(p.frame, x, z, .126, 4.881, .546, .382, .077)
      block(steel, x, 1.331, s * 2.396, .749, 2.648, .183, .061)
      if (!mid) continue
      block(boot, x, 3.114, s * 2.015, .396, 2.497, .132)
      block(glow, x, 3.146, s * 1.953, .136, 1.861, .052)
      if (fine) for (const v of [.447, 2.268])
        t.pipe(rim, [x, v, s * 2.452], [x, v, s * 2.492], .201, 10)
    }
    block(p.rib, s * 4.083, 4.827, 0, .591, .464, 4.683, .076)
    if (!mid) continue
    block(steel, 0, 4.743, z, 8.97, .374, .314, .069)
    block(boot, s * 4.681, .001, 0, .131, .027, 3.947)
    for (const a of hands) {
      block(ochre, s * 4.361, .002, a * 1.325, .213, .021, .973)
      if (fine) t.beam(alloy, [s * 4.083, 3.785, a * 2.198],
        [s * 4.083, 4.793, a * 1.19], .185, .188)
    }
  }
  if (fine) for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) {
    block(alloy, x, .005, 0, .217, .028, 1.052)
    for (const s of hands)
      block(steel, x, .008, s * 1.741, .297, .024, .411)
  }
}

/** Fixed concrete, guides and access rooms. Place one bayPlaten for
 * each lane using bayPose. The +21 m trim plane meets the open line. */
export function bay(g: Works, theme: PortTheme, lod: number, mode: number, height: number, through = false) {
  if(mode===1&&through)return headworks(g,theme,lod,height,true)
  const d = bayFrame(g, theme, lod, mode, height)
  bayRoad(d)
  bayMouth(d, through)
  shaftHouse(d)
  if (mode === 2) passenger(d)
}
