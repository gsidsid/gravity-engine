import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type Coating, X, Y, Z } from '../../../vessel/geometry'
import { pad, screw, slab, weld } from '../../fabric/armour'
import { amber, basalt, brass, nickel, porcelain, shade, trace } from './plant'

type Interruptor = 'oil' | 'vacuum' | 'rectifier'

// Common bus height for a row of unlike machines. The oil bank rejects
// heat through its finned sides. The vacuum bottle sits clear of the
// spill tray. The sealed rectifier has a field-replaceable drawer bank.
export function breaker(d: Yard, x: number, y: number, z: number, shell: Coating,
  kind: Interruptor = 'oil') {
  const { box, t, mid, fine } = d
  const cap = d.ice ? d.alum : d.dry ? basalt : nickel
  pad(d, x, z, 19.1, 26.3, y - .42, y + 1.814, 1.72, shade, .27)
  if (kind === 'vacuum') {
    pad(d, x, z, 16.643, 21.33, y + 1.57, y + 6.971, 2.056, shell, .376)
    for (const s of sides) {
      const u = x + s*4.63
      t.pipe(d.ice ? trace : porcelain, [u, y+6.066, z], [u, y+16.927, z], 3.467, fine ? 20 : mid ? 12 : 8)
      if (!mid) continue
      for (const k of [7.842, 14.394])
        t.pipe(weld, [u, y+k, z], [u, y+k+1.166, z], 4.096, fine ? 16 : 10)
      box(d.spine, x, y+10.914, z + 6.69*s, 14.706, 10.946, 2.616, .47)
      box(zinc, x, y+12.751, z + 8.047*s, 10.694, 1.159, .617)
      if (fine) for (const k of sides)
        t.pipe(brass, [x + 6.324*k, y+6.663, z + s*5.189],
          [x + 6.324*k, y+16.153, z + s*5.189], .536, 8)
    }
  } else {
    pad(d, x, z, 14.292, 22.78, y+1.442, y+16.246, 1.93, shell, .43)
    if (mid) for (const s of sides) {
      const u = x + 7.615*s
      box(ink, x + 7.25*s, y+8.725, z, 2.321, 12.543, 18.73, .37)
      if (kind === 'rectifier') {
        for (let j = 0; j < 4; j++) {
          const a = y+4.356+j*2.951
          box(j === 2 ? d.spine : cap, u + s*.661, a, z, 2.997, 2.46, 17.243, fine ? .259 : 0)
          if (!fine) continue
          box(j === 2 ? d.dim : shade, u + s*2.146, a, z+4.76, .418, 1.136, 5.342)
          box(ink, u + s*2.184, a, z-3.323, .468, .781, 7.283)
        }
      } else {
        // Common top and bottom collectors make the plate pack a single
        // circuit. Copper has a sacrificial dust guard, Frost a heater rail.
        for (const h of [3.949, 13.676])
          box(weld, u + s*.59, y+h, z, 3.181, 1.672, 20.736, .261)
        for (let j = 0; j < 8; j++)
          box(j % 2 ? d.lip : cap, u + s*.429, y+8.747, z + 2.33*(j-3.5),
            3.317, 9.737, .755)
        if (fine) for (const k of sides) {
          box(d.dry ? shell : rib, x + s*9.563, y+8.964, z+k*6.913, .728, 11.334, 1.043)
          box(d.ice ? amber : d.spine, x + s*9.599, y+8.902+k*3.766, z, .624, .747, 18.716)
        }
      }
    }
  }
  pad(d, x, z, 17.739, kind === 'vacuum' ? 18.499 : 24.042,
    y+15.81, y+17.476, 2.623, cap, mid ? .315 : 0)
  for (const s of sides) {
    const u = x + s*4.63
    if (mid) {
      const profile: [number, number][] = [[17.19, 0], [17.19, 1.488], [18.32, 1.488]]
      for (let j=0; j<5; j++) {
        const a = 18.52 + j*1.314
        profile.push([a, 2.339], [a+.394, 2.339], [a+.877, 1.366])
      }
      profile.push([25.78, 1.366], [25.78, 0])
      t.turn(d.dry ? d.lip : porcelain, [u,y,z], profile, fine ? 16 : 9, [Y,Z,X])
      t.pipe(ink, [u,y+17.296,z], [u,y+18.254,z], 2.814, fine ? 16 : 9)
    } else {
      t.pipe(porcelain, [u,y+16.72,z], [u,y+25.683,z], 1.817, 8)
    }
    t.pipe(brass, [u, y+25.253, z], [u, y+27.449, z], 1.957, fine ? 16 : mid ? 10 : 7)
    if (fine) {
      box(weld, u, y+27.493, z, 3.463, .748, 2.823, .192)
      t.pipe(zinc, [u,y+27.71,z], [u,y+28.284,z], .864, 6)
      if (kind !== 'vacuum') {
        box(rib, x+5.487*s, y+8.49, z+10.525, 1.564, 12.564, 2.312, .248)
        box(amber, x+5.487*s, y+12.353, z+11.664, 1.773, 1.516, .453)
      }
    }
  }
  if (!mid || kind === 'vacuum') return
  slab(d, [x,y+8.218,8.629,10.478,1.174], z+11.087, z+12.293, rib, .184, d.lip)
  box(weld, x, y+8.169, z+12.304, 7.234, 8.79, .463)
  box(ink, x, y+10.39, z+12.547, 5.679, 2.852, .334)
  box(d.dim, x-.864, y+10.39, z+12.705, 2.882, 1.491, .222)
  if (!fine) return
  box(amber, x, y+6.263, z+12.572, 5.94, 1.455, .322)
  for (const s of sides) for (const k of sides)
    screw(d,x+3.833*s,y+8.218+k*3.626,z+12.293,.236)
}
