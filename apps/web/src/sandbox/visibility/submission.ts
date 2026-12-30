// Writes to a GPUQueue precede the next command submission, even if an
// earlier draw has already been encoded. Protect every version used by a
// view until Babylon ends the frame and submits its pending commands.
export function submissionPool<T>(create: () => T, dispose: (value: T) => void) {
  const slots: { frame: number; value: T }[] = []
  let active: (typeof slots)[number] | undefined
  return {
    get current() { return active?.value },
    take(frame: number, changed: boolean) {
      if (!active || changed) {
        active = slots.find((slot) => slot.frame !== frame)
        if (!active) {
          active = { frame, value: create() }
          slots.push(active)
        }
      }
      // Even an unchanged reuse makes the previously writable slot busy.
      active.frame = frame
      return active.value
    },
    clear() {
      for (const { value } of slots) dispose(value)
      slots.length = 0
      active = undefined
    },
  }
}
