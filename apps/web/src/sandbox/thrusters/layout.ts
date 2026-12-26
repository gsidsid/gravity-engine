// One layout for the visible nozzles and their contact with a surface.
// The projection runs without a Babylon scene (including in replays).
import { add, scale as mul } from '../simulation/frames.ts'
import type { Triple as V } from '../simulation/schema.ts'

const X: V = [1, 0, 0], Y: V = [0, 1, 0], Z: V = [0, 0, 1]

export const drives: [V, number][] = [
  [[-12, 0, 4.55], 1.11],
  [[-12, 0, -4.55], 1.11],
  [[-10.15, 0, 0], 0.68],
]

export type Port = { mount: V; direction: V; command: V }

// The gas exits along direction, so the impulse on the vehicle is opposite.
// Each signed command opens a force-balanced couple, with torque r × -direction.
// On the Z axis mirror both couples across the keel to cancel the roll component.
export function layout(): Port[] {
  const ports: Port[] = []
  for (const sign of [-1, 1]) {
    for (const s of [-1, 1]) {
      const up = sign * s
      ports.push({
        mount: [-5.73, up * 1.424, s * 5.871],
        direction: mul(Y, up),
        command: mul(X, sign),
      })
      ports.push({
        mount: [9.045 * s, 0, up * (s > 0 ? 2.389 : 6.36)],
        direction: mul(Z, up),
        command: mul(Y, sign),
      })
      const pitch = -up
      for (const side of [-1, 1])
        ports.push({
          mount: [
            9.42 * s,
            pitch * (s < 0 ? 1.584 : pitch > 0 ? 2.176 : 1.748),
            side * (s < 0 ? 4.55 : 1.04),
          ],
          direction: mul(Y, pitch),
          command: mul(Z, sign),
        })
    }
  }
  return ports
}

export function exitPoint({ mount, direction, command }: Port) {
  // Slide along the thrust axis only. This changes neither the signed
  // lever arm nor torque r x F. Keep the physical and visible exit shared.
  const pitch = direction[1] !== 0 && mount[0] > 0
  const roll = command[0] !== 0
  return add(mount, mul(direction, pitch ? 0.279 : roll ? 0.39 : 0.329))
}
