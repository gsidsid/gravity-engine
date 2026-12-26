/** Required to draw the four surface attachments and reconstruct HDR light.
 * A URL, saved preference or camera change never selects a lighting path. */
export function supportsLighting(version: number, caps: {
  depthTextureExtension: boolean
  textureHalfFloatRender: boolean
  textureHalfFloatLinearFiltering: boolean
  drawBuffersExtension: boolean
}) {
  return version >= 2 && caps.depthTextureExtension && caps.textureHalfFloatRender &&
    caps.textureHalfFloatLinearFiltering && caps.drawBuffersExtension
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
