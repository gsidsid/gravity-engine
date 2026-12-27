import { Inlay, octagon } from '../../../frontage/inlay'
import { finish } from '../../../frontage/stock'
import { type Yard, sides } from '../works'
import { stone, bone, rubber, landing } from './landings'
import boxes from './clearance.json' with { type: 'json' }

// Work in rectangular parcels bounded by expansion joints. A van crosses
// the main pedestrian routes only on the two striped half-road sections.
function sheet(d: Yard, s: number, x: number, z: number, a: number, b: number, color: number) {
  const plate = new Inlay(octagon(x * s, z, a, b, 0), color)
  const strip = (u: number, v: number, w: number, h: number, c: number, m = finish.paint, cut = 0) =>
    plate.cut(octagon(s * u, v, w / 2, h / 2, cut), c, m)
  const line = (a: number, b: number, c: number, k: number, w: number, m: number, r = finish.paint) =>
    plate.stroke([s * a, b], [s * c, k], w, m, r)
  const lamp = (u: number, v: number, w: number, h: number, c: number, size: number, beat = -1) => {
    if (d.mid) strip(u, v, w + 0.31, h + 0.31, rubber, finish.edge)
    strip(u, v, w, h, c, finish.optic)
    d.g.lamp([s * u, 0.027, v], c, size, beat)
  }
  return { plate, strip, line, lamp, draw: () => plate.render(d.g,0,d.ice?(u,v)=>{
    // Copper heat loops follow passengers, tugs, the two threshold bars
    // and the inboard stencil. Don't let a snow cap erase the stand ID.
    const q=Math.abs(u)
    return q<30||Math.abs(q-196)<33||Math.abs(v-191)<11||
      (Math.abs(q-96)<6.5&&v<239)||(Math.abs(q-141.62)<13&&Math.abs(v-516.05)<10.8)
  }:undefined) }
}

function receiving(d: Yard, s: number) {
  const p = stone(d),
    { mid, fine } = d
  const { strip, line, lamp, draw } = sheet(d, s, 207, 199, 129, 39, p.field)
  strip(207, 170, 258, 20, p.foot, finish.nonslip)
  strip(207, 191, 258, 20, p.road, finish.carrier)
  for (const z of [181.58, 200.41]) strip(207, z, 258, 0.54, bone)
  strip(96, 209, 12, 61, p.foot, finish.nonslip)
  for (const x of [90, 102]) strip(x, 209, 1.1, 61, p.band)
  strip(96, 191, 12, 18.18, p.road, finish.carrier)
  for (let i = -3; i <= 3; i++) strip(96 + 1.516 * i, 191, 0.78, 18.57, bone)
  for (let i = 0; i < 14; i++) strip(119.13 + i * 14.84, 191, 7.8, 0.413, bone)
  // Roll-up freight doors enter directly off the long service road.
  for (const [x, w] of [
    [182, 32],
    [231, 19],
    [280, 23],
  ]) {
    strip(x, 169.5, w, 20.3, p.plate, finish.carrier)
    for (const hand of sides) {
      strip(x + hand * w * 0.5, 169.98, 0.64, 19.63, p.gold)
      if (mid) strip(x + hand * (w * 0.5 - 1.145), 169.98, 0.287, 19.61, rubber)
    }
  }
  // Queue of baggage tugs and room for a full-width tractor turnaround.
  const u = Math.abs(boxes[s === 1 ? 8 : 7][0]),
    z = boxes[s === 1 ? 8 : 7][1]
  strip(u, z, 56, 15.33, p.road, finish.nonslip, 3.09)
  for (let j = -1; j <= 1; j++) {
    strip(u + j * 17.48, z, 16.13, 6.4, p.plate, finish.edge, 0.92)
    strip(u + j * 17.48, z, 15.74, 5.96, p.road, finish.carrier, 0.85)
    line(u + j * 17.48 - 5.54, z - 3, u + j * 17.48 - 5.54, z + 3, 0.34, p.gold)
  }
  strip(196, 228, 2.64, 20, p.gold)
  line(180, 235, 196, 223, 1.095, bone)
  line(212, 235, 196, 223, 1.095, bone)
  for (const x of [166, 216]) {
    strip(x, 232, 18.62, 1.339, bone)
    if (mid) strip(x, 235, 18.62, 0.43, bone)
  }
  if (mid) {
    strip(207, 203.338, 258, 0.475, rubber, finish.drainage)
    strip(207, 179.606, 258, 0.37, rubber, finish.drainage)
    for (let j = 0; j < 10; j++) strip(113 + j * 21, 203.338, 0.564, 0.481, p.field, finish.machined)
    for (const x of [87.8, 104.2]) {
      lamp(x, 177.84, 2.5, 0.339, p.lead, 2.26)
      lamp(x, 204.83, 2.5, 0.339, p.lead, 2.26)
    }
    for (let i = 0; i < 16; i++) {
      const x = 120.64 + i * 13.35
      line(x, 196.3, x + 4.81, 196.3, 0.142, p.plate, finish.carrier)
    }
    if (fine) {
      for (const x of [90.933, 101.067]) {
        for (let i = 0; i < 8; i++) strip(x, 207 + i * 4, 0.78, 0.19, p.band)
      }
      for (let k = 0; k < 7; k++) {
        const x = 136.4 + k * 7.39
        line(x, 217.31, x + 4.77, 211.38, 0.807, bone)
      }
      for (let i = 0; i < 32; i++)
        strip(129 + i * 5.291, 179.609, 0.187, 0.39, p.plate, finish.machined)
    }
  }
  draw()
}

// One reading direction on both sides. The pilot looking down the
// approach sees U1 to port and U2 to starboard. The dipped corners
// of the stencil, like its strokes, are cut from the actual pavement.
function identifier(plate: Inlay, side: number, field: number) {
  const x = side * 141.62, z = 516.05
  plate.cut(octagon(x,z,12.74,10.54,1.87),field,finish.thermal)
  const strip = (a:number,b:number,w:number,h:number) =>
    plate.cut(octagon(x+a,z+b,w*.5,h*.5,0),bone,finish.signal)
  const mitre = (...q:[number,number][]) =>
    plate.cut(q.map(([a,b]):[number,number]=>[x+a,z+b]),bone,finish.signal)
  // A channel with two cropped corners. Keep the joint at the base
  // slightly open so the two halves drain across the expansion cut.
  for (const j of sides) {
    strip(-5.18+3.36*j,-.995,2.15,11.81)
    mitre([-5.18+4.435*j,4.91],[-5.18+2.285*j,4.91],
      [-5.18+1.987*j,5.22],[-5.18+2.103*j,7.27])
    mitre([-5.18+.18*j,5.22],[-5.18+1.987*j,5.22],
      [-5.18+2.103*j,7.27],[-5.18+.18*j,7.27])
  }
  if (side<0) {
    strip(6.13,.18,2.33,14.16)
    mitre([1.82,-4.27],[4.965,-6.9],[4.965,-4.28],[1.82,-1.75])
    strip(6.13,6.18,7.89,2.16)
  } else {
    strip(5.67,-5.824,8.45,2.152)
    strip(8.82,-2.79,2.15,4.745)
    strip(5.67,.081,8.45,2.15)
    strip(2.52,3.301,2.15,4.712)
    strip(5.67,6.185,8.45,2.15)
  }
}

function approach(d: Yard, s: number) {
  const p = stone(d)
  const { plate, strip, line, lamp, draw } = sheet(d, s, 207, 506, 129, 32, p.field)
  strip(207, 528.3, 258, 19.4, p.road, finish.edge)
  strip(207, 536.4, 258, 1.34, p.gold)
  strip(196, 506.1, 62, 65, p.plate, finish.thermal)
  for (const sign of sides) {
    strip(196 + sign * 27, 506, 3.31, 64, bone)
    // Paired inset thresholds converging on the aircraft nose line.
    for (let i = 0; i < 5; i++) {
      const z = 530.5 - i * 11.74
      const x = 196 + sign * (24.2 - i * 1.721)
      line(x, z + 4, 196 + sign * 2, z - 4.36, i === 4 ? 2.81 : 1.688, i === 4 ? bone : p.gold)
      lamp(x + sign * 7.23, z, 3.61, 0.871, p.lead, 3.52, 3 + i / 5)
    }
    for (let i = 0; i < 6; i++) {
      const x = 196 + sign * (43.99 + i * 5.77)
      strip(x, 491, 2.9, 17.47, bone)
    }
    if (d.mid) {
      strip(196 + sign * 40.92, 508, 0.546, 58, rubber, finish.drainage)
      for (const z of [510.24, 527.8]) strip(196 + sign * 38, z, 6, 0.744, p.gold)
      for (let i = 0; i < 12; i++) strip(196 + sign * (43.73 + i * 2.87), 502.43, 1.433, 0.692, bone)
    }
  }
  strip(196, 506, 1.123, 64, bone)
  identifier(plate,s,p.bed)
  if (d.fine) {
    for (let i = 0; i < 20; i++) strip(196, 476.164 + i * 3.06, 1.126, 0.194, p.bed, finish.machined)
    for (const x of [100, 291])
      for (let i = 0; i < 7; i++) line(x - 8 + i * 2.71, 525, x - 13 + i * 2.71, 532, 0.873, p.gold)
  }
  draw()
}

function spine(d: Yard) {
  const p = stone(d),
    { strip, line, lamp, draw } = sheet(d, 1, 0, 349, 78, 189, p.plate)
  strip(0, 248, 88, 176, p.foot, finish.nonslip)
  strip(0, 247, 33.76, 174, p.band, finish.nonslip)
  strip(0, 252, 29.34, 184, p.field, finish.carrier)
  strip(0, 415, 78, 246, p.road, finish.nonslip, 21)
  strip(0, 452, 48, 173, p.bed, finish.thermal, 8)
  strip(0, 534.15, 156, 7.7, p.band)
  for (const s of sides) {
    strip(52 * s, 349, 13, 378, p.road, finish.carrier)
    for (const off of [-1, 1]) strip(s * (52 + off * 6.43), 349, 0.521, 378, bone)
    strip(60.36 * s, 349, 0.577, 378, rubber, finish.drainage)
    for (let i = 0; i < 20; i++) strip(52 * s, 168 + i * 19.33, 0.29, 8.234, bone)
    strip(61 * s, 191, 34, 20, p.road, finish.carrier)
    for (const z of [181.58, 200.41]) strip(61 * s, z, 34, 0.54, bone)
    strip(61 * s, 247, 35.62, 13.71, p.foot, finish.nonslip)
    line(22 * s, 286, 72 * s, 247, 11.2, p.foot, finish.nonslip)
    for (const z of [240.46, 253.73]) strip(61 * s, z, 34, 0.601, p.band)
    for (let k = -3; k <= 3; k++) strip(51.91 * s, 247 + 1.53 * k, 13.171, 0.776, p.band)
    for (let k = 0; k < 4; k++) {
      const u = 11 + 5.6 * k
      strip(s * u, 224, 0.387, 127.2, bone)
    }
    strip(66 * s, 367, 8.3, 30.44, p.bed, finish.carrier, 2.8)
    strip(72.94 * s, 356, 10.12, 2.423, p.gold)
    strip(27 * s, 454, 2.06, 162, p.gold)
    strip(34 * s, 424, 0.663, 187, bone)
    line(34 * s, 328, 17 * s, 306, 0.932, bone)
    for (let k = 0; k < 4; k++) {
      const z = 397 + k * 38.6
      line(2.6 * s, z - 12, 17.9 * s, z, 2.86, p.field)
      line(2.6 * s, z - 5, 17.9 * s, z + 7, 1.227, bone)
    }
    if (!d.mid) continue
    for (let k = 0; k < 4; k++) {
      lamp(s * 28.94, 385 + k * 40, 0.447, 5.3, p.lens, 2.73, 3 + k / 4)
      lamp(s * 8.33, 181 + k * 33, 0.314, 3.88, p.lead, 2.33)
    }
    for (let i = 0; i < 11; i++) {
      const z = 168 + i * 11.27
      strip(9.813 * s, z, 0.389, 8.362, p.band)
      if (d.fine) for (let k = 0; k < 3; k++) strip(10.37 * s, z + 3.3 + 0.29 * k, 0.653, 0.13, p.band)
    }
    if (d.fine) {
      const [x, z] = boxes[s === 1 ? 10 : 9]
      for (const q of sides) strip(x + q * 1.58, z, 0.149, 6.37, p.gold)
      strip(x, z - 3.174, 3.28, 0.162, p.gold)
      for (const x of [5.58, 16.81, 27.92]) strip(s * x, 229, 0.068, 138, p.plate, finish.extrusion)
    }
  }
  draw()
}

// Touchdown cells occupy x=[78,314] on each half; the narrow outside
// lanes carry the weather and field-light plant, never the passengers.
export function* surfaceSteps(d: Yard) {
  const p = stone(d)
  spine(d)
  for (const s of sides) {
    yield
    receiving(d, s)
    yield
    approach(d, s)
    yield
    if(d.ice)d.g.heatedFloor(()=>landing(d,s))
    else landing(d,s)
    yield
    const { strip, line, draw } = sheet(d, s, 325, 356, 11, 118, p.road)
    strip(315, 356, 0.802, 236, p.gold)
    strip(334.875, 356, 0.933, 236, rubber, finish.drainage)
    if (d.mid)
      for (const z of [253, 452])
        for (let i = 0; i < 6; i++)
          line(318, z - 12.34 + i * 4.82, 332, z - 4.77 + i * 4.82, 0.948, p.field)
    draw()
  }
}
