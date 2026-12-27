// All dimensions are finished metres. The approach model and the street
// drawings share the same bearing walls, lintels and intake positions.
export function casting(k: number, u: number, v: number, h: number, ice: boolean, dry: boolean) {
  const hand = k === 1 ? -1 : 1
  const x = -hand * 2.8,
    w = 2 * u - 8.8,
    a = 1.978 - v,
    b = v - 4.538
  const top = h - 2.86,
    y = top - (ice ? 4.06 : dry ? 2.41 : 3.4)
  const pitch = (b - a + 0.84) / (2 + k)
  const teeth = Array.from({ length: 2 + k }, (_, i) => ({
    low: a - 0.42 + pitch * i,
    high: a - 0.42 + pitch * (i + 1),
    peak: top - (k === 1 && i !== 1 ? 0.63 : k === 2 && i < 2 ? 0.51 : 0),
  }))
  // Clear the shutter motor and the entire last clerestory, even on the
  // steepest snow roof. Taller crane halls gain a separate control gallery.
  const dock = Math.min(9.4, y - 2.68),
    hood = dock + 1.27
  const brim = v - (ice ? 0.84 : 0.36)
  const shaft = hand * (u - 3.62),
    flues = [[-7.15], [-8.92, -3.7], [-11.32, -5.91, 1.25]][k]
  const back = flues[0] - 2.16,
    front = flues[k] + 2.16
  const ports: [number, number] = hand === 1 ? [-12.36, 10.29] : [-10.29, 12.36]
  return {
    hand,
    x,
    w,
    a,
    b,
    y,
    teeth,
    dock,
    hood,
    brim,
    shaft,
    flues,
    back,
    front,
    ports,
    shutterWidth: 9.8,
  }
}

export function dispatch(k: number, u: number, v: number, h: number, ice: boolean, dry: boolean) {
  const hand = k === 2 ? 1 : -1,
    a = 1.938 - v,
    b = v - 5.129,
    w = u * 2 - 3.528
  const dock = [4.42, 5.3, 6.12][k]
  // The transfer beam hangs below the dispatch floor. A 270 mm upper
  // slab gives 2.675 m net on even the shortest of the split levels.
  const y = [6.5, 7.56, 8.62][k],
    ledge = h - [1.31, 1.22, 1.68][k]
  const span = [18.4, 21.7, 22.84][k],
    x = hand * (u - span / 2 - 2.25)
  const far = a + [3.7, 1.82, 5.01][k],
    near = b + (dry ? 0.75 : 1.48)
  const brim = v - (dry ? 0.27 : ice ? 1.03 : 0.59)
  const roof = ledge + 0.38,
    works = -hand * (u - 6.29)
  // A mail intake, cold store and bonded warehouse have different
  // equipment yards and different roof lanterns, not resized offices.
  const plant = [
    [-7.7, -3.55, 2.56],
    [-9.65, 1.41, 2.78],
    [-9.8, 4.47, 4.37],
  ][k]
  const ridge = [
    [4.7, far + 1.02, near - 3.76],
    [span - 3.1, far + 1.42, far + 6.48],
    [9.02, far + 2.2, near - 4.1],
  ][k]
  const ports: [number, number] = [-9.386, 9.386]
  return {
    hand,
    x,
    w,
    a,
    b,
    y,
    dock,
    ledge,
    span,
    far,
    near,
    brim,
    roof,
    works,
    plant,
    ridge,
    ports,
    shutterWidth: 9.324,
  }
}

export type Cast = ReturnType<typeof casting>
export type Dispatch = ReturnType<typeof dispatch>
