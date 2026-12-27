import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { exposure } from '../exposure.ts'
import { panel, stitch } from './panel.ts'
import { seedAt, stains, rolledEdge } from './stains.ts'

/**
 * Near only. Supply the draw-local view from finishedWorks. Budget against
 * this asset's preceding triangles, independent of existing Works contents.
 * Original vertices and flat ranges stay put. Insert an interior grid on
 * selected stock faces before the next builder can take a vertex offset.
 */
export function weatherPanels(w: Works, theme: PortTheme, id: string, draw: (w: Works) => void) {
  const source = w.g, shell: typeof source = Object.create(source)
  const start = source.idx.length, patina = exposure(theme,id)
  let used = 0, seed = 557
  for (let i=0; i<id.length; i++) seed = Math.imul(seed,37) + id.charCodeAt(i)
  shell.face = function (points, paint, out, normals, decal) {
    const base = source.pos.length/3, begin = source.idx.length
    const count = points.length, stock = paint[2]
    const quad = count === 4 && !normals && decal === undefined
    const a = points[0], b = points[1], d = points[3]
    const ab = quad ? (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2 : 0
    const ad = quad ? (a[0]-d[0])**2+(a[1]-d[1])**2+(a[2]-d[2])**2 : 0
    const lip = quad && Math.min(ab,ad)<.0012 && Math.max(ab,ad)>.003 &&
      (stock === 65 || stock === 66 || stock === 69 || stock === 72)
    source.face.call(this,points,lip ? rolledEdge(paint,seedAt(a,seed)) : paint,out,normals,decal)
    if (count < 4 || count > 32 || normals || decal !== undefined ||
      !(stock === 64 || stock === 65 || stock === 66 || stock === 68 || stock === 69 || stock === 72 || stock === 74)) return
    // Only replace the stock fan just emitted by Shell.face. In
    // particular, do not touch custom index buffers or atlas sheets.
    if (source.pos.length !== (base+count)*3 || source.idx.length !== begin+(count-2)*3 ||
        source.idx[begin] !== base) return
    const budget = ((begin-start)/3 - used)*.117
    if (budget-used < 84) return
    if (quad && (Math.min(ab,ad)<.011 || Math.max(ab,ad)<.04)) return
    // Match surface.ts for unmarked, stock-mapped quads. Use the
    // existing implicit equipment projection for every other cap.
    const mapped = stock !== 74 && count === 4 && Math.min(ab,ad)>.027 && Math.max(ab,ad)>.09
    const step = source.idx[begin+1]===base+1 ? 1 : -1
    const sheet = panel(source,base,count,step)
    if (!sheet) return
    const {w:width,h,n,corners,point,run} = sheet
    const center = point(.5,.5), key = seedAt(center,seed)
    const inward = n[0]*center[0] + n[2]*center[2] < -.072
    const prime = stock === 64 || stock === 69 || stock === 72 || stock === 74
    // CityKit's +Z is the customer side. Reserve capacity for exposed
    // panels ahead of buried backings, subframes and rear closures.
    const priority = (prime ? 1 : stock === 68 ? .69 : .83)*(inward ? .25 : n[2]<-.62 ? .23 : 1)
    const available = budget*priority - used
    if (available < 84) return
    // Two flanks per drainage path, plus two samples at either lip.
    // Each interior vertex replaces one triangle by three.
    const rows = Math.min(12,6+Math.round(h*2.7), Math.floor(available/14))
    const target = Math.max(1,Math.min(11,Math.round((.2+width*4.15)*(prime?1:.72))))
    const runs = Math.min(target,Math.floor((available/(2*rows)-4)/3))
    const cols = 4 + 3*runs, cost = 2*cols*rows
    const sample = stains(theme,paint,key,width,h,n[1],runs,rows)
    const first = source.pos.length/3
    const us = (i: number) => corners[i]===1 || corners[i]===2 ? 1 : 0
    const vs = (i: number) => corners[i]<2 ? 0 : 1
    for (let j=0; j<rows; j++) for (let i=0; i<cols; i++) {
      const {u:x,v,coat} = sample(i,j)
      const u = run(x,v)
      const p = point(u,v)
      if (mapped) {
        const s = us(0) + u*(us(1)-us(0)) + v*(us(3)-us(0))
        const t = vs(0) + u*(vs(1)-vs(0)) + v*(vs(3)-vs(0))
        source.vertex(p,n,patina(coat,p,n),.018+.192*s,(stock === 65 || stock === 66 ? -6 : -4)-t)
      } else source.vertex(p,n,coat)
    }
    source.idx.length = begin
    stitch(source,base,count,step,corners,first,cols,rows)
    used += cost
  }
  draw(Object.create(w,{g:{value:shell}}))
}
