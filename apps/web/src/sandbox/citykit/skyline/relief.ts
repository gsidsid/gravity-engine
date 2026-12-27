/** A distant profile extracted from an orthographic roof survey. Grid
 * bounds are half open. New volumes must seat entirely on a single
 * supporting height, so separate towers can stand on a common podium. */
export type Terrace = { x: number; z: number; end: number; front: number; base: number; top: number }

/**
 * Find the rectangular step removing the largest integral height error.
 * Row-pair scans with running column sums cost O(n^3) per elevation on
 * the existing 18x18 survey. No dependence on city size, light, camera
 * position or approach speed. The result is reused by every address.
 */
export function terraces(roof: Float32Array, n: number, height: number, limit = 3): Terrace[] {
  const plan: Terrace[] = []
  const ranked = roof.filter(y => y > .1).sort()
  const top = Math.min(height, ranked[Math.max(0, ranked.length - 4)] || height)
  if (!ranked.length) return [{ x:0, z:0, end:n, front:n, base:0, top }]
  const choices = [top]
  // Ignore individual antennas, perimeter drains and duct covers. Keep
  // a low shared pavement and coherent clusters of occupied storeys.
  for (const fraction of [.90, .76, .55, .36, .19, .07]) {
    const v = Math.min(top,ranked[Math.floor(fraction * (ranked.length - 1))])
    if (v > Math.min(2, top*.08) && choices.every(h => Math.abs(h-v) > Math.max(.5, top*.043)))
      choices.push(v)
  }
  const current = new Float32Array(n*n)
  const gain = new Float32Array(n*n)
  const col = new Float64Array(n)
  const cutoff = Math.max(2, ranked.length*.014) * top
  for (let piece=0; piece<limit; piece++) {
    // No skinny strips masquerading as a building. Pay a small tax per
    // extra section, which suppresses noise from stepped or pitched roofs.
    let best = piece ? cutoff : 0
    let selected: Terrace | undefined
    const bases = new Set([0,...plan.map(p=>p.top)])
    for (const base of bases) for (const y of choices) {
      if (y <= base + .25) continue
      let potential = 0
      for (let i=0; i<gain.length; i++) {
        if (current[i] !== base) {
          gain[i] = -Infinity
          continue
        }
        // The first layer determines the whole footprint. Loss of a low
        // podium is expensive when looking down a canyon at a shallow angle.
        const ground = base===0 ? (roof[i]>.1 ? .28 : -.285)*top : 0
        const sign = Math.abs(roof[i]-base) - Math.abs(roof[i]-y) + ground
        gain[i] = sign
        potential += Math.max(0,sign)
      }
      if (potential <= best) continue
      for (let back=0; back<n-1; back++) {
        col.fill(0)
        for (let j=back; j<n; j++) {
          let left = 0, sum = 0
          for (let k=0; k<n; k++) {
            col[k] += gain[j*n+k]
            sum += col[k]
            if (sum <= 0) {
              sum=0
              left=k+1
            } else if (j>back && k>left && sum>best) {
              best=sum
              selected={x:left,z:back,end:k+1,front:j+1,base,top:y}
            }
          }
        }
      }
    }
    if (!selected) break
    plan.push(selected)
    const {x,z,end,front,top:y} = selected
    for (let j=z; j<front; j++) current.fill(y,j*n+x,j*n+end)
  }
  return plan.length ? plan : [{x:0,z:0,end:n,front:n,base:0,top}]
}
