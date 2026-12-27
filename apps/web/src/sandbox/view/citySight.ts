import { field, type PortTheme } from '../berths/reserve'
import { fall } from '../land/curve'
import type { Eye } from '../metropolis/intercity'

// The same leash applies to the lens frustum and to the walls. The eye
// may move this far in any direction before we survey the streets again.
export const streetMotion = 6

/** Only a whole ward hidden behind *one* solid steel panel can be
 * discarded. Do not join up the corners or assume the doors are closed.
 * Heights passed in are on the port chart, before planetary curvature. */
export function bayCover(theme: PortTheme, level: number, eye: Eye) {
  const { bays, capital } = field(theme)
  const ordinary = bays.find(([x, z]) => Math.abs(eye.x - x) < 56 && Math.abs(eye.z - z) < 56)
  const dry = ordinary ? undefined : capital
  if (!ordinary && (!dry || Math.abs(eye.x - dry.x) > dry.u - 10 || Math.abs(eye.z - dry.z) > dry.v - 10)) return
  const x = eye.x - (dry ? dry.x : ordinary![0])
  const z = eye.z - (dry ? dry.z : ordinary![1])
  const floor = level - (dry ? dry.depth + 2 : 0)
  const roof = level + (dry ? dry.roof - 45 : 94)
  const up = roof - eye.y - streetMotion
  const down = eye.y - floor - streetMotion
  if (up <= 0 || down <= 0) return

  // Use the inner faces of dockworks/lining and caisson/seawall and
  // crosshead. Move each test plane a little into the steel, shorten
  // each edge, and allow for an eye anywhere in the motion interval.
  const side = (dry ? dry.u + 22 : 66) + streetMotion
  const end = (dry ? dry.v + 20 : 65) + streetMotion
  const across = (dry ? dry.u + 22 : 64) - streetMotion
  const along = (dry ? dry.v : 64) - streetMotion
  const bend = fall(1)
  return (dx: number, dz: number, radius: number, bottom: number, top: number) => {
    // Preserve the full local light pool and emissive geometry even
    // behind the wall. Keep overhangs and the façade relief in bounds.
    const r = radius + 36
    if (Math.max(Math.abs(dx), Math.abs(dz)) < 650 + r) return false
    const depthX = (Math.abs(dx) - r) / (side - (dx > 0 ? x : -x))
    const depthZ = (Math.abs(dz) - r) / (end - (dz > 0 ? z : -z))
    // A nearer building corner casts the largest outline on the panel.
    // The top stays unsunk. Sink the bottom at the farthest corner.
    const extent = (Math.abs(dx) + r) ** 2 + (Math.abs(dz) + r) ** 2
    const needed = Math.max(1, (top + 36 - eye.y) / up, (eye.y - bottom + 36 + extent * bend) / down)
    return (depthX > needed && dz + r < depthX * (along - z) && r - dz < depthX * (along + z)) ||
      (depthZ > needed && dx + r < depthZ * (across - x) && r - dx < depthZ * (across + x))
  }
}
