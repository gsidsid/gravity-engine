import { stringPitch, alleyPitch } from './solar'
import { roofPlanes, thermalRun, type Roof } from './rooftops'
import type { WorldKey } from '../simulation/worlds'
import type { District } from '../simulation/sites'
import type { Lot } from './survey'
import { shape, radius, type Family, type Stage } from './works'
import { units as keys, parts, type Unit } from './hardware'
import type { Role } from './engineering'

type Add = (family: Family, id: number, stage: Stage, lot: Lot) => void

export function workshops(world: WorldKey, add: Add) {
  // Guard the instance allocation before expanding a malformed chart.
  // A full table has three matrix and stamp pairs, 240 bytes in total.
  // A chart of 65,536 tables already occupies over 15 MiB in GPU buffers.
  let tables = 0
  const roofs = new Map<string, Roof[]>()
  const drawings = new Map<string, ReturnType<typeof shape>>()
  function solid(role: Role, alt: number) {
    const key = role + alt
    let mesh = drawings.get(key)
    if (!mesh) drawings.set(key, (mesh = shape(role, alt, 'mass', world)))
    return mesh
  }
  function place(
    unit: Unit,
    lot: Lot,
    x: number,
    z: number,
    base: number,
    turn: number,
    stage: Stage,
    height?: number,
  ) {
    const id = keys.indexOf(unit),
      [w, h, d] = parts[id].size
    const across = Math.abs(Math.sin(turn)) > 0.5
    const u = (across ? d : w) * 0.5,
      v = (across ? w : d) * 0.5
    const [a, b, hx, hz, top] = lot.block
    if (
      Math.abs(x - a) + u > hx + 0.001 ||
      Math.abs(z - b) + v > hz + 0.001 ||
      base + (height ?? h) > lot.base + top + 0.001
    )
      return
    add('equipment', id, stage, {
      ...lot,
      base,
      turn,
      embedded: false,
      block: [x, z, u, v, height ?? h],
    })
  }

  // A PV farm has a common alignment and a continuous service alley. The
  // receiving head, channel, inverter cabinet and string occupy their own
  // clear dimensions. Surplus land is kept free for access and drainage.
  function bank(lot: Lot) {
    const [x, z, u, v, h] = lot.block
    const columns = Math.max(0, Math.floor((2 * u - 19.7) / stringPitch))
    const rows = Math.max(0, Math.floor((2 * v - 1.3) / alleyPitch))
    tables += columns * rows
    if (tables > 65536) throw new RangeError('Array exceeds available table capacity')
    const grade = lot.base - 3.03
    const street = x - u + 8.1
    place('converter', lot, street, z, grade, 0, 'mass')
    place('controls', lot, street, z, grade, 0, 'services')
    if (h > 9.23) {
      place('mast', lot, street, z, grade + 6.06, 0, 'mass', h - 9.23)
      const top = lot.base + h - 6.2
      place('repeater', lot, street, z, top, 0, 'mass')
      place('aerial', lot, street, z, top, 0, 'services')
      const steps = Math.floor((h - 9.23) / 0.3)
      const flights = Math.floor(steps / 16)
      for (let i = 0; i < flights; i++)
        place('climb', lot, street, z, top - 4.8 * (i + 1), 0, 'services')
      for (let i = flights * 16; i < steps; i++)
        place('rung', lot, street, z, top - 0.3 * (i + 1), 0, 'services')
    }
    // Preserve entire strings, discarding partial tables at the ends.
    for (let i = 0; i < columns; i++) {
      const cx = x + 9.85 + stringPitch * (i - 0.5 * (columns - 1))
      for (let j = 0; j < rows; j++) {
        const cz = z + alleyPitch * (j - 0.5 * (rows - 1))
        place('rack', lot, cx, cz, grade, 0, 'mass')
        place('racking', lot, cx, cz, grade, 0, 'fittings')
        place('wiring', lot, cx, cz, grade, 0, 'services')
      }
    }
  }

  // Intersect the installed design, at shoulder height, on three axes
  // through the entrance. The contact plane depends on the uncut depth
  // of each stepped facade and on which direction the street arrives.
  function contact(
    body: Lot,
    role: Role,
    alt: number,
    turn: number,
    half: number,
    rise = 2.27,
    lateral = 0,
    bearing = false,
  ) {
    const { pos, idx } = solid(role, alt)
    const [, , u, v, h] = body.block
    const dir = body.turn - turn,
      c = Math.cos(dir),
      s = Math.sin(dir)
    const across = Math.abs(Math.sin(body.turn)) > 0.5
    const dx = (across ? v : u) / radius,
      dz = (across ? u : v) / radius
    const y = radius * ((2 * rise) / (h + 3.42) - 1)
    const samples = [lateral - half * 0.86, lateral, lateral + half * 0.86],
      before = [Infinity, Infinity, Infinity]
    for (let k = 0; k < idx.length; k += 3) {
      let first = true,
        x0 = 0,
        z0 = 0
      for (let i = 0; i < 3; i++) {
        const a = idx[k + i] * 3,
          b = idx[k + ((i + 1) % 3)] * 3
        if (pos[a + 1] < y === pos[b + 1] < y) continue
        const t = (y - pos[a + 1]) / (pos[b + 1] - pos[a + 1])
        const x = (pos[a] + (pos[b] - pos[a]) * t) * dx,
          z = (pos[a + 2] + (pos[b + 2] - pos[a + 2]) * t) * dz
        const width = c * x + s * z,
          distance = -s * x + c * z
        if (first) {
          x0 = width
          z0 = distance
          first = false
          continue
        }
        if (Math.abs(width - x0) < 0.001) break
        for (let j = 0; j < 3; j++) {
          const u = (samples[j] - x0) / (width - x0)
          if (u >= 0 && u <= 1) before[j] = Math.min(before[j], z0 + u * (distance - z0))
        }
      }
    }
    if (bearing && Number.isFinite(before[1])) return before[1]
    const hits = before.filter(Number.isFinite)
    // An open handling yard may have no occupied frontage on this axis.
    // Keep the office beside its loading lane rather than bisecting the yard.
    return hits.length ? Math.max(...hits) : undefined
  }

  // A passage may meet a raking wall or an inset floor. Intersect its
  // centreline with the installed mass, then sink the bearing into that
  // face. A blind continuation to the lot centre can emerge through the
  // windows of a different elevation on an asymmetric structure.
  function bearing(
    body: Lot,
    role: Role,
    alt: number,
    axis: 0 | 1,
    edge: number,
    cross: number,
    width: number,
    h: number,
  ) {
    const sign = Math.sign(body.block[axis] - edge)
    const turn = axis === 0 ? sign * Math.PI * 0.5 : sign > 0 ? 0 : Math.PI
    const lateral = (cross - body.block[1 - axis]) * (axis === 0 ? -sign : sign)
    const room = Math.abs(body.block[axis] - edge)
    // The journal receiving a gantry footbridge lies outside the crane
    // stroke. An open court has no facade for a centreline ray to hit.
    if (role === 'yards') return body.block[axis] - sign * body.block[axis + 2] * .886
    let embed = 1.34
    if (role !== 'array') {
      for (const level of [0.901, 0.823, 0.697, 0.471]) {
        const point = contact(body, role, alt, turn, width * 0.67, (h + 3.42) * level, lateral, true)
        if (point !== undefined) {
          embed = room + point + 1.45
          break
        }
      }
    }
    return edge + sign * Math.min(room, Math.max(1.34, embed))
  }

  // Hold a shallow entrance court in the actual footprint. This puts the
  // sill exactly where the approach line ends and keeps even the nearest
  // car and light standards inside their measured obstruction.
  function forecourt(lot: Lot, turn: number, role: Role, alt: number) {
    const [x, z, u, v, h] = lot.block
    const c = Math.cos(turn),
      s = Math.sin(turn)
    const w = Math.abs(s) > 0.5 ? v : u,
      d = Math.abs(s) > 0.5 ? u : v
    if (w < 7.48 || d < 9 || h < 5) return lot
    const across = (a: number, b: number) => x + c * a + s * b
    const along = (a: number, b: number) => z - s * a + c * b
    const publicBay = role === 'habitat' && !lot.outpost
    const annex = publicBay && alt >= 5
    const staffed = publicBay && w >= 22.28 && d >= 12.5 && !annex
    const wide =
      w >= 25 && d >= 15 && !lot.outpost && (role === 'cargo' || role === 'plant' || role === 'yards')
    const half = staffed ? 22.08 : wide ? 23.14 : Math.min(w - 0.19, role === 'habitat' ? 10.87 : 7.41)
    const stand =
      (Math.floor(lot.tint * 61) + (w >= 25 ? 1 : 0)) % 3 === 0
        ? lot
        : { ...lot, parked: true as const }
    const at = (unit: Unit, front: number, level: number, angle: number, stage: Stage, offset = 0) =>
      place(
        unit,
        stand,
        across(offset, front - d),
        along(offset, front - d),
        lot.base - 3 + level,
        turn + angle,
        stage,
      )
    // The entrance of a low hotel or shuttle station faces its street.
    // In a broad tower both public bays flank a staffed delivery lock.
    const arcade = (x: number, passengers: boolean) => {
      at(passengers ? 'platform' : 'lobby', 4.23, 0, 0, 'fittings', x)
      at(passengers ? 'dispatch' : 'concierge', 4.23, 0, 0, 'services', x)
    }
    if (annex) arcade(0, alt === 5)
    else {
      at('stall', 4.07, 0, 0, 'fittings')
      at('approach', 4.07, 0, 0, 'services')
      at('service', 6.98, 0.083, 0, 'fittings')
      at('locks', 6.98, 0.083, 0, 'services')
      at('ID', 5.964, 3.184, 0, 'services', 3.98)
      if (stand.parked) {
        at('distantVan', 1.76, 0.081, Math.PI * 0.5, 'fittings', 3.44)
        at('van', 1.76, 0.081, Math.PI * 0.5, 'services', 3.44)
      }
      if (staffed) {
        arcade(-14.692, false)
        arcade(14.692, true)
      }
    }
    if (wide)
      for (const side of [-1, 1]) {
        const a = 16.92 * side,
          post = { ...lot, tint: (lot.tint + side * 0.25 + 1) % 1 }
        place(
          'freight',
          post,
          across(a, 6.98 - d),
          along(a, 6.98 - d),
          lot.base - 2.917,
          turn,
          'fittings',
        )
        place('stall', post, across(a, 4.07 - d), along(a, 4.07 - d), lot.base - 3, turn, 'fittings')
      }
    const cut = Math.min(7.31, d * 0.66)
    // Face the freight hall's public doors towards its forecourt. Keep
    // the opposite transfer rail on the protected service elevation.
    const face = role === 'cargo' && Math.cos(turn - lot.turn) > .5 ? lot.turn + Math.PI : lot.turn
    const body = {
      ...lot,
      turn: face,
      block: [
        x + s * cut * 0.5,
        z + c * cut * 0.5,
        u - Math.abs(s) * cut * 0.5,
        v - Math.abs(c) * cut * 0.5,
        h,
      ] as Lot['block'],
    }
    const hit = role === 'yards' ? -(d - cut * .5) * .877 : contact(body, role, alt, turn, half)
    const front = 7.73,
      back = Math.min(
        2 * d - 0.05,
        hit === undefined ? 16.36 : Math.max(11.98, d + cut * 0.5 + hit + 1.45),
      )
    const middle = (front + back) * 0.5 - d,
      depth = (back - front) * 0.5
    const midX = across(0, middle),
      midZ = along(0, middle)
    const span = Math.abs(s) > 0.5
    add('apron', 2, 'mass', {
      ...lot,
      turn,
      block: [midX, midZ, span ? depth : half, span ? half : depth, 1.976],
    })
    return body
  }

  function mount(lot: Lot, role: Role, alt: number) {
    const [x, z, u, v, h] = lot.block
    const rise = h + 3.42
    const c = Math.cos(lot.turn),
      s = Math.sin(lot.turn)
    const w = Math.abs(s) > 0.5 ? v : u,
      d = Math.abs(s) > 0.5 ? u : v
    const across = (a: number, b: number) => x + c * a + s * b
    const along = (a: number, b: number) => z - s * a + c * b
    if (role === 'power' && alt < 2) {
      const level = lot.base - 3.42 + rise * 0.906
      place('pier', lot, x, z, level, 0, 'mass')
      place('grating', lot, x, z, level, 0, 'services')
      place('fan', lot, x, z, level + 0.55, 0, 'motion')
      return
    }
    if (role === 'yards') return
    const key = role + alt
    let planes = roofs.get(key)
    if (!planes) roofs.set(key, (planes = roofPlanes(solid(role, alt), radius)))
    const installed: [number, number, number][] = []
    for (const plane of planes) {
      const y = lot.base - 3.42 + plane.top * rise - 0.13
      if (y > lot.base + h - 2.16) continue
      const run = thermalRun(plane, w, d, Math.min(5, 7 - installed.length), installed, y)
      for (const [a, b] of run) {
        place('roof', lot, across(a, b), along(a, b), y, lot.turn, 'fittings')
        place('filters', lot, across(a, b), along(a, b), y, lot.turn, 'services')
        installed.push([a, y, b])
        if (installed.length === 7) return
      }
    }
  }

  function pad(d: District, tile: number) {
    if (!d.pad || !d.hub) return
    const [x, z] = d.hub,
      r = d.pad
    const turn=d.stop?Math.atan2(d.stop[0]-x,d.stop[1]-z):0
    if(d.stop && d.openGround && (r===24 || r===32)){
      // Local +Z is the protected pedestrian link to the service stop.
      // Use the same turn for each physical guide and its printed socket.
      const addPart=(key:Unit,u:number,v:number,angle:number,level:Stage)=>{
        const id=keys.indexOf(key), [w,h,a]=parts[id].size
        const c=Math.cos(turn),s=Math.sin(turn)
        const ca=Math.abs(Math.cos(angle+turn)),sa=Math.abs(Math.sin(angle+turn))
        add('equipment',id,level,{tile,base:d.base-3,turn:angle+turn,tint:.629,
          dimensions:[w/2,a/2],block:[x+c*u+s*v,z-s*u+c*v,(ca*w+sa*a)/2,(sa*w+ca*a)/2,h]})
      }
      for(const sign of [-1,1]){
        for(const k of [-1,1]){
          const dist=r*.231*k,along=sign*(r-1.617)
          for(const id of ['guideLight','guideDetail'] as const){
            const stage=id==='guideLight'?'fittings':'services'
            addPart(id,dist,along,0,stage)
            addPart(id,along,dist,Math.PI/2,stage)
          }
        }
      }
      addPart('powerCart',5.71,r+1.648,Math.PI,'fittings')
      addPart('powerDetail',5.71,r+1.648,Math.PI,'services')
    }
    add('equipment', keys.indexOf('pad'), 'mass', {
      tile,
      base: d.base - 3,
      turn,
      tint: (d.seed % 977) / 977,
      block: [x, z, r, r, 0.059],
    })
  }
  return { bank, mount, pad, forecourt, bearing }
}
