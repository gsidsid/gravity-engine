import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { halo, lowBeam, rearLamp, surfaceLamp } from '../../citykit/mobility/motor/contactLight'
import { beamSpan } from '../../citykit/mobility/motor/beamSpan'
import { EMBER } from '../../light/embers'
import type { Lamp } from '../../light/lamps'
import { pipelineOf } from '../../light/pipeline'
import { lamps } from '../fleet/schedule'
import { coachSlot } from '../../citykit/mobility/workshop/identity'
import { coupeLamps } from '../../citykit/mobility/workshop/coupePlan'
import { lampPair } from '../fleet/rampLamp.ts'
import type { Passing } from './dispatch'

/** The moving emitters use the same measured lamp positions as the lenses.
 * Keep the nearest two cars in the surface lighting pass as well, so brake
 * lights catch the glass and wet road under the rear bumper. */
export function spill(root: TransformNode) {
  const pipe = pipelineOf(root.getScene())
  if (!pipe) return
  const limit = 12
  const haze = { root, count: 0, data: new Float32Array(limit * 4 * EMBER) }
  const beams: Lamp[] = Array.from({ length: 4 }, () => ({
    from: new Vector3(),
    to: new Vector3(),
    color: [0, 0, 0],
    radius: 0.32,
    opticalPair: new Float32Array(4),
    reach: 0,
  }))
  pipe.haze.local.add(haze)
  for (const lamp of beams) pipe.lamps.add(lamp)
  const dispose = () => {
    pipe.haze.local.delete(haze)
    for (const lamp of beams) pipe.lamps.delete(lamp)
  }
  root.onDisposeObservable.addOnce(dispose)
  const { data } = haze
  const { frame } = pipe
  const pair = new Float64Array(6)
  const high = [0.87, 1.02, 1.19],
    low = [3.96, 0.181, 0.042]
  // Projected centres, in vehicle metres, of the main
  // white and red apertures on each commercial body. Pick a real diode
  // on twin projectors and on the D7's open ring.
  // Running gear still determines the road survey and bumper planes.
  const carrier = (headX:number, headY:number, stopX:number, stopY:number, span:number) =>
    ({ headX, headY, stopX, stopY, radius: Math.max(.131, span / Math.sqrt(6)) })
  const ito = carrier(.653, .626, .653, .626, .093)
  const tug = carrier(.677, .688, .690, .681, .371)
  const markers: Partial<Record<number, ReturnType<typeof carrier>>> = {
    1: ito,
    2: tug,
    3: carrier(.6425, .6875, .679, .739, .422), // municipal shuttle
    5: carrier(.714, .712, .714, .651, .366), // reefer
    6: ito,
    7: tug,
    8: carrier(.665, .634, .637, .716, .294), // staff transfer
    9: carrier(.5435, .658, .5825, .732, .321), // pickup
    12: carrier(.526, .711, .634, .565, .108), // D7
    13: carrier(.6395, .642, .6395, .642, .493), // Consul
    14: carrier(.550, .7646, .7355, .7815, .219), // Mica, vertical stop
    15: carrier(.696, .7345, .666, .6885, .139), // D2 centre fin
    16: carrier(.6395, .661, .6975, .676, .319), // H82
  }
  function update(cars: Passing[]) {
    const world = root.getWorldMatrix()
    const dipped = lowBeam(frame.sunward.y, frame.air)
    haze.count = 0
    for (const beam of beams) beam.reach = 0
    for (let i = 0; i < Math.min(limit, cars.length); i++) {
      const { p, id, range } = cars[i]
      if (range > 156 ** 2) break
      // A passing vehicle carries the running gear id. Resolve the drawn
      // body just as the traffic batch does before choosing a lamp guide.
      const slot = coachSlot(id, cars[i].number, !cars[i].local)
      const marker = markers[slot]
      const [gap, h, front, back] = slot===17 ? coupeLamps : lamps[id]
      // Millimetres measured through the white bar and lower stop bank at
      // x = ±552 mm. All detail levels meet the same optical station.
      const guide = slot===0 || slot===4 || slot===10 || slot===11 || slot===17
      // Ordo's 19 mm white guide spans .659–.678 m in headUnit().
      const day = slot===0 ? .6328 : slot===4 ? .6685 : h
      const stop = slot===0 ? .618 : slot===4 ? .611 : slot===17 ? .605 : h
      const pitch = 1 / Math.sqrt(1 + p.grade * p.grade)
      for (let end = 0; end < 2; end++) {
        const sign = end ? -1 : 1
        const lens = end ? back : front
        // Put the halo just clear of the glass, including at a banked
        // approach. The separate surface beam keeps its longer standoff.
        if (marker) {
          lampPair(pair, p, end ? marker.stopX : marker.headX,
            end ? marker.stopY : marker.headY, lens + sign * .012, pitch)
        } else lampPair(pair, p, gap, end ? stop : day, lens + sign*(guide ? .018 : .085), pitch)
        const x = pair[0], y = pair[1], z = pair[2]
        const color = end ? low : high
        const power = end ? rearLamp(p.brake, dipped) : 630 * dipped
        // The haze pass assigns a quarter of (1 - axis length) to
        // isotropic light. On a sealed stop lamp that showed the core
        // through the last tyre from the front, inside the depth bias.
        // Aim 5.16 degrees below the local tangent. The pitch rotation
        // preserves the unit axis at a crest as well as on level ground.
        const along = end ? (-.99594 + .09 * p.grade) * pitch : .962 * pitch
        let dx = along*p.dx, dz = along*p.dz
        let down = end ? (-.99594 * p.grade - .09) * pitch : along * p.grade - .117
        if (end && marker) {
          // Only the local down axis is banked. The lamp offsets give
          // the rotated axle. Its cross product with the tangent gives
          // the true roof normal, including on a compound crest.
          const run = -Math.sqrt(1 - .09*.09) * pitch
          const dip = .09 * pitch / marker.stopX
          dx = run*p.dx - dip*(p.grade*pair[5]-p.dz*pair[4])
          down = run*p.grade - dip*(p.dz*pair[3]-p.dx*pair[5])
          dz = run*p.dz - dip*(p.dx*pair[4]-p.grade*pair[3])
        }
        // Hold axial intensity near .78 of the calibrated power. The
        // wet-surface beam below still receives the full measured value.
        const haloPower = end ? .794 * power : power
        // A long stop guide is a resolved luminous panel, not a bare
        // runway marker. Match its horizontal second moment to the
        // soft core in Haze: sigma² = span²/12 = radius²/2. A resolved
        // guide supplies its own core, retaining the scatter and pool.
        // Keep small closed lenses above the 130 mm bare-point mode
        // threshold too, so the lens supplies the visible core up close.
        const radius = !end ? .182 : marker ? marker.radius :
          guide ? (slot === 17 ? .43 : .37) / Math.sqrt(6) : .113
        for (let hand = -1; hand <= 1; hand += 2) {
          let j = EMBER * haze.count++
          halo(data, j, world, x + hand * pair[3], y + hand * pair[4], z + hand * pair[5])
          j += 3
          data[j++] = haloPower
          data[j++] = color[0]
          data[j++] = color[1]
          data[j++] = color[2]
          data[j++] = radius
          data[j++] = dx
          data[j++] = down
          data[j++] = dz
          // The unused constant part of the beat interval identifies a
          // thin moving stop guide to the core pass. Keep the point lamps
          // and the separate street/stop roster on their original optics.
          data[j] = end && guide && !cars[i].local ? .25 : 0
        }
        if (i > 1 || range > 74 ** 2) continue
        // The dipped and wet-road surveys stay on the common chassis,
        // independently of the coloured core and its scatter in air.
        if (guide || marker) lampPair(pair, p, gap, h, lens + sign*.085, pitch)
        const beam = beams[i * 2 + end],
          length = (end ? 0.43 : 3.56) * pitch
        // The Riva grille is blind between its projector banks. The
        // road receives their combined light beyond the first overlap
        // of the wide cones (45° to the centre line). Start the spill
        // there to keep the centre camera out of the luminous core.
        // Retain both real lenses, cutoff, radius, flux and far limit.
        const run = slot === 0 && !end ? gap * pitch : 0
        surfaceLamp(
          beam.from, world,
          pair[0] + run * p.dx,
          pair[1] + run * (p.grade - .08),
          pair[2] + run * p.dz,
        )
        surfaceLamp(
          beam.to, world,
          pair[0] + sign * length * p.dx,
          pair[1] + length * (sign * p.grade - 0.08),
          pair[2] + sign * length * p.dz,
        )
        // Keep the centre survey for the haze and any legacy consumer.
        // The two surface emitters sit at the measured, banked offsets.
        beamSpan(beam.opticalPair!,world,pair[3],pair[4],pair[5],end===1,run/pitch)
        beam.reach = end ? 2.97 : 7.42
        for (let k = 0; k < 3; k++) beam.color[k] = color[k] * power * 0.000057
      }
    }
  }
  return { update, dispose }
}
