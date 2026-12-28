export type GraphicsRetry = { reason: string; retry(): void }

/** The flight worker lives outside the display. A lost context may never
 * return, but a fresh canvas can host the same flight without a page reload.
 * Listen before Babylon so only one renderer owns each restoration. */
export function watchGraphics(
  screen: HTMLCanvasElement,
  interrupt: () => void,
  resume: () => void,
  replace: () => HTMLCanvasElement,
  prompt: (action?: GraphicsRetry) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let losses = 0, last = -Infinity, waiting = false, generation = 0
  function clear() {
    clearTimeout(timer)
    timer = undefined
    generation++
    prompt()
  }
  function offer(reason: string) {
    const id = generation
    prompt({
      reason,
      retry() {
        // A late restore or a second click can race the React commit.
        if (!waiting || id !== generation) return
        clear()
        detach()
        screen = replace()
        attach()
        losses = 0
        restart()
      },
    })
  }
  function lost(event: Event) {
    event.preventDefault()
    if (waiting) return
    waiting = true
    interrupt()
    screen.dataset.state = 'lost'
    timer = setTimeout(() => offer('Graphics have not returned yet.'), 10_000)
  }
  function restored(event: Event) {
    if (!waiting) return
    event.stopImmediatePropagation()
    clear()
    const now = performance.now()
    if (now - last > 120_000) losses = 0
    last = now
    if (++losses > 3) return offer('Graphics were interrupted several times.')
    restart()
  }
  function restart() {
    screen.dataset.state = 'loading'
    delete screen.dataset.cockpit
    delete screen.dataset.shadows
    try {
      resume()
      waiting = false
    } catch (error) {
      // A replacement context can also be unavailable during a GPU restart.
      screen.dataset.state = 'lost'
      console.error(error)
      offer('Graphics could not restart.')
    }
  }
  function attach() {
    screen.addEventListener('webglcontextlost', lost)
    screen.addEventListener('webglcontextrestored', restored)
  }
  function detach() {
    screen.removeEventListener('webglcontextlost', lost)
    screen.removeEventListener('webglcontextrestored', restored)
  }
  attach()
  return () => {
    waiting = false
    clearTimeout(timer)
    detach()
  }
}
