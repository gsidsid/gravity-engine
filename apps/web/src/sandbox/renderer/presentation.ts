// The presentation size sets the lens used for terrain and model detail.
// Only a player choice or a display resize should change it. Frame pressure
// adjusts the internal RaySynapse grid independently of this limit.
export function displayRatio(width: number, height: number, dpr: number, preferRate: boolean) {
  const pixels = preferRate ? 1_450_000 : 3_340_000
  return Math.min(2, dpr || 1, Math.sqrt(pixels / Math.max(1, width * height)))
}

export const frameRateSetting = 'gravity.flight.preferFrameRate'
type Settings = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Per browser, independent of the pilot's flight and checkpoint. Read
 * only once, including when the browser blocks access to local storage. */
export function displayPreference(store: () => Settings = () => window.localStorage) {
  let rate: boolean | undefined
  return {
    get preferRate() {
      if (rate === undefined) {
        try { rate = store().getItem(frameRateSetting) === '1' }
        catch { rate = false }
      }
      return rate
    },
    set preferRate(value: boolean) {
      rate = value
      try {
        if (value) store().setItem(frameRateSetting, '1')
        else store().removeItem(frameRateSetting)
      } catch { /* The setting still applies for this visit. */ }
    },
  }
}

export const outputPreference = displayPreference()
