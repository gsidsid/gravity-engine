import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import { X, Y, Z, type Axes, type Coating, type Shell, type V, add, mul } from '../../vessel/geometry'
import { asset, palette } from '../asset.ts'

// Horizontal sections are swept up with +Z towards the street. Radial
// dimensions are measured clockwise from the front when viewed from above.
export const vertical: Axes = [Y, Z, X]
export const forward: Axes = [Z, X, Y]
export const signs = [-1, 1]
export const radial = (angle: number, radius = 1, y = 0): V =>
  [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
export const alloy = metal.turned(0xb7b7aa)
export const rubber = metal.elastic(0x22292a)
export const clay = metal.grit(0x594130)
export const linen = metal.grit(0xd6cbb2)

function workshop(w: Works, theme: PortTheme, fine: boolean) {
  return {
    w, g: w.g, m: palette(theme), theme, fine,
    ice: theme === 'ice', dry: theme === 'badlands',
    steps: fine ? 16 : 8,
  }
}
export type Job = ReturnType<typeof workshop>
export type Piece = (job: Job) => void

function group(category: 'public-space' | 'garden' | 'street-furniture') {
  return (name: string, size: V, use: string, clearance: [number, number, number, number],
    draw: Piece, ...sockets: { name: string; at: V; normal: V }[]) =>
    asset(category, category + '-' + name, size, {use, clearance, sockets},
      (w, theme, fine) => draw(workshop(w, theme, fine)))
}
export const space = group('public-space')
export const garden = group('garden')
export const street = group('street-furniture')
export const socket = (name: string, at: V, normal: V = [0, -1, 0]) => ({name, at, normal})

// Cast slabs have clipped corners in plan, unlike a rectangular extrusion
// with bevels running along X. The top and bottom remain flat throughout.
export function slab(g: Shell, finish: Coating, at: V, w: number, h: number, d: number, cut: number) {
  g.loft(finish, [[-h/2,d/2,w/2,cut],[h/2,d/2,w/2,cut]], at, vertical)
}

/** Sweep a closed rectangular band through a partial arc, with separate
 * radial end caps. The bottom is present even on an elevated shelf. */
export function arc(g: Shell, m: Coating, centre: V, r: number, depth: number, h: number,
  a: number, b: number, n: number) {
  const at = (t: number, i: number, j: number) => add(centre, radial(t, r+i*depth/2, j*h/2))
  for (let i = 0; i < n; i++) {
    const u = a + (b-a)*i/n
    const v = a + (b-a)*(i+1)/n
    for (const s of signs) {
      g.face([at(u,s,-1),at(v,s,-1),at(v,s,1),at(u,s,1)],m,radial((u+v)/2,s))
      g.face([at(u,1,s),at(v,1,s),at(v,-1,s),at(u,-1,s)],m,mul(Y,s))
    }
  }
  for (const s of signs) {
    const t = s < 0 ? a : b
    g.face([at(t,1,-1),at(t,1,1),at(t,-1,1),at(t,-1,-1)],m,radial(t+Math.PI/2,s))
  }
}

// Use the nested shop's local coordinates for the operation, including
// lamps. No finished vertex buffer needs to be edited or copied afterwards.
export function place(job:Job, at:V, yaw=0):Job {
  const cos=Math.cos(yaw),sin=Math.sin(yaw)
  const direction=([x,y,z]:V):V=>[x*cos+z*sin,y,-x*sin+z*cos]
  const point=(p:V)=>add(at,direction(p))
  const g:Job['g']=Object.create(job.g)
  g.vertex=(p,n,paint,u,v)=>job.g.vertex(point(p),direction(n),paint,u,v)
  const w:Works=Object.create(job.w,{g:{value:g}})
  w.lamp=(p,c,size,mode)=>job.w.lamp(point(p),c,size,mode)
  return {...job,w,g}
}
