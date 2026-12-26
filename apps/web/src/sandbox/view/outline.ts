// The first survey has the same site-local footprints as collision, including
// bays outside the original terminal and the district belt. Make a few shared
// silhouettes immediately, while the terminal worker builds the authored hulls.
import type { District, Envelope, SitePlan } from '../simulation/sites.ts'
import type { Theme } from '../simulation/worlds.ts'
import type { Block } from '../port/skyline'
import { Shell, X, Y, type Axes, type Coating } from '../vessel/geometry.ts'
import range from '../port/layout.json' with { type: 'json' }
import frost from '../port/layout-ice.json' with { type: 'json' }
import copper from '../copper/layout.json' with { type: 'json' }

type Form = 'tower' | 'hall' | 'plant' | 'bridge' | 'deck'
const vertical: Axes = [Y, X, [0, 0, -1]]
const finish = (color: number): Coating => [color, 0.6, 0]

// The clearance survey appends piers and receiving bays to these same three
// blueprints. The first worker knows only the originals, so retire only them.
const original = (theme: Theme) => theme === 'ice' ? frost.length : theme === 'badlands' ? copper.length : range.length

/** A unit structure fills [-1,1] on the ground and [0,1] in height. */
function model(form: Form, theme: Theme): Omit<Block,'matrix'> {
  const g = new Shell()
  const steel = finish(0x4b5457), roof = finish(0x81817a), glass = finish(0x304149)
  const wall = finish(theme === 'ice' ? 0xb6c3c6 : theme === 'badlands' ? 0xaf8064 : 0xbcb7a6)
  const accent = finish(theme === 'badlands' ? 0xd59c5e : 0xb7653c)
  const course = (paint: Coating, start: number, end: number, x: number, z: number, cut: number) =>
    g.loft(paint, [[start,x,z,cut],[end,x,z,cut]], [0,0,0], vertical)
  switch (form) {
    case 'tower':
      course(steel,0,.18,1,1,.14)
      course(wall,.18,.61,.76,.86,.2)
      course(glass,.61,.694,.74,.85,.17)
      course(wall,.694,.89,.64,.78,.22)
      course(accent,.89,.928,.654,.79,.22)
      course(roof,.928,1,.41,.49,.11)
      break
    case 'plant':
      course(steel,0,.29,1,1,.16)
      course(wall,.29,.7,.85,.85,.49)
      course(accent,.7,.757,.86,.86,.5)
      g.loft(roof, [[.757,.82,.82,.46],[.91,.48,.48,.31]],[0,0,0],vertical)
      course(steel,.91,1,.35,.35,.17)
      break
    case 'hall':
      course(steel,0,.116,1,1,.1)
      course(wall,.116,.65,.945,.965,.09)
      course(glass,.65,.75,.946,.967,.09)
      course(wall,.75,.86,.945,.965,.09)
      g.loft(roof, [[.86,.988,.99,.095],[.955,.87,.9,.084]],[0,0,0],vertical)
      course(steel,.955,1,.34,.48,.1)
      break
    case 'bridge':
      g.box(steel,[0,.32,0],[2,.64,2])
      g.box(wall,[0,.82,0],[2,.36,2])
      break
    case 'deck':
      course(steel,0,.93,1,1,.29)
      course(roof,.93,1,1,1,.29)
  }
  return { position: Float32Array.from(g.pos), normal: Float32Array.from(g.norm), color: Float32Array.from(g.shades), index: Uint32Array.from(g.idx) }
}

type Batches = Map<Form,number[]>
function place(group:Batches,form:Form,x:number,z:number,u:number,v:number,base:number,height:number) {
  if (!(height>0 && u>0 && v>0)) return
  let matrix = group.get(form)
  if (!matrix)group.set(form, matrix=[])
  matrix.push(u,0,0,0, 0,height,0,0, 0,0,v,0, x,base,z,1)
}
function structure(group:Batches, [x,z,u,v,h]:Envelope, base:number, role?:District['kind']) {
  if (!(h>3)) return
  const tower=h>1.6*Math.max(u,v)
  const plant=role==='plant'||role==='power'||(!role&&tower&&Math.min(u,v)>.65*Math.max(u,v))
  place(group, plant?'plant':tower?'tower':'hall',x,z,u,v,base,h)
}

/** Matrices are relative to the port root. District surveys carry their own
 * absolute altitude and a bridge occupies only its upper span. */
export function outline(plan: SitePlan, theme: Theme) {
  const terminal: Batches = new Map(), arrivals: Batches = new Map(), belt: Batches = new Map()
  const core=original(theme)
  plan.central.forEach((block,i)=>structure(i<core?terminal:arrivals,block,0))
  for(const [x,z,u,v,,rise] of plan.terraces??[])place(arrivals,'deck',x,z,u,v,0,rise)
  for (const district of plan.districts) {
    const base=district.base-plan.base
    if(!district.openGround)place(belt,'deck',district.x,district.z,district.halfX,district.halfZ,base-19,20)
    district.blocks.forEach((block,i)=>structure(belt,block,base,district.uses?.[i]??district.kind))
    for(const [x,z,u,v,roof] of district.spans??[]) {
      const height=Math.min(roof,Math.min(u,v)*1.6)
      place(belt,'bridge',x,z,u,v,base+roof-height,height)
    }
  }
  const shapes=new Map<Form,Omit<Block,'matrix'>>()
  function group(batches:Batches) {
    return Array.from(batches,([form,matrix])=>{
      let geometry=shapes.get(form)
      if(!geometry)shapes.set(form,geometry=model(form,theme))
      return {...geometry,matrix:Float32Array.from(matrix)}
    })
  }
  return {terminal:group(terminal),arrivals:group(arrivals),districts:group(belt)}
}
