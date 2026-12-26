// How a broken tree falls: a pole that stands on its foot and tips over. The
// picture follows the flight clock, so a saved flight shows it where it was.

/** Of a pole that turns about its foot, for its length. */
const pull = 1.5 * 9.81
const step = 1 / 60
/** Longest fall of any tree, in seconds. After it a tree lies still. */
export const longest = 20

/** Angle from upright of a tree of this height in metres, `seconds` after a
 * blow that pushed it with `speed_m_s`. It comes to rest at `end`. */
export function tipped(height: number, speed_m_s: number, seconds: number, end: number) {
  if (seconds >= longest) return end
  let angle = 0.02,
    rate = Math.min(1.2, speed_m_s / height)
  for (let t = Math.min(step, seconds); t > 0; t = Math.min(step, seconds)) {
    seconds -= t
    // Branches brush through the air and the last fibres hold on.
    rate += ((pull / height) * Math.sin(angle) - 0.35 * rate * Math.abs(rate)) * t
    angle += rate * t
    // The crown is a soft bed.
    if (angle > end) {
      angle = end
      rate *= -0.18
      if (Math.abs(rate) < 0.02) return end
    }
  }
  return angle
}
