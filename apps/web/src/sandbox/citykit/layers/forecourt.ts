import { spent } from '../kerbs/settling'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Piece } from '../../urban/fittings'
import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'

// Formed thresholds belong to the walk around a standalone tenant. The
// clearance is an operating aisle, so nothing projects above a kerb lip.
// Do not attach these to the same counter inside a prefabricated pavilion.
export function forecourt(g: Works, theme: PortTheme, p: Piece, near: boolean) {
  const [side, , front] = p.clear
  if(near && theme==='badlands' && p.floor && !p.stock){
    // This credit machine is too compact to require a landing plate.
    if(p.id==='kiosk-flask-credit')spent(g.g,p)
    // The stencil press has an open feed and no public landing. The
    // die carrier drops its offcuts into a short removable side pan.
    if(p.id==='shopfront-stencil-trade' && p.shop && side>.34 && p.depth>1.42 && p.depth<1.5){
      const x=p.width*.5+.134
      const t=g.g
      t.loft(metal.grate(0x4b4740),[
        [0,.123,.337,.023],[.011,.106,.323,.016]
      ],[x,0,-.133],[Y,X,Z])
      for(const s of [-1,1]){
        t.box(metal.carbon(0x403a34),[x,.013,-.133+.309*s],[.181,.015,.021])
        t.box(metal.satin(0x867362),[x+s*.095,.012,-.134],[.009,.009,.612])
      }
      spent(t,p)
    }
  }
  if (!p.floor || (!p.shop && !p.id.startsWith('kiosk-')) || p.stock ||
      p.width < 1.25 || p.depth < 1.5 || p.height < .94 || side < .1 || front < .44) return
  const ice = theme === 'ice', hot = theme === 'badlands'
  const u = p.width * .5, v = p.depth * .5
  const a = v + .012, d = Math.min(front - .064, p.shop ? 1.235 : .767)
  const w = p.shop ? p.width - .09 : Math.min(1.68, p.width * .86)
  const grit = metal.footway(ice ? 0x69777c : hot ? 0x795c49 : 0x596361)
  const joint = metal.elastic(ice ? 0x2d3841 : hot ? 0x332824 : 0x242c2d)
  const rail = metal.satin(ice ? 0x818f99 : hot ? 0x695951 : 0x786d55)
  const dye = metal.stripe(hot ? 0xc4914a : ice ? 0xd0a55c : 0xafa477)
  const grate = metal.grate(ice ? 0x475361 : hot ? 0x44372f : 0x394244)

  // Fold the edge down into the substrate. There is no second horizontal
  // skin on the walk. A shallow 1:2 ramp takes the front trolley wheels.
  function tray(x: number, z: number, width: number, depth: number, h: number,
                m: Coating, cut: number, floor = 0, bevel = h * 2) {
    const c = Math.min(cut, Math.min(width, depth) * .36)
    const loop = (y: number, b: number): V[] => {
      const l = x - width * .5 + b, r = x + width * .5 - b
      const f = z + depth * .5 - b, t = z - depth * .5 + b
      const k = c - b * (2 - Math.SQRT2)
      return [[l+k,y,t],[r-k,y,t],[r,y,t+k],[r,y,f-k],[r-k,y,f],[l+k,y,f],[l,y,f-k],[l,y,t+k]]
    }
    const lower = loop(floor, 0), upper = loop(h, Math.min(c * .59, bevel))
    g.g.face(upper, m, Y)
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      g.g.face([lower[i],lower[j],upper[j],upper[i]], floor ? rail : joint, Y)
    }
  }

  function landing() {
    const width = w - .151
    // Two belt covers share a cast head in the heated districts. In the
    // south the grit falls into a removable transverse catcher. In the
    // valley the wet side is outboard of the dry slate.
    tray(0, a + .5*d, w, d, .009, joint, .099)
    const n = Math.min(6, Math.ceil(width / (ice ? .94 : hot ? 2.12 : 1.33)))
    const cell = width / n
    const h = (ice ? .72 : hot ? .61 : .65) * d
    const z = a + (hot ? d - .046 - h*.5 : .046 + h*.5)
    for (let i = 0; i < n; i++) {
      const x = (i + .5 - n*.5) * cell
      tray(x, z, cell - .014, h, .014, ice ? grate : grit, ice ? .063 : .043, .006, .007)
      if (!near) continue
      for (const s of [-1,1]) {
        if (ice) {
          tray(x + s*(cell*.5-.063), z, .048, h-.104, .017, rail, .016, .012, .004)
        } else if (hot) {
          tray(x, z + h*.266*s, cell-.121, .033, .016, rail, .011, .012, .004)
        }
      }
    }
    const spare = d - h - .111
    const inlet = a + (hot ? .047+spare*.5 : d-.047-spare*.5)
    tray(0, inlet, width-.041, spare, .012, ice ? rail : grate, .041, .006, .007)
    if (!near) return
    if (!hot && !ice) tray(0, z, width-.128, .041, .016, rail, .014, .011, .004)
    const span = Math.min(.22, width*.18)
    for (const s of [-1,1]) {
      // Distinct service and public ends. Keep the latch clear of the
      // short corner mitres even on a 1.25 m kiosk.
      tray(s*(width*.5-.053-span*.5), inlet, span, Math.min(.047, spare*.45),
        .015, s===1 && !hot ? rail : dye, .014, .01, .003)
      if (!p.shop || side < .191) continue
      const r = Math.min(.268, side - .052)
      const run = Math.min(p.depth - .38, hot ? 2.1 : ice ? 1.9 : 1.38)
      tray(s*(u+.021+r*.5), v-.141-run*.5, r, run, .011,
        ice ? rail : grate, .052)
    }
  }
  if (ice) g.heatedFloor(landing)
  else landing()
  if(near && hot && p.id==='shopfront-stencil-trade')spent(g.g,p)
}
