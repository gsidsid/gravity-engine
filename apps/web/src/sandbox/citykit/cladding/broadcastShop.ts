import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, Y } from '../../vessel/geometry'

export const shoe = metal.carbon(0x303839)
export const iron = metal.carbon(0x252c31)
export const gasket = metal.elastic(0x181d21)
export const milled = metal.satin(0x818982)
export const zinc = metal.satin(0x646a69)
export const bead = metal.turned(0x9c9e92)
const down: V = [0, -1, 0]
export type Station = (x: number, y: number, d?: number) => V

// X increases along an elevation, Y is true height and positive depth
// is INTO the building. Nothing added here extends the leased envelope.
export function lineShop(w: Works, point: Station, n: V, theme: PortTheme, lod: number) {
  const t = w.g, fine = lod === 2
  const cold = theme === 'ice', dry = theme === 'badlands'
  const r: V = [n[2], 0, -n[0]], l: V = [-n[2], 0, n[0]]
  const axes: Axes = [r, Y, n]
  const skin = cold ? metal.ceramic(0xa3aeae) : dry ? metal.grit(0x756056) : metal.enamel(0x677672)
  const strip = cold ? metal.enamel(0x566c7c) : dry ? metal.enamel(0x8e4933) : metal.enamel(0x30685f)
  const rail = cold ? metal.enamel(0xad7145) : dry ? metal.enamel(0xaa783b) : metal.enamel(0xa18c4d)
  const lamp = cold ? metal.optic(0xffca86) : dry ? metal.optic(0xc7dfdd) : metal.optic(0xffd691)
  const light = cold ? metal.ceramic(0x849295) : dry ? metal.ceramic(0x96836c) : metal.ceramic(0x798581)
  function panel(m: Coating, a: number, b: number, y: number, h: number, d = 0) {
    t.face([point(a, y, d), point(a, h, d), point(b, h, d), point(b, y, d)], m, n)
  }
  function slab(m: Coating, a: number, b: number, y: number, front: number, back: number, up: boolean) {
    t.face([point(a, y, front), point(a, y, back), point(b, y, back), point(b, y, front)], m, up ? Y : down)
  }
  function returnFace(m: Coating, x: number, y: number, h: number, front: number, back: number, right: boolean) {
    t.face([point(x, y, front), point(x, y, back), point(x, h, back), point(x, h, front)], m, right ? r : l)
  }
  // A cast-in opening. The first cut is exactly 1:1 in plan and elevation.
  // The square throat behind it carries both rails right to their bearing.
  function well(a: number, b: number, y: number, h: number, cut: number, depth: number, front = 0) {
    const x0 = a + cut, x1 = b - cut, base = y + cut, cap = h - cut, lip = front + cut
    const near = [point(a,y,front),point(a,h,front),point(b,h,front),point(b,y,front)]
    const far = [point(x0,base,lip),point(x0,cap,lip),point(x1,cap,lip),point(x1,base,lip)]
    const normals = [r,down,l,Y], paint = [skin,iron,zinc,light]
    for (let i=0; i<4; i++) {
      const k = (i+1)%4
      t.face([near[i],near[k],far[k],far[i]],paint[i],normals[i])
    }
    if (depth > lip) {
      returnFace(shoe,x0,base,cap,lip,depth,true)
      returnFace(shoe,x1,base,cap,lip,depth,false)
      slab(iron,x0,x1,cap,lip,depth,false)
      slab(zinc,x0,x1,base,lip,depth,true)
    }
    return {x0,x1,base,cap,depth}
  }
  // A return on a duct or a mullion beds into the part behind it. Omit
  // the invisible mating panel and all mutual caps of butted sections.
  function hat(m: Coating, a: number, b: number, y: number, h: number, front: number, back: number, bevel: number, ends = false) {
    const c = Math.min(bevel,(b-a)*.27,(back-front)*.83)
    const contour = (v: number) => [point(a,v,back),point(a,v,front+c),point(a+c,v,front),
      point(b-c,v,front),point(b,v,front+c),point(b,v,back)]
    const bottom=contour(y), top=contour(h)
    const finish=[shoe,zinc,m,milled,iron], normals=[l,n,n,n,r]
    for (let i=0; i<5; i++)
      t.face([bottom[i],top[i],top[i+1],bottom[i+1]],finish[i],normals[i])
    if (ends) {
      t.face(bottom,iron,down)
      t.face(top,zinc,Y)
    }
  }
  function block(m: Coating, x: number, y: number, d: number, span: number, height: number, depth: number, c=0) {
    t.box(m,point(x,y,d),[span,height,depth],fine ? c : 0,axes)
  }
  function bar(m: Coating, a: V, b: V, h: number, width = h) {
    t.beam(m,point(...a),point(...b),h,width)
  }
  // Exposed fasteners catch light as a hexagonal head above the gasket.
  function keeper(x: number, y: number, d: number, radius = .053) {
    t.turn(bead,point(x,y,d),radius<.05
      ? [[-.021,radius],[.037,radius],[.037,0]]
      : [[-.021,radius],[.029,radius],[.043,radius*.78],[.043,0]],6,[n,r,Y])
  }
  return {t,point,n,fine,lod,cold,dry,skin,strip,rail,lamp,light,panel,slab,returnFace,well,hat,block,bar,keeper}
}
export type Shop = ReturnType<typeof lineShop>
export type Bay = ReturnType<Shop['well']>
