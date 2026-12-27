import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal, press } from '../../port/metalwork'
import { X, Y, Z, type Coating } from '../../vessel/geometry'

export type Cabinet = 'totem' | 'ribbon' | 'orrery'
const carbon = metal.carbon(0x253038)
const rubber = metal.elastic(0x161820)
const dark = metal.enamel(0x10111a)
const alloy = metal.satin(0x929695)

// The steel foot sits slightly inside the concrete. Both sizes of display
// leave an air gap behind the sealed panel for the power rail and fins.
function totem(g: Works, skin: Coating, light: Coating) {
  const t = g.g
  for (const s of [-1, 1]) {
    const x = s * 1.122
    t.box(carbon, [x, 0, 0.134], [0.186, 9.851, 0.307])
    for (const y of [-4.08, 0, 4.08]) {
      t.box(alloy, [x, y, 0.035], [0.547, 0.423, 0.122])
      t.box(rubber, [x, y, 0.119], [0.403, 0.226, 0.183])
    }
    t.box(skin, [s * 1.765, 0.072, 0.377], [0.156, 8.954, 0.231])
    t.box(alloy, [s * 1.759, 0.128, 0.479], [0.103, 7.823, 0.064])
    for (const y of [-3.928, 0.161, 4.083]) {
      t.box(rubber, [s * 1.77, y, 0.396], [0.186, 0.245, 0.276])
      t.box(light, [s * 1.761, y, 0.533], [0.086, 0.117, 0.038])
    }
  }
  // Separate spun lip, bezel, and dark screen. The luminous layer starts
  // at z=.574, recessed just behind the outside edge of the rim.
  press(
    t,
    carbon,
    [0, 0, 0],
    [
      [0.198, 3.036, 9.327, 0.166],
      [0.281, 3.496, 9.945, 0.294],
      [0.479, 3.496, 9.945, 0.294, skin],
      [0.568, 3.422, 9.872, 0.244, alloy],
      [0.587, 3.269, 9.708, 0.167, skin],
      [0.553, 3.222, 9.628, 0.129, rubber],
      [0.55, 3.204, 9.61, 0.116, dark],
    ],
    3,
    true,
  )
  for (const s of [-1, 1]) {
    const y = s * 4.963
    t.box(carbon, [0, y, 0.231], [2.987, 0.247, 0.301])
    t.box(skin, [0.368, y, 0.351], [1.874, 0.214, 0.272])
    t.box(light, [0.416, y, 0.494], [1.354, 0.076, 0.049])
    for (let k = 0; k < 5; k++) t.box(alloy, [-1.259 + k * 0.133, y, 0.407], [0.068, 0.217, 0.103])
    g.lamp([0, s * 2.66, 0.781], light[0], 2.82)
  }
}

function ribbon(g: Works, skin: Coating, light: Coating) {
  const t = g.g
  for (const x of [-4.782, -1.524, 1.524, 4.782]) t.box(carbon, [x, 0, 0.036], [0.376, 1.033, 0.114])
  press(
    t,
    rubber,
    [0, 0, 0],
    [
      [0.052, 10.278, 0.918, 0.113],
      [0.101, 10.456, 1.081, 0.158, skin],
      [0.148, 10.423, 1.07, 0.145, alloy],
      [0.154, 10.142, 0.957, 0.092, rubber],
      [0.132, 10.018, 0.894, 0.057, dark],
    ],
    2,
    true,
  )
  for (const s of [-1, 1]) {
    t.box(skin, [s * 5.212, 0.011, 0.084], [0.197, 0.851, 0.143])
    t.box(carbon, [s * 5.246, -0.068, 0.144], [0.076, 0.597, 0.026])
    t.box(light, [s * 5.243, 0.116, 0.158], [0.044, 0.211, 0.016])
    t.box(alloy, [0, s * 0.507, 0.113], [8.673, 0.083, 0.089])
    g.lamp([s * 2.43, -0.29, 0.272], light[0], 2.27)
  }
}

// The observatory exhibits a projected ring system at street scale. A
// pair of gusseted cradles carries the projector, shutter and service bar.
function orrery(g: Works, skin: Coating, light: Coating) {
  const t = g.g
  for (const s of [-1, 1]) {
    const x = s * 1.261
    t.box(carbon, [x, -2.667, 0.077], [0.351, 2.044, 0.198])
    for (const y of [-3.393, -1.935]) t.box(skin, [x, y, 0.129], [0.627, 0.471, 0.325])
    t.beam(alloy, [x, -3.438, 0.111], [x, -2.384, 3.161], 0.197, 0.233)
    t.beam(carbon, [x, -2.617, 0.123], [x, -2.416, 2.217], 0.223, 0.263)
    t.box(carbon, [x, -2.298, 1.749], [0.371, 0.407, 3.306])
    t.box(skin, [s * 1.825, -2.171, 1.933], [0.331, 0.386, 2.612])
    t.box(light, [s * 1.846, -1.967, 1.977], [0.094, 0.033, 1.761])
    for (let j = 0; j < 4; j++)
      t.box(alloy, [s * 1.962, -2.19, 2.386 - j * 0.267], [0.138, 0.249, 0.129])
  }
  t.loft(
    carbon,
    [
      [-2.493, 1.347, 1.595, 0.325],
      [-2.216, 1.685, 1.93, 0.578],
      [-2.062, 1.702, 1.863, 0.614],
    ],
    [0, 0, 1.921],
    [Y, Z, X],
  )
  t.turn(
    skin,
    [0, -2.066, 1.956],
    [
      [0, 1.563],
      [0.08, 1.565],
      [0.145, 1.472],
      [0.166, 1.168],
    ],
    24,
    [Y, Z, X],
  )
  t.turn(
    light,
    [0, -2.066, 1.956],
    [
      [0.161, 1.174],
      [0.168, 1.089],
      [0.109, 1.035],
    ],
    24,
    [Y, Z, X],
  )
  t.turn(
    dark,
    [0, -2.066, 1.956],
    [
      [0.112, 1.042],
      [0.071, 0.882],
      [0.071, 0.284],
      [0.133, 0.197],
    ],
    24,
    [Y, Z, X],
  )
  t.turn(
    light,
    [0, -2.066, 1.956],
    [
      [0.128, 0.201],
      [0.174, 0.161],
      [0.174, 0],
    ],
    16,
    [Y, Z, X],
  )
  t.box(carbon, [0, -2.389, 3.508], [4.259, 0.62, 0.416], 0.086)
  t.box(skin, [0, -2.406, 3.692], [4.152, 0.492, 0.126])
  t.box(dark, [0, -2.403, 3.751], [4.048, 0.408, 0.081])
  g.lamp([0, -1.857, 1.956], light[0], 3.03)
  g.lamp([0, -2.482, 3.848], light[0], 2.11)
}

export function mount(g: Works, theme: PortTheme, kind: Cabinet, amber: boolean) {
  const finish = metal.enamel(theme === 'badlands' ? 0xa34730 : theme === 'ice' ? 0xd2d1bc : 0x4a817b)
  const light = metal.optic(amber ? 0xff9367 : 0x67d1eb)
  if (kind === 'ribbon') ribbon(g, finish, light)
  else if (kind === 'totem') totem(g, finish, light)
  else orrery(g, finish, light)
}
