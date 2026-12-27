import { metal } from '../../port/metalwork'
import { type Drawing, ash, boot, lamp, ochre, rim, steel, tie } from './section'

const coldGlass = metal.glass(0x253f4c)
const sandGlass = metal.glass(0x3d443e)
const riverGlass = metal.glass(0x25464a)
const nickel = metal.satin(0xa7afaf)
const copper = metal.turned(0x987351)
const bed = metal.grit(0x313436)
const rib = metal.satin(0x546064)

// Rail head level is the only vertical datum in these drawings. Both
// ways share the 440 mm contact surface and 4.16 m station gauge.
export function gallery(d: Drawing, hanging: boolean) {
  const { t, run, side, p, cold, dry, mid, fine } = d
  const y = hanging ? -14 : 0
  const head = cold ? 6.513 : dry ? 3.446 : 2.672
  const glass = cold ? coldGlass : dry ? sandGlass : riverGlass
  run(0, y - .45,
    [5.7, y - .45, bed], [5.7, y, tie], [6.14, y, nickel], [6.14, y - .45, tie],
    [9.86, y - .45, bed], [9.86, y, tie], [10.3, y, nickel], [10.3, y - .45, tie],
    [13.698, y - .45, bed], [13.698, y + 1.06, p.rib], [14.953, y + 1.06, steel],
    [14.953, y - 1.662, p.frame], [12.842, y - 3.773, p.rib], [0, y - 3.773, p.dark])
  // A low splash screen for the rain belt, paired insulated panes and a
  // sheltered breathing slot in the ice fields, high grit screens under
  // deep, open shade louvres across the Copper basin.
  run(14.023, y + .987, [14.023, y + head, glass],
    [14.247, y + head, steel], [14.247, y + .972, glass])
  run(0, y + 8.748, [14.692, y + 8.748, p.frame],
    [15.432, y + 8.008, p.rib], [15.432, y + 7.433, p.trim], [0, y + 7.433, tie])

  for (const x of mid ? [-24, -8, 8, 24] : [-16, 16]) {
    const top = hanging ? 11.884 : 8.387
    const bottom = -1.62
    t.box(p.frame, [x, y + (top + bottom) * .5, side * 14.763],
      [1.083, top - bottom, 1.402], fine ? .139 : 0)
    if (!mid) continue
    // A continuous hanger passes through the roofing. Its lower cleat
    // bears on the outer sole plate, clear of either car's swept width.
    t.box(p.rib, [x, y - 1.293, side * 15.02], [1.714, 1.196, 1.801], fine ? .167 : 0)
    t.box(steel, [x, y + 7.769, side * 15.055], [1.471, 1.144, 1.597], fine ? .156 : 0)
    for (const h of [-1, 1])
      t.beam(p.flank, [x, y + 5.034, side * 14.69], [x + h * 2.825, y + 7.859, side * 14.69], .462, .494)
    if (fine) {
      t.box(tie, [x, y + 2.994, side * 15.413], [.497, 7.711, .327], .096)
      for (const v of [-1.273, 7.74]) {
        const at = v < 0 ? 15.865 : 15.78
        for (const h of [-1, 1]) t.pipe(rim, [x + h * .38, y + v, side * at],
          [x + h * .38, y + v, side * 15.977], .112, 8)
      }
    }
  }
  if (!mid) return

  // A magnetic reaction plate runs between the narrow contact lands.
  // The web and rail clips are entirely below running level.
  run(7.225, y - .474, [7.225, y - .221, rib], [7.693, y - .221, tie],
    [7.693, y - .102, steel], [8.307, y - .102, copper],
    [8.307, y - .221, steel], [8.775, y - .221, tie], [8.775, y - .473, rib])
  run(13.849, y + head - .051, [13.849, y + head + .131, p.frame],
    [14.349, y + head + .131, p.flank], [14.349, y + head - .041, p.frame],
    [13.849, y + head - .041, tie])
  if (cold) {
    // The clear strip above the anti-ice manifold is a pressure vent.
    run(13.763, y + 7.534, [14.798, y + 7.534, steel], [14.798, y + 6.893, p.rib],
      [13.763, y + 6.893, p.dark], [13.763, y + 7.526, p.frame])
    run(13.895, y + 3.816, [14.398, y + 3.816, p.trim], [14.398, y + 3.437, p.frame],
      [13.895, y + 3.437, steel], [13.895, y + 3.816, p.frame])
  } else if (dry) {
    for (const h of [5.187, 5.973, 6.759]) {
      run(13.979, y + h, [14.594, y + h, p.rib], [14.781, y + h - .187, p.flank],
        [14.781, y + h - .296, p.frame], [13.979, y + h - .296, tie], [13.979, y + h, steel])
    }
  } else {
    // Rain edge with an uninterrupted drip return beneath the eave.
    run(14.704, y + 7.471, [15.267, y + 7.471, p.flank], [15.267, y + 6.98, p.rib],
      [15.109, y + 6.822, p.frame], [14.704, y + 6.822, tie], [14.704, y + 7.499, steel])
  }
  for (const x of [-28, -20, -12, -4, 4, 12, 20, 28]) {
    const crown = dry ? 7.526 : head + .082
    t.box(steel, [x, y + (crown + .918) / 2, side * 14.189], [.162, crown - .918, .541])
    if (!fine) continue
    // Spaced emergency direction strips and recessed latch plates.
    t.box(boot, [x, y + .467, side * 13.662], [2.185, .294, .225])
    t.box(x < 0 ? ash : ochre, [x, y + .469, side * 13.543], [1.827, .115, .079])
    t.box(p.frame, [x, y + 7.319, side * 11.526], [3.118, .314, .588], .061)
    t.box(lamp, [x, y + 7.147, side * 11.526], [2.834, .129, .333])
  }
  if (!fine) return
  for (let x = -30; x < 32; x += 4) {
    t.box(tie, [x, y - .402, 8 * side], [.571, .187, 6.295])
    for (const z of [5.583, 10.417]) {
      t.box(steel, [x, y - .249, side * z], [.352, .163, .343])
      t.box(rim, [x, y - .152, side * z], [.17, .058, .165])
    }
  }
}
