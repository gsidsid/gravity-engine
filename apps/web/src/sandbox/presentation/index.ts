// The flight path spends rays on surface contacts and reflections. The
// more expensive diffuse tracer stays available both for matching captures
// and for direct inspection of its individual buffers.
export function traced(params: URLSearchParams) {
  const choice = params.get('light')
  if (choice !== null) return ['traced', 'lumen', 'modern', 'ray'].includes(choice)
  return params.has('buffer') || params.get('quality') === 'high'
}

export function chartPresentation(host: HTMLElement, chart: HTMLCanvasElement) {
  let visible = false
  let focused = false
  let painted = false
  return {
    prepare(full: boolean) {
      if (full === focused) return false
      focused = full
      painted = false
      chart.toggleAttribute('data-focus', full)
      return true
    },
    // The plot canvas already has the exact geometry used for pointing.
    // At full expansion present it once, with no mipmap upload, viewport
    // jitter, temporal reprojection or further image reconstruction.
    present(fresh: boolean, ready: boolean) {
      painted ||= focused && fresh
      const show = focused && painted && ready && chart.width > 0 && chart.height > 0 &&
        !host.classList.contains('cinema') && host.classList.contains('local')
      if (show !== visible) host.toggleAttribute('data-direct-plot', show)
      visible = show
      return visible
    },
    dispose() {
      chart.removeAttribute('data-focus')
      host.removeAttribute('data-direct-plot')
    },
  }
}
