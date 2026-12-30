import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

// The deck is parented to the eye. On the outward turn let the eye
// approach the centre of the raked windshield. Its opaque posts, sill
// and instruments then leave through the edges in perspective.
export function leaveSeat(position: Vector3, seat: number) {
  const travel = 1 - seat
  position.y -= .05 * travel
  position.z += .89 * travel
}

// Preflight draws the real materials once with positive coverage so
// Babylon visits every mesh. It must write neither colour nor depth.
export const rehearsalCoverage = .0001
export const hideRehearsal = `if(reveal<=${rehearsalCoverage}) { discard; }`
