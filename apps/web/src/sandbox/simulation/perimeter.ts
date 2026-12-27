import type { StationBox, UrbanLot } from './sites.ts'

/** Trees feather over at most 189 m. Include the 17 m curb setback. */
export const verge = (n: number) => Math.floor(n / 448)
const margin = 206
export type Perimeter = { boxes: Float64Array; left: number; top: number; width: number; height: number }

/** Six unrounded numbers per footprint in survey order. This is the part of
 * a building that plants and loose rocks care about, including the apron on
 * its positive local Z face. Avoid expanding every lease in each worker. */
export function perimeter(shapes: Iterable<{box: StationBox | UrbanLot}>, expected: number): Perimeter | undefined {
  let boxes = new Float64Array(6 * expected)
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, refs = 0, at = 0
  for (const { box } of shapes) {
    const half = box.length === 14 ? box[11] / 2 : 0
    const u = box[2], v = box[3] + half, c = box[6], s = box[7]
    const x = box[0] + half * s, z = box[1] + half * c
    const dx = Math.abs(c)*u + Math.abs(s)*v + margin, dz = Math.abs(s)*u + Math.abs(c)*v + margin
    const a = verge(x-dx), b = verge(x+dx), d = verge(z-dz), e = verge(z+dz)
    // A very sparse or legacy chart can still use the ordinary sparse map.
    if (!Number.isFinite(a+b+d+e) || b<a || e<d || b-a>256 || e-d>256 || Math.abs(a)>32767 || Math.abs(d)>32767) return
    left = Math.min(a,left); right = Math.max(b,right)
    top = Math.min(d,top); bottom = Math.max(e,bottom)
    refs += (b-a+1)*(e-d+1)
    if ((right-left+1)*(bottom-top+1)>1_048_576 || refs>8_388_608) return
    if (at === boxes.length) {
      const next = new Float64Array(at + Math.max(6 * 256, 6 * Math.ceil(at / 24)))
      next.set(boxes)
      boxes = next
    }
    boxes[at++] = x; boxes[at++] = z
    boxes[at++] = u; boxes[at++] = v
    boxes[at++] = c; boxes[at++] = s
  }
  if (at) return { boxes: boxes.slice(0,at), left, top, width:right-left+1, height:bottom-top+1 }
}

/** Build a contiguous list of offsets for each 448 m cell. The first pass
 * counts memberships. Fill backwards to preserve the survey's exact order. */
export function indexPerimeter({ boxes, left, top, width, height }: Perimeter) {
  const starts = new Uint32Array(width*height+1)
  function fill(rows?: Uint32Array) {
    for (let at=boxes.length-6; at>=0; at-=6) {
      const x=boxes[at], z=boxes[at+1], u=boxes[at+2], v=boxes[at+3]
      const c=Math.abs(boxes[at+4]), s=Math.abs(boxes[at+5])
      const dx=c*u+s*v+margin, dz=s*u+c*v+margin
      const first=verge(x-dx)-left, end=verge(x+dx)-left, last=verge(z+dz)-top
      for (let j=verge(z-dz)-top; j<=last; j++) {
        for (let k=j*width+first; k<=j*width+end; k++) {
          if (rows) rows[--starts[k]]=at
          else starts[k]++
        }
      }
    }
  }
  fill()
  for (let i=1; i<starts.length; i++) starts[i]+=starts[i-1]
  const rows = new Uint32Array(starts[starts.length-1])
  fill(rows)
  return (x:number,z:number) => {
    const i=verge(x)-left, j=verge(z)-top
    if (i<0 || i>=width || j<0 || j>=height) return Infinity
    const k=j*width+i
    let best=Infinity
    for (let p=starts[k]; p<starts[k+1]; p++) {
      const at=rows[p], dx=x-boxes[at], dz=z-boxes[at+1], c=boxes[at+4], s=boxes[at+5]
      const u=Math.max(0,Math.abs(dx*c-dz*s)-boxes[at+2])
      const v=Math.max(0,Math.abs(dx*s+dz*c)-boxes[at+3])
      best=Math.min(best,u*u+v*v)
      if (!best) break
    }
    return Math.sqrt(best)-17
  }
}
