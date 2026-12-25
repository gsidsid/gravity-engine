import type { Part, Pod } from '../simulation/schema'
import { defaultHull, pressureBody } from '../vessel/shape'
import { wing, fin } from '../vessel/outfit'
import { drives } from '../vessel/drives'
import { bay } from '../vessel/hull'
import { pressure, type Skin } from '../vessel/skin'

type P = [number, number]
type Zone = 0 | 1 | 2 | 3
// In pilot display axes a +X nose points up. Project the actual Kestrel
// loft, aerofoils, hatch and thrust origins in metres. The simplified
// nacelles and windows remain legible at a displayed span of 60–90 px.
// Four uniform thermal readings are available, not a per-tile simulation.
function outline(points: P[]) {
  const path = new Path2D()
  path.moveTo(...points[0])
  for (const p of points.slice(1)) path.lineTo(...p)
  path.closePath()
  return path
}
function face(surface: Skin) {
  const points: P[] = []
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 12; j++) {
      const t = j / 12
      const [x, , z] = surface(
        i === 0 ? t : i === 2 ? 1 - t : i === 1 ? 1 : 0,
        i === 1 ? t : i === 3 ? 1 - t : i === 2 ? 1 : 0,
      )
      points.push([z, -x])
    }
  }
  return outline(points)
}
const signs = [-1, 1]
function planform() {
  const body = pressureBody(defaultHull)
  const shell = (a: number, b: number) => {
    const right = Array.from({ length: 16 }, (_, i): P => {
      const x = a + ((b - a) * i) / 15
      return [body(x).width / 2, -x]
    })
    return outline([...right, ...right.reverse().map(([z, y]): P => [-z, y])])
  }
  const nozzles = drives.map(([[x, , z], radius]) => {
    const r = radius * 1.18
    return outline([
      [z - r, -x],
      [z - r, -x - 2.1],
      [z + r, -x - 2.1],
      [z + r, -x],
    ])
  })
  const panes = signs.map((s) =>
    outline([
      [0.14 * s, -10.72],
      [1.4 * s, -10.18],
      [2.04 * s, -9.21],
      [2.48 * s, -5.81],
      [1.5 * s, -8.6],
      [0.14 * s, -9.62],
    ]),
  )
  const shrouds = signs.map((s) => {
    const p = new Path2D()
    p.moveTo(2.11 * s, -4.57)
    p.bezierCurveTo(2.72 * s, -2.6, 7.64 * s, 2.1, 6.04 * s, 10)
    p.lineTo(3.03 * s, 10)
    p.lineTo(2.47 * s, 4.23)
    p.closePath()
    return p
  })
  return {
    nose: shell(11.883, 9.35),
    cabin: shell(9.35, 4.32),
    tail: shell(-4.78, -9.32),
    center: shell(4.32, -4.78),
    wings: signs.map((s) => face(wing(s, 1, defaultHull))),
    fins: signs.map((s) => face(fin(s, 1))),
    payload: signs.map((s) => face(bay(pressure(body, s)))),
    nozzles,
    panes,
    shrouds,
  }
}
let stock: ReturnType<typeof planform> | undefined

export function thermalMap(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pod: Pod,
  parts: (Part | undefined)[],
  heat: string[],
  hull: string[],
) {
  const shape = (stock ??= planform())
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.lineWidth = 0.83 / scale
  c.lineJoin = 'round'
  function paint(path: Path2D, zone?: Zone) {
    const part = zone !== undefined ? parts[zone] : undefined
    const colour = zone === undefined ? '#7b9396' : heat[zone]
    c.strokeStyle = zone !== undefined && part && part.integrity < 0.999 ? hull[zone] : colour
    c.fillStyle =
      zone === undefined
        ? '#182023'
        : !part
          ? '#101c21'
          : colour +
            (part.heat >= 0.8 ? 'da' : part.heat >= 0.5 ? 'ae' : part.heat >= 0.25 ? '65' : '36')
    c.fill(path)
    c.stroke(path)
  }
  shape.wings.forEach((p) => paint(p))
  shape.shrouds.forEach((p) => paint(p, 3))
  shape.nozzles.forEach((p) => paint(p, 3))
  shape.fins.forEach((p) => paint(p))
  paint(shape.tail, 3)
  paint(shape.center)
  paint(shape.cabin, 1)
  paint(shape.nose, 0)
  shape.payload.forEach((p) => paint(p, 2))
  c.strokeStyle = '#10161a'
  c.fillStyle = '#080a0c'
  for (const p of shape.panes) c.fill(p)
  c.beginPath()
  if (pod === 'survey') {
    c.arc(0, -1.23, 1.27, 0, Math.PI * 2)
    c.moveTo(-5.19, 3.5)
    c.lineTo(0, 2.72)
    c.lineTo(5.19, 3.5)
  } else if (pod === 'freight') {
    for (const y of [-2.4, -0.43, 1.65]) {
      c.moveTo(-2.35, y)
      c.lineTo(2.35, y)
    }
  } else {
    for (const x of [-1.3, 1.3]) {
      c.moveTo(x, -3.27)
      c.lineTo(x, 3.52)
    }
  }
  c.stroke()
  c.restore()
}
