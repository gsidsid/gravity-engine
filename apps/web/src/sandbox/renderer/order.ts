// Babylon groups submeshes by material. Compute the extra lighting and
// front-to-back keys once during the sort, even when a port has thousands
// of parts. Do not retain a mesh or any key across cameras, reflection
// passes, an effect changing underneath a mesh or a moving chart.
export function drawOrder<T extends object>(
  layer: (part: T) => number,
  painter: (a: T, b: T) => number,
  distance: (part: T) => number,
) {
  let pass = 0
  type Key = { pass: number; layer: number; near?: number }
  const keys = new WeakMap<T, Key>()

  function key(part: T) {
    let entry = keys.get(part)
    if (entry === undefined) {
      entry = { pass, layer: layer(part) }
      keys.set(part, entry)
    } else if (entry.pass !== pass) {
      entry.pass = pass
      entry.layer = layer(part)
      entry.near = undefined
    }
    return entry
  }

  return {
    begin() { ++pass },
    compare(a: T, b: T) {
      const x = key(a), y = key(b)
      return x.layer - y.layer || painter(a, b) ||
        (x.near ??= distance(a)) - (y.near ??= distance(b))
    },
  }
}
