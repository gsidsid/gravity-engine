import type { Coating } from '../../vessel/geometry'
import { type Bay, alloy, exit, glow, guide, liftX, red, rust, threshold } from './bayframe'
import { ash, boot, hands, ochre, rim, rubber, steel, tar, tie } from './section'

function approach(d: Bay, s: number) {
  const { p, narrow, cold, dry, mid, rail, floor, skin } = d
  const wall = narrow ? 7.912 : 15.636
  const toe = narrow ? 6.81 : 14.2
  const height = narrow ? 1.21 : cold ? 1.924 : dry ? 1.552 : 1.687
  const finish = narrow ? rust : p.frame
  // The outer course matches the main steelwork at X=21, including
  // both rebates beneath a standalone road and the shallower link slab.
  let y = narrow ? 0 : 1.213, z = 0
  function to(v: number, h: number, m: Coating) {
    skin(m, threshold, z * s, y, v * s, h, [0, v - z, s * (y - h)])
    z = v
    y = h
  }
  if (narrow) {
    to(.082, 0, tie)
    to(.194, 0, ochre)
  } else {
    to(.715, 1.213, steel)
    to(.881, 1.047, p.frame)
    to(1.094, .146, p.rib)
    to(1.24, 0, p.frame)
    to(1.576, 0, tar)
    to(1.768, 0, ochre)
  }
  if (mid) for (const lane of narrow ? [3.35] : [4.5, 9.9]) {
    for (const u of [lane - .867, lane + .867]) {
      to(u - .271, 0, tar)
      to(u + .271, 0, rubber)
    }
    if (lane === 4.5) {
      to(7.116, 0, tar)
      to(7.284, 0, ash)
    }
  }
  to(toe - (narrow ? .888 : 1.638), 0, tar)
  to(z + .197, 0, ash)
  to(toe, 0, tar)
  to(toe + .257, .257, finish)
  to(toe + .427, .748, p.rib)
  to(toe + .427, height - .134, narrow ? rust : p.flank)
  to(toe + .561, height, steel)
  to(wall - .176, height, finish)
  to(wall, height - .176, p.rib)
  to(wall, -1.387, finish)
  if (rail) {
    to(wall, -2.08, tie)
    to(15.328, -2.388, steel)
    to(10.126, -2.388, p.frame)
    to(8.79, -3.724, p.rib)
    to(3.213, -3.724, p.dark)
    to(1.561, -5.376, p.frame)
    to(0, -5.376, tie)
  } else if (narrow) {
    to(7.285, -2.014, tie)
    to(5.672, -2.014, steel)
    to(4.38, -3.306, rust)
    to(4.38, -4.957, tie)
    to(3.631, -5.706, p.rib)
    to(0, -5.706, p.dark)
  } else {
    to(14.36, -2.663, tie)
    to(11.977, -2.663, steel)
    to(9.93, -4.71, p.frame)
    to(9.93, -6.901, p.rib)
    to(9.247, -7.584, steel)
    to(5.815, -7.584, p.dark)
    to(4.678, -6.447, p.frame)
    to(0, -6.447, tie)
  }

  // At grade the floor is continuous to the last 54 mm of the sill.
  // Beyond that point each lane has its own independently moving deck.
  const edge = narrow ? 6.488 : 13.78
  floor(tar, -21, exit, d.ground, 0, edge * s)
  d.block(d.body, -19.858, d.ground + .417, (edge + .37) * s, 2.211, .834, .887, .103)
}

export function bayRoad(d: Bay) {
  const { g, t, p, body, narrow, lanes, ground, rail, mid, fine, block, post } = d
  const half = narrow ? 6.735 : 13.964
  g.heatedFloor(() => {
    for (const s of hands) approach(d, s)
  })
  block(body, -8.652, -1.081, 0, .853, 2.069, half * 2)
  for (const z of lanes) {
    const entering = z < 0
    const token = entering ? guide : glow
    block(steel, threshold + .12, -.071, z, .24, .171, 4.67)
    block(alloy, exit - .119, ground + .017, z, .238, .034, 4.769)
    if (!mid) continue
    block(boot, -7.184, .013, z, .715, .041, 3.168)
    block(entering ? ash : ochre, -6.373, .006, z, .233, .028, 3.987)
    for (const q of hands) {
      const side = z + q * 1.964
      block(entering ? ash : ochre, -.372, .007, side, 16.719, .024, .113)
      block(entering ? ochre : ash, -19.871, ground + .011, side, 2.083, .022, .136)
      if (fine) {
        // A cue on the receiving side at both stops is visible before
        // the moving carriage crosses the sightline of the driver.
        const sx = entering ? threshold + .326 : exit - .361
        const y = entering ? 0 : ground
        const k = z + q * 2.22
        post(tie, sx, k, y, y + 1.391, .276, .252, .053)
        block(token, sx + (entering ? .145 : -.145), y + 1.025, k, .073, .454, .124)
        for (const u of [-.115, .115])
          t.pipe(rim, [-7.184 + u, .023, q * 1.425 + z], [-7.184 + u, .06, q * 1.425 + z], .049, 6)
      }
    }
    if (!fine) continue
    for (let j = -6; j <= 6; j++)
      block(steel, -7.182, .035, z + j * .189, .55, .023, .067)
  }
  // A stop wall guards the blind end above the street entrance.
  // The shaft remains open all the way to the bottom ramp in front.
  block(p.frame, -19.534, 2.641, 0, 1.179, 5.516, half * 2, .19)
  if (mid) for (const z of lanes) {
    block(tie, -18.894, 1.091, z, .173, 1.237, 4.181)
    block(red, -18.786, 1.231, z, .094, .202, 3.698)
    block(steel, -18.894, 3.282, z, .254, 1.417, 4.21)
  }
  // The lower stop is opposite the upper one. These buffers are on
  // the street side of the passenger bulkhead and clear of its doors.
  const rear = rail ? -8.684 : liftX + 5.516
  block(p.frame, rear, ground + 2.311, 0, .512, 4.622, half * 2, .186)
  if (mid) for (const z of lanes) {
    block(boot, rear - .262, ground + 1.112, z, .136, .849, 4.18)
    block(red, rear - .358, ground + 1.174, z, .085, .153, 3.67)
  }
}
