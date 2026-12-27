import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { glass, saloonGlass } from '../../motorpool/shop'
import { vehicle } from './schedule'

const colours = {
  alpine: [0xb1c1b2, 0x2b6156, 0x374846, 0xc6ac6f, 0xc9e5d5],
  ice: [0xc2d0d2, 0x42657b, 0x334553, 0x8eabb8, 0xc5ebfa],
  badlands: [0x9b8970, 0x834831, 0x494443, 0xbc9352, 0xf1c594],
}

export const nickel = metal.satin(0x899394)
export const brushed = metal.turned(0xa29d90)
export const coal = metal.carbon(0x2c3337)
export const boot = metal.elastic(0x192124)
export const steel = metal.grit(0x41494a)
export const safety = metal.amber(0xca8841)
export const hands = [-1, 1] as const
export const heads = [-8.21, -5.95, 5.95, 8.21] as const

export function drawing(g: Works, theme: PortTheme, lod: number, cab: boolean) {
  const [body, trim, frame, band, lamp] = colours[theme]
  const b = vehicle(g, theme, 3, lod)
  return {
    ...b, cab, ice: theme === 'ice', dry: theme === 'badlands',
    skin: metal.ceramic(body), trim: metal.enamel(trim),
    beamCoat: metal.carbon(frame), stripe: metal.enamel(band),
    lamp: metal.optic(lamp),
  }
}
export type Metro = ReturnType<typeof drawing>

// A vertical outside plate with a true octagonal perimeter. Leave the
// broad face planar, chamfer just the corners that can take a knock.
export function cover(m: Metro, paint: Coating, at: V, width: number,
  height: number, depth: number, cut: number, end = false) {
  const h = height/2, w = width/2
  m.t.loft(paint, [[-depth/2,h,w,cut],[depth/2,h,w,cut]], at,
    end ? [X,Y,Z] : [Z,Y,X])
}

// The well runs from the recessed wall out over a flat gasket land and
// back into the glass. A signed U channel gives each saloon pane a view
// of the shared passenger interior in motorpool/finish.
export function windowWell(m: Metro, center: V, right: V, width: number, height: number,
  lip: number, cab = false, door = false) {
  const { t, rig, mid, fine } = m
  const [x,y,z] = center
  const n: V = [-right[2],0,right[0]]
  const at = (u: number, h: number, d: number): V =>
    [x+right[0]*u+n[0]*d,y+h,z+right[2]*u+n[2]*d]
  const ring = (border: number, d: number) => {
    const u = width/2 + border, h = height/2 + border
    const c = Math.min(u*0.44,h*0.47,lip+border*0.56)
    return [
      at(-u+c,h,d),at(u-c,h,d),at(u,h-c,d),at(u,-h+c,d),
      at(u-c,-h,d),at(-u+c,-h,d),at(-u,-h+c,d),at(-u,h-c,d),
    ]
  }
  const reach = door ? 0.082 : m.ice ? 0.219 : 0.174
  const w = door ? 0.062 : m.ice ? 0.135 : 0.106
  let prior = ring(w,-0.043)
  const band = (b: number, d: number, coat: Coating, facing: number) => {
    const p = ring(b,d)
    for (let j=0;j<8;j++) {
      const k=(j+1)%8
      const u=(prior[j][0]+prior[k][0]-2*x)*right[0]+(prior[j][2]+prior[k][2]-2*z)*right[2]
      const h=prior[j][1]+prior[k][1]-2*y
      const out: V = facing === 0 ? n : [right[0]*u*facing,h*facing,right[2]*u*facing]
      t.face([prior[j],prior[k],p[k],p[j]],coat,out)
    }
    prior=p
  }
  band(w,reach-0.023,m.beamCoat,1)
  if (mid) band(w-0.019,reach,nickel,1)
  band(w*0.46,reach,m.ice ? m.skin : coal,0)
  if (fine) band(w*0.27,reach-0.016,brushed,-1)
  band(0,reach*(m.ice ? 0.24 : 0.42),boot,-1)
  rig.skin(m.dry ? 0x354346 : 0x233d46,prior,n,cab ? glass : saloonGlass)
}
