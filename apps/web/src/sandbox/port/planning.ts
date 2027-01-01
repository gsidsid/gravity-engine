import { servicing } from './servicing'
import { freightYard, terminalSigns } from './wharf'
import { handling } from './handling'
import { traffic } from './traffic'
import { city } from './city'
import { logistics } from './logistics'
import { Yard } from './fabrication'
import { terrainBlocks, railways } from './foundations'
import { exchange } from './exchange'
import { freighterGate } from './gate'
import { liftComplex } from './lifters'
import { barriers, transfer } from './industry'
import { finish } from '../view/slices'
import { weighStations } from '../dispatch/scales'
import { Works, cream, safety, oxide, tile, carbon, blue, steel } from './kit'
import { hangar } from './halls'
import { offices, tower } from './terminal'
import { fuel, depot } from './freight'
import { motor, type MotorRole } from '../motorpool/index'
import { motorDetail } from './apronModel'
import { beacons } from './guidance'
import { blocks, halls, control, vehicles, signs } from './layout'

function* campus(g: Works) {
  for (const [s, x, z, w, d, h, open] of halls) {
    hangar(g, s, x, z, w, d, h, open)
    yield
  }
  for (const [x, z, w, d, h, s] of blocks) offices(g, x, z, w, d, h, s)
  yield
  fuel(g)
  transfer(g)
  barriers(g)
  tower(g, ...control)
  g.box(steel, [131, 6.7, -34], [15, 1.467, 7.174])
  g.box(blue, [131, 9, -34], [14.71, 3.792, 6.618])
  g.box(cream, [131, 11, -34], [16.13, 0.511, 7.162])
  for (const s of [-1, 1]) {
    const z = -34 + s * 3.361
    g.sheet(
      tile.windows,
      0xffffff,
      [
        [124, 10.32, z],
        [138, 10.32, z],
        [138, 7.763, z],
        [124, 7.763, z],
      ],
      [0, 0, s],
    )
  }
  depot(g)
  for (const [x, z] of signs) {
    const s = Math.sign(x)
    g.box(carbon, [x, 0.618, z], [1.2, 1.219, 4.143])
    g.face(tile.checker, x - 0.611 * s, 0.641, z, 3.922, 0.827, -s)
  }
}

/** Geometry and motion can be inspected without a canvas or GPU. */
export const planPort = () => finish(planningPort())
/** The same, piece by piece. */
export function* planningPort() {
  const works = new Works()
  yield* campus(works)
  yield
  const yard = new Yard(works)
  // The same cab and payload in multiple parking bays share one upload.
  // Use a low roof kit under the 3.6 m authored obstruction envelopes.
  const dispatch: MotorRole[] = ['tug', 'crane', 'service', 'cargo']
  for (const [x, z, s, c, t] of vehicles) {
    const role = t === 1 ? 'tanker' : c === 2 && x < 0 ? 'cargo' : dispatch[c]
    const paint = [cream, safety, oxide, blue][c]
    const name = 'Apron • ' + role + ' ' + c
    const setup = { paint, variant: c, heightLimit: 3.57 }
    yard.order(name, (g) => motor(g, role, { ...setup, detail: 'road' }), [x, 0, z, s === 1 ? 0 : 2])
    yard.detail(name, motorDetail(role, setup), 55)
  }
  yield
  terrainBlocks(yard)
  yield
  freighterGate(yard)
  yield
  handling(yard)
  yield
  freightYard(yard)
  terminalSigns(yard)
  yield
  exchange(yard)
  yield
  city(yard)
  yield
  liftComplex(yard)
  yield
  servicing(yard)
  yield
  railways(yard)
  yield
  const vents = logistics(yard)
  yield
  const routes = traffic(yard)
  yield
  weighStations(yard, routes)
  beacons(works)
  return { works, yard, vents, routes }
}
