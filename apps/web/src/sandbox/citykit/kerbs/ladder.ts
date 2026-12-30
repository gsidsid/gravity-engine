import type { Plan } from '../../frontage/inlay'
import { lane, wheel } from './approachWear'
import type { Lines } from '../../urban/pavement/lines'
import { course } from '../../urban/pavement/finish'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import {
  across,
  fill,
  hands,
  mix,
  palette,
  stop,
  strip,
  way,
  type Paint,
} from '../../urban/pavement/surface'

// The road authority paints one crossing on a reversible street. Both banks
// use the same 940 mm pitch. The gutter and the split are load-bearing
// inserts, so none of the paint is superimposed on the surface below it.
const rung = 0.405
const pitch = 0.94
const centre = 0.238
const throat = way - 0.31
const at = (i: number) => i * pitch
const edge = (i: number) => at(i) - rung * 0.5

/** Approaching a block, the lane markers are narrower than a pixel. Retain
 * every stripe and the asphalt between it and its neighbours. Give the line
 * and its surroundings a little of the other's average exposure. */
export function ladderProfile(g: Works, p: Paint) {
  const weather = mix(p.paint, p.track, .339)
  const tar = mix(p.track, p.paint, .076)
  const ice=p===palette('ice')
  // Even a coarse sheet retains both crossing halves and the same
  // split service channel. The two Frost banks still shed to the edges.
  strip(g,-centre,centre,-way,way,p.seam,metal.grate)
  for(const s of hands){
    const x=s*centre,end=s*across
    let a=-way,b=-way
    for(let i=-5;i<=5;i++){
      const z=edge(i), v=z+(ice?s*.267:0)
      fill(g,[[x,a],[end,b],[end,z],[x,v]],tar,metal.asphalt)
      a=v+rung;b=z+rung
      fill(g,[[x,v],[end,z],[end,b],[x,a]],weather,metal.stripe)
    }
    fill(g,[[x,a],[end,b],[end,way],[x,way]],tar,metal.asphalt)
  }
}
function threshold(g: Works, p: Paint, bank: number) {
  const sealed = mix(p.seam, p.shade, 0.32)
  const rail = mix(p.walk, p.shade, 0.5)
  const u = bank * throat,
    v = bank * way
  const a = u + 0.043 * bank,
    b = v - 0.046 * bank
  strip(g, -across, across, u, a, rail, metal.satin)
  strip(g, -across, across, b, v, rail, metal.satin)
  strip(g, -3.51, 3.51, a, b, sealed, metal.grate)
  for (const hand of hands) {
    const lamp = (start: number, end: number) =>
      strip(g, start * hand, end * hand, a, b, p.lamp, metal.optic)
    // Split lens protects the lugs at the centre bolt and isolates both
    // optical circuits. Width and centre match the existing survey.
    lamp(3.51, 3.791)
    strip(g, 3.791 * hand, 3.879 * hand, a, b, p.shade, metal.carbon)
    lamp(3.879, 4.16)
    strip(g, 4.16 * hand, across * hand, a, b, sealed, metal.grate)
  }
}

// A vehicle which has crossed the line rolls through the sensor pocket.
// The broader braking scars are upstream, around the halted axles.
export function stopWear(d: Lines, p: Paint) {
  const x0=across+.283
  for(const s of hands)for(const hand of hands){
    const z=s*lane+hand*wheel
    const colour=mix(p.asphalt,p.track,.32)
    d.stroke([x0,z],[s<0?11.718:stop,z],.57,colour,course.polish)
    if(s<0)d.stroke([12.285,z],[stop,z],.57,colour,course.polish)
  }
}

// Cut the polish against the two surveyed tyre paths. The gap before
// stripe 3 is lane centre, not the gap after stripe 3. Dividing each
// actual trapezoid also follows the polar chevron at the middle rail.
function split(q:Plan[],z:number):[Plan[],Plan[]]{
  const lo:Plan[]=[],hi:Plan[]=[]
  let a=q[q.length-1]
  for(const b of q){
    const v=a[1]-z,w=b[1]-z
    if((v<0&&w>0)||(v>0&&w<0)){
      const p:Plan=[a[0]+(b[0]-a[0])*v/(v-w),z]
      lo.push(p)
      hi.push(p)
    }
    if(w<=0)lo.push(b)
    if(w>=0)hi.push(b)
    a=b
  }
  return [lo,hi]
}
function contactBand(g:Works,p:Paint,q:Plan[],road:number,paint:boolean) {
  let lo=Infinity,hi=-Infinity
  for(const [,z] of q){lo=Math.min(lo,z);hi=Math.max(hi,z)}
  const finish=paint?metal.stripe:metal.asphalt
  for(const s of hands)for(const k of hands){
    const z=s*lane+k*wheel, a=z-.285, b=z+.285
    if(a>=hi||b<=lo)continue
    const [left,rest]=split(q,a)
    const [band,right]=split(rest,b)
    if(left.length>2)fill(g,left,road,finish)
    if(band.length>2)fill(g,band,paint?mix(road,p.track,.284):mix(p.asphalt,p.track,.32),
      paint?metal.stripe:metal.wheelpath)
    if(right.length>2)fill(g,right,road,finish)
    return
  }
  fill(g,q,road,finish)
}

// A service joint runs along the centre of the pedestrian path.
// All strips replace the underlying slab. The four split lenses remain
// in the original gutter at either landing.
function seam(g: Works, p: Paint, ice: boolean, dust: boolean) {
  const casing = ice ? .143 : dust ? .179 : .159
  const k = casing - .035
  const bed = ice ? metal.satin : metal.grate
  const cap = ice ? metal.enamel : dust ? metal.grate : metal.satin
  for (const s of hands) {
    strip(g, s * centre, s * casing, -throat, throat, mix(p.seam, p.walk, .31), metal.satin)
    strip(g, s * casing, s * k, -throat, throat, p.seam, metal.elastic)
  }
  let from = -throat
  for (const i of [-4, -2, 0, 2, 4]) {
    const a = at(i) - .159, b = at(i) + .159
    strip(g, -k, k, from, a, ice ? p.shade : p.seam, bed)
    strip(g, -k, k, a, a + .038, p.shade, metal.carbon)
    strip(g, -k, k, a + .038, b - .038, ice ? p.trim : dust ? p.seam : p.walk, cap)
    strip(g, -k, k, b - .038, b, p.shade, metal.carbon)
    from = b
  }
  strip(g, -k, k, from, throat, ice ? p.shade : p.seam, bed)
}

export function ladder(g: Works, p: Paint) {
  const ice = p === palette('ice'),
    dust = p === palette('badlands')
  const white = mix(p.paint, p.track, ice ? 0.139 : dust ? 0.21 : 0.184)
  seam(g, p, ice, dust)
  for (const s of hands) {
    threshold(g, p, s)
    // Each edge is shared by adjacent pieces. Snow lanes direct melt
    // water with chevrons. The silty crossing leaves a narrow raking slot
    // across each bar. The rain district has diagonal end cuts.
    const step = (x: number) => (ice ? 0.267 * (1 - (x - centre) / (across - centre)) * s : 0)
    const shape = (i: number, x: number) => {
      const abrasion = Math.abs(i) === 2 || Math.abs(i) === 3
      const notch = !ice && (x === centre || x === across)
      const wear = ((i + 7) * (s < 0 ? 5 : 3)) % 11
      const cut = notch
        ? dust
          ? 0.056
          : 0.139
        : abrasion && x === 2.82
          ? 0.016 + (0.031 * wear) / 10
          : 0
      const z = edge(i) + step(x)
      return [z + (s > 0 ? cut : 0), z + rung - (s < 0 ? cut : 0)]
    }
    const stations = dust
      ? [centre, 2.706, 2.82, across]
      : ice
        ? [centre, 2.82, across]
        : [centre, 0.647, 2.82, 4.58, across]
    for (let j = 1; j < stations.length; j++) {
      const x = stations[j - 1],
        dx = stations[j]
      let u = -throat,
        v = -throat
      for (let i = -5; i <= 5; i++) {
        const [a, b] = shape(i, x),
          [c, d] = shape(i, dx)
        const tint = (((15 + i) * (s > 0 ? 7 : 11)) % 13) / 13
        const road = mix(p.track,p.asphalt,.43+tint*.22)
        const gap:Plan[]=[[x*s,u],[dx*s,v],[dx*s,c],[x*s,a]]
        const bar:Plan[]=[[x*s,a],[dx*s,c],[dx*s,d],[x*s,b]]
        contactBand(g,p,gap,road,false)
        if(dust&&j===2)fill(g,bar,p.seam,metal.grate)
        else contactBand(g,p,bar,mix(white,p.track,.004+.067*tint),true)
        u = b
        v = d
      }
      fill(
        g,
        [
          [x * s, u],
          [dx * s, v],
          [dx * s, throat],
          [x * s, throat],
        ],
        p.track,
        metal.asphalt,
      )
    }
  }
}
