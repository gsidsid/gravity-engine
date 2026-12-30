// Drawing a long surveyed slab as two triangles makes its middle sink as
// the horizon curves away. Split visible faces on shared chart lines. For
// 48 m cells the maximum extra drop at a 1,000 km radius is 0.576 mm,
// independent of origin. Keep the flat ray/collision survey unaltered.
export const pitch = 48
type Channel = [values: number[], components: number]

export function apronGrid(p: number[], indices: readonly number[], ...fields: Channel[]) {
  const channels: Channel[] = [[p,3], ...fields]
  const result: number[] = []
  const point = (i: number, axis: number) => p[3*i+axis]

  // Both faces sharing an edge visit the same intersection in the same
  // direction. A UV seam has its own pair of indices and must stay split.
  const crossings = new Map<number, number>()
  const stride = 1 << 25
  function intersect(i: number, j: number, axis: number, line: number) {
    const a = point(i,axis) < point(j,axis) ? i : j
    const b = a === i ? j : i
    const key = a * stride + b
    const previous = crossings.get(key)
    if (previous !== undefined && point(previous,axis) === line) return previous
    const t = (line - point(a,axis)) / (point(b,axis) - point(a,axis))
    const k = p.length / 3
    for (const [values,dim] of channels) {
      for (let u=0; u<dim; ++u) {
        const from = values[a*dim+u]
        values.push(from + (values[b*dim+u]-from)*t)
      }
    }
    p[3*k+axis] = line
    crossings.set(key,k)
    return k
  }

  function face(poly: number[]) {
    const a = 3*poly[0]
    for (let k=2; k<poly.length; k++) {
      const b = 3*poly[k-1], c = 3*poly[k]
      const x = Math.fround(p[a]), z = Math.fround(p[a+2])
      const area = (Math.fround(p[b])-x)*(Math.fround(p[c+2])-z)
                 - (Math.fround(p[c])-x)*(Math.fround(p[b+2])-z)
      if (area>1e-7) result.push(poly[0],poly[k-1],poly[k])
    }
  }

  // A triangle intersected with either half-plane is convex, including
  // the clipped wedges of the shoulder. Vertices already on a grid line
  // are shared by both pieces instead of creating a zero-width sliver.
  function bands(poly: number[], axis: number, emit: (ring:number[])=>void) {
    let low = Infinity, high = -Infinity
    for (const id of poly) {
      low = Math.min(low,point(id,axis))
      high = Math.max(high,point(id,axis))
    }
    for (let line=(Math.floor(low/pitch)+1)*pitch; line<high; line+=pitch) {
      const left: number[] = [], right: number[] = []
      let i = poly[poly.length-1]
      for (const j of poly) {
        const u=point(i,axis)-line, v=point(j,axis)-line
        if (u*v<0) {
          const q=intersect(i,j,axis,line)
          left.push(q)
          right.push(q)
        }
        if (v<=0) left.push(j)
        if (v>=0) right.push(j)
        i=j
      }
      emit(left)
      poly = right
    }
    emit(poly)
  }
  const row = (ring:number[]) => bands(ring,2,face)
  for (let i=0; i<indices.length; i+=3) {
    bands([indices[i],indices[i+1],indices[i+2]],0,row)
  }
  return result
}
