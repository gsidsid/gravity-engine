/**
 * Keep the orbital crew available on short wheel reversals. Require
 * several actual draws so a hidden tab can continue where it left off.
 */
export function orbitalRest() {
  let lowSince = NaN, firstFrame = 0
  return (low: boolean, seconds: number, frame: number) => {
    if (!low) lowSince = NaN
    else if (!(seconds >= lowSince) || frame < firstFrame) {
      lowSince = seconds
      firstFrame = frame
    }
    return low && seconds - lowSince >= 5 && frame - firstFrame > 2
  }
}
