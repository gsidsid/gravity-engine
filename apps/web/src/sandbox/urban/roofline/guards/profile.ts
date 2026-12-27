import { metal } from '../../../port/metalwork'
import type { Coating } from '../../../vessel/geometry'
import { type House, bronze, zinc, seal } from '../../commons/district'
import { tenants } from '../setback/tenancy'

// Transverse sections in metres. Positive widths run towards the walk.
// Paint belongs to the face starting at that station, including the
// underside of the grip. The apron has an open root bedded into the cap.
export type Station = [width: number, height: number, face: Coating]
export type Section = {
  path: Station[]
  open?: boolean
  radiusAt?: number
}

const blackened = metal.satin(0x424844)
const elm = metal.grit(0x87593a)
const oiled = metal.grit(0x75452c)
const brass = metal.turned(0xc28a4f)
const iron = metal.carbon(0x394245)
const orange = metal.amber(0xb4622f)

export function railing(b: House, rise: number) {
  const { d } = b
  const { fine, ice, dry } = d
  const plots = tenants(b)
  const use = plots?.[0] ?? (b.civic ? 22 : b.long ? 12 : 3)
  const publicRoom = use >= 20
  const trade = use >= 10 && !publicRoom
  const wet = use === 2 || use === 4 || use === 5
  const brasswork = publicRoom || use === 0 || use === 3
  const saddle = ice ? zinc : brasswork ? bronze : dry ? blackened : d.accent
  const enamel = trade ? (ice ? orange : d.accent) : wet ? d.iron : d.clay
  const grip = ice ? seal : trade ? orange : publicRoom ? brass : dry ? d.clay : wet ? oiled : elm
  const post = wet || ice ? zinc : trade ? d.iron : blackened
  const shoulder = ice
    ? 0.618
    : trade
      ? 0.595
      : dry
        ? 0.562
        : publicRoom
          ? 0.533
          : wet
            ? 0.517
            : 0.55
  const depth = trade ? 0.079 : publicRoom ? 0.064 : 0.053
  const rail: Section[] = []

  // A returned collision plate on working decks. On snow and private
  // roofs the sloped apron is a thermal break with a metal drip edge.
  const boot = rise - 0.054
  const plated = trade || ice
  const outer = trade ? metal.grate(0x535956) : ice ? d.p.rib : d.accent
  const face = ice ? blackened : dry ? metal.satin(0x77594c) : d.iron
  const apron: Station[] = fine
    ? [
        [-depth, boot, outer],
        [-depth * 0.84, shoulder - 0.053, plated ? enamel : blackened],
        [-depth * 0.55, shoulder, plated ? zinc : saddle],
        [depth * 0.58, shoulder, plated ? seal : iron],
        [depth * 0.97, shoulder - 0.041, face],
        [depth * 0.664, boot, iron],
      ]
    : [
        [-depth, boot, outer],
        [-depth * 0.65, shoulder, saddle],
        [depth * 0.64, shoulder, face],
        [depth * 0.76, boot, iron],
      ]
  rail.push({ path: apron, open: true })

  // Keep the sightline open without leaving a child-sized opening.
  // Tension strands have smooth radial normals across their light
  // triangular sections. Use the lower grip at the clinic and library.
  const child = plots?.includes(1) || publicRoom
  const foot = trade ? 1.031 : publicRoom ? 1.054 : 1.061
  for (let i = 1; i <= 4; i++) {
    const helper = child && i === 2
    if (!fine && !helper && i !== 3) continue
    const y = shoulder + ((foot - shoulder) * i) / 5
    if (helper) {
      rail.push({
        path: [
          [-0.022, y - 0.024, post],
          [-0.027, y + 0.009, saddle],
          [-0.009, y + 0.031, grip],
          [0.024, y + 0.022, grip],
          [0.033, y - 0.007, post],
          [0.014, y - 0.024, saddle],
        ],
      })
    } else if (wet && fine && i === 3) {
      // The rounded face of the rope keeper is narrow enough to leave
      // a hand's clearance underneath the carved grip on the wet deck.
      rail.push({
        path: [
          [-0.021, y - 0.019, iron],
          [-0.025, y + 0.012, zinc],
          [-0.014, y + 0.021, enamel],
          [0.023, y + 0.02, zinc],
          [0.034, y + 0.003, seal],
          [0.029, y - 0.013, iron],
        ],
      })
    } else {
      const w = fine ? (trade && i === 3 ? 0.02 : ice ? 0.014 : 0.01) : 0.021
      const wire = trade && i === 3 ? saddle : wet || publicRoom ? blackened : metal.satin(0x70736d)
      rail.push({
        path: [
          [-0.891 * w, y - w, wire],
          [-0.891 * w, y + w, wire],
          [1.184 * w, y, wire],
        ],
        radiusAt: y,
      })
    }
  }
  // A deep rubber crash rail is keyed into the working side of the
  // post. Heated inner grips in ice country leave bare metal underneath.
  let hand: Station[]
  if (!fine)
    hand = [
      [-0.045, foot, post],
      [-0.045, 1.13, grip],
      [0.045, 1.13, post],
      [0.045, foot, iron],
    ]
  else if (trade)
    hand = [
      [-0.059, foot, seal],
      [-0.068, 1.081, seal],
      [-0.054, 1.114, post],
      [-0.027, 1.13, grip],
      [0.044, 1.13, grip],
      [0.058, 1.097, post],
      [0.041, foot, iron],
    ]
  else if (publicRoom)
    hand = [
      [-0.034, foot, iron],
      [-0.047, 1.078, saddle],
      [-0.043, 1.103, grip],
      [-0.022, 1.125, grip],
      [0.005, 1.13, grip],
      [0.031, 1.123, grip],
      [0.047, 1.101, grip],
      [0.043, 1.072, saddle],
      [0.023, foot, iron],
    ]
  else if (wet)
    hand = [
      [-0.024, foot, seal],
      [-0.047, 1.074, zinc],
      [-0.051, 1.101, grip],
      [-0.036, 1.123, grip],
      [0.006, 1.13, grip],
      [0.046, 1.127, grip],
      [0.064, 1.109, grip],
      [0.062, 1.086, saddle],
      [0.028, 1.066, iron],
    ]
  else
    hand = [
      [-0.028, foot, post],
      [-0.038, 1.081, ice ? seal : saddle],
      [-0.033, 1.111, grip],
      [-0.015, 1.128, grip],
      [0.009, 1.13, grip],
      [0.031, 1.119, grip],
      [0.039, 1.091, grip],
      [0.028, 1.067, iron],
    ]
  rail.push({ path: hand })
  return { rail, plots, trade, publicRoom, saddle, post, enamel, shoulder, foot }
}

export type Railing = ReturnType<typeof railing>
