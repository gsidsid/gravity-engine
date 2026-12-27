// Hosted field.mjs only. No persistent gameplay hooks. This observer reads
// exactly the instances that the production distance selection submitted.
// It never inserts a car, freezes a clock or forces a mesh into a tier.
export function fleetViews({ r, w }) {
  const [x, y, z] = r[0]
  const [a, b, , , h, , c, s] = w
  const shots = [
    // Body, title, local camera and target, vertical FOV, preferred road.
    [0, 'hire', [3.91, 1.48, 3.88], [0, 0.77, -0.06], 0.735, 'street'],
    [1, 'brushes', [4.74, 1.34, 3.31], [0, 1.07, -0.24], 0.79, 'street'],
    [2, 'tow', [-5.73, 2.58, -5.73], [0, 0.97, -0.50], 0.716, 'street'],
    [3, 'shuttle', [5.45, 1.61, 4.21], [0, 1.23, 0.11], 0.78, 'street'],
    [4, 'estate', [-4.08, 2.36, -3.74], [0, 0.89, -0.23], 0.823, 'express'],
    [5, 'reefer', [6.05, 2.08, 5.74], [0, 1.37, 0.21], 0.747, 'express'],
    [null, 'convoy', [-12, 11, -23], [0, 1.13, 11], 0.904, 'express'],
  ]
  return shots.map(([id, title, eye, focus, fov, road]) => {
    const [u, v, d] = road === 'express' ? [x, y, z] : [a, h, b]
    return {
      name: 'fleet-' + title, metric: true, wait: 52, fov,
      from: [u + c * 27, v + 6.8, d - s * 27], at: [u, v + 1.7, d],
      fleet: { id, eye, focus, road },
    }
  })
}

// Serialized into the temporary Vite module. The tangent/grade basis
// matches place() in urban/batches.ts, including the transverse pivot.
function follow(cam, time, submitted, express, spec) {
  const { id, eye, focus, road } = cam.fleet
  const previous = cam.proof
  const last = previous?.center
  let chosen, best = Infinity
  for (const [car, detail] of submitted) {
    if (id !== null && car.id !== id) continue
    const { p } = car
    const lane = express?.includes(car) ? 'express' : 'street'
    // Trip numbers can repeat across independent wards. Reject a spurious
    // match over the other side of the capital before following a bend.
    const gap = last ? Math.hypot(last[0]-p.x,last[1]-p.y,last[2]-p.z) : Infinity
    const retained = previous?.number === car.number && previous.id === car.id &&
      previous.lane === lane && gap < 76
    const cost = (retained ? gap-5000 : Math.sqrt(car.range)) + (lane === road ? 0 : 213) +
      Math.min(40,Math.abs(p.bend)*300) + 77*Math.abs(p.grade)
    if (cost >= best) continue
    best = cost
    chosen = { car, detail, lane, retained }
  }
  if (!chosen) {
    cam.proof = null
    return
  }
  const { car, detail, lane, retained } = chosen
  const { p } = car
  const inv = 1 / Math.hypot(1,p.grade)
  const pose = ([right, up, forward]) => {
    const d = (forward - p.grade*up)*inv
    return [
      p.x + right*p.dz + d*p.dx,
      p.y + (up+p.grade*forward)*inv,
      p.z - right*p.dx + d*p.dz,
    ]
  }
  const at = pose(focus)
  // Prefer a clear adjacent lane. Retain the chosen side while tracking
  // so a passing vehicle does not cause a horizon jump on every frame.
  let hand = retained ? previous.hand : 1
  const eyeAt = s => pose([s*eye[0],eye[1],eye[2]])
  if (!retained) {
    const block = s => {
      const from = eyeAt(s)
      const vx = from[0]-at[0], vz = from[2]-at[2]
      let score = 0
      for (const [other] of submitted) {
        if (other === car) continue
        const {x,y,z} = other.p
        const u = Math.max(0,Math.min(1,((x-at[0])*vx+(z-at[2])*vz)/(vx*vx+vz*vz)))
        const h = at[1]+u*(from[1]-at[1])
        if (y > h || y+spec[other.id][2] < h) continue
        const distance = Math.hypot(x-at[0]-u*vx,z-at[2]-u*vz)
        score += Math.max(0,0.5*spec[other.id][0]+0.6-distance)
      }
      return score
    }
    if (block(-1)+0.5 < block(1)) hand = -1
  }
  cam.from = eyeAt(hand)
  cam.at = at
  cam.proof = { time, id:car.id, number:car.number, detail, lane, hand, center:[p.x,p.y,p.z],
    grade:p.grade, tangent:[p.dx,p.dz], frames:retained ? previous.frames+1 : 1,
    from:cam.from, at:cam.at, fov:cam.fov }
  globalThis.__fleetAim?.(cam)
}

export function fleetSource(src) {
  const insert = (key,piece) => {
    if (src.split(key).length !== 2) throw Error('Fleet camera anchor changed: '+key)
    src = src.replace(key,key+'; '+piece)
  }
  insert('posts.begin(time)', 'const observed = []')
  for (const [i,batch] of ['distant', 'street', 'detail'].entries())
    insert(batch+'.submit(car)', 'if(globalThis.__cityReview?.fleet) observed.push([car,'+i+'])')
  insert('glow?.update(visible)',
    'if(globalThis.__cityReview?.fleet) ('+follow.toString()+')(globalThis.__cityReview,time,observed,express,spec)')
  return src
}

// Include this source immediately after camera.getViewMatrix(true) in
// field.mjs. This second look uses the current frame's truck, even at speed.
export const fleetAim = `
   globalThis.__fleetAim=frameView.fleet?({from,at})=>{
     camera.setTarget(vec(at));camera.setPosition(vec(from));camera.getViewMatrix(true)
   }:undefined
`
