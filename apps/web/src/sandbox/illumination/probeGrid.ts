import { quads, tileIndices } from '../land/tile.ts'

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
