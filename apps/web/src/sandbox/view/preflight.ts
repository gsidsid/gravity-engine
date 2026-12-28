/** Decide whether to submit a picture while the launch cover is up and
 * geometry is incomplete. The caller still pumps the survey and shader
 * compiler on every turn. Once the world is assembled all turns draw:
 * the light maps, material trials and the final GPU fence need real frames. */
export function preflight() {
  let last = -Infinity, turns = 0, portDrawn = false
  return {
    reset() {
      last = -Infinity
      turns = 0
      portDrawn = false
    },
    draw(now: number, port: boolean, populated: boolean, cockpitReady: boolean) {
      // Start compiling the first city materials immediately. Actual cockpit
      // rehearsals also need several distinct frames with the screens active.
      const firstCity = populated && !portDrawn
      const interval = cockpitReady ? 1000 : port ? populated ? 224 : 128 : 65
      // A single expensive draw can eat the whole time interval. Reserve
      // assembly turns as well as elapsed time. Leave a periodic draw for
      // drivers that finish new variants only after a real submission.
      const service = cockpitReady ? 24 : port ? 4 : 1
      turns++
      if (!firstCity && last >= 0 && (turns < service || now - last < interval)) return false
      last = now
      turns = 0
      portDrawn ||= populated
      return true
    },
  }
}
