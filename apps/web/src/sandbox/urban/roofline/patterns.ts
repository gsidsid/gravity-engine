// Roof stations shared by the street and approach drawings. All lengths
// are metres. Shape is fixed by use, exposure and the number of floors.
export function cottage(
  u: number,
  v: number,
  h: number,
  variant: number,
  s: number,
  ice: boolean,
  dry: boolean,
) {
  const high = s === (variant === 1 ? -1 : 1)
  // Low matched eaves, a recessed half-level over the entrance court,
  // or a full storey on the return. Keep the signed 30 × 20 m plot,
  // maximum eave reach and ridge height common to both display drawings.
  const top = h - (high ? 0 : variant === 2 ? 3.6 : variant === 1 ? 1.803 : .314)
  const advance = variant === 2 ? !high : high
  const setback = variant === 0 ? 2.916 : variant === 1 ? 4.612 : 4.044
  const x = s * (u / 2 + 0.696),
    w = u - 4.17,
    a = 1.607 - v + (high ? 0 : 0.52),
    b = v - (advance ? 2.704 : setback)
  const deck = top - (ice ? 1.916 : dry ? 0.982 : 1.619)
  const lip = b + (dry ? 2.597 : ice ? 1.91 : 2.337),
    back = a - 0.867
  const lower = ice ? top - 1.496 : dry ? top - 0.512 : top - 1.179
  const shedsBack = high || ice || variant === 0
  const upper = shedsBack ? top : lower,
    tail = shedsBack ? lower : top
  const zone = variant === 1 ? back + 2.11 : back + 4.22
  const first = high ? back + (variant === 0 ? 3.616 : variant === 1 ? 2.476 : 4.03) : zone
  const last = high ? lip - (variant === 2 ? 3.82 : 4.28) : zone + 6.031
  const strip = high ? (dry ? 4.013 : ice ? 3.271 : 5.482) : w * 0.591
  return { x, w, a, b, deck, lip, back, upper, tail, high, first, last, strip }
}

// The smaller bay still spans the principal room and both jambs. Its
// inboard shoe remains registered above the same masonry party wall.
export function cottageDeck(x: number, w: number, lip: number, variant: number, hand: number, row: number) {
  const half = variant === 0 ? hand < 0 : variant === 1 ? hand > 0 : hand > 0 && row > 1
  const cut = half ? (variant === 1 ? 4.113 : 3.676) : 0
  return {
    width: w - .366 - cut,
    mid: x + hand * (.202 - cut * .5),
    edge: lip - (half ? .458 : .284),
  }
}

export function atrium(
  u: number,
  v: number,
  h: number,
  variant: number,
  s: number,
  ice: boolean,
  dry: boolean,
) {
  const full = s === (variant === 0 ? -1 : 1)
  const rear = 1.93 - v,
    door = v - 4.06,
    face = v - (ice ? 1.73 : 2.06)
  const ridge = h - (variant === 2 ? 5.576 : 3.014),
    eave = ridge - (ice ? 3.287 : dry ? 1.374 : 2.319)
  const w = u - 6.724,
    x = s * (5.104 + w / 2),
    a = rear + 0.391,
    b = door + (full ? 0.748 : -1.916)
  const top = full ? h - 1.616 : ridge + 0.759
  const r = top - 0.974,
    edge = full ? v - 0.544 : b + (dry ? 3.655 : 2.387)
  return { full, rear, door, face, ridge, eave, w, x, a, b, top, r, edge }
}

export function arcadeFloor(
  u: number,
  v: number,
  h: number,
  variant: number,
  i: number,
  ice: boolean,
  dry: boolean,
) {
  const rear = 1.96 - v,
    loft = 5.113,
    top = h - 1.728
  const s = (variant === 1 ? -1 : 1) * (i % 2 ? -1 : 1)
  // Alternate the stair cheek. The upper rooms remain on axis and
  // each bearing retreats 1.734 metres on both ends of the building.
  const x = 0,
    w = 2 * u - 7.058 - 3.468 * i
  const span = (top - loft - 0.755) / (2 + variant)
  const y = loft + 0.755 + span * i,
    next = y + span,
    soffit = next - 0.827
  const a = rear + 0.146 + i * 0.887,
    b = v - 3.332 - i * 3.197
  const lip = b + (dry ? 2.511 : ice ? 1.511 : 2.041)
  return { s, x, w, y, next, soffit, a, b, lip }
}

export function pitched(
  u: number,
  v: number,
  h: number,
  variant: number,
  s: number,
  ice: boolean,
  dry: boolean,
) {
  const depth = v - 0.39
  const eave = h - (ice ? 4.19 : dry ? 2.32 : 3.23)
  const valley = variant === 1 ? 3.94 : -2.76
  const edge = u - 0.4,
    ridge = variant === 2 ? 0.66 : 0.41
  const left = s < 0 ? -edge : valley,
    right = s < 0 ? valley : edge
  const peak = left + (right - left) * ridge
  const high = s === (variant === 1 ? -1 : 1) ? h : eave + (h - eave) * 0.65
  return { eave, valley, depth, left, right, peak, high }
}
