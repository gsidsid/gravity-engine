import { occupied } from '../citykit/stackskin/rooms'
import {outline} from './roofline/outlines'
import type { PortTheme } from '../berths/reserve'
import { tile,type Works } from '../port/kit'
import { metal } from '../port/metalwork'
import { clippedTier as tier } from '../citykit/finishing'

/** Long-range sections of the skyline, in a 60 x 50 m reference bay.
 * A roof, side and glazing share their eaves. No decal quads laid over
 * solid prisms. The last two numbers are the two insets at the crown. */
const paints={
  alpine:{skin:[0x9daba9,0x718986,0xc3c4b6],shade:0x435458,rim:0x315753},
  ice:{skin:[0x98a2aa,0xd4d8d6,0x829397],shade:0x364455,rim:0xcf6435},
  badlands:{skin:[0xad7355,0xd2ad7f,0x745d52],shade:0x473935,rim:0x913b26},
}

export function skyline(g:Works,family:number,variant:number,theme:PortTheme){
  const p=paints[theme], tall=family===5||family===6
  const skin=metal.enamel(p.skin[variant]),shadow=metal.carbon(p.shade),trim=metal.satin(p.rim)
  const bar=variant===1?tile.ribbon:tile.offices
  const h=tall?142:32
  if(tall){
    const single = family === 5
    const room = occupied(g, theme, 0, variant, 'office')
    const h0 = single ? [64, 96, 144][variant] : [100, 164, 228][variant]
    const podium = ((variant === 2 ? 11.06 : 7.45) / h0) * h
    tier(g, [0, 0, 30, 25, 0, podium], shadow, skin, tile.glazing)
    if (single) {
      const count = variant + 2
      const roof = h * (1 - ((theme === 'ice' ? 10.7 : 7.8) + variant * 1.15) / h0)
      const s = variant === 1 ? -1 : 1
      for (let i = 0; i < count; i++) {
        const t = (i / (count - 1)) ** (theme === 'ice' ? 0.76 : theme === 'badlands' ? 1.68 : 1.21)
        const a = 25.69 * (1 - t * (0.157 + 0.037 * variant))
        const r = 21.03 * (1 - t * (theme === 'badlands' ? 0.176 : 0.114))
        const base = podium + (roof - podium) * i / count
        const cap = podium + (roof - podium) * (i + 1) / count
        tier(room, [0, 0, a, r, base, cap], skin, skin, bar, tile.offices)
        if (i === count - 1)
          tier(g, [0, -0.115 * r, a * 0.81, r * 0.501, roof, h], shadow, skin, tile.vent)
      }
      tier(g, [25.1 * s, -10.64, 3.74, 11.03, podium, roof + 2.13 * h / h0], trim, skin, 0)
    } else {
      const gap = variant === 2 ? 6.42 : 4.95
      const a = (26.51 - gap) / 2
      const roof = h * (1 - (8.7 + variant * 1.62) / h0)
      const divide = podium + (roof - podium) * 0.52
      for (const side of [-1, 1]) {
        const x = side * (gap + a)
        tier(room, [x, 0, a, 18.38, podium, divide], skin, trim, tile.offices, bar)
        tier(room, [x, 0, a - 0.71, 16.76, divide, roof], shadow, skin, tile.windows, tile.offices)
        tier(g, [x, -1.81, a * 0.82, 7.91, roof, h], trim, shadow, tile.vent)
        tier(g, [side * 26.12, 0, 2.27, 10.72, podium, roof + 2.73 * h / h0], trim, shadow, 0)
      }
      const lower = h * (theme === 'badlands' ? 0.73 : 0.81)
      const y = podium + 0.41 * (lower - podium)
      tier(g, [0, 1.45, gap + 0.38, 4.79, y - 0.715 * h / h0, y + 5.4 * h / h0],
        shadow, trim, tile.ribbon)
      if (variant) tier(g, [0, -1.94, gap + 1.09, 4.79, lower - 19.815 * h / h0,
        lower - 13.7 * h / h0], shadow, trim, tile.ribbon)
    }
    return
  }
  outline(g,theme,family,variant)
}
