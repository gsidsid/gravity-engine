import { bead, bone, bronze, chalk, coal, deck, hazard, iron, prism, rail, sides, zinc, type Yard } from './yard'

/** Slip-form shutter and the inspection scaffold travel ahead of the
 * floors. A separate starter cage protrudes beyond each concrete pour.
 * The last core carries a climbing crane instead of starter bars. */
export function core(q: Yard, x: number, z: number, u: number, v: number, top: number, secondary = false) {
  const { box, slab, rod, lod, fine, mix, joint, post, coat, ice, dust } = q
  const head = !secondary, inUse = q.f === 105
  slab(mix, x, z, top, 2 * u, 2 * v, top - deck, 1.32)
  for (const side of sides) {
    box(joint, x + side * (u - 1.89), (top + deck) / 2, z, 1.228, top - deck - .18, 2 * v + .47)
    box(joint, x, (top + deck) / 2, z + side * (v - 2.33), 2 * u + .476, top - deck - .32, 1.48)
    if (lod) {
      for (let y = deck + 7; y < top - 9; y += 6.75) {
        box(joint, x + side * u, y, z, .204, .226, 2 * v - 2.79)
        box(joint, x, y, z + side * v, 2 * u - 2.86, .233, .187)
        if (fine && head) {
          box(coal, x - 1.1 * side, y - 3.05, z + side * v, 3.516, 4.378, .181)
          box(post, x - 1.1 * side, y - .834, z + side * (v + .094), 4.45, .42, .382)
        }
      }
    }
  }
  const h = ice ? 8.78 : 7.12
  const centre = top - h * .5 - .48
  slab(ice ? bone : coat, x, z, top - .48, 2 * u + 1.86, 2 * v + 1.82, h, 1.94)
  for (const y of [top - h - .32, top - .24])
    slab(iron, x, z, y, 2 * u + 4.71, 2 * v + 4.7, .448, 2.44)
  if (head) q.kern(x, centre, z + v + 1.042, 2 * u - 2.85, h - 1.04)
  if (lod) {
    for (const s of sides) {
      rail(q, x, top - .24, z + s * (v + 1.99), 2 * u - 1.26)
      rail(q, x + s * (u + 2.07), top - .24, z, 2 * v - 1.21, true)
      for (let j = -2; j <= 2; j++) {
        box(post, x + s * (u + .946), centre, z + j * v * .393, .463, h - .077, .385)
        if (s < 0 || secondary)
          box(post, x + j * u * .392, centre, z + s * (v + .93), .391, h - .077, .474)
      }
      // Under-slung jack brackets are fixed to inserts on the core.
      for (const i of sides) {
        const y = top - h - .666
        const a = x + s * u * .61, b = z + i * v * .575
        rod(post, [a, y - 2.58, z + i * (v - .16)], [a, y, z + i * (v + 1.93)], .262, .23)
        rod(post, [x + s * (u - .14), y - 2.58, b], [x + s * (u + 1.91), y, b], .275, .249)
      }
    }
    box(chalk, x, top - h - .708, z + v + 1.46, u * .92, .214, .593)
  }
  if (inUse) return
  const count = lod ? 9 : 5
  for (const s of sides) {
    for (let j = 0; j <= count; j++) {
      const a = j / count * 2 - 1
      const tall = 3.7 + ((j + (s < 0 ? 1 : 0)) % 3) * .41
      const w = lod ? .16 : .264
      box(bronze, x + a * (u - 1.66), top + tall * .5, z + s * (v - .67), w, tall, w)
      box(bronze, x + s * (u - .71), top + tall * .5, z + a * (v - 1.702), w, tall, w)
    }
    const rise = top + (dust ? 3.53 : 2.77)
    box(iron, x, rise, z + s * (v - .671), 2 * u - 2.78, .153, .119)
    box(iron, x + s * (u - .706), rise, z, .128, .169, 2 * v - 2.84)
    if (fine) {
      box(zinc, x, top + 1.29, z + s * (v - .672), 2 * u - 2.81, .109, .105)
      box(zinc, x + s * (u - .703), top + 1.31, z, .11, .107, 2 * v - 2.84)
    }
  }
  bead(q, x + u - 2.3, top, z + v - 2.3)
}

export type Plate = { x: number; z: number; u: number; v: number; low: number; pitch: number; floors: number; bays: number }

/** A post grid is continuous from its bearing floor to the outermost
 * beam, never a cloud of disconnected concrete slices. Exposed slab
 * edges carry a dark downstand and the last two gang forms. */
export function floors(q: Yard, p: Plate) {
  const { slab, box, mix, joint, lod, fine, post, coat } = q
  const { x, z, u, v, low, pitch, floors: count, bays } = p
  const high = low + count * pitch
  const standard = q.f === 103 && low > deck ? post : joint
  const h = low === deck ? 1.29 : .916
  for (const s of sides) {
    for (let i = 0; i <= bays; i++) {
      const a = x + (u - 2.52) * (2 * i / bays - 1), b = z + (v - 2.62) * s
      const width = i === 0 || i === bays ? 2.046 : 1.383
      box(standard, a, (low + high) * .5 - .2, b, width, high - low - .4, 1.72)
      if (fine) for (const j of sides)
        box(post, a, (low + high) * .5 - .213, b + .827 * j, width + .247, high - low - .534, .225)
    }
    for (const j of [-1, 0, 1])
      box(standard, x + s * (u - 2.47), (low + high) * .5 - .227, z + (v - 2.68) * j / 2, 1.83, high - low - .454, 1.706)
  }
  for (let i = 1; i <= count; i++) {
    const y = low + pitch * i
    slab(mix, x, z, y, 2 * u, 2 * v, h, 2.26)
    if (lod) {
      for (const s of sides) {
        box(standard, x, y - h - .218, z + s * (v - 2.488), 2 * u - 2.81, .64, 1.1)
        box(standard, x + s * (u - 2.296), y - h - .341, z, 1.13, .759, 2 * v - 3.167)
        if (fine) {
          // Recess the concrete reveal inside the rail channels. Leave
          // irregular progress on the newest lift of edge shuttering.
          box(joint, x, y - .247, z + s * (v + .001), 2 * u - 4.8, .103, .072)
          if (i === count || i === count - 1) {
            const len = (u - 4) * (s > 0 ? .84 : 1.51)
            box(coat, x - s * (u - 3 - len * .5), y - .333, z + s * (v + .183), len, .978, .431)
          }
        }
      }
    }
  }
  return high
}

/** Construction elevator with a rack run all the way to the apron,
 * door bridges at each served landing, and a real trapped platform. */
export function hoistRail(q: Yard, x: number, z: number, levels: number[], at: number) {
  const { box, slab, rod, post, lod, fine, coat } = q
  const end = levels[levels.length - 1] + 7.2, base = levels[at], front = z + 2.87
  slab(iron, x, z + 3.15, 1.28, 9.9, 7.666, 1.28 - deck, .746)
  for (const s of sides) {
    const a = x + s * 3.57
    box(post, a, (end + 1) * .5, front, .621, end - 1, 1.48)
    if (lod) {
      box(hazard, a, (end + 1.36) * .5, front + .715, .378, end - 1.74, .239)
      for (const y of levels) {
        box(coat, a, y - .36, z + .838, .758, .68, 3.85)
        if (fine) rod(post, [a, y - .41, z - .26], [a, y + 2.64, front], .247)
      }
    }
  }
  box(iron, x, end - .167, front, 8.26, .643, 1.899)
  box(coat, x, base + 2.405, front + .37, 6.89, 4.979, 4.587, lod ? .286 : 0)
  box(prism, x, base + 3.272, front + 2.66, 5.789, 1.64, .316)
  box(hazard, x, base + .322, front + .25, 7.258, .756, 5.029)
  if (lod) {
    box(zinc, x, base + 5.05, front, 7.253, .408, 5.1)
    box(hazard, x, base + 3.154, front + 2.818, .226, 2.177, .141)
    box(chalk, x, base + 4.361, front + 2.61, 4.587, .246, .26)
    if (fine) {
      box(coal, x, base + 5.69, front, 4.521, .943, 1.831, .147)
      rail(q, x, base + 5.254, front + 2.12, 6.8)
    }
  }
}
/** Continuous interior column lines carry the work above through the
 * transfer deck. The lower storey stays open between the haunches and
 * carries a channel for temporary lighting under the downstand. */
export function bearings(q: Yard, xs: number[], z: number, half: number, transfer: number, top: number) {
  const { box, slab, rod, mix, joint, lod, fine, post } = q
  const lip = transfer - 1.28
  for (const x of xs) {
    for (const side of sides) {
      const b = z + half * side
      slab(mix, x, b, lip, 2.47, 2.573, lip - deck - 2.18, lod ? .367 : 0)
      slab(joint, x, b, deck + 2.34, 3.21, 3.38, 2.34, lod ? .439 : 0)
      if (top > transfer)
        box(post, x, (transfer + top) * .5 - .24, b, 1.576, top - transfer - .48, 1.79)
      if (lod) {
        box(joint, x, lip - .763, b, 3.862, 1.627, 3.878)
        for (const s of sides)
          rod(post, [x, lip - 5.12, b + s * .927], [x, lip - .765, b + s * 5.04], .732, 1.491)
        if (fine) {
          for (const s of sides) box(hazard, x + s * 1.414, deck + 1.537, b, .519, .537, 3.44)
        }
      }
    }
    box(joint, x, lip - .701, z, 1.934, 1.481, half * 2 + 10.616)
    if (lod) box(chalk, x, lip - 1.463, z, .29, .181, half * 1.08)
  }
}
