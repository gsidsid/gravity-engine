import { backlots } from '../citykit/landscape/backlots'
import { plantBacklots } from '../citykit/landscape/plan'
import { arcadeLinks } from '../citykit/access/frostArches'
import { walkWidth } from '../citykit/access/frostWalks'
import { registerWinterSeats } from '../citykit/access/frostSites'
import type { ReturnLight } from '../citykit/tenants/returnsPlan'
import { postAccess } from '../citykit/merchants/postAccess'
import { circulation } from '../citykit/access/routes'
import { garagePlot } from '../citykit/garages/plan'
import type { Collector } from '../citykit/tenants/returnsFilm'
import { streetInventory, streetServices } from '../citykit/streetside/strip'
import { entrance } from '../citykit/transfers'
import { pedestrianTrail } from '../citykit/transfers/trail'
import { bookRepair, repairStock } from '../citykit/kerbs/closure'
import { boardingFixtures } from '../citykit/harbours/localair/locations'
import { streetEntrance } from '../citykit/mobility/interchanges'
import { reserves } from '../citykit/mobility/survey'
import { forecourt } from '../citykit/layers/forecourt'
import { taskFitting } from '../citykit/market/taskFitting'
import { shopSign } from '../citykit/tenants/streets'
import { profile, silhouette } from './promenade/profiles'
import { population } from '../citykit/population/index'
import { occupy } from '../citykit/population/place'
import { serviceLayers, layerSeats, roofCircuit } from '../citykit/layers'
import { frontage, receiving } from './promenade/access'
import { neighbors, porches } from './promenade/porches'
import { equipment } from './promenade/equipment'
import { setback } from './pavement/survey'
import { reservePiers } from './motorways/section'
import { way, across } from './pavement/surface'
import { districts, type Scene } from './promenade/districts'
import type { PortTheme } from '../berths/reserve'
import { cityKit, type CityAsset } from '../citykit'
import { marketDrawing } from '../citykit/civic/marketDistance'
import { marketParts, siteMarket } from '../citykit/civic/marketSites'
import { address, type Capital, type Ward } from './chart'
import { roofPlan } from './roofs'
import type { Eye } from '../metropolis/intercity'
import type { Prototype, Streets } from './batches'
import type { Works } from '../port/kit'
import { canopy } from './canopies'
import { lantern } from './lantern'
import { marquee } from './marquees'

export type Piece = {
  salt?: number
  /** A stable identity for instancing alternate shells on the same public stop. */
  model?: string
  /** Components sharing this measured foundation and clearance. */
  stock?: readonly string[]
  inspect?: boolean
  /** A fitted distant model already contains the complete intermediate drawing. */
  sameBody?: boolean
  /** Attended position inside a covered site, in customer-facing axes. */
  visitor?: readonly [x: number, z: number]
  window?: ReturnLight
  floor?: boolean
  shop?: boolean
  id: string
  width: number
  depth: number
  height: number
  clear: readonly number[]
  build: (g: Works, near: boolean) => void
  radius: number
  far?: (g: Works) => void
}
export type Seat = { x: number; z: number; y: number; turn: number; piece: Piece }
type Bounds = { x: number; z: number; u: number; v: number }
type Drawer = ReturnType<typeof inventory>
const sides = [-1, 1]
const cos = [1, 0, -1, 0],
  sin = [0, 1, 0, -1]
const includes = (a: Bounds, b: Bounds) =>
  Math.abs(a.x - b.x) < a.u + b.u + 0.02 && Math.abs(a.z - b.z) < a.v + b.v + 0.02
const constant = (seed: number) => {
  let i = seed | 0
  return (size: number) => {
    i = (Math.imul(i, 1664525) + 1013904223) | 0
    return (((i >>> 0) / 4294967296) * size) | 0
  }
}

// A bay owns a measured service volume, not a scale factor. Rotating a
// footbridge or changing a building must also rotate all reserved approaches.
export function inventory(theme: PortTheme, models: readonly CityAsset[] = cityKit) {
  const entries = new Map<string, Piece>()
  const roofs: Piece[] = [],
    shops: Piece[] = [],
    gardens: Piece[] = [],
    works: Piece[] = []
  for (const product of models) {
    if (!product.themes.includes(theme)) continue
    const { id, width, depth, height, placement, category } = product
    const fitting = taskFitting(theme, id)
    const remote = marketDrawing(theme, id)
    const roof = placement.mount === 'roof' && category === 'rooftop-plant'
    const piece: Piece = {
      id,
      width,
      depth,
      height,
      clear: placement.clearance,
      floor: placement.mount === 'floor',
      shop: category === 'shopfront',
      build(g, close) {
        const first = fitting ? g.g.pos.length / 3 : 0
        product.draw(g, theme, close)
        if (fitting) fitting(g, first, close)
        if (category === 'shopfront') shopSign(g, theme, id, close)
      },
      // Rooftop equipment is read against the sky from the next block.
      // Keep its profile until long after the fittings drop out of view.
      far: remote,
      radius:
        remote && placement.mount === 'floor'
          ? 454
          : roof
            ? Math.min(510, 230 + Math.max(width, depth, height) * 62)
            : Math.min(280, 82 + Math.max(width, depth, height) * 26),
    }
    entries.set(id, piece)
    if (roof) roofs.push(piece)
    if (placement.mount !== 'floor') continue
    if (category === 'shopfront') shops.push(piece)
    if (
      category === 'garden' &&
      /orchard|tree-ring|reed-filter|meadow|orchid-walk|thermal-reeds|fracture-bed/.test(id)
    )
      gardens.push(piece)
    if (category === 'construction' && !/davit/.test(id)) works.push(piece)
  }
  const series = (
    prefix: string,
    width: number,
    depth: number,
    height: number,
    draw: typeof canopy,
  ) => {
    return [0, 1, 2, 3].map((i) => {
      const piece: Piece = {
        id: prefix + ' ' + i,
        width,
        depth,
        height,
        clear: [0.32, 0.18, 0.42, 0],
        radius: prefix === 'marquee' ? 515 : 328,
        far: (g) => draw(g, theme, i, 0),
        build: (g, close) => draw(g, theme, i, close ? 2 : 1),
      }
      return piece
    })
  }
  const find = (...ids: string[]) =>
    ids.flatMap((id) => {
      const p = entries.get(id) ?? entries.get('street-furniture-' + id)
      return p ? [p] : []
    })
  // The base fits the furnishing strip. The road-facing arm is
  // entirely above the clear truck envelope.
  const lighting: Piece = {
    id: 'street lantern',
    width: 1.06,
    depth: 0.88,
    height: 10.5,
    clear: [0.98, 0.18, 0.18, 0],
    radius: 634,
    far: (g) => lantern(g, theme, 0),
    build: (g, close) => lantern(g, theme, close ? 2 : 1),
  }
  const residential = find(
    'concourse-bench',
    'letters-box',
    'reading-bar',
    'street-foundry-finch-perch',
    'street-foundry-calyx-fountain',
    'kiosk-ledger-return',
    'parcel-sling',
    'garden-mist-harp',
  )
  const retail = find(
    'tactile-district-map',
    'notice-drum',
    'kiosk-take-number',
    'kiosk-night-post',
    'kiosk-archive-reader',
    'umbrella-dryer',
    'cycle-service',
  )
  const station = find(
    'rail-schedule',
    'shift-clock',
    'medical-beacon',
    'kiosk-cell-carousel',
    'micro-transit-foldbike-exchange',
    'kiosk-index-drum',
    'tactile-district-map',
    'kiosk-dew-still',
    'concourse-bench',
    'letters-box',
  )
  const service = find(
    'luggage-scale',
    'porters-trolley',
    'kiosk-shift-call',
    'daily-life-mill-cart',
    'kiosk-indent-press',
    'medical-beacon',
    'glass-hoppers',
    'ash-trap',
    'construction-injection-pump',
  )
  const publicRooms = find(
    'public-space-astronomical-court',
    'public-foundry-switch-court',
    'public-space-waiting-pavilion',
    'public-foundry-sky-archive',
    'public-space-performance-forum',
  )
  const transport = find(
    'transit-foundry-mica-kneeling-pod',
    'transit-foundry-plover-trike',
    'micro-transit-outrigger-monowheel',
    'micro-transit-platform-tug',
  )
  const utilities = find('suspended-utility-power-festoon', 'suspended-utility-stay-siphon')
  const market = marketParts(entries)
  const lobbies:Piece[]=[0,1,2].map(pattern=>({
    id:'metro street lift',width:9,depth:3.3,height:4.8,radius:680,
    model:pattern?'metro street lift/'+pattern:'metro street lift',
    clear:[.75,.18,1.6],floor:true,
    far:g=>entrance(g,theme,0,pattern),
    build:(g,fine)=>entrance(g,theme,fine?2:1,pattern),
  }))
  const addresses = districts(theme, entries)
  const porchesByUse = porches(theme, entries)
  const courts = population(theme, entries)
  const layers = serviceLayers(theme, entries)
  const repairs = repairStock(theme, entries)
  return {
    theme,
    landscape: backlots(theme),
    street: streetInventory(entries),
    layers,
    courts,
    roofs,
    plant: equipment(roofs),
    shops,
    gardens,
    works,
    publicRooms,
    transport,
    utilities,
    entries,
    lighting,
    lobby:lobbies[0],
    lobbies,
    repairs,
    market,
    districts: addresses,
    porches: porchesByUse,
    streets: [residential, retail, station, service],
    shelters: series('shelter', 16.28, 2.49, 4.3, canopy),
    flags: series('marquee', 4.2, 2.16, 12.7, marquee),
  }
}

const hash = (id: string) => {
  let v = 17
  for (let i = 0; i < id.length; i++) v = (Math.imul(31, v) + id.charCodeAt(i)) | 0
  return v >>> 0
}
// A short scored list rather than the iteration order of a changing library.
// Adding a new bench does not move the other benches or renumber a street.
function choose<T extends { id: string; salt?: number }>(
  rows: readonly T[],
  salt: number,
  can: (piece: T) => boolean,
) {
  let picked: T | undefined,
    rank = -1
  for (const p of rows) {
    let h = (p.salt ??= hash(p.id)) ^ salt
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
    const value = (h ^ (h >>> 16)) >>> 0
    if (value > rank && can(p)) {
      picked = p
      rank = value
    }
  }
  return picked
}

// The house envelope is complete before any curb work. Front doors retain
// an approach. A gap used by a cross street cannot also host a market stall.
export function furnish(w: Ward, c: Capital, kit: Drawer, stopsOnly = false) {
  const [, , u, v, , , , , start, count, use, packed] = w
  const seats: Seat[] = []
  if (use < 4 || !count) return seats
  const seed = Math.floor(packed / 4)
  const dice = constant(seed)
  const lots: Bounds[] = []
  const vacant: Bounds[] = []
  const doors: Bounds[] = []
  const garage=garagePlot(c,w)
  if(garage){
    const {x,edge,side,half}=garage
    doors.push({x,z:side*(edge+way)*.5,u:half+1.34,v:(edge-way)*.5})
  }
  const network=circulation(c,w)
  doors.push(...network.clear)
  reservePiers(c, w, vacant)
  const rail = reserves(c,w)
  if (rail) vacant.push(...rail)
  for (let j = start; j < start + count; j++) {
    const lot = address(c, j)
    frontage(lots, doors, lot)
    receiving(doors, lot, kit.theme)
    if (stopsOnly || garage?.i===j) continue
    const [x, z, , , height, family, , turn] = lot
    let socket = 0
    for (const [dx, dz, y, half, deep, angle] of roofPlan(family)) {
      // Keep the equipment inside the signed building height. The pad
      // survey additionally guarantees open sky for the access clearance.
      const key = seed ^ ((j - start) * 1973) ^ (Math.floor(y / 24) * 23) ^ (socket++ * 6731)
      const run = roofCircuit(kit.layers, kit.plant, w, j, half, deep, height - y, key, seats)
      if (!run) continue
      const t = (turn + angle) % 4
      const cx = x + cos[turn] * dx + sin[turn] * dz
      const cz = z - sin[turn] * dx + cos[turn] * dz
      for (const item of run.seats)
        seats.push({
          x: cx + cos[t] * item.x + sin[t] * item.z,
          z: cz - sin[t] * item.x + cos[t] * item.z,
          y,
          turn: t,
          piece: item.piece,
        })
    }
  }
  const main = !!(packed & 2)
  const program = use === 12 ? 1 : use - 4
  const { street: shoulder, cross } = setback(lots)
  // The short ends of these two shop types have public doors. Keep
  // their measured return aisles clear, including the cart push path.
  const returns = kit.theme === 'ice' && use < 12 ? arcadeLinks(c, w, shoulder, lots) : []
  doors.push(...returns)
  const seeds = () => dice(0x7fffffff)
  const focal = new Set<Piece>()
  // One shipping address per block. Public drops and a real postal
  // office take priority. A private night counter needs a viable route,
  // so give the right of first refusal to a minority of retail blocks.
  const night = kit.entries.get('kiosk-night-post')
  const serviceRoll = constant(seed ^ Math.imul(start,0x516abc3) ^ 0x61279c)
  const serviced=network.paths.some(p=>p.source==='post')
  let parcels=serviced
  if (night && (serviced || serviceRoll(100)>=(main?39:program===1?26:12))) focal.add(night)
  let substations = 0
  const kitPlan = kit.districts
  const last: Piece[] = []
  function room(p: Piece, x: number, z: number, turn: number): Bounds {
    // A passenger needs room *in front* of the timetable. Reserving that
    // clearance a second time behind it made every narrow approach admit
    // only the clock, and selected the same clock over and over again.
    const [side, back, front] = p.clear
    const a = p.width * 0.5 + side,
      b = (p.depth + back + front) * 0.5
    const offset = (front - back) * 0.5
    return {
      x: x + offset * sin[turn],
      z: z + offset * cos[turn],
      u: turn % 2 ? b : a,
      v: turn % 2 ? a : b,
    }
  }
  function clear(q: Bounds) {
    return (
      Math.abs(q.x) + q.u <= u - 2.1 &&
      Math.abs(q.z) + q.v <= v - 2.1 &&
      !lots.some((l) => includes(l, q)) &&
      !vacant.some((l) => includes(l, q)) &&
      !doors.some((l) => includes(l, q))
    )
  }
  function ground(p: Piece, x: number, z: number, turn: number) {
    const q = room(p, x, z, turn)
    if (!clear(q)) return false
    const shipment = postAccess(kit.theme,p.id)
    if(shipment){
      if(parcels||focal.has(p))return false
      parcels=true
      if(night)focal.add(night)
      focal.add(p)
    }
    if (p.stock || p.id === 'street-furniture-lookout-viewer') focal.add(p)
    if (p.id.startsWith('porch ')) {
      for (const id of p.stock ?? []) {
        const fitting = kit.entries.get(id)
        if (fitting) focal.add(fitting)
      }
    }
    if (p.id === 'transformer pair' && ++substations >= Math.max(1, Math.round(u / 109))) focal.add(p)
    if (
      /clock|fountain|notice-drum|medical-beacon|tactile-district-map|cycle-service|rail-schedule|index-drum/.test(
        p.id,
      )
    )
      focal.add(p)
    last.push(p)
    if (last.length > 5) last.shift()
    vacant.push(q)
    seats.push({ x, z, turn, piece: p, y: 0 })
    return true
  }
  const station=streetEntrance(w,c)
  if(station&&!station.hall)ground(kit.lobbies[station.ward%kit.lobbies.length],station.x,station.z,station.turn)
  if (use < 12) {
    // Alternate the two banks, so every kerb and crossing has a
    // light, and the steam outlets and shop doors keep their headroom.
    for (const bank of sides) {
      const turn = bank < 0 ? 0 : 2
      const along = bank < 0 ? 1 : 3
      for (const dir of sides) {
        for (let x = 24.7 + (bank * dir > 0 ? 16 : 0); x < u - 23; x += 48)
          ground(kit.lighting, dir * x, bank * 6.89, turn)
        for (let z = 17.4 + (bank * dir > 0 ? 11 : 0); z < v - 11; z += 39)
          ground(kit.lighting, bank * 6.29, dir * z, along)
      }
    }
    // The crossing has a clear sight triangle and a continuous pedestrian
    // strip behind the fixtures. Place a bank on the address side of each
    // approach. A minor footway has no room for a double row of shops.
    for (const [side, travel] of [
      [1, -1],
      [-1, 1],
    ]) {
      const yaw = side === 1 ? 0 : 2
      if (main) {
        const kind = program === 2 ? (side > 0 ? 1 : 0) : program === 1 ? 3 : program === 3 ? 2 : 0
        ground(kit.flags[kind], travel * 18, side * 8.17, yaw)
        const span = u - 54
        if (span > 30) {
          let x = travel * (34 + constant(seed ^ Math.imul(side, 16807))(Math.floor(span * 0.5)))
          for (let i = 0; i < 4 && Math.abs(x) > 21; i++) {
            if (ground(kit.shelters[program], x, side * 8.24, yaw)) break
            x -= travel * 17
          }
        }
      }
    }
  }
  if (stopsOnly) return seats
  // The customer faces the near housing bank. Collection takes place
  // from the pavement behind the machine. Both approaches are reserved
  // here, before the counter cluster tries to occupy the same frontage.
  const post = kit.entries.get('kiosk-city-post')
  if (post && use < 12 && shoulder >= 12.26 && !serviced) {
    const ticket = constant(seed ^ Math.imul(start,0x1c59c4fd) ^ 0x2ea43d)
    // A carrier outlet takes parcels to a works or to the station. A
    // residential pickup is more frequent, independently of the brand.
    const rate = program===0 ? 39 : station ? 73 : main ? 31 : program===3 ? 12 : 22
    if (ticket(100) < rate) {
      const right=ticket(2)?1:-1
      const offset=(post.width*.5+2.71)*(ticket(2)?1:-1)
      const order=network.paths.filter(p=>p.kind!=='drive'&&p.steps.length===2&&
        Math.abs(p.steps[0][1])<21&&Math.abs(p.steps[0][0])>26)
      if(station)order.sort((a,b)=>Math.abs(a.steps[0][0]-station.x)-Math.abs(b.steps[0][0]-station.x))
      const first=station?0:ticket(Math.max(1,order.length))
      place: for(let i=0;i<order.length;i++){
        const [px,pz]=order[(i+first)%order.length].steps[0]
        const side=Math.sign(pz),z=side*(way+2.047)
        for(const hand of [right,-right]){
          const x=px+hand*offset
          if(Math.abs(x)<24||Math.abs(x)>u-38)continue
          const aisle={x,z:z+side*.707,u:post.width*.5+.324,v:2.314}
          if(!clear(aisle)||!ground(post,x,z,side===1?0:2))continue
          vacant.push(aisle)
          focal.add(post)
          break place
        }
      }
    }
  }
  // The two opposite corners already have pads on the signal poles.
  // Place audio and embossed call buttons outside the crossing lanes.
  const call = kit.entries.get('street-furniture-tactile-crossing')
  if (use < 12 && call)
    for (const side of sides) ground(call, -6.145 * side, 6.61 * side, side === 1 ? 0 : 2)

  // Each bank has its own packing direction. Measure the operating aisle
  // on the customer side so a deep counter need not lose a second aisle on
  // its back. The 1.8 m walking path is additional to the usable aisle.
  type Strip = { alongX: boolean; side: number; start: number; end: number; low: number; high: number }
  function cluster(strip: Strip, scene: Scene, at: number, direction: number, court = false) {
    const { alongX, side, start, end, low, high } = strip
    const turn = alongX ? (side === 1 ? 0 : 2) : side === 1 ? 1 : 3
    const spare = high - low
    if (spare < 0.75) return false
    const through = court && alongX
      ? returns.find(p => p.arcade === 'walk' && p.x * at > 0 && p.z * side > 0)
      : undefined
    let left = at,
      right = at,
      moved = false
    function place(pool: Piece[], offset: number) {
      let x = 0,
        z = 0
      const choice = choose(pool, seeds(), (p) => {
        // A meal, tool kit or parcel needs a tenant. When the anchor
        // cannot fit, only a self-contained facility can take its place.
        if (!offset && kitPlan.dependent.has(p)) return false
        const [edge, back, front] = p.clear
        const width = p.width * 0.5 + edge
        const depth = p.depth + back + front
        if (depth > spare || last.includes(p) || focal.has(p)) return false
        let centre = offset === 0 ? at : offset > 0 ? right + width + 0.36 : left - width - 0.36
        const h = low + back + p.depth * 0.5 + Math.min((spare - depth) * 0.25, 0.47)
        if (!offset && through && includes(through,room(p,at,side*h,turn))) {
          // Move only the conflicting cluster. Reserve one walkway's
          // width between its anchor fitting and the end apron for a
          // smaller delivery cart. Keep the hard parapet margin in clear().
          centre = through.x + Math.sign(at) * (through.u + width + walkWidth)
        }
        if (!moved && (offset || centre === at) && (centre - width < start || centre + width > end)) return false
        const a = alongX ? centre : side * h,
          b = alongX ? side * h : centre
        if (!clear(room(p, a, b, turn))) return false
        x = a
        z = b
        return true
      })
      if (!choice || !ground(choice, x, z, turn)) return false
      const width = choice.width * 0.5 + choice.clear[0],
        t = alongX ? x : z
      if (!offset && t !== at) {
        moved = true
        left = right = t
      }
      left = Math.min(left, t - width)
      right = Math.max(right, t + width)
      return true
    }
    let n = 0
    while (n < scene.length && !place(scene[n], 0)) n++
    if (n === scene.length) {
      return !court && place(kitPlan.small[program], 0)
    }
    const trim = scene[(n + 1) % 3]
    if (!place(trim, direction)) {
      direction = -direction
      place(trim, direction)
    }
    if (court || dice(5) < 3) place(scene[(n + 2) % 3], -direction)
    return true
  }
  const plaza = use === 12
  siteMarket(w, kit.market, lots, shoulder, cross, clear, vacant, seats)
  if (!plaza) {
    neighbors(w, c, kit.theme, kit.porches, shoulder, cross, ground)
    for (const side of sides) {
      for (const dir of sides) {
        const scenes = kitPlan.scenes[program]
        // Sight triangles, the terminal gates and the lay-by taper stay
        // empty. The secondary crossing is a pedestrian through route.
        for (const alongX of [true, false]) {
          const low = (alongX ? way : across) + 0.155
          const high = (alongX ? shoulder : cross) - 1.83
          const reach = alongX ? u - 27 : v - 10
          const gate = alongX ? 12.59 : 9.23
          const q: Strip = {
            alongX,
            side,
            low,
            high,
            start: dir > 0 ? gate : -reach,
            end: dir > 0 ? reach : -gate,
          }
          const first = dice(scenes.length)
          let misses = 0,
            j = 0
          for (let d = gate + 4.12 + dice(6); d < reach - 1;) {
            // Alternate the staffed counters between the two faces of
            // an intersection. Narrow sidewalks keep their original mix.
            const corner =
              j === 0 &&
              high - low >= 4.6 &&
              ((seed + (side === 1 ? 1 : 0) + (dir === 1 ? 1 : 0)) & 1) === (alongX ? 1 : 0)
            const scene = corner ? kitPlan.corners[program] : scenes[(first + 3 * j) % scenes.length]
            const ok = cluster(q, scene, d * dir, dir)
            j++
            misses = ok ? 0 : misses + 1
            d += ok ? (alongX ? 18 : 16) + dice(12) : misses > 2 ? 18 : 7
          }
          // A dedicated disposal point and a green or service break are
          // chosen independently of the tenants on this side of the mall.
          if (high - low > 1.55 && reach > gate + 19) {
            const kind = program === 3 ? kitPlan.utility : kitPlan.grove
            const task: Scene = [dice(3) ? kitPlan.bins : kind, kind, kitPlan.bins]
            for (let j = 0; j < 2; j++)
              if (cluster(q, task, dir * (gate + 5 + dice(reach - gate - 9)), dir)) break
          }
        }
      }
    }
  }

  // The largest shops need a preparation aisle and loading clearance.
  // Try gaps just behind the front row, accessed from the transverse
  // promenade, before using courts along the outer edge of the block.
  for (const side of sides)
    for (const hand of sides) {
      const court = kitPlan.courts[program]
      const row = lots.filter((b) => side * b.z > b.v && hand * b.x > b.u)
      const first = dice(court.length)
      const inward = hand > 0 ? 1 : -1
      const edge = plaza ? 14 : shoulder + 6
      const span = plaza ? u - 8 : u - 6
      let served = 0
      const test = (x: number, b: number, h: number) => {
        if (h - b < 2.81 || x > span - 1.2) return false
        const lane = {
          alongX: true,
          side,
          start: hand > 0 ? 13 : -span,
          end: hand > 0 ? span : -13,
          low: b,
          high: h,
        }
        return cluster(lane, court[(first + served) % court.length], hand * x, inward, true)
      }
      if (!plaza) {
        const central = row.filter((b) => hand * b.x - b.u < 19).sort((a, b) => side * (a.z - b.z))
        for (let i = 0; i < central.length && served < 2; i++) {
          const a = central[i],
            next = central[i + 1]
          const low = side * a.z + a.v + 0.28
          const high = next ? side * next.z - next.v - 1.84 : v - 5.45
          if (test(17.8 + dice(4), low, high) || test(29.3 + dice(7), low, high)) served++
        }
      }
      const depth = plaza ? 18 : 13
      for (let j = 0; j < 6 && served < (plaza ? 4 : 3); j++) {
        const x = span - (j % 2 ? 22 : 7)
        const low = edge + Math.floor(j / 2) * (plaza ? 31 : 24)
        if (low >= v - 7) break
        if (test(x, low, Math.min(low + depth, v - 5.45))) served++
      }
      if (plaza && lots.length) {
        // Citadels occupy the centre of the deck. Their doors face the
        // open perimeter, not the conventional intersection at its centre.
        const h = lots[0],
          low = h.v + 3.68
        for (let x = 22 + dice(7); x < u - 21; x += 31 + dice(11)) if (test(x, low, v - 6)) served++
      }
    }
  occupy(kit.theme, w, kit.courts, lots, shoulder, cross, seats, ground)
  layerSeats(kit.layers, w, lots, shoulder, cross, seats, ground)
  // Only book the works when the through walk behind the hoarding
  // and the two lateral approaches are already clear of fixtures.
  bookRepair(w, shoulder, kit.repairs, ground)
  streetServices(kit.theme, kit.street, c, w, shoulder, cross, seats, ground)
  plantBacklots(kit.theme,c,w,kit.landscape,lots,vacant,doors,ground)
  return seats
}

type Visible = { x: number; y: number; z: number; c: number; s: number; d: number; p: Piece }

// Survey only nearby streets. The same local sockets drive the three
// stages of the mast, the shop, and the close hardware on each machine.
export function furnishings(streets: Streets, city: Capital, theme: PortTheme, glazing?: Collector) {
  const kit = inventory(theme)
  const catalogue = new Map<number, Seat[]>()
  const available: Visible[] = []
  const hall = city.gate ? boardingFixtures(theme) : []
  const remote = new Map<Piece, Prototype>()
  for (const p of [kit.lighting, ...kit.lobbies, ...kit.shelters, ...kit.flags, ...kit.landscape]) {
    if (p.far) remote.set(p, streets.part('civic silhouette ' + (p.model??p.id), p.far))
  }
  const outlines = new Map<Piece, Prototype>()
  for (const p of kit.entries.values()) {
    // The market and its overhead gear use an unscaled, surveyed drawing.
    // Each landing and rail end has to meet even during a detail change.
    if (p.far) {
      remote.set(p, streets.part('civic silhouette ' + (p.model??p.id), p.far))
      continue
    }
    if (!p.floor && !kit.roofs.includes(p)) continue
    const key = profile(p)
    outlines.set(
      p,
      streets.part('street outline ' + key, (g) => silhouette(g, theme, key)),
    )
  }
  const trail = pedestrianTrail(streets, city, theme)
  function placed(i: number) {
    let seats = catalogue.get(i)
    if (!seats) {
      seats = furnish(city.wards[i], city, kit)
      catalogue.set(i, seats)
      if (catalogue.size > 176) catalogue.delete(catalogue.keys().next().value!)
    }
    return seats
  }
  if (theme === 'ice') registerWinterSeats(streets, placed)
  function visit(i: number, eye: Eye) {
    const ward = city.wards[i]
    const seats = placed(i)
    trail(i, eye, seats)
    const [x, z, , , y, , c, s] = ward
    for (const seat of seats) {
      const p = seat.piece
      const a = x + seat.x * c + seat.z * s,
        b = z - seat.x * s + seat.z * c,
        h = y + seat.y
      const d2 = (a - eye.x) ** 2 + (b - eye.z) ** 2 + (h - eye.y + p.height * 0.5) ** 2
      if (
        d2 > p.radius * p.radius ||
        !streets.visible(a, h + p.height * 0.5, b, Math.max(p.width, p.height, p.depth))
      )
        continue
      const r = cos[seat.turn],
        t = sin[seat.turn]
      const cosWorld = c * r - s * t, sinWorld = c * t + s * r
      // Bed centres can be nearly 50 m away while the observer is
      // touching a retaining wall. Refine by the closest point on the
      // actual rotated plot, with a small priority for nearby furniture.
      const dx = a - eye.x, dz = b - eye.z
      const d = kit.landscape.includes(p)
        ? 4 + Math.hypot(
            Math.max(0, Math.abs(dx * cosWorld - dz * sinWorld) - p.width * .5),
            Math.max(0, Math.abs(dx * sinWorld + dz * cosWorld) - p.depth * .5),
            Math.max(0, Math.abs(h - eye.y + p.height * .5) - p.height * .5),
          )
        : Math.sqrt(d2)
      available.push({ x: a, y: h, z: b, c: cosWorld, s: sinWorld, d, p })
    }
    return seats
  }
  function draw(eye?: Eye) {
    // The elevated terminal is not part of any ward. Use its bearings
    // but let the same distance, instancing and inspection limits apply.
    if (eye && city.gate) {
      const [x, z, y, , c, s] = city.gate
      for (const q of hall) {
        const p = kit.entries.get(q.id)
        if (!p) continue
        const a = x + q.x * c + q.z * s, b = z - q.x * s + q.z * c, h = y + q.y
        const d = Math.hypot(a - eye.x, b - eye.z, h - eye.y + p.height * .5)
        if (d <= p.radius && streets.visible(a, h + p.height * .5, b, Math.max(p.width, p.height, p.depth)))
          available.push({ x:a, y:h, z:b, c, s, d, p })
      }
    }
    available.sort((a, b) => a.d - b.d)
    let budget = 265000,
      hardware = 96000
    let bodies = 0,
      inspections = 0
    for (const { x, y, z, c, s, d, p } of available) {
      let chosen = remote.get(p)
      const outline = outlines.get(p)
      const span = Math.max(p.width, p.height, p.depth)
      // Some coarse shop models cost 30k triangles. Limit the number of
      // new requests as well as the cost of already resident instances.
      const active = p.stock
        ? d < (p.inspect ? 74 : 42)
        : chosen
          ? d < 166
          : outline
            ? d < Math.min(114, 36 + span * 9.5)
            : d < 183
      if (active && budget > 0 && bodies++ < 43) {
        // Utility stations share a single permanent body between the
        // skyline and the street. Avoid making the same drawing twice.
        const body = p.sameBody && chosen ? chosen : streets.part('fixture ' + (p.model??p.id), (g) => {
          p.build(g, false)
          forecourt(g, theme, p, false)
        }, true)
        // A close empty outline can otherwise wait behind an entire
        // terminal's medium drawings after a landing or camera change.
        // Resolve just the nearest few bodies before those upgrades.
        const priority = !chosen && outline && bodies <= 4 && d < 24 ? d - 348 : d + (p.floor && d < 24 ? 1 : 5)
        if (streets.request(body, priority)) chosen = body
        if (
          p.inspect !== false &&
          hardware > 0 &&
          d < Math.min(outline && p.floor ? 18 : 57, 13 + span * 2.4) &&
          inspections++ < 4
        ) {
          const detail = streets.part('hardware ' + (p.model??p.id), (g) => {
            p.build(g, true)
            forecourt(g, theme, p, true)
          }, true)
          // Give the two nearest objects at arm's length a place ahead
          // of medium facades and distant street profiles. The budget and
          // the four-object inspection limit still apply. A missing shell
          // gets first priority when it is the only possible fallback.
          const close = inspections <= 2 && d < 8
          const order = close ? d - (chosen?.mesh ? 392 : 330) : d + (p.floor && d < 9 ? 9 : 12)
          if (streets.request(detail, order)) {
            const cost = detail.mesh!.getTotalIndices() / 3
            if (cost <= hardware || (inspections === 1 && d < 8 && cost < budget * 0.61)) {
              chosen = detail
              hardware -= cost
            }
          }
        }
        if (chosen?.mesh) budget -= chosen.mesh.getTotalIndices() / 3
      }
      if (chosen) {
        const prior = chosen.count
        streets.stand(chosen, x, y, z, c, s)
        // A pending bake or a clipped host must never leave glass in the air.
        if (p.window && chosen.count > prior && chosen.mesh && d < 94)
          glazing?.set(p.window, x, y, z, c, s)
      } else if (outline) streets.stand(outline, x, y, z, c, s, p.width, p.height, p.depth)
    }
  }
  return {
    begin: () => {
      glazing?.begin()
      available.length = 0
    },
    visit,
    draw,
  }
}
