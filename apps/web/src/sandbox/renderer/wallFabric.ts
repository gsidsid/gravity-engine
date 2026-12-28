/** Certificate for the deferred street wall program. Test final indexed
 * geometry, after any chart marks or design-specific UV edits. Each
 * triangle has a single integer stock ID, including its helper lanes.
 * A mix of enamel and sign vertices could interpolate into road stock.
 * Only the ordinary atlas, signs and explicit building finishes qualify.
 */
export function wallFabric(
  uv: ArrayLike<number>, panel: ArrayLike<number> | undefined, index: ArrayLike<number>,
) {
  if (!panel || !uv.length || uv.length % 2 || panel.length !== 2 * uv.length ||
      !index.length || index.length % 3) return false
  for (let i = 0; i < uv.length; i += 2) {
    const u = uv[i], v = uv[i + 1], stock = panel[2 * i + 2]
    // Negative atlas rows at -32 and below are reserved for skyline,
    // plaza and shop projections. Stock can carry other negative UVs.
    if (!(u >= -10 && u <= 2 && v >= -30 && v <= 8) || !Number.isInteger(stock)) return false
    if (stock >= 64) {
      if ((stock >= 76 && stock < 80) || stock > 95) return false
    } else if (stock < 0 || stock >= 32 || u < 0 || v < 0) return false
  }
  const count = uv.length / 2
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2]
    if (!(a >= 0 && a < count && b >= 0 && b < count && c >= 0 && c < count) ||
        !Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c)) return false
    const tag = panel[4 * a + 2]
    if (tag !== panel[4 * b + 2] || tag !== panel[4 * c + 2]) return false
  }
  return true
}
