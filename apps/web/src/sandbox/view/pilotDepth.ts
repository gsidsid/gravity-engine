import { smooth } from './navigation.ts'

// The seated frame, console and glass start beyond 0.35 m in the frustum.
// A 28 cm near plane gives distant ridges eight times the depth precision.
// Ease back to the close clip before the screen expands or the camera
// swings out of the cabin, when the geometry can approach the eye.
export function pilotDepth(seat: number, panel: number) {
  const pilot = smooth(.92, 1, seat) * (1 - smooth(0, .24, panel))
  return .035 + (.28 - .035) * pilot
}
