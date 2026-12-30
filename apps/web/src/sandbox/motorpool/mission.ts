// Foam response and snow clearance have different sight lines, attachment
// points and crew stations. Dimensions in metres in the common +Z chassis.
import { rescueCell, plowCell } from '../citykit/mobility/heavy/apronResponse'
import type { V } from '../vessel/geometry'
import { tile } from '../port/kit'
import {
  type Rig,
  signs,
  steel,
  iron,
  graphite,
  gasket,
  alloy,
  brass,
  rubber,
  fore,
  carbon,
  scan,
} from './shop'
import { beacon, cameraHead } from './optics'

const tau = 2 * Math.PI

// The original beacon and optical head share these sockets with the
// pressure cells. Neither the winch nor the foam monitors move.
function crew(r:Rig,side:number,driver:boolean,high:boolean){
  const c=rescueCell(r,side,driver,high)
  if(driver)beacon(r,c.x,c.roof+.047,1.327,high)
  if(r.near)cameraHead(r,[c.x,c.y-.374,c.z1+.027],.097)
}

function winchPack(r: Rig, s: number) {
  // Remote winch and foam roller replace the observer seat on the solo unit.
  const x = s * 0.717
  const side: V = [s, 0, 0]
  r.pod(
    r.trim,
    [
      [0.47, x, 1.922, 0.34, 0.372],
      [1.155, x, 1.951, 0.565, 0.712],
      [2.389, x, 1.826, 0.54, 0.557],
      [3.31, x, 1.734, 0.477, 0.453],
      [3.934, x, 1.59, 0.31, 0.242],
    ],
    0.533,
    carbon,
    0,
    tau,
    24,
  )
  r.cheek(
    r.paint,
    s,
    s * 1.293,
    [
      [0.764, 1.698],
      [1.221, 2.582],
      [2.18, 2.461],
      [2.64, 1.695],
      [2.097, 1.491],
      [0.974, 1.552],
    ],
    0.247,
    0.031,
    0,
    0.095,
  )
  r.cheek(
    r.stripe,
    s,
    s * 1.302,
    [
      [1.758, 2.496],
      [2.062, 2.448],
      [2.512, 1.695],
      [2.174, 1.619],
    ],
    0.043,
    0.009,
  )
  const z = 2.761
  const y = 2.34
  // Open spool in a fork, restrained on both ends of a common axle.
  r.pipe(rubber, [x - 0.394, y, z], [x + 0.394, y, z], 0.401, 26)
  for (const e of signs) {
    const end = x + e * 0.41
    r.pipe(r.paint, [end - e * 0.025, y, z], [end + e * 0.038, y, z], 0.473, 26)
    r.beam(steel, [end, y - 0.001, z], [end, 1.734, 3.459], 0.146, 0.153)
    // Stepped hub on the outside of the fork pivot. Keep the drum
    // between the two flanges instead of covering these brake shoes.
    const axis: V = [e, 0, 0]
    const pivot: V = [end + e * 0.074, y, z]
    r.pipe(r.trim, [end + e * 0.033, y, z], pivot, 0.228, 19, 0.197)
    r.socket(alloy, pivot, axis, 0.143)
    if (r.near) {
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        r.screw([end + e * 0.039, y + 0.384 * Math.sin(a), z + 0.384 * Math.cos(a)], axis, 0.024)
      }
    }
  }
  r.socket(steel, [s * 1.293, 2.104, 1.454], side, 0.191)
  r.beam(r.stripe, [x - 0.38, 1.652, 3.906], [x + 0.37, 1.652, 3.906], 0.13, 0.16)
  if (!r.near) return
  for (let j = 0; j < 11; j++) {
    const u = x + (j - 5) * 0.069
    r.pipe(j === 2 || j === 9 ? brass : r.dark, [u - 0.031, y, z], [u + 0.032, y, z], 0.423, 24)
  }
  r.hose(
    brass,
    [
      [x + 0.273, y + 0.114, z + 0.37],
      [x + 0.26, 2.271, 3.255],
      [x + 0.22, 1.99, 3.624],
      [x + 0.184, 1.763, 3.91],
      [x + 0.11, 1.665, 3.944],
    ],
    0.043,
  )
  for (const e of signs) r.socket(steel, [x + e * 0.281, 1.656, 3.985], fore, 0.076)
  r.side(tile.equipment, alloy, s * 1.305, 1.762, 1.566, 0.491, 0.222, s)
}

export function rescue(r: Rig) {
  const issue = r.id % 3,
    lead = issue === 1 ? 1 : -1
  crew(r, lead, true, issue === 1)
  if (issue === 2) winchPack(r, -lead)
  else crew(r, -lead, false, issue === 1)
  // The low attack nozzle has a separate feed from the roof monitor.
  r.pod(
    r.trim,
    [
      [0.54, 0, 1.741, 0.653, 0.47],
      [2.594, 0, 1.521, 0.984, 0.38],
      [3.53, 0, 1.426, 0.872, 0.316],
      [4.398, 0, 1.267, 0.52, 0.185],
    ],
    0.513,
    carbon,
    0,
    tau,
    24,
  )
  r.pipe(rubber, [0, 2.527, 0.239], [0, 1.833, 3.948], 0.153, 16)
  r.pipe(r.paint, [0, 1.964, 3.263], [0, 1.769, 4.094], 0.181, 16)
  r.pipe(iron, [0, 1.766, 3.906], [0, 1.777, 4.257], 0.19, 18, 0.139)
  r.pipe(alloy, [0, 1.777, 4.242], [0, 1.777, 4.284], 0.136)
  r.pipe(gasket, [0, 1.777, 4.282], [0, 1.777, 4.293], 0.097)
  r.beam(steel, [0, 1.533, 4.129], [0, 1.734, 4.127], 0.19, 0.187)
  r.strip([-0.362, 1.309, 4.405], [0.362, 1.309, 4.405], fore, 0.043, scan)
  if (!r.near) return
  for (let i = 1; i <= 8; i++) {
    const z = 0.644 + 0.291 * i,
      y = 2.527 - 0.187 * (z - 0.239)
    r.pipe(i === 2 || i === 7 ? brass : alloy, [0, y, z], [0, y - 0.019, z + 0.101], 0.174, 16)
  }
  for (const s of signs) {
    r.socket(steel, [s * 0.167, 1.788, 4.027], [s, 0, 0], 0.094)
    r.socket(steel, [s * 0.249, 1.219, 4.398], fore, 0.074)
  }
}

// Only external fittings follow the original actuator ordinates.
export function iceBridge(r: Rig) {
  const issue = r.id % 4
  const slope = [0.151, 0.255, 0.192, 0.082][issue]
  const lift = [0.038, 0.171, 0.09, -0.074][issue]
  const shift = [0, -0.134, 0.138, 0][issue]
  const center = 1.09 + shift
  const height = (y: number, z: number) => y + lift - slope * (z - center)
  plowCell(r,shift,lift,height)
  const eye: V = [0, height(2.265, 2.878 + shift), 2.878 + shift]
  r.beam(iron, [0, height(2.277, 2.529 + shift), 2.529 + shift], eye, 0.367, 0.202)
  if (r.near) {
    cameraHead(r, eye, 0.123)
    for (const t of signs) r.screw([t * 0.146, eye[1], eye[2] + 0.003], fore, 0.022)
  }
  const base = height(3.613, 0.661 + shift)
  r.pipe(iron, [0, base - 0.18, 0.661 + shift], [0, base + 0.052, 0.661 + shift], 0.323, 18)
  beacon(r, 0, base + 0.015, 0.661 + shift, issue % 2 === 1)
  for (const s of signs) {
    const n: V = [s, 0, 0]
    const lower: V = [s * 0.876, 1.285, 1.23],
      elbow: V = [s * 1.042, 1.939, 0.371 + shift]
    const front: V = [s * 1.047, height(2.364, 1.812 + shift), 1.812 + shift]
    const top: V = [s * 1.039, height(2.604, 0.465 + shift), 0.465 + shift]
    r.beam(steel, lower, elbow, 0.288, 0.293)
    r.beam(r.paint, elbow, top, 0.261, 0.194)
    r.beam(r.trim, lower, front, 0.221, 0.246)
    r.pipe(steel, [s * 1.002, 1.315, 0.097], front, 0.074, 13)
    r.pipe(r.trim, elbow, [s * 0.724, 1.9, 0.415 + shift], 0.194, 12)
    r.socket(alloy, elbow, n, 0.184, 0.088)
    // Thermal return trunks and sweeping rear quarter shutters.
    r.cheek(
      r.paint,
      s,
      s * 1.204,
      [
        [-0.521 + shift, 2.782 + lift],
        [-0.284 + shift, 3.442 + lift],
        [0.338 + shift, 3.528 + lift],
        [0.807 + shift, 2.621 + lift],
        [0.423 + shift, 2.323 + lift],
        [-0.226 + shift, 2.396 + lift],
      ],
      0.562,
      0.052,
      0,
      0.121,
    )
    r.cheek(
      r.stripe,
      s,
      s * 1.216,
      [
        [-0.284 + shift, 3.279 + lift],
        [0.41 + shift, 3.362 + lift],
        [0.481 + shift, 3.221 + lift],
        [-0.318 + shift, 3.135 + lift],
      ],
      0.035,
      0.012,
    )
    r.side(tile.vent, alloy, s * 1.217, 2.864 + lift, 0.091 + shift, 0.574, 0.316, s)
    // External shroud and a rear heat exchanger laid along the roof.
    const ventZ = issue === 0 ? 0.016 : issue === 2 ? 0.847 : 0.361
    const vz = ventZ + shift
    const vl = height(3.577, vz)
    r.pipe(r.trim, [s * 0.611, vl - 0.124, vz], [s * 0.611, vl + 0.041, vz], 0.214, 15, 0.181)
    r.pipe(steel, [s * 0.611, vl + 0.036, vz], [s * 0.611, vl + 0.071, vz], 0.146)
    if (r.near) r.g.roof(tile.grating, s * 0.611, vl + 0.074, vz, 0.199, 0.212, alloy)

    if (!r.near) continue
    const y = 2.096 + lift
    r.hose(
      brass,
      [
        [s * 1.27, 2.206, -1.379],
        [s * 1.163, 2.245, -0.748],
        [s * 1.086, 2.229, -0.571],
        [s * 1.163, 2.426, -0.261 + shift],
        [s * 1.146, 2.633, -0.136 + shift],
      ],
      0.046,
    )
    r.hose(
      graphite,
      [
        [s * 0.869, 1.356, -0.597],
        [s * 1.013, 1.548, -0.025],
        [s * 1.051, 1.732, 0.192 + shift],
        elbow,
      ],
      0.067,
    )
    r.hose(
      r.accent,
      [
        [s * 1.103, 2.523, 0.153 + shift],
        [s * 1.183, y + 0.19, 0.318 + shift],
        [s * 1.183, y, 0.341 + shift],
        [s * 1.099, y - 0.107, 0.413 + shift],
      ],
      0.036,
    )
    r.pipe(iron, lower, [s * 1.022, 1.364, 1.327], 0.163, 12)
    r.socket(r.paint, [s * 1.044, 1.397, 1.349], n, 0.132, 0.061)
    r.socket(iron, [s * 1.064, front[1], front[2]], n, 0.138)
    r.socket(steel, [s * 1.181, top[1], top[2]], n, 0.098)
    r.beam(
      steel,
      [s * 1.124, front[1] - 0.075, front[2] - 0.013],
      [s * 1.111, 1.412, 1.204],
      0.063,
      0.064,
    )
    for (const z of [-0.253, 0.327]) r.screw([s * 1.212, 3.141 + lift, z + shift], n, 0.024)
  }
}
