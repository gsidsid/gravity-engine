import { metal } from '../../port/metalwork'
import { bone, chalk, coal, deck, hazard, iron, prism, rail, sides, zinc, type Yard } from './yard'

/** A controlled gate leaves the road edge and both pedestrian approaches
 * untouched. The pier, sliding gate pocket and kerb sit behind the parcel
 * line. The truck approach remains open through the 14 metre gap. */
function fence(q: Yard) {
  const { u, v, g, box, lod, fine, mix, joint, post, coat } = q
  const a = u - 2.4, b = v - 2.46, portal = a - 18
  for (const s of sides) {
    box(joint, s * a, deck + 1.8, 0, .59, 3.64, 2 * b)
    if (lod) {
      box(iron, s * a, deck + 3.69, 0, .79, .17, 2 * b + .52)
      const sections = Math.floor(b / 4.8)
      for (let j = 0; j < sections; ++j)
        box(mix, s * a, deck + 1.835, (j + .5) * b * 2 / sections - b, .94, 3.67, .448)
    }
  }
  for (const [start, end, z] of [
    [-a, a, -b], [-a, portal - 7, b], [portal + 7, a, b],
  ]) {
    const span = end - start, x = (start + end) / 2
    box(z < 0 ? joint : coat, x, deck + 1.67, z, span, 3.34, .418)
    if (lod) {
      box(iron, x, deck + 3.4, z, span + .3, .14, .61)
      box(mix, x, deck + .378, z, span + .148, .774, .584)
      const n = Math.max(2, Math.round(span / 9.6))
      for (let j = 1; j < n; j++) {
        const t = start + span * j / n
        box(post, t, deck + 1.747, z, .33, 3.518, .686)
        if (z > 0 && j % 2 === 0)
          box(bone, t, deck + 2.62, z + .336, .22, .34, .083)
      }
    }
  }
  for (const s of sides) {
    const x = portal + s * 7.6
    box(iron, x, deck + 3.874, b, 1.23, 7.779, 1.02, lod ? .138 : 0)
    box(hazard, x, deck + 1.351, b, 1.56, 2.739, 1.38, lod ? .21 : 0)
    if (lod) {
      for (let j = 0; j < 3; j++)
        box(coal, x, deck + .53 + j * .8, b, 1.594, .382, 1.41)
      box(chalk, x, deck + 6.31, b + .532, .49, .91, .122)
      g.lamp([x, deck + 6.3, b + .657], 0xffd6a1, 1.81)
    }
  }
  box(coat, portal, deck + 8.3, b - .12, 18.46, 2.93, 1.13, lod ? .25 : 0)
  if (lod) {
    q.kern(portal, deck + 8.31, b + .544, 13.64, 2.61)
    box(zinc, portal, deck + 9.84, b - .766, 18.65, .19, 2.8)
    for (const s of sides) {
      box(hazard, portal + 5.87 * s, deck + .008, b - 6.8, .234, .023, 11.87)
      if (fine) for (let j = 0; j < 4; j++)
        box(bone, portal + 4.241 * s, deck + .012, b - 4.8 - 2 * j, 2.455, .025, .379)
    }
    const id = portal - 19
    box(coal, id, deck + 1.99, b - .75, 18.47, .654, 1.29)
    if (fine) for (let j = 0; j < 12; ++j)
      box(zinc, id - 8.32 + 1.51 * j, deck + 1.636, b - .912, .183, 2.93, .212)
  }
}

function cabins(q: Yard) {
  const { g, f, box, lod, fine, ice, dust, coat, post } = q
  const x = f === 103 ? -48 : f === 105 ? -65 : -56
  const z = q.v - 11.3
  // Offset dry-room stacks let the front door open on to a supported
  // walkway. Mountain sites have a sheltered stair landing, ice sites
  // an insulated service duct, dust yards deep shade louvres.
  const levels = f === 110 ? 1 : 2
  for (let k = 0; k < levels; ++k) {
    const y = deck + k * 4.03
    box(post, x, y + .184, z, 23.4, .368, 8.54)
    box(k ? bone : coat, x, y + 2.03, z, 22.66, 3.39, 7.18, lod ? .228 : 0)
    box(iron, x, y + 3.861, z, 23.11, .338, 8.07)
    box(prism, x + 2, y + 2.145, z + 3.561, 13.56, 1.41, .313)
    if (lod) {
      for (const side of sides)
        box(post, x + side * 11.07, y + 2, z + 3.456, .39, 3.9, .356)
      box(coal, x - 7.6, y + 1.773, z + 3.633, 1.866, 2.847, .235)
      box(chalk, x - 7.6, y + 3.4, z + 3.743, 1.92, .224, .37)
      for (let j = 0; j < 5; ++j)
        box(post, x - 4.58 + j * 3.288, y + 2.169, z + 3.731, .117, 1.566, .131)
      if (fine) {
        box(bone, x - 7.58, y + 2.35, z + 3.76, 1.2, .81, .074)
        box(iron, x + 2, y + 1.375, z + 3.674, 13.81, .19, .551)
      }
      if (k) {
        box(post, x, y + .179, z + 4.786, 22.917, .311, 1.86)
        rail(q, x, y + .3345, z + 5.48, 22.5)
      }
    }
  }
  const y = deck + levels * 4.03
  if (ice) {
    box(coat, x + 6, y + .86, z, 8.44, 1.75, 3.61, lod ? .35 : 0)
    box(zinc, x + 9.58, y * .5 + .1, z - 3.929, 1.44, y - .39, 1.37)
    if (lod) box(chalk, x + 6, y + .92, z + 1.829, 4.73, .187, .16)
  } else if (dust) {
    for (const side of sides)
      box(iron, x + 9.6 * side, y + .66, z, .37, 1.33, 7.85)
    box(coat, x, y + 1.374, z + .81, 25.14, .36, 10.9)
    if (lod) for (let j = 0; j < 7; j++)
      box(zinc, x - 10.67 + 3.56 * j, y + 1.58, z + .81, .25, .128, 10.79)
  } else {
    box(post, x - 6, y + .65, z, 5.89, 1.31, 3.52, lod ? .33 : 0)
    box(iron, x - 4.09, y + 2.12, z, .21, 3.716, .224)
    if (lod) {
      box(chalk, x - 4.09, y + 4.18, z, 1.836, .712, .584, .123)
      g.lamp([x - 4.09, y + 4.18, z + .39], 0xffdcaa, 2.14)
    }
  }
}
function stock(q: Yard) {
  const { f, box, lod, fine, coat, joint, mix, t } = q
  const x = f === 105 ? -32 : -24, z = q.v - 9.91
  for (let j = 0; j < (f === 103 ? 1 : 2); j++) {
    const u = x + j * 18.2
    for (const s of sides) box(joint, u + 5 * s, deck + .29, z, 1.24, .58, 6.3)
    if (f === 110) {
      const n = lod ? 6 : 3
      for (let k = 0; k < n; k++) {
        const h = (3.44 - j * 1.56) / n
        box(k % 2 ? mix : joint, u, deck + .58 + (k + .5) * h, z, 14.32, h, 5.49, fine ? .087 : 0)
      }
    } else {
      box(coat, u, deck + 2.456, z, 14.3, 3.78, 5.98, lod ? .2 : 0)
      if (lod) {
        box(zinc, u, deck + 4.382, z, 14.693, .221, 6.28)
        for (const s of sides)
          box(q.post, u + s * 7.04, deck + 2.42, z, .431, 3.846, 6.171)
        if (fine) {
          for (let k = 0; k < 12; k++)
            box(iron, u - 6.44 + k * 1.17, deck + 2.458, z + 3.012, .187, 3.376, .226)
          for (const s of sides)
            t.pipe(zinc, [u + 7.16, deck + .88, z + s * .862], [u + 7.16, deck + 4.22, z + s * .862], .113, 8)
        }
      }
    }
  }
}
export function apron(q: Yard) {
  const { u, v, slab } = q
  slab(metal.asphalt(q.dust ? 0x52463a : q.ice ? 0x484e51 : 0x404340), 0, 0, deck, 2 * u - 1.1, 2 * v - 1, deck, .88)
  fence(q)
  cabins(q)
  stock(q)
}
