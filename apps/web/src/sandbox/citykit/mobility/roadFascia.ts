import { type Car, sides, iron, steel, seal, alloy, pane } from '../../urban/fleet/schedule'
import { metal } from '../../port/metalwork'
import { cartridge, type Cartridge } from './roadCartridge'
import { drawing } from './roadPress'

const rub = metal.elastic(0x252a2d)
const towing = metal.satin(0x986441)

// The impact blocks turn the corner and wrap the joint with the outer
// pressing. A small side repeater is recessed in the outboard rub strip.
function corners(b: Car, s: number, c: Cartridge) {
  const { id, t, model, mid, fine } = b
  const { endX } = drawing(b)
  const { die, on, rivets } = c
  const y = [0.399, 0.414, 0.435, 0.423][id]
  const width = [0.171, 0.206, 0.247, 0.192][id]
  const height = [0.163, 0.154, 0.219, 0.202][id]
  const x = endX + 0.084 - width / 2
  for (const q of sides) {
    const u = x * q
    die(model === 3 || model === 0 ? iron : b.accent, u, y, width, height, 0.041, 0.024, 0.284, 0.016)
    if (!mid) continue
    die(rub, u, y, width - 0.033, height * 0.561, 0.024, 0.007, 0.035, 0.006)
    rivets(u, y, width - 0.088, 0.007)
    const at = (k: number) => on(q * (endX + k), y + 0.009, 0.168)
    t.box(seal, at(0.083), [0.019, height * 0.47, 0.161], 0.007)
    t.box(s > 0 ? metal.amber() : metal.glass(0xb54630), at(0.093),
      [0.009, height * 0.19, 0.122], fine ? 0.003 : 0)
    if (fine) for (const k of sides)
      t.pipe(steel, on(q * (endX + 0.089), y + 0.009, 0.168 + k * 0.07),
        on(q * (endX + 0.095), y + 0.009, 0.168 + k * 0.07), 0.006, 6)
  }
}

// A low crosshead shields two independently replaceable ranging pods.
// A lower, much wider radiator throat passes beneath the optics.
function hire(b: Car, s: number, c: Cartridge) {
  const { inlet, die, rivets, identity, optic, on } = c
  const { t, mid, fine } = b
  if (s > 0) {
    die(b.ink, 0, 0.731, 1.716, 0.084, 0.036, 0.056, 0.207, 0.016)
    inlet(0, 0.597, 0.675, 0.163, 0.045, steel)
    for (const q of sides) {
      optic(q * 0.243, 0.594, 0.046)
      inlet(q * 0.639, 0.402, 0.181, 0.151, 0.042, iron, 2, true, 0.037)
    }
    if (mid) {
      die(iron, 0, 0.6, 0.334, 0.078, 0.026, 0.053, 0.132)
      die(pane, 0, 0.601, 0.282, 0.05, 0.012, 0.043, 0.057, 0.004)
      if (fine) for (const q of sides)
        t.box(alloy, on(q * 0.089, 0.596, 0.041), [0.031, 0.009, 0.008])
    }
    inlet(0, 0.388, 1.063, 0.192, 0.062, b.accent, 4, false, 0.012)
    die(iron, 0, 0.257, 1.46, 0.049, 0.017, 0.038, 0.194)
    if (fine) for (const q of sides) {
      t.box(iron, on(q * 0.301, 0.388, 0.018), [0.019, 0.153, 0.033])
      rivets(q * 0.615, 0.257, 0.091, 0.038)
    }
  } else {
    die(b.ink, 0, 0.715, 1.668, 0.065, 0.027, 0.061, 0.196)
    die(iron, 0, 0.613, 0.649, 0.099, 0.034, 0.052)
    if (mid) {
      die(steel, 0, 0.619, 0.434, 0.034, 0.013, 0.042, 0.064, 0.004)
      rivets(0, 0.613, 0.551, 0.052)
    }
    identity(0.452)
    for (const q of sides) {
      inlet(0.511 * q, 0.414, 0.427, 0.161, 0.057, iron, 5, true)
      die(b.accent, q * 0.495, 0.277, 0.459, 0.071, 0.029, 0.048)
    }
    die(seal, 0, 0.296, 0.479, 0.081, 0.026, 0.063)
    if (fine) for (const q of [-1, 0, 1])
      t.box(steel, on(0.135 * q, 0.282, 0.047), [0.024, 0.071, 0.088], 0.007)
  }
}

// The service wagon uses a removable centre winch fairlead, two narrow
// hot-weather intakes and a bright, folded stone tray at the departure angle.
function estate(b: Car, s: number, c: Cartridge) {
  const { inlet, die, identity, rivets, on } = c
  const { t, mid, fine } = b
  die(b.ink, 0, 0.749, 1.621, 0.086, 0.034, 0.071, 0.201, 0.018)
  if (s > 0) {
    inlet(0, 0.601, 0.658, 0.166, 0.039, iron, 9, true, 0.042)
    for (const q of sides) {
      inlet(q * 0.494, 0.402, 0.451, 0.147, 0.041, steel, 2)
      die(towing, q * 0.202, 0.392, 0.074, 0.138, 0.029, 0.014)
      if (fine) t.pipe(steel, on(q * 0.202, 0.401, 0.025), on(q * 0.202, 0.401, 0.006), 0.022, 8)
    }
    inlet(0, 0.397, 0.283, 0.12, 0.043, steel)
    if (mid) die(rub, 0, 0.399, 0.174, 0.041, 0.016, 0.064, 0.143)
    die(steel, 0, 0.273, 1.307, 0.079, 0.036, 0.038)
    if (fine) for (const q of sides) rivets(0.428 * q, 0.274, 0.231, 0.038)
  } else {
    identity(0.452)
    // Weather lip, concealed handle and two projecting load rollers.
    inlet(0, 0.617, 0.665, 0.111, 0.02, b.accent)
    if (mid) die(steel, 0, 0.626, 0.373, 0.022, 0.008, 0.027, 0.13, 0.003)
    for (const q of sides) {
      const u = q * 0.499
      die(iron, u, 0.421, 0.438, 0.143, 0.032, 0.041)
      if (mid) t.pipe(steel, on(u - 0.162, 0.422, 0.041), on(u + 0.162, 0.422, 0.041), 0.032, fine ? 12 : 8)
    }
    die(iron, 0, 0.287, 1.388, 0.079, 0.022, 0.023)
    if (fine) for (let i = -4; i <= 4; i++)
      t.box(steel, on(i * 0.144, 0.288, 0.022), [0.104, 0.031, 0.009])
  }
}

function cleaner(b: Car, s: number, c: Cartridge) {
  const { inlet, die, on, rivets, identity } = c
  const { t, fine, mid } = b
  die(b.ink, 0, 0.852, 1.864, 0.186, 0.069, 0.076, 0.224, 0.031)
  if (s > 0) {
    // An upper suction prefilter fills the head, directly above the
    // sweeper's existing full-width replaceable steel scraper bar.
    inlet(0, 0.646, 0.709, 0.346, 0.088, steel, 7)
    die(iron, 0, 0.397, 1.552, 0.117, 0.038, 0.045)
    if (mid) for (const q of sides) {
      die(steel, q * 0.523, 0.391, 0.296, 0.046, 0.015, 0.032, 0.061)
      rivets(q * 0.523, 0.391, 0.184, 0.032)
      if (fine) die(towing, q * 0.527, 0.326, 0.101, 0.107, 0.023, 0.059, 0.184)
    }
  } else {
    identity(0.498)
    for (const q of sides) {
      const u = q * 0.19
      die(iron, u, 0.712, 0.314, 0.206, 0.054, 0.072)
      if (mid) {
        t.pipe(steel, on(u, 0.711, 0.081), on(u, 0.711, 0.042), 0.086, fine ? 16 : 8)
        t.pipe(seal, on(u, 0.711, 0.045), on(u, 0.711, 0.026), 0.063, fine ? 16 : 8)
        die(b.accent, u, 0.711, 0.096, 0.027, 0.011, 0.012, 0.033, 0.003)
      }
      inlet(q * 0.563, 0.416, 0.481, 0.134, 0.044, iron, 6, true)
    }
    die(iron, 0, 0.349, 0.576, 0.081, 0.029, 0.04, 0.192)
  }
  if (fine) for (const q of sides) rivets(q * 0.611, 0.866, 0.312, 0.076)
}

function coach(b: Car, s: number, c: Cartridge) {
  const { inlet, die, on, rivets, identity, optic } = c
  const { t, fine, mid } = b
  // The passenger end mask carries a continuous heated sensor well and
  // two outboard crash cassettes. A fixed edge stays visible below each
  // windshield. The registration tray replaces the aft inspection hatch.
  die(b.ink, 0, 0.861, 1.961, 0.183, 0.069, 0.068, 0.238, 0.033)
  if (mid) {
    die(iron, 0, 0.819, 1.695, 0.035, 0.015, 0.058, 0.079, 0.004)
    if (fine) for (const q of sides) rivets(0.644 * q, 0.819, 0.212, 0.058)
  }
  const sensor = s > 0 ? 0.641 : 0.673
  inlet(0, sensor, 0.813, s > 0 ? 0.194 : 0.133, 0.047, steel)
  if (mid) {
    die(pane, 0, sensor, 0.471, 0.058, 0.022, 0.071, 0.141)
    for (const q of sides) optic(q * 0.31, sensor, s > 0 ? 0.056 : 0.033)
  }
  if (s < 0) identity(0.498)
  else {
    die(iron, 0, 0.436, 0.502, 0.152, 0.044, 0.037)
    die(b.accent, 0, 0.448, 0.322, 0.073, 0.022, 0.025, 0.051)
    rivets(0, 0.448, 0.247, 0.025)
  }
  for (const q of sides) {
    const x = q * 0.553
    inlet(x, 0.425, 0.527, 0.174, 0.058, b.accent)
    if (mid) {
      t.pipe(iron, on(x - 0.151, 0.43, 0.067), on(x + 0.151, 0.43, 0.067), 0.049, fine ? 14 : 8)
      for (const k of sides) die(steel, x + k * 0.164, 0.425, 0.033, 0.097, 0.011, 0.034, 0.131)
    }
    die(iron, q * 0.517, 0.286, 0.693, 0.067, 0.028, 0.05)
  }
}

function tractor(b: Car, s: number, c: Cartridge) {
  const { inlet, die, rivets, on } = c
  const { t, fine, mid } = b
  if (s > 0) {
    // Two stacks exhaust independently. Leave a heavy central spine
    // between the cooling banks and two sacrificial under-run shoes.
    for (const q of sides) {
      inlet(q * 0.248, 0.808, 0.447, 0.469, 0.061, iron, 9)
      die(b.ink, q * 0.781, 0.928, 0.545, 0.233, 0.063, 0.077, 0.241, 0.034)
      rivets(q * 0.781, 0.94, 0.391, 0.077)
    }
    die(steel, 0, 0.807, 0.037, 0.511, 0.013, 0.047)
    inlet(0, 0.439, 0.455, 0.166, 0.045, b.accent, 6, true)
  } else {
    die(iron, 0, 0.949, 1.764, 0.263, 0.054, 0.109, 0.244, 0.038)
    inlet(0, 0.704, 0.913, 0.192, 0.065, steel)
    if (mid) {
      for (const q of sides) {
        die(towing, q * 0.179, 0.704, 0.077, 0.166, 0.024, 0.019, 0.143)
        rivets(q * 0.667, 0.932, 0.203, 0.109)
      }
      t.pipe(steel, on(-0.236, 0.704, 0.047), on(0.236, 0.704, 0.047), 0.032, fine ? 16 : 8)
    }
    c.identity(0.498)
  }
  for (const q of sides) {
    const x = q * 0.573
    die(steel, x, 0.432, 0.584, 0.199, 0.067, 0.049, 0.195, 0.024)
    die(rub, x, 0.431, 0.419, 0.112, 0.041, 0.017, 0.066)
    if (fine) for (const k of sides) rivets(x + k * 0.112, 0.43, 0.072, 0.017)
  }
}

function reefer(b: Car, s: number, c: Cartridge) {
  const { inlet, die, identity, on, rivets } = c
  const { t, mid, fine } = b
  if (s > 0) {
    // Vertical condenser vanes behind a removable stainless shroud.
    inlet(0, 0.818, 0.953, 0.492, 0.073, steel, 15, true)
    for (const q of sides) {
      die(b.ink, q * 0.776, 0.941, 0.515, 0.252, 0.054, 0.055, 0.219, 0.023)
      inlet(0.646 * q, 0.437, 0.438, 0.196, 0.051, iron, 3)
      if (mid) {
        t.box(steel, on(0, 0.816 + q * 0.118, 0.035), [0.917, 0.031, 0.048], fine ? 0.006 : 0)
        rivets(q * 0.771, 0.86, 0.331, 0.055)
      }
    }
    die(iron, 0, 0.433, 0.773, 0.179, 0.053, 0.034)
    rivets(0, 0.433, 0.643, 0.034)
  } else {
    // Projecting fall step with crosswise anti-slip treads, below the
    // insulated rear doors. The rail sits below the latch throw.
    die(iron, 0, 0.951, 1.989, 0.198, 0.071, 0.032, 0.255, 0.028)
    if (mid) for (let j = -5; j <= 5; j++)
      t.box(steel, on(j * 0.163, 1.046, 0.092), [0.097, 0.021, 0.114], fine ? 0.005 : 0)
    identity(0.498)
    inlet(0, 0.719, 0.916, 0.186, 0.044, b.accent, 3)
    for (const q of sides) {
      die(steel, q * 0.576, 0.442, 0.571, 0.187, 0.063, 0.051)
      die(rub, q * 0.576, 0.443, 0.382, 0.101, 0.034, 0.032, 0.066)
      rivets(q * 0.576, 0.443, 0.251, 0.032)
    }
  }
}

const ends = [hire, cleaner, tractor, coach, estate, reefer]
export function fascia(b: Car, s: number) {
  const c = cartridge(b, s)
  corners(b, s, c)
  ends[b.model](b, s, c)
}
