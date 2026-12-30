import charts from '../berths/airfields.json' with { type: 'json' }
import type { PortTheme } from '../berths/reserve.ts'

// Thick, displaced banks have a single local datum. The rest of the planet,
// including the actual decks of the receiving lifts, keeps the surface pass.
// Central grades agree with planet/settlement.rs::apron. A grade's shoulder
// blends down into native terrain and must never support a level mesh.
type Bounds = readonly [number, number, number, number]
const central: Record<PortTheme, Bounds> = {
  alpine: [180, 20, 1615, 1305],
  ice: [0, 0, 2190, 1860],
  badlands: [0, 0, 1710, 1610],
}

const widths = Object.values(charts).map(site => site.areas.length + 1)
const capacity = Math.max(...widths)
const inset = 4

export function bankSurvey(theme: PortTheme) {
  const { capital, areas } = charts[theme]
  // Exclude the whole chamber, retaining walls and retracting leaves.
  // Rays can hit a roof above a void. A missing ray cannot certify ground.
  const shaft: Bounds | undefined = capital ? [capital.x, capital.z, capital.wing, capital.end] : undefined
  const pads = [central[theme], ...areas].map(([x,z,w,h]) => [x, z, w - inset, h - inset] as const)
  return { pads, shaft }
}

const surveys = { alpine: bankSurvey('alpine'), ice: bankSurvey('ice'), badlands: bankSurvey('badlands') }
const touches = ([x,z,w,h]: Bounds, u: number, v: number, reach: number) =>
  Math.abs(u-x) < w+reach && Math.abs(v-z) < h+reach

// At most one scan of the static grade table per eye. Usually no rectangles
// reach the shader at all. A wide lens or a partial reflection still tests
// the same footprint as the first-person view.
export class BankGround {
  readonly sections = new Array<number>(capacity * 4).fill(0)
  readonly shaft: [number,number,number,number] = [0,0,0,0]
  count = 0

  place(theme: PortTheme, x: number, z: number, radius: number) {
    const { pads, shaft } = surveys[theme]
    this.count = 0
    if (shaft && touches(shaft, x, z, -radius)) return false
    this.shaft.fill(0)
    if (shaft && touches(shaft, x, z, radius)) {
      for (let i=0; i<4; i++) this.shaft[i] = shaft[i]
    }
    for (const rect of pads) {
      if (!touches(rect,x,z,radius)) continue
      if (touches(rect,x,z,-radius)) {
        this.count = -1
        return true
      }
      const base = 4*this.count++
      for (let i=0; i<4; i++) this.sections[base+i] = rect[i]
    }
    return this.count > 0
  }
}

export const bankFootprint = /* wgsl */ `
uniform gradeCount: i32;
uniform grades: array<vec4f,${capacity}>;
uniform shaft: vec4f;
fn gradeMargin(rect: vec4f, p: vec2f) -> f32 {
  let d = rect.zw - abs(p - rect.xy);
  return min(d.x, d.y);
}
fn bankSupport(p: vec2f) -> f32 {
  var h = select(0.,10.,uniforms.gradeCount<0);
  for (var i=0; i<uniforms.gradeCount; i++) {
    h = max(h,gradeMargin(uniforms.grades[i],p));
  }
  if (uniforms.shaft.z>0.) { h = min(h,-gradeMargin(uniforms.shaft,p)); }
  return smoothstep(0.,3.,h);
}
`
