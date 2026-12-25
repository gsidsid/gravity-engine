// What the reader asked of the browser. The style sheets follow the same
// settings; this is for the drawings and the camera, which they cannot reach.
let size = 1,
  read = -Infinity

/** A length in a drawing's label, grown with the browser's text size. */
export function legible(px: number) {
  const now = performance.now()
  if (now - read > 500) {
    read = now
    size = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
  }
  return px * size
}

/** Asked for more contrast, or for a palette of the reader's own. */
export const clear = () => matchMedia('(prefers-contrast: more), (forced-colors: active)')

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)')
