import { cell, quads, detail, surveyReach, top } from './tile.ts'
import { supported } from './nearby.ts'

// Resident sibling groups in front of a stationary ship. Use only the
// visible heading, never a route known to an instrumented flight. A
// vertical view has no useful azimuth and keeps the usual circular plan.
type Direction = { x:number, z:number }
export function departureFamilies(eye:Direction, gaze:Direction, clearance:number, fine:number) {
  const norm=Math.hypot(gaze.x,gaze.z)
  const plans:{level:number,x:number,z:number,rank:number}[]=[]
  if (norm<.05 || clearance>4*cell*quads*detail) return plans
  const ax=gaze.x/norm, az=gaze.z/norm
  // Cover a three-second acceleration into a fast climb, including
  // support grids for the neighbouring edges. Split the closest grid
  // only while the additional sampling is visible from the eye.
  const lead=3*2140
  for (let level=0;level<=3;level++) {
    const size=(cell*quads)<<level
    if(clearance>(level?detail*size:fine)*1.1)continue
    // A steep chase camera can look across the track during a bank.
    // Give the broad support grids a little more lateral reach, without
    // diverting the close mesh slots to the sides of the aircraft.
    const spread=level>=2?.42:.36
    const span=level===0?Math.min(lead,4*size):lead+size*.5
    const x0=Math.floor(eye.x/size),z0=Math.floor(eye.z/size)
    const steps=Math.ceil(span/size*1.13)+1
    for(let z=z0-steps;z<=z0+steps;z++)for(let x=x0-steps;x<=x0+steps;x++){
      if(Math.max(-x,x+1,-z,z+1)*size>=surveyReach(true))continue
      const dx=(x+.5)*size-eye.x,dz=(z+.5)*size-eye.z
      const forward=dx*ax+dz*az,side=Math.abs(dx*az-dz*ax)
      const edge=(Math.abs(ax)+Math.abs(az))*size*.5
      if(forward < -edge || forward>span+edge || side>edge+spread*Math.max(0,forward))continue
      // Get the 16 m support one family ahead. It spans the first
      // bank and needs all four siblings before an 8 m child can draw.
      const distant=level===1&&clearance>fine?Math.max(0,forward-2*size):0
      const rank=Math.max(0,forward-edge)+.75*Math.max(0,side-edge)-.2*size-(level===2?size:0)+distant
      plans.push({level,x,z,rank})
    }
  }
  return plans.sort((a,b)=>a.rank-b.rank||b.level-a.level)
}

/** A wilderness departure has no runway. Look across the ground the
 * camera can see, including the edges of the picture, once the eye has
 * its real contact height. With an initial course, at most ten visible
 * families supplement the regular moving forecast. */
export function firstView(
  eye: Direction & { y: number },
  gaze: Direction & { y: number },
  clearance: number,
  fine: number,
  ground: (x: number, z: number) => number,
  vertical = false,
  stopped = false,
) {
  const plan: ReturnType<typeof departureFamilies> = []
  const length = Math.hypot(gaze.x, gaze.z)
  if (length < .05 || !(clearance < fine)) return plan
  const dx = gaze.x / length, dz = gaze.z / length
  // A vertical approach supplies no horizontal forecast. Cover a bank
  // to either side of the view. The two narrow paths keep the startup
  // bounded instead of filling a 4 km sector with 2 m terrain.
  if (vertical && gaze.y <= 0) {
    // Length in parent widths at 4, 8, 16 and 32 m, respectively.
    const widths = [14, 5, 4.5, 1.5]
    const crests: typeof plan = [], immediate: typeof plan = []
    for (let level = 2; level >= -1; level--) {
      const size = cell * quads * 2 ** level
      const reach = level > 0 ? detail * size : level === 0 ? fine : fine / 2
      // Sample whole families along the first kilometre. Use half-steps
      // across the far end of a bank and through the broad 16 m band.
      const stride = (i: number) => level === 2 || level === 1 && i >= 4 || level < 0 && i > 4 ? .5 : 1
      for (let i = 1; i <= widths[level + 1]; i += stride(i)) {
        const span = i * size
        // The eye rises along an 8 km pull-up. Beyond the first 1.66 km
        // only prepare 2 m terrain where a ridge actually interrupts that
        // arc. Cover the inside edge of a turn as well as the centre line.
        const crest = level < 0 && i > 6.5
        const height = eye.y + span * span / (32 * cell * quads)
        for (const turn of crest ? [-.46, -.415, .46, .415] : [-.46, .46]) {
          const r = span / Math.hypot(1, turn)
          const east = eye.x + (dx + turn * dz) * r, south = eye.z + (dz - turn * dx) * r
          const x = Math.floor(east / size), z = Math.floor(south / size)
          if (!supported(level, x, z, false) || plan.some(p => p.level === level && p.x === x && p.z === z)
            || crests.some(p => p.x === x && p.z === z)) continue
          const surface = ground(east, south)
          if (crest) {
            if (surface >= height + 4 * cell)
              crests.push({level, x, z, rank: eye.y - surface + (Math.abs(turn) < .46 ? .75 * size : 0)})
          } else if (height - surface <= reach + 4 * cell) {
            const group = {level, x, z, rank: 0}
            plan.push(group)
            if (level < 0 && i <= 2) immediate.push(group)
          }
        }
      }
    }
    if (!crests.length) return plan
    // The highest obstructions take precedence after the departure
    // itself. A 2 m family cannot draw through an absent 4 m parent.
    // Charge both against the same launch reserve as the normal path.
    const result = immediate
    let remaining = 12 - result.length
    for (const p of crests.sort((a, b) => a.rank - b.rank)) {
      if (!remaining) break
      const x = p.x >> 1, z = p.z >> 1
      if (!result.some(n => !n.level && n.x === x && n.z === z))
        result.push({level: 0, x, z, rank: 0})
      result.push(p)
      remaining--
    }
    for (const p of plan) {
      if (result.some(n => n.level === p.level && n.x === p.x && n.z === p.z)) continue
      // Trade the distant 4 m wings for the line of sight over the
      // rising ground. The actual crest parents are already protected.
      const size = cell * quads
      if (p.level === 0 && Math.hypot((p.x + .5) * size - eye.x, (p.z + .5) * size - eye.z) > 3.5 * size)
        continue
      if (p.level < 0 && !remaining) continue
      if (p.level < 0) remaining--
      result.push(p)
    }
    return result
  }
  // Low passes need the first crossing beyond the 2 m and 4 m limits.
  // On the wider bands sample just inside the next split instead.
  const close = clearance < fine / 2 || gaze.y < -.45
  const treetop = clearance < fine / 8
  // During a low approach aim the next two bands one short flight
  // interval ahead. The existing contact ring covers their start.
  const lead = close && !treetop ? 2.25 * fine : 0
  for (let level = close ? -1 : 1; level <= 2; level++) {
    const size = cell * quads * 2 ** level
    // Three bearings cover the visible 8 m band just inside its split.
    // At rest, leading that band by a kilometre can leave all three
    // outside the opening view. Keep the nearer 4 m crossing ready for
    // takeoff, then lead both bands once we have a course.
    const span = level > 0 ? .87 * detail * size + (level === 1 && !stopped ? lead : 0)
      : level === 0 ? lead || 1.3 * fine : .5 * fine
    const turns = level === 1 ? [0, -.625, .625] : [0, -2/3, 2/3, -1/3, 1/3]
    // A side bearing sometimes already supplies the centre family.
    // In that case keep the original forward slot for the first turn.
    const shared = stopped && level === 1 && lead > 0 && turns.some(turn => {
      if (!turn) return false
      const r = span / Math.hypot(1, turn)
      return Math.floor((eye.x + (dx + turn * dz) * r) / size) === Math.floor((eye.x + dx * span) / size)
        && Math.floor((eye.z + (dz - turn * dx) * r) / size) === Math.floor((eye.z + dz * span) / size)
    })
    for (const turn of turns) {
      const target = shared && !turn ? span + lead : span
      const r = target / Math.hypot(1, turn)
      const u = (dx + turn * dz) * r, v = (dz - turn * dx) * r
      const east = eye.x + u, south = eye.z + v
      const x = Math.floor(east / size), z = Math.floor(south / size)
      if (!supported(level, x, z, false) || plan.some(p => p.level === level && p.x === x && p.z === z)) continue
      const h = ground(east, south) - eye.y
      if (u * gaze.x + v * gaze.z + h * gaze.y < .72 * Math.hypot(u, v, h)) continue
      plan.push({ level, x, z, rank: target })
      if (plan.length === 10) return plan
    }
  }
  return plan
}

/** Follow the two sides of the view through the 16–128 m bands.
 * The outer chart extends beyond the physical landing lattice. */
export function skyline(
  plan: ReturnType<typeof departureFamilies>,
  eye: Direction,
  gaze: Direction & { y: number },
  clearance: number,
  fine: number,
  vertical = false,
  stopped = false,
  course?: Direction,
) {
  const length = Math.hypot(gaze.x, gaze.z)
  if (!plan.length || length < .05 || gaze.y <= -.65) return
  const dx = gaze.x / length, dz = gaze.z / length
  function include(level: number, x: number, z: number, rank: number) {
    const size = cell * quads * 2 ** level
    if (level <= 1 && !supported(level, x, z, false)) return
    if (Math.max(-x, x + 1, -z, z + 1) * size > (cell * quads << top)) return
    if (!plan.some(p => p.level === level && p.x === x && p.z === z))
      plan.push({ level, x, z, rank })
  }
  function add(level: number, ahead: number, side: number) {
    const size = cell * quads * 2 ** level
    const x = Math.floor((eye.x + dx * ahead + dz * side) / size)
    const z = Math.floor((eye.z + dz * ahead - dx * side) / size)
    include(level, x, z, vertical ? 0 : Math.hypot(ahead, side))
  }
  if (vertical) {
    // Without a measured heading the two bank forecasts leave a gap
    // straight ahead. Cover the middle of that gap up to the horizon,
    // including a short 4 m strip when a crest interrupts the climb.
    const crest = plan.some(n => n.rank < 0)
    if (crest)
      for (let i = 1.5; i <= 3.5; i++) add(0, i * cell * quads, 0)
    for (let level = 1; level <= 5; level++) {
      const size = cell * quads << level
      const reach = .96 * detail * size + Math.min(2 * cell * quads, size)
      for (const turn of level >= 4 ? [0, .28, -.28] : [0]) {
        const along = reach / Math.hypot(1, turn)
        add(level, along, turn * along)
      }
    }
    // A fast climb can carry both banks past the next two split
    // distances while the first worker batches are still arriving.
    // Sample the next visible 16 m and 32 m bands after two seconds
    // of high-speed travel, including the flanks of a rising ridge.
    for (const level of [3, 2]) {
      const size = cell * quads << level
      const reach = .96 * detail * size + 8 * cell * quads
      for (const turn of level === 3 || crest ? [0, .46, -.46] : [0]) {
        const along = reach / Math.hypot(1, turn)
        add(level, along, turn * along)
      }
    }
    // When nothing interrupts the climb at contact range the two
    // narrow low banks can miss the middle of the 8 m strip.
    if (!plan.some(n => n.level < 0))
      for (const i of [3, 7]) add(1, i * cell * quads, 0)
    // Spend the ordinary departure slots only on complete branches.
    // The direct flight forecast supplies any missing crest supports.
    // On a clear climb a speculative 2 m or 4 m branch that cannot
    // draw yet should wait for the actual bearing.
    if (!crest) for (const level of [0, -1]) {
      for (let i = plan.length - 1; i >= 0; i--) {
        const n = plan[i]
        if (n.level !== level) continue
        if (!plan.some(p => p.level === level + 1 && p.x === (n.x >> 1) && p.z === (n.z >> 1)))
          plan.splice(i, 1)
      }
    }
    return
  }
  // A bank away from the opening view can cross a 4 m boundary in a
  // single frame. At low altitude allow a little travel at the front
  // edge of the disk and avoid spending those same slots behind the eye.
  if (clearance >= fine / 8 && clearance < fine) {
    const size = cell * quads, low = clearance < fine / 2
    const rim = Math.sqrt(fine * fine - clearance * clearance) + (low ? fine / 8 : 0)
    for (let x = Math.floor((eye.x - rim) / size); x <= Math.floor((eye.x + rim) / size); x++) {
      for (let z = Math.floor((eye.z - rim) / size); z <= Math.floor((eye.z + rim) / size); z++) {
        const gap = Math.hypot(Math.max(0, x * size - eye.x, eye.x - (x + 1) * size),
          Math.max(0, z * size - eye.z, eye.z - (z + 1) * size))
        if (gap >= rim || low && ((x + .5) * size - eye.x) * dx + ((z + .5) * size - eye.z) * dz < -size / 2)
          continue
        include(1, x >> 1, z >> 1, gap)
        include(0, x, z, gap)
      }
    }
  }
  // A low bank can put the ground alongside the ship under the lens.
  // Keep a short strip on either side instead of another complete ring.
  const following = course && dx * course.x + dz * course.z > .5 * Math.hypot(course.x, course.z)
  if (clearance < fine / 8) for (const side of [-1, 1]) {
    // At treetop height the chase camera may face back across the
    // heading. Follow the near shoulder around both rear corners.
    for (const cosine of [.5, 2/3]) {
      const across = side * Math.sqrt(1 - cosine * cosine)
      // From a standstill the first crossing can be just half a
      // family away in any direction. A moving chase needs more lead.
      const last = !stopped ? 2 : cosine === .5 ? 1 : .5
      for (let i = stopped ? .5 : 1; i <= last; i += .5)
        add(-1, -i * fine * cosine, i * fine * across)
    }
    if (stopped) {
      // The nearer half of this shoulder can sit on the other side of
      // the origin. Its central family is too close for either bank ray.
      add(-1, 0, side * .5 * fine)
      const width = cell * quads
      add(2, 5 * width, side * 6 * width)
      // A turn behind the stationary camera crosses the diagonal
      // shoulder before the workers can return a second batch. Sweep
      // the shoulder back, including its 8 m support across the corner.
      add(-1, -fine / 3, side * 1.4 * fine)
      add(1, -1.5 * fine, side * 2.5 * fine)
      add(0, -.75 * fine, side * 2.75 * fine)
    } else {
      add(-1, 0, side * fine)
      // The chase camera sits behind the craft. When it looks along
      // the course, the first visible bank starts one shoulder forward.
      if (following) add(0, .75 * fine, side * 1.75 * fine)
      else add(0, 0, side * 2 * fine)
    }
    add(1, fine, side * 3.25 * fine)
    add(1, stopped ? 0 : 1.75 * fine, side * 3.25 * fine)
  }
  // The middle of each half of the screen can cross a diagonal cell
  // missed by both the centre ray and the very edge of the picture.
  for (const turn of [-.7, .7, -.4, .4, 0]) {
    const along = .96 * detail / Math.hypot(1, turn)
    for (let level = 2; level <= 5; level++) {
      const r = along * (cell * quads << level)
      add(level, r, turn * r)
    }
  }
}
