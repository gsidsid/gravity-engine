import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { castText } from '../letterpress/cast'

const ceramic = metal.ceramic(0xc6bfab), bolt = metal.turned(0x938f80)
const cable = metal.cord(0x363635), joint = metal.elastic(0x151f22)
const brass = metal.satin(0xb18b50), coal = metal.carbon(0x30383b)
const boundary = metal.enamel(0xc49e48)
const pair = [-1, 1] as const

// The maintenance hatch faces the shoulder, with the splice accessible
// below the slip joint. Move the covers and cables, never the optics.
export function isolator(g: Works, theme: PortTheme, level: number) {
  const b = g.g, p = stock[theme], dry = theme === 'badlands', ice = theme === 'ice'
  const fine = level > 1
  b.box(coal, [0, 2.27, .277], [.726, 1.234, .214], .049)
  b.box(joint, [0, 2.317, .378], [.63, .966, .053], .023)
  b.box(ice ? p.shell : dry ? p.rib : p.trim, [.006, 2.318, .407], [.61, .921, .045], .016)
  b.box(ice ? p.rib : bolt, [0, 2.972, 0], [.658, .146, .642], .031)
  if (ice) {
    // Insulated raceway with scarfed covers, a heat trace and a hood
    // that sheds snow clear of the latch.
    b.box(p.shell, [0, 7.124, .244], [.427, 8.304, .231], .073)
    b.box(p.frame, [0, 2.818, .362], [.704, .067, .193])
    for (const y of [3.245, 6.934, 10.852]) {
      b.box(p.frame, [0, y, .312], [.481, .182, .157], .028)
      if (fine) b.box(p.trim, [0, y + .014, .382], [.353, .056, .031])
    }
    if (fine) for (const s of pair)
      b.pipe(bolt, [s*.177, 2.804, .324], [s*.177, 11.692, .324], .027, 8)
  } else if (dry) {
    // Independent mineral-insulated tails. A bus lost to blowing grit
    // is replaceable with the twin on the other side still in service.
    for (const s of pair) {
      const x = s*.158
      b.pipe(s < 0 ? cable : brass, [x, 2.679, .307], [x, 11.729, .307], .061, fine ? 12 : 7)
      if (fine) for (const y of [3.098, 11.179])
        b.pipe(bolt, [x, y - .094, .307], [x, y + .078, .307], .093, 8)
    }
    for (const y of [3.499, 5.76, 8.03, 10.524]) {
      b.box(p.frame, [0, y, .304], [.607, .099, .182])
      if (fine) b.pipe(bolt, [0, y, .387], [0, y, .419], .041, 6)
    }
  } else {
    // Open channel and a drip nose. Bands bridge the centre drain and
    // the painted cable chase only at the section joints.
    b.box(p.trim, [.121, 7.197, .261], [.232, 8.667, .161], .029)
    b.box(p.frame, [-.106, 7.01, .25], [.201, 8.89, .105])
    for (const s of pair) b.box(bolt, [-.106 + .081*s, 7.031, .328], [.027, 8.871, .084])
    for (const y of [3.293, 7.312, 11.232])
      b.box(p.rib, [0, y, .271], [.529, .137, .251], .016)
  }
  if (!fine) return
  for (const s of pair) {
    for (const dy of [-.299, .309]) {
      const x = s < 0 ? -.289 : .258, y = 2.305 + dy
      if (s < 0) {
        b.box(coal, [x, y, .414], [.115, .166, .053], .009)
        b.pipe(bolt, [x, y - .101, .417], [x, y + .103, .417], .035, 10)
      } else {
        b.pipe(joint, [x, y, .421], [x, y, .445], .036, 9)
        b.pipe(bolt, [x, y, .439], [x, y, .454], .024, 6)
      }
    }
    // Joint ears exposed at both ends of the flood beam.
    const x = s*2.235
    b.box(joint, [x, 11.747, 1.34], [.11, .546, .724], .036)
    b.box(coal, [x, 11.751, 1.343], [.126, .491, .656], .028)
    for (const u of pair) for (const v of pair)
      b.pipe(bolt, [x, 11.755 + u*.168, 1.351 + v*.24], [s*2.324, 11.755 + u*.168, 1.351 + v*.24], .036, 6)
  }
  b.box(joint, [.017, 2.234, .429], [.183, .24, .014], .004)
  b.pipe(brass, [.017, 2.242, .435], [.017, 2.242, .454], .069, 12)
  b.box(coal, [.017, 2.231, .453], [.032, .118, .013])
  b.box(ice ? coal : boundary, [.006, 2.592, .428], [.363, .167, .016])
  // No disconnected decal quads. The pressed legend has a closed
  // perimeter, with a common language for this city's utilities.
  castText(b, theme, 'HV', .193, .107, ice ? ceramic : coal, [0,0,1],
    (u,v,z) => [.006 + u, 2.592 + v, .441 + z], .008, coal, true)
  for (let i = 0; i < (ice ? 2 : 3); i++) {
    const y = 1.966 + i*.045
    b.box(joint, [.019, y, .43], [.354, .027, .012])
    b.box(ice ? bolt : coal, [.027, y + .009, .438], [.376, .013, .018])
  }
}
