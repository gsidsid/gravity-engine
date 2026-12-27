import type { PortTheme } from '../../berths/reserve'
import type { Eye } from '../../metropolis/intercity'
import type { Prototype, Streets } from '../../urban/batches'
import type { Works } from '../../port/kit'
import { span, bay } from './span'
import { dock, shaft, stay, pit, crown, stage } from './tower'
import { half, type Link } from './survey'

type SetOfParts = { floor: Prototype; door: Prototype; head: Prototype; core: Prototype; girder: Prototype }

/** Shared instanced assemblies. At distance the continuous extrusions
 * remain intact. Nearer the shaft, individual splices and chairs follow
 * the measured rise and intermediate bearings of this particular wall. */
export function connectorDraw(streets: Streets, theme: PortTheme, links: ReadonlyMap<number, Link>) {
  if (!links.size) return () => {}
  const sets: SetOfParts[] = []
  function recipe(lod: number) {
    const name = 'cliff transfer ' + lod + ' '
    const part = (id: string, draw: (g: Works, theme: PortTheme, lod: number) => void) =>
      streets.part(name + id, g => draw(g, theme, lod))
    const door = part('vestibule', dock)
    return {
      floor: part('passage', span),
      door,
      head: lod ? part('machine room', g => dock(g, theme, lod, true)) : door,
      core: part('caisson', shaft),
      girder: part('tie', stay),
    }
  }
  const distant = recipe(0)
  function ready(lod: number, d: number) {
    const k = sets[lod] ??= recipe(lod)
    // Queue the entire group together. Do not show a partial landing.
    const a = streets.request(k.floor, d), b = streets.request(k.door, d)
    const c = streets.request(k.core, d), e = streets.request(k.girder, d)
    const f = streets.request(k.head, d)
    return a && b && c && e && f ? k : undefined
  }
  function place(q: Link, eye: Eye) {
    const { x, y, z, c, s, rise, post, run, ties } = q
    const dx = eye.x - x, dz = eye.z - z, along = dx * s + dz * c
    const d2 = (dx * c - dz * s) ** 2 + Math.max(0, -along, along - run) ** 2 +
      Math.max(0, y - eye.y, eye.y - y - rise) ** 2
    if (d2 > 6780 ** 2 || (d2 > 312 ** 2 &&
      !streets.visible(x + s * run * .5, y + rise * .5, z + c * run * .5, (rise + run) * .5 + 9))) return
    const d = Math.sqrt(d2)
    const k = (d < 189 && ready(2, d + 16)) || (d < 916 && ready(1, d)) || distant
    const sx = x + s * post, sz = z + c * post
    streets.stand(k.door, sx, y, sz, c, s)
    streets.stand(k.head, sx, y + rise, sz, -c, -s)
    const travel = rise - pit - crown
    const n = k === distant ? 1 : Math.max(1, Math.round(travel / stage))
    const length = travel / n
    for (let i = 0; i < n; i++)
      streets.stand(k.core, sx, y + crown + (i + .5) * length, sz, c, s, 1, length / stage)
    const low = post - half, high = post + half
    const arm = (a: number, b: number, datum: number) => {
      const count = k === distant ? 1 : Math.max(1, Math.round((b - a) / bay))
      const width = (b - a) / count
      for (let i = 0; i < count; i++) {
        const p = a + (i + .5) * width
        streets.stand(k.floor, x + s * p, datum, z + c * p, c, s, 1, 1, width / bay)
      }
    }
    arm(0, low, y)
    arm(high, run, y + rise)
    const bearing = (run + q.keyway + high) * .5
    for (let i = 0; i < ties; i++)
      streets.stand(k.girder, x + s * bearing, y + rise - 32 - i * q.course, z + c * bearing,
        c, s, 1, 1, (run + q.keyway - high) / bay)
  }
  // Sectors are immutable after streets.prepare(). Skip empty plazas
  // without walking the tens of thousands of ordinary freight slots
  // again on every update.
  const district = new WeakMap<readonly number[], Link[]>()
  return (indices: readonly number[], eye: Eye) => {
    let list = district.get(indices)
    if (!list) {
      list = []
      for (const i of indices) {
        const q = links.get(i)
        if (q) list.push(q)
      }
      district.set(indices, list)
    }
    for (const q of list) place(q, eye)
  }
}
