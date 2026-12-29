// The pilot input is sampled before the camera moves. Wait until the
// actual lens is known to paint the external indicator. Keep just the
// latest scheduled reading, including through a pause or UI transition.
export function externalDial<T extends unknown[]>(paint: (...args: T) => void) {
  let pending: T | undefined
  return {
    sample(...args: T) {
      pending = args
    },
    present() {
      if (!pending) return
      paint(...pending)
      pending = undefined
    },
  }
}

// Match the CSS of the visible HUD. The cockpit uses separate canvases
// for its digital instruments, even if the HUD is switched off.
export function hudVisible(host: HTMLElement) {
  return !host.classList.contains('cinema') && !host.hasAttribute('data-follow')
}

export function dialVisible(host: HTMLElement) {
  return hudVisible(host) && !host.hasAttribute('data-projected') &&
    host.classList.contains('flight') && !host.classList.contains('local')
}

/** Keep one raster already on the canvas. Only immutable inputs (flight
 * snapshots) or exact scalar values belong here. A font may have replaced
 * its fallback between two draws, even if it is already loaded again. */
export function retainedPaint(canvas: HTMLCanvasElement) {
  let last: unknown[] | undefined
  const reset = () => { last = undefined }
  canvas.addEventListener('contextrestored', reset)
  return {
    same(...values: unknown[]) {
      const fonts = canvas.ownerDocument.fonts
      if (fonts?.status !== 'loaded') {
        reset()
        return false
      }
      values.push(fonts.ready, canvas.width, canvas.height)
      const previous = last
      last = values
      return !!previous && previous.length === values.length &&
        previous.every((value, i) => Object.is(value, values[i]))
    },
    reset,
    dispose() {
      canvas.removeEventListener('contextrestored', reset)
      reset()
    },
  }
}
