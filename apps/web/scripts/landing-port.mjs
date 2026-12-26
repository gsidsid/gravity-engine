// One port, measured in its own thread for landing-port-checks.mjs. A port takes
// some fifteen seconds, mostly to plan its roads.
import { parentPort, workerData as world } from 'node:worker_threads'
import { ground_seat, landscape, site_plan } from '../src/pkg/gravity.js'
import { serviceLanes } from '../src/sandbox/districts/serviceRoad.ts'
import { portSite } from '../src/sandbox/land/field.ts'
import { decodeSite, obstacleAt } from '../src/sandbox/simulation/sites.ts'
import { seating, unpack, unseat } from '../src/sandbox/simulation/survey.ts'
import { finish } from '../src/sandbox/view/slices.ts'
import { contact, finest, solve, state, stream } from './landing.mjs'

const key = JSON.stringify(world)
const site = decodeSite(site_plan(key))
const survey = unpack(landscape(key, false, 0, 0))
const seat = unseat(ground_seat(key, seating.step / 8, seating.half, 0, seating.rows, 0, 0))
// The same data that the renderer plans its roads from.
const data = {
  ...world,
  axis: survey.east,
  vertices: survey.vertices,
  districts: site.districts,
  roads: site.roads,
  seat: { step: seating.step, ...seat },
}
// The paving. The graded land reaches at least 40 m further on every side.
const [cx, cz, width, depth] = portSite(world.theme).apron
const ground = finest(world)
const random = stream(world.seed + 6)

const apron = Array.from({ length: 150 }, (_, k) => {
  // Every third place is on the rim of the paving.
  const [u, v] = [random.range(-1, 1), random.range(-1, 1)]
  const x = cx + width * (k % 3 ? u : Math.sign(u)),
    z = cz + depth * v
  return {
    x,
    z,
    drawn: ground(x, z),
    built: obstacleAt(site, x, z) > -Infinity,
    ...contact(world, x, z),
  }
})
const parcels = site.districts.flatMap(({ x, z, halfX, halfZ, base, openGround }) =>
  [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1],
  ].map(([u, v]) => {
    const at = [x + u * halfX, z + v * halfZ]
    return {
      x: at[0],
      z: at[1],
      inside: !u,
      open: !!openGround,
      base,
      drawn: ground(...at),
      ...contact(world, ...at),
    }
  }),
)
const road = [],
  sections = site.roads
let metres = 0
for (const [k, { a, b, deck }] of sections.entries()) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  metres += length
  // Every second piece, each 14 m.
  if (k % 2) continue
  const steps = Math.max(1, Math.ceil(length / 14))
  for (let i = 0; i <= steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps,
      z = a[1] + ((b[1] - a[1]) * i) / steps
    road.push({
      k,
      x,
      z,
      run: length / steps,
      planned: deck[0] + ((deck[1] - deck[0]) * i) / steps,
      ...contact(world, x, z),
    })
  }
}
const lanes = finish(serviceLanes(data))
const trucks = lanes.flatMap(({ stations }) =>
  stations
    .filter((_, k) => k % 5 === 0)
    .map(({ x, y, z }) => ({ x, z, wheels: y + site.base, ...contact(world, x, z) })),
)
parentPort.postMessage({
  world,
  base: site.base,
  count: site.districts.length,
  landed: solve(world, state(0, 0, site.base + 0.4, -1), 2),
  apron,
  parcels,
  road,
  metres,
  lanes: lanes.length,
  trucks,
})
