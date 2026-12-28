import { quads, tileIndices, tileLattice } from '../land/tile.ts'

// The reflection is a 90-degree camera, usually 128 pixels wide. Keep
// every survey vertex along seams (including skirts). Only thin interior
// samples once the source grid is smaller than a reflection texel. All
// six faces must choose the same topology, including grazing views.
export function probeStride(pixels:number,width:number,nearest:number,relief:number) {
  if (!(pixels>0 && width>0 && nearest>0)) return 1
  const projected=pixels*width/(2*quads*nearest)
  // Leave steep and broken ridges denser than shallow flats at the same
  // range. The bound includes the full relief above the skirt.
  const span=projected*Math.max(1, 4*relief/width)
  return span<.35?4:span<.7?2:1
}

// A whole mountain can describe one almost planar slope. Its height
// range alone overestimates the cost of removing a knot. Use measured
// deviation for stationary interiors only. A boundary fan can lie on the
// opposite side of the coarse patch from a fine knot, hence twice the
// loss. Curvature adds at most the sag over half a cell diagonal.
type Relief = { two: number; four: number; eight: number }
export function reflectedStride(pixels:number, width:number, nearest:number, relief:number,
  loss:Relief | undefined, bend:number) {
  const base = probeStride(pixels,width,nearest,relief)
  if (!loss || !(nearest > 0 && pixels > 0 && width > 0)) return base
  const span = pixels * width / (2 * quads * nearest)
  const scale = pixels / (2 * nearest)
  const sag = bend * (width / quads) ** 2 * .5
  // Leave material and sunlight samples at most two texels apart,
  // and less than half a texel of projected height loss. No averaging
  // over the six faces, so an adjacent pair cannot choose another grid.
  if (span < .25 && (2*loss.eight + 64*sag)*scale < .45) return 8
  if (span < .5 && (2*loss.four + 16*sag)*scale < .45) return 4
  if (span < 1 && (2*loss.two + 4*sag)*scale < .45 && base < 2) return 2
  return base
}

export function probeGrid(step:2|4|8) {
  const data:number[]=[]
  const row=quads+1
  for(let z=0;z<quads;z+=step)for(let x=0;x<quads;x+=step){
    const a=x+z*row, b=a+step, c=a+row*step, d=c+step
    const top=!z, right=x+step===quads, bottom=z+step===quads, left=!x
    if(!(top||right||bottom||left)){
      data.push(a,b,c,c,b,d)
      continue
    }
    // A fan on boundary cells joins every full-density border sample
    // to the coarser grid. Interior edges have one segment on both sides.
    const o=(a+d)/2
    if(top)for(let j=a;j<b;j++)data.push(o,j,j+1)
    else data.push(o,a,b)
    if(right)for(let j=b;j<d;j+=row)data.push(o,j,j+row)
    else data.push(o,b,d)
    if(bottom)for(let j=d;j>c;j--)data.push(o,j,j-1)
    else data.push(o,d,c)
    if(left)for(let j=c;j>a;j-=row)data.push(o,j,j-row)
    else data.push(o,c,a)
  }
  const skirt=tileIndices().subarray(6*quads*quads)
  const out=new Uint16Array(data.length+skirt.length)
  out.set(data)
  out.set(skirt,data.length)
  return out
}

// A horizontal cube face clips a square tile along a diagonal. Coarse
// grids have fans at the rim, so the full grid's quad cuts don't apply.
// Cache a few conservative subsets per orientation, in the original
// triangle order. The same index buffer serves all tiles and all views.
export function probeRanges(offset: number) {
  const lattice = tileLattice()
  const grids = { 2: probeGrid(2), 4: probeGrid(4), 8: probeGrid(8) }
  const bands = 6 // quarter-tile steps, then fall back to the whole grid
  const size = grids[2].length + grids[4].length + grids[8].length
  const data = new Uint16Array(offset + (1 + 4 * bands) * size)
  let cursor = offset
  function ranges(indices: Uint16Array) {
    const whole = { start: cursor, count: indices.length }
    data.set(indices, cursor)
    cursor += indices.length
    const cuts = []
    const distance = new Uint8Array(lattice.length / 3)
    for (let corner = 0; corner < 4; corner++) {
      for (let i = 0; i < distance.length; i++) {
        const x = lattice[3*i], z = lattice[3*i+2]
        distance[i] = (corner & 1 ? quads - x : x) + (corner & 2 ? quads - z : z)
      }
      for (let band = 1; band <= bands; band++) {
        const start = cursor, edge = band * quads / 4
        for (let i = 0; i < indices.length; i += 3) {
          const a = indices[i], b = indices[i+1], c = indices[i+2]
          // Reject only if all three vertices lie beyond the same plane.
          if (distance[a] > edge && distance[b] > edge && distance[c] > edge) continue
          data[cursor++] = a
          data[cursor++] = b
          data[cursor++] = c
        }
        cuts.push({ start, count: cursor - start })
      }
    }
    return { whole, cuts }
  }
  const sets = { 2: ranges(grids[2]), 4: ranges(grids[4]), 8: ranges(grids[8]) }
  return {
    indices: data.subarray(0, cursor),
    select(stride: 2 | 4 | 8, positiveX: boolean, positiveZ: boolean, reach: number) {
      const set = sets[stride]
      const band = Math.max(1, Math.ceil(reach * 4))
      const corner = (positiveX ? 1 : 0) + (positiveZ ? 2 : 0)
      return band <= bands ? set.cuts[corner * bands + band - 1] : set.whole
    },
  }
}
