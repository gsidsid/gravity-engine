import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'
import { castText } from './cast'
import { setLine } from './measure'

const graphite = metal.carbon(0x283235)
const gasket = metal.elastic(0x151d1f)
const zinc = metal.satin(0x848f8d)
const steel = metal.turned(0x9a9f96)
const mica = metal.glass(0x18272f)
const bus = metal.satin(0x99673e)
const rail = metal.satin(0x4c5a60)
const hands = [-1, 1]

/**
 * A pavilion has two readers, one in the queue and one in passing traffic.
 * The back sign is an independent casting with its own viewing basis. The
 * outside of either eave is the zero datum. Everything stays inboard of it.
 */
export function fascia(
  g: Works, theme: PortTheme, s: number, name: string, ink: Coating,
  y: number, end: number, half: number, limit: number, lod: number,
) {
  const t = g.g
  const point = (x: number, h: number, d: number): V => [s*x, y+h, s*(end+d)]
  const fine = lod === 2
  const fast = name === 'FLEET WASH' || name === 'CHARGE'
  const frost = theme === 'ice', dust = theme === 'badlands'
  const box = (m: Coating, x: number, h: number, d: number, w: number, height: number, depth: number, r=0) =>
    t.box(m, point(x,h,d), [w,height,depth], fine ? r : 0)
  const bolt = (x: number, h: number, d: number) => {
    t.pipe(steel,point(x,h,d-.009),point(x,h,d+.003),.012,8)
    t.pipe(gasket,point(x,h,d+.002),point(x,h,d+.004),.005,6)
  }
  // Size the removable field from the actual letters. A short word
  // leaves space for local plant controls, without stretching the type.
  const cap = frost ? .329 : fast ? .365 : .342
  const line = setLine(theme,name,limit,cap,true)
  const w = Math.min(limit+.26, line.width + (dust ? .394 : .32))
  const e = w*.5
  const outer = half-.193
  const station = e+.094
  const length = outer-station
  const centre = (station+outer)*.5
  box(graphite,0,0,-.086,w+.071,.425,.111,.006)
  box(frost ? mica : gasket,0,0,-.036,w,.384,.021,.004)
  // Same optical face on both reduced drawings. At the taller vehicle
  // bays an inset face disappears behind the drain when seen from below.
  const z = -.007
  castText(t,theme,name,limit,cap,ink,[0,0,s],(x,v,d)=>point(x,v,z+d),
    fine ? .023 : 0, frost ? zinc : rail, true)

  if (frost) {
    // Thermally broken ends enclose a heated panel. The fine copper
    // strips connect the two heat spreaders behind the pressure cover.
    for (const hand of hands) {
      box(zinc,hand*(e-.018),0,-.028,.086,.403,.041,.009)
      box(rail,0,hand*.195,-.03,w-.13,.03,.045,.005)
      if (fine) {
        box(bus,0,hand*.173,-.024,w-.11,.006,.006)
        box(gasket,hand*(e-.022),0,-.009,.043,.255,.013,.003)
        for (const v of hands) bolt(hand*(e-.024),v*.166,-.007)
      }
    }
  } else if (dust) {
    // A pin-release filter carrier on each end. Vertical slots
    // stay in the unlit margin, away from the counters of the text.
    for (const hand of hands) {
      const x = hand*(e-.057)
      box(rail,x,0,-.032,.142,.401,.033,.004)
      box(gasket,x,.015,-.018,.118,.318,.011)
      if (lod) for (let i=0;i<7;i++)
        box(zinc,x,.14-i*.041,-.012,.106,.013,.012)
      if (fine) {
        box(bus,x,-.163,-.014,.061,.057,.016,.003)
        bolt(x,-.163,-.006)
      }
    }
  } else {
    // The rain trough stands proud of the bed. Short straight
    // hems replace the conventional all-around clipped bezel.
    box(zinc,0,.198,-.032,w+.097,.026,.059,.004)
    box(rail,0,-.191,-.027,w+.054,.021,.037,.003)
    for (const hand of hands) {
      box(rail,hand*(e+.007),0,-.033,.046,.383,.035)
      if (!fine) continue
      for (const v of hands) {
        box(zinc,hand*(e-.011),v*.123,-.019,.081,.057,.022,.003)
        bolt(hand*(e-.026),v*.123,-.008)
      }
    }
  }
  if (length < .155) return
  // Upper and lower skins close independently. At street level the
  // light source sits inside the trim and is interrupted by clips.
  for (const hand of hands) {
    const x = hand*centre
    if (dust || fast) {
      const h = fast ? .109 : .067
      box(graphite,x,-.003,-.044,length,h+.051,.05,.008)
      const count = Math.max(1,Math.floor(length/(dust ? .334 : .638)))
      for (let k=0;k<count;k++) {
        const x = hand*(station+(k+.5)*length/count)
        box(ink,x,-.003,-.02,length/count-.041,h,.018,.002)
        if (fine && dust)
          box(rail,x,.5*h+.006,-.023,length/count-.022,.018,.035)
      }
    } else {
      const h = frost ? .081 : -.066
      box(rail,x,h,-.039,length,.088,.044,.005)
      box(ink,x,h,-.018,length-.05,.036,.016)
      if (fine) {
        const count = 1+Math.floor(length/.89)
        for(let k=0;k<count;k++) {
          const at=hand*(station+(k+.5)*length/count)
          box(zinc,at,h,-.02,.034,.103,.029,.003)
          box(graphite,at,-h,-.043,.014,.126,.006)
        }
      }
    }
    if (!fine) continue
    box(graphite,hand*(outer+.039),0,-.04,.042,.407,.019)
    for (const v of hands) bolt(hand*(outer+.039),v*.155,-.03)
  }
}
