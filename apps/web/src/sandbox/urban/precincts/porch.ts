import { type V, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { type Drawing, sides, seal, zinc } from './drawing'
import { styleOf, sealOf } from './marquees'
import { panel } from './vestibules'
import { inscription } from '../estates/front'

const wood = metal.grit(0xb67c4c)
const honey = metal.optic(0xc29f68)
const lichen = metal.grit(0x789055)
const sage = metal.grit(0x798878)
const earth = metal.grit(0x414139)
const olive = metal.grit(0x385540)
const inlay = metal.turned(0xbc9359)

function bed(d: Drawing, x: number, z: number, hand: number) {
  const { box, t, p, ice, dry, fine } = d
  const shade = dry ? sage : olive,
    leaf = ice ? sage : dry ? lichen : d.leaf
  const w = 2.293
  box(p.dark, x, 0.172, z, w - 0.204, 0.344, 1.181)
  box(ice ? p.shell : dry ? d.edge : d.shell, x, 0.447, z, w, 0.454, 1.448, fine ? 0.102 : 0)
  box(d.accent, x, 0.653, z, w + 0.04, 0.165, 1.492)
  box(earth, x, 0.744, z, w - 0.182, 0.057, 1.328)
  if (!fine) return
  box(honey, x, 0.204, z + 0.631, w - 0.382, 0.036, 0.124)
  for (let j = 0; j < 5; j++) {
    const root: V = [x + 0.371 * (j - 2), 0.734, z + 0.23 * Math.sin(j * 3.94 + hand)]
    const h = (ice ? 0.73 : dry ? 0.996 : 1.337) * (0.896 + 0.185 * Math.sin(2.79 * j + hand))
    const count = ice ? 6 : 8
    for (let k = 0; k < count; k++) {
      const a = k * 2.3999 + hand * 1.85 + j * 0.421
      const s = Math.sin(a),
        c = Math.cos(a)
      const y = h * (1 - 0.054 * k)
      const reach = 0.163 + k * 0.059
      const wide = dry ? 0.109 : 0.154
      const at = (r: number, b: number, v: number): V => [
        root[0] + c * r * reach - s * b * wide,
        root[1] + y * v,
        root[2] + s * r * reach + c * b * wide,
      ]
      const tip = at(1, 0, 1),
        ridge = at(0.552, 0, 0.578)
      for (const side of sides) {
        const joint = at(0.341, side, 0.691)
        const n: V = [c, 0.325, s]
        const colour = side === hand ? shade : k % 3 ? leaf : lichen
        t.face([root, joint, ridge], colour, n)
        t.face([ridge, joint, tip], colour, n)
      }
    }
  }
}

function bench(d: Drawing, x: number, z: number) {
  const { box, p, t, ice, fine } = d
  const rail = ice ? d.rib : wood
  const w = 3.33
  box(p.frame, x, 0.343, z, w, 0.227, 0.713)
  for (const s of sides) box(d.deck, x + s * 1.178, 0.185, z, 0.344, 0.37, 0.601)
  if (!fine) return
  for (let k = 0; k < 5; k++) box(rail, x, 0.472, z + (k - 2) * 0.144, w + 0.028, 0.083, 0.124)
  for (let k = 0; k < 3; k++)
    box(rail, x, 0.696 + k * 0.156, z - 0.353 - k * 0.033, w - 0.102, 0.137, 0.099)
  for (const s of sides) {
    const b = x + s * 1.41
    t.beam(p.frame, [b, 0.332, z - 0.264], [b, 1.089, z - 0.438], 0.112, 0.112)
    box(zinc, b, 0.611, z + 0.192, 0.083, 0.384, 0.102)
    box(p.rib, b, 0.78, z - 0.048, 0.099, 0.089, 0.681)
  }
}

function directory(d: Drawing, x: number, z: number, left: string, right: string) {
  const { box, p, t, g } = d
  // Names and directions correspond to the two actual wings, viewed
  // from the street. Keep the lift plate and call button within reach.
  box(p.dark, x, 0.142, z, 1.387, 0.284, 0.673)
  box(d.accent, x, 1.348, z, 1.208, 2.36, 0.383, 0.061)
  box(inlay, x, 2.546, z, 1.237, 0.157, 0.467)
  box(seal, x, 1.617, z + 0.196, 1.07, 1.711, 0.093)
  const f = z + 0.251

  sealOf(d, x - 0.322, 2.294, f, 0.127, honey, inlay)
  inscription(g, 'INFO', [x + 0.124, 2.305, f], 0.512, 0.164, honey)
  const lines = [left, 'ENTRY', right]
  for (let i = 0; i < lines.length; i++) {
    const y = 1.942 - i * 0.278
    t.face(panel(x, y + 0.127, f, 0.911, 0.009), d.rib, Z)
    inscription(g, lines[i], [x + 0.084, y, f], 0.731, 0.119, i === 1 ? honey : d.shell)
    const arrow = (u: number, v: number): V =>
      i === 1 ? [x - 0.386 + u, y + v, f] : [x - 0.386 + v * (i - 1), y + u, f]
    t.face([arrow(0, 0.054), arrow(-0.048, -0.034), arrow(0.048, -0.034)], i === 1 ? honey : d.edge, Z)
  }
  legend(t, label.lift, [x, 1.093, f], 0.756, 0.189, 0.18)
  t.pipe(inlay, [x, 0.874, z + 0.226], [x, 0.874, z + 0.292], 0.055, 7)
  box(honey, x, 2.455, z + 0.247, 0.62, 0.028, 0.086)
}

export function street(d: Drawing, z: number, left: string, right: string) {
  const { t, box, p, fine } = d
  const style = styleOf(d)
  const station = style === 'transit' || style === 'civic'
  for (const s of sides) {
    // Seating faces out over the pavement from behind the edge of the bed.
    const v = z + (station ? 3.51 : 3.77)
    bed(d, s * (station ? 9.93 : 8.87), v, s)
    if (!fine) continue
    const x = s * (station ? 12.86 : 11.85)
    bench(d, x, v - 0.053)
    if (s < 0) directory(d, x - 2.717, v + 0.242, left, right)
    else {
      const q = x + 2.274
      box(p.frame, q, 0.471, v, 0.702, 0.942, 0.634)
      box(d.shell, q, 0.823, v + 0.036, 0.786, 0.311, 0.703)
      t.face(panel(q, 0.853, v + 0.394, 0.553, 0.141), seal, Z)
      box(d.accent, q, 1.016, v, 0.819, 0.109, 0.812)
    }
  }
}
