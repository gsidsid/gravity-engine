import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { divider, promenade, rail, footway, rackCentre, rackHalfGauge, rackHead } from '../../citykit/mobility/passage'
import type { Coating, V } from '../../vessel/geometry'

// The roof pitch, reveal depth and sill line are part of the building code
// in each climate. The coastal gallery has broad clerestories, the polar
// gallery a double thermal waist, the canyon gallery a projecting sunbreak.
const codes = {
  alpine: {
    skin: metal.ceramic(0xc6c7bb),
    frame: metal.satin(0x677777),
    trim: metal.enamel(0x286568),
    pane: metal.glass(0x345357),
    glow: metal.optic(0x88e2ec),
    line: metal.grit(0xdaded2),
    base: 0.78,
    lintel: 2.98,
    lip: 0.19,
    step: 0.7,
    crown: 3.56,
  },
  ice: {
    skin: metal.enamel(0x819297),
    frame: metal.satin(0x474f56),
    trim: metal.amber(0xb85424),
    pane: metal.glass(0x213946),
    glow: metal.optic(0xffbd66),
    line: metal.grit(0xebb063),
    base: 1.12,
    lintel: 2.56,
    lip: 0.07,
    step: 1.02,
    crown: 3.68,
  },
  badlands: {
    skin: metal.ceramic(0xaf815d),
    frame: metal.satin(0x645146),
    trim: metal.enamel(0x8f3623),
    pane: metal.glass(0x3c3736),
    glow: metal.optic(0xffdc98),
    line: metal.grit(0xe1cba2),
    base: 0.88,
    lintel: 2.62,
    lip: 0.42,
    step: 0.26,
    crown: 3.44,
  },
}
export function section(w: number, kind: number, theme: PortTheme) {
  return { w, kind, theme, ...codes[theme] }
}
export type Section = ReturnType<typeof section>
export const rubber = metal.elastic(0x1b1e20),
  web = metal.carbon(0x383d3e),
  edge = metal.satin(0x919590)
const asphalt = metal.grit(0x444646),
  platform = metal.grit(0x797976),
  warning = metal.grit(0xc38c3a)
type Point = [x: number, y: number]
type Fold = [x: number, y: number, finish?: Coating]

// In section, trace the right half clockwise from the crown to the keel.
// Each run inherits the finish of its first point. Mirror the entire section
// including the normal. Paint lines are inlaid, never polygons over asphalt.
function roll(g: Works, rows: Fold[], rake = 0) {
  for (const side of [-1, 1]) {
    for (let j = 1; j < rows.length; j++) {
      const [a, b, m = web] = rows[j - 1],
        [c, d] = rows[j]
      const p = 50 - rake * Math.max(b, 0),
        q = 50 - rake * Math.max(d, 0)
      g.g.face(
        [
          [side * a, b, -p],
          [side * c, d, -q],
          [side * c, d, q],
          [side * a, b, p],
        ],
        m,
        [side * (b - d), c - a, 0],
      )
    }
  }
}

// Stop returning the shell at the two door openings. Join inner and outer
// skins with the same rake as the glazing so no end can show daylight.
function reveal(g: Works, inside: Point[], outside: Point[], rake: number, finish: Coating) {
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const at = ([x, y]: Point): V => [x * side, y, end * (50 - rake * y)]
      for (let j = 1; j < inside.length; j++) {
        g.g.face([at(inside[j - 1]), at(inside[j]), at(outside[j]), at(outside[j - 1])], finish, [0, 0, end])
      }
    }
}

// Two protected walkways connect the two public promenades. A folded
// crash wall, drainage channel and tactile strip replace the redundant
// outer traffic line. Its broad top is visible from the flight path.
function walkway(s:Section,near:boolean):Fold[]{
  const {skin,frame,trim,line,glow}=s
  const wall:Fold[]=[
    [5.78,0,line],[5.922,0,asphalt],[divider,0,web],[divider,.147,frame],
    [6.215,.242,skin],[6.215,.718,frame],[6.266,.769,trim],
    [6.266,.97,edge],[6.328,1.032,skin],[6.59,1.032,frame],[6.652,.97,web],
    [6.652,.428,edge],[6.605,.381,trim],[6.605,.247,skin],[promenade,.132,frame],
    [promenade,0,web],[6.992,0,edge],[7.04,0,platform],
    [7.183,0,warning],[7.415,0,platform],[8.607,0,edge],[8.684,0,web],
    [rail-.05,0,frame],
  ]
  if(near){
    wall.splice(6,2,[6.266,.769,trim],[6.266,.813,web],[6.24,.839,glow],
      [6.24,.89,web],[6.266,.916,trim],[6.266,.97,edge])
  }
  return wall
}

function highway(g: Works, s: Section, detail: boolean) {
  const { w, skin, frame, trim, line, glow } = s
  const shoulder = w - 0.86
  const deck: Fold[] = [
    [0, 0, asphalt],
    [0.065, 0, warning],
    [0.2, 0, asphalt],
  ]
  // Poured shoulder with an inward-recessed marker strip under the rail.
  // Badlands' deep lip keeps blowing grit off the light, polar castings
  // have a higher plinth as clearance for ploughs.
  const h = s.theme === 'ice' ? 0.78 : 0.61,
    lip = s.theme === 'badlands' ? 0.12 : 0.065
  // No weaving across a bridge. The wide section takes three lanes each
  // way, the narrower two, with the same 115 mm solid white divider.
  if(footway(0,w))deck.push(...walkway(s,detail))
  const lanes = footway(0,w)?1:w > 11 ? 3 : 2
  for (let j = 1; j < lanes; j++) {
    const centre = 0.2 + ((w - 1.75) * j) / lanes
    deck.push([centre - 0.0575, 0, line], [centre + 0.0575, 0, asphalt])
  }
  if(!footway(0,w)){
    deck.push([w - 1.55, 0, line], [w - 1.39, 0, asphalt])
    if (detail) deck.push([shoulder - 0.24, 0, rubber], [shoulder - 0.18, 0, web])
  }
  deck.push(
    [shoulder, 0, frame],
    [shoulder, 0.17, skin],
    [w - 0.59, h, frame],
    [w - 0.59 + lip, h, rubber],
    [w - 0.59 + lip, h + 0.05, glow],
    [w - 0.59 + lip, h + 0.103, web],
    [w - 0.59, h + 0.153, skin],
    [w - 0.59, 1.053, frame],
    [w - 0.51, 1.133, skin],
    [w - 0.12, 1.133, edge],
    [w, 1.024, skin],
    [w, 0.45, trim],
    [w, 0.28, frame],
    [w - 0.14, 0.16, web],
    [w - 0.14, -0.04, frame],
    [w, -0.12, skin],
    [w, -0.53, frame],
    [w - 1.26, -1.31, web],
    [w - 2.52, -1.31, frame],
    [w - 2.89, -0.77, web],
    [0, -0.77],
  )
  roll(g, deck)
  // Chamfered closed noses on the upper and lower rail, split through
  // the recess instead of triangulating a concave outline as one fan.
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const cap = (m: Coating, ...row: Point[]) =>
        g.g.face(
          row.map(([x, y]) => [side * x, y, 50 * end]),
          m,
          [0, 0, end],
        )
      if(footway(0,w)){
        cap(frame,[divider,0],[divider,.147],[6.215,.242],[6.605,.247],[promenade,.132],[promenade,0])
        cap(skin,[6.215,.242],[6.215,.718],[6.266,.769],[6.652,.769],[6.652,.428],[6.605,.381],[6.605,.247])
        if(detail)cap(web,[6.266,.813],[6.24,.839],[6.24,.89],[6.266,.916])
        cap(frame,[6.266,.769],[6.266,.97],[6.328,1.032],[6.59,1.032],[6.652,.97],[6.652,.769])
      }
      cap(frame, [shoulder, 0], [shoulder, 0.17], [w - 0.14, 0.16], [w - 0.14, 0])
      cap(frame, [shoulder, 0.17], [w - 0.59, h], [w, h], [w, 0.28], [w - 0.14, 0.16])
      cap(
        web,
        [w, h + 0.153],
        [w, h],
        [w - 0.59 + lip, h],
        [w - 0.59 + lip, h + 0.103],
        [w - 0.59, h + 0.153],
      )
      cap(
        skin,
        [w - 0.59, h + 0.153],
        [w - 0.59, 1.053],
        [w - 0.51, 1.133],
        [w - 0.12, 1.133],
        [w, 1.024],
        [w, h + 0.153],
      )
    }
}

// Each thrust line leaves the bottom of the steel edge beam, deepens
// towards the centre of the span, and returns into the opposite shoe.
function sling(g: Works, s: Section, detail: boolean) {
  const { w, kind, frame, trim } = s
  const x = w - (kind === 0 ? 1.89 : 1.16)
  const r = kind === 0 ? 0.38 : 0.19
  const start = kind === 0 ? -1.26 : -0.89
  const depth = kind === 0 ? 2.61 : 1.32
  const steps = detail ? 16 : 4
  for (const side of [-1, 1]) {
    let last: V[] = []
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        z = 100 * t - 50,
        y = start - 4 * depth * t * (1 - t)
      const q: V[] = [
        [x - r, y + 0.14, z],
        [x + r, y + 0.14, z],
        [x + r, y - 0.24, z],
        [x - r, y - 0.24, z],
      ]
      for (const p of q) p[0] *= side
      if (j === 0 || j === steps) g.g.face(q, web, [0, 0, j === 0 ? -1 : 1])
      if (j) {
        const hint: V[] = [
          [0, 1, 0],
          [side, 0, 0],
          [0, -1, 0],
          [-side, 0, 0],
        ]
        for (let k = 0; k < 4; k++) {
          const b = (k + 1) % 4
          g.g.face([last[k], last[b], q[b], q[k]], k === 1 ? trim : frame, hint[k])
        }
      }
      if (j > 0 && j < steps && j % (steps / 4) === 0) {
        // Hangers are plate webs rather than round wires stretched along z.
        const a = side * (x - 0.12),
          b = side * (x + 0.12)
        if (detail) {
          g.g.beam(frame, [side * x, y, z], [side * x, start, z], 0.22, 0.18, 0.026)
          for (const v of [start - 0.11, y + 0.18]) g.g.box(edge, [side * x, v, z], [0.38, 0.12, 0.35], 0.024)
        } else {
          const v: V[] = [
            [a, y, z - 0.094],
            [b, y, z - 0.094],
            [b, y, z + 0.094],
            [a, y, z + 0.094],
          ]
          for (let k = 0; k < 4; k++) {
            const u = v[k],
              q = v[(k + 1) % 4]
            g.g.face([u, q, [q[0], start, q[2]], [u[0], start, u[2]]], frame, [
              u[0] + q[0] - 2 * side * x,
              0,
              u[2] + q[2] - 2 * z,
            ])
          }
        }
      }
      last = q
    }
  }
}

// Fold a pressure cap from the sill up to the sunbreak. The rear edge
// is embedded in the pane, the crest broadens where the load enters the
// roof. The narrow clamped centre is a return on the same section.
function fins(g: Works, s: Section, detail: boolean) {
  const { theme, w, lip, base, lintel, frame, trim } = s
  const tilt = theme === 'badlands' ? 3.4 : theme === 'alpine' ? -1.92 : 0
  const stations = detail ? [-18, -9, 0, 9, 18] : [-15, 15]
  for (const side of [-1, 1])
    for (const z of stations) {
      const top = z + Math.sign(z) * tilt
      const a = side * (w - 0.29 - lip),
        b = side * (w - 0.12)
      const r = theme === 'ice' ? 0.42 : 0.26
      const path = (v: number, y: number): V[] => [
        [a, y, v - r],
        [b, y, v - r * 0.55],
        [b, y, v + r * 0.55],
        [a, y, v + r],
      ]
      const p = path(z, base),
        q = path(top, lintel - 0.1)
      for (let j = 0; j < 3; j++)
        g.g.face([p[j], q[j], q[j + 1], p[j + 1]], j === 1 ? trim : frame, [j === 1 ? side : 0, 0, j - 1])
      if (detail) {
        g.g.face(p, frame, [0, -1, 0])
        g.g.face(q, frame, [0, 1, 0])
      }
    }
}

// Leave a central service walk between the rack drives. Lay the warning
// inlay in the slab itself. The track feet sit just beyond the inlay.
function serviceStrip(w: number): Fold[] {
  const stop = rackCentre(w) - rackHalfGauge - .16
  return [
    [0, 0, platform], [stop - .32, 0, edge], [stop - .266, 0, warning],
    [stop - .084, 0, rubber], [stop, 0, asphalt],
  ]
}

function racks(g: Works, s: Section, detail: boolean) {
  const centre = rackCentre(s.w)
  function close(points: Point[], m: Coating) {
    for (const hand of [-1, 1]) for (const end of [-1, 1])
      g.g.face(points.map(([x,y]): V => [hand*x,y,50*end]),m,[0,0,end])
  }
  for (const offset of [-rackHalfGauge, rackHalfGauge]) {
    const x = centre + offset
    roll(g, [
      [x - .16, 0, web], [x - .065, .095, s.frame],
      [x - .065, rackHead, edge], [x + .065, rackHead, s.frame],
      [x + .065, .095, web], [x + .16, 0],
    ])
    close([[x-.16,0],[x-.065,.095],[x+.065,.095],[x+.16,0]],web)
    close([[x-.065,.095],[x-.065,rackHead],[x+.065,rackHead],[x+.065,.095]],s.frame)
  }
  // The toothed rack seats between the wheel rails, below their crowns.
  roll(g, [
    [centre-.158,0,s.frame], [centre-.114,.079,web],
    [centre+.114,.079,s.frame], [centre+.158,0],
  ])
  close([[centre-.158,0],[centre-.114,.079],[centre+.114,.079],[centre+.158,0]],web)
  if (detail) for (const side of [-1, 1]) for (let j=0; j<160; j++)
    g.g.box(edge,[side*centre,.101,(j+.5)*.625-50],[.188,.076,.233])
}

export function gallery(g: Works, s: Section, detail: boolean) {
  const { w, skin, frame, trim, pane, line, glow, base, lintel, step, crown, lip, kind } = s
  const incline = kind === 2
  const rake = incline ? 7.5 : 0
  const inner = w - 0.76,
    glass = w - 0.29 - lip,
    eave = w - step
  const slab: Fold[] = [
    ...(incline ? serviceStrip(w) : [
      [0, 0, platform],
      [inner - 0.46, 0, line],
      [inner - 0.33, 0, platform],
    ] as Fold[]),
    [w, 0, frame],
    [w, -0.39, skin],
    [w - 1, incline ? -0.78 : -0.96, frame],
    [w - 1.56, incline ? -0.78 : -0.96, web],
    [0, -0.48],
  ]
  roll(g, slab)
  const roof: Fold[] = [
    [0, crown, skin],
    [eave, crown, frame],
    [w, lintel + 0.16, skin],
    [w, lintel, web],
    [glass, lintel - 0.1, pane],
    [glass, base, frame],
    [w - 0.09, base - 0.09, trim],
    [w - 0.09, base - 0.24, skin],
    [w - 0.09, 0.19, frame],
    [w, 0],
  ]
  if (detail) {
    roof.splice(1, 0, [eave - 0.43, crown, web], [eave - 0.38, crown, trim])
    if (s.theme === 'ice') roof.splice(6, 0, [glass, 2.07, edge], [glass, 1.99, pane])
  }
  roll(g, roof, rake)
  fins(g, s, detail)
  // Trace the interior from the floor upward. Rounded window reveals and
  // cove lighting lie behind the handrails, below the insulated roof.
  const ceiling: Fold[] = [
    [inner, 0, frame],
    [inner, 0.23, skin],
    [inner, base, pane],
    [inner, lintel - 0.1, glow],
    [inner, lintel, web],
    [inner - 0.18, lintel + 0.07, frame],
    [Math.min(eave, inner - 0.32), crown - 0.28, skin],
    [0, crown - 0.28],
  ]
  roll(g, ceiling, rake)
  // Corresponding corners on the jamb and the hood. Each reveal is a
  // convex strip even where the outer moulding projects beyond the pane.
  const ix = Math.min(eave, inner - 0.32)
  reveal(
    g,
    [
      [inner, 0],
      [inner, 0.19],
      [inner, base - 0.09],
      [inner, base],
      [inner, lintel - 0.1],
      [inner, lintel],
      [inner - 0.18, lintel + 0.07],
      [ix, crown - 0.28],
      [0, crown - 0.28],
    ],
    [
      [w, 0],
      [w - 0.09, 0.19],
      [w - 0.09, base - 0.09],
      [glass, base],
      [glass, lintel - 0.1],
      [w, lintel],
      [w, lintel + 0.16],
      [eave, crown],
      [0, crown],
    ],
    rake,
    frame,
  )

  if (incline) racks(g, s, detail)
  if (detail) {
    for (const side of [-1, 1]) {
      const x = side * (inner - 0.104),
        z = 50 - rake * 1.04
      g.g.pipe(edge, [x, 1.04, -z], [x, 1.04, z], 0.049, 12)
      // A supporting return along the sill leaves no floating rail.
      rollSide(g, side, inner, rake)
    }
  }
}

function rollSide(g: Works, side: number, inner: number, rake: number) {
  const a = side * inner,
    b = side * (inner - 0.105)
  const z = 50 - rake * 1.04
  g.g.face(
    [
      [a, 1.04, -z],
      [a, 1.04, z],
      [b, 1.04, z],
      [b, 1.04, -z],
    ],
    web,
    [0, 1, 0],
  )
}

export function crossing(g: Works, s: Section, detail: boolean) {
  if (s.kind === 0) highway(g, s, detail)
  else gallery(g, s, detail)
  if (s.kind !== 2) sling(g, s, detail)
}

export function silhouette(g: Works, s: Section) {
  const { w, kind, skin, frame, trim, pane, lintel, step, crown, base } = s
  if (kind === 0) {
    roll(g, [
      [0, 0, asphalt],
      ...(footway(kind,w)?[
        [5.78,0,s.line],[5.922,0,asphalt],[divider,0,frame],[6.28,1.032,skin],
        [6.55,1.032,frame],[promenade,0,platform],[rail,0,skin],
      ] as Fold[]:[]),
      [w - 0.68, 0, skin],
      [w - 0.57, 1.13, frame],
      [w, 1.13, trim],
      [w, -0.53, frame],
      [w - 1.3, -1.31, web],
      [0, -1.31],
    ])
  } else {
    roll(
      g,
      [
        [0, crown, skin],
        [w - step, crown, frame],
        [w, lintel, pane],
        [w, base, trim],
        [w, 0],
      ],
      kind === 2 ? 7.5 : 0,
    )
    roll(g, [
      ...(kind === 2 ? serviceStrip(w) : [[0, 0, platform]] as Fold[]),
      [w, 0, frame],
      [w, -0.52, web],
      [0, -0.52],
    ])
    if (kind === 2) racks(g, s, false)
  }
}
