import { cross, dot, sub, unit, Y, type V } from '../../vessel/geometry'
import type { Works } from '../../port/kit'

type Shell = Works['g']

/**
 * Choose four existing corners around an inset. A pressed door might have
 * twenty vertices on its returns. Keep every one of those boundary edges
 * in place. Accept only flat convex caps with a substantial field between
 * the returns. Curved bands and hand-indexed geometry never come here.
 */
export function panel(g: Shell, base: number, count: number, step: number) {
  const {pos, norm} = g
  const p = (i: number): V => {
    const j = (base + i) * 3
    return [pos[j], pos[j + 1], pos[j + 2]]
  }
  const k = base * 3, n: V = [norm[k], norm[k + 1], norm[k + 2]]
  if (n[1] < -.19) return
  const a = p(0)
  // Most end caps are only a few millimetres across.
  if (count > 4) {
    let broad = false
    for (let i = 1; i < count; i++) {
      const j = (base+i)*3
      const d = (pos[j]-a[0])**2 + (pos[j+1]-a[1])**2 + (pos[j+2]-a[2])**2
      if (d > .011) {
        broad = true
        break
      }
    }
    if (!broad) return
  }
  let tangent = sub(p(1), a)
  if (n[1] < .75) tangent = cross(Y, n)
  else for (let i = 1; i < count; i++) {
    const d = sub(p((i + 1) % count), p(i))
    if (dot(d,d) > dot(tangent,tangent)) tangent = d
  }
  const right = unit(tangent), up = cross(n, right)
  const x: number[] = [], y: number[] = []
  let left = Infinity, top = Infinity, bottom = -Infinity, end = -Infinity
  for (let i = 0; i < count; i++) {
    const d = sub(p(i), a)
    if (Math.abs(dot(n,d)) > 1e-7) return
    x.push(dot(d,right))
    y.push(-dot(d,up))
    left = Math.min(left,x[i])
    top = Math.min(top,y[i])
    bottom = Math.max(bottom,y[i])
    end = Math.max(end,x[i])
  }
  const w = end - left, h = bottom - top
  if (w < .148 || h < .123 || w*h < .045) return
  const corners: number[] = []
  for (let i = 0; i < count; i++) {
    const j = (i+1)%count, dx = x[j]-x[i], dy = y[j]-y[i]
    for (let l = 0; l < count; l++) {
      if (l !== i && l !== j && step*(dx*(y[l]-y[i])-dy*(x[l]-x[i])) <= 1e-11) return
    }
  }
  // Clockwise about the outward normal, in the same winding as Shell.
  for (const [u,v] of [[left,top],[end,top],[end,bottom],[left,bottom]]) {
    let best = .095, chosen = -1
    for (let i = 0; i < count; i++) {
      const d = ((x[i]-u)/w)**2 + ((y[i]-v)/h)**2
      if (d < best) { best = d; chosen = i }
    }
    if (chosen < 0) return
    corners.push(chosen)
  }
  const [tl,tr,br,bl] = corners.map(p)
  const [x0,x1,x2,x3] = corners.map(i=>x[i])
  const low = Math.max(x0,x3), high = Math.min(x1,x2)
  // Keep runnels on a plumb line across a tapered pressing. Only the
  // narrow seam margins follow the sloping outer return.
  const straighten = n[1]<.75 && high-low>.63*w &&
    Math.abs(y[corners[0]]-y[corners[1]])<.13*h &&
    Math.abs(y[corners[2]]-y[corners[3]])<.13*h
  const run = (u: number,v: number) => {
    if (!straighten || u<.05 || u>.95) return u
    const left = x0+v*(x3-x0), right = x1+v*(x2-x1)
    return (low+u*(high-low)-left)/(right-left)
  }
  const point = (u: number, v: number): V => {
    const coord = (i: number) => (1-v)*(tl[i]+u*(tr[i]-tl[i])) + v*(bl[i]+u*(br[i]-bl[i]))
    return [coord(0),coord(1),coord(2)]
  }
  return {w,h,n,corners,point,run}
}

/**
 * Bridge the original perimeter to the inset. The outer chain and the
 * opposing straight inner row share a fan apex at the middle of the
 * chain. All added vertices stay inside the cap, including at chamfers.
 */
export function stitch(
  g: Shell, base: number, count: number, step: number, corners: number[],
  first: number, cols: number, rows: number,
) {
  const idx = g.idx
  const side = (i: number, start: number, stride: number, length: number) => {
    const a = corners[i], b = corners[(i+1)%4]
    const span = (step*(b-a) + count) % count
    const mid = span >> 1
    const outer = (j: number) => base + (a + step*j + count) % count
    for (let j = 0; j < span; j++)
      idx.push(outer(j),outer(j+1),j < mid ? start : start+stride*(length-1))
    for (let j = 1; j < length; j++)
      idx.push(outer(mid),start+stride*j,start+stride*(j-1))
  }
  side(0,first,1,cols)
  side(1,first+cols-1,cols,rows)
  side(2,first+cols*rows-1,-1,cols)
  side(3,first+cols*(rows-1),-cols,rows)
  for (let j = 1; j < rows; j++) for (let i = 1; i < cols; i++) {
    const a = first + (j-1)*cols + i-1
    if ((i+j)%2) idx.push(a,a+1,a+cols,a+1,a+cols+1,a+cols)
    else idx.push(a,a+1,a+cols+1,a,a+cols+1,a+cols)
  }
}
