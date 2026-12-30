import type { PortTheme } from '../../berths/reserve'
import { chassis } from '../../citykit/mobility/workshop/identity'
import { pigments } from '../../citykit/mobility/workshop/palette'
import { brake, diode } from '../../motorpool/shop'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { outfitter } from './bodyworkCampFrame'
import { roadPane } from './cabin'
import { regionalLights, roadLights } from './roadLights'
import { iron, pane, sides, tyre, vehicle } from './schedule'

// Surveyed belt, roof and four longitudinal points of the cabin, rear
// to front. A seventh number is the height of the separate rear load.
// Running gear, lamps and paint come from the same drawings as the cars.
const cabins = [
  [.826,1.48,-2.19,-1.42,.34,1.27],
  [.99,2.15,.02,.16,1.73,1.98,2.15],
  [1.14,2.07,.55,.81,2.78,3.14,1.32],
  [1.05,2.52,-2.56,-1.97,1.94,2.56],
  [.838,1.77,-2.29,-2.02,.68,1.55],
  [1.21,2.49,1.19,1.41,2.57,3.12,2.79],
  [1.09,2.16,.46,.61,1.65,1.93,2.27],
  [1.14,2.07,.55,.81,2.78,3.14,1.76],
  [1.13,2.48,-2.79,-2.54,2.06,2.58],
  [1.13,1.78,-.81,-.55,.62,1.5,1.22],
  [.835,1.41,-2.09,-1.04,.18,1.26],
  [.865,1.41,-2.25,-1.53,.05,1.23],
  [1.01,1.84,-2.37,-2.01,.67,1.64],
  [1.03,1.61,-2.01,-1.53,.43,1.49],
  [.995,1.73,-1.99,-1.62,.43,1.42],
  [1.29,2.23,-2.72,-1.94,1.07,1.94],
  [1.19,2.37,.81,1,2.68,3.12,2.65],
  [.807,1.33,-1.78,-.94,.28,1.17],
  [1.23,2.06,-.78,-.66,.87,1.53,1.64],
  [1.33,2.72,.23,.63,3.06,3.39,3.03],
]

export function silhouette(g:Works, theme:PortTheme, id:number, regional=false) {
  const camp = regional && id >= 6 ? outfitter(g,theme,id-6,0) : undefined
  const b = camp ?? vehicle(g,theme,chassis(id),0)
  const { t, rig } = b
  const sill = camp ? camp.radius*.81 : b.sill
  const [belt,roof,a,c,d,e,load] = cabins[camp ? 18+camp.job : id]
  const ink = camp?.paint ?? (pigments[id] ? metal.amber(pigments[id][0]) : b.ink)
  const lamp = (regional ? regionalLights : roadLights)[id]
  const u = (camp?.width ?? b.half)*.958, v = u*(roof>2 ? .91 : .8)
  const l = lamp.front-.014, h = .5*(belt-sill)
  t.loft(ink, [[-l,u*.926,h,.08],[-l+.37,u,h,.1],[0,u,h,.1],
    [l-.37,u,h,.1],[l,u*.926,h,.08]], [0,sill+h,0], [Z,X,Y])
  if (load) {
    const paint = camp?.paint ?? (id===2 || id===16 ? iron : id===6 || id===9 ? ink : b.accent)
    const end = l-(id===16 || camp ? .24 : 0)
    t.box(paint,[0,(load+belt)*.5,(a-end)*.5],[u*(id===16 ? 1.65 : 1.93),load-belt,a+end-.04])
    if (id===5 || id===16)
      t.box(id===5 ? b.livery : iron,[0,load-.048,(a-end)*.5],[u*(id===16 ? 1.36 : 1.96),.10,a+end-.034])
  }
  // A single emission-bearing pane per face. Its opaque rails keep
  // the same integrated sky glow when the real window grid is subpixel.
  const y = roof-.087, glazing = camp ? id : b.model
  function window(left:V,right:V,foot:V,heel:V,n:V,share:number) {
    const lerp=(a:V,b:V):V=>[a[0]+(b[0]-a[0])*share,a[1]+(b[1]-a[1])*share,a[2]+(b[2]-a[2])*share]
    const flank=n[0]!==0
    const c=lerp(left,heel), d=lerp(right,foot)
    roadPane(b,[left,right,d,c],n,flank,glazing)
    t.face([c,d,foot,heel],pane,n)
  }
  const slot = id===2 || id===7 && !regional
  const flank = slot ? .22 : id===15 || id===16 ? .5 : .63

  for (const s of sides) {
    const x = s*u*.968, p = s*v
    window([p,y,c],[p,y,d],[x,belt,e],[x,belt,a],[s,0,0],flank)
    const start=s>0?e:a, end=s>0?d:c
    if (s<0 && (load || id===8 || id===15)) t.face([[-p,y,end],[p,y,end],[x,belt,start],[-x,belt,start]],pane,[0,0,s])
    else window([-p,y,end],[p,y,end],[x,belt,start],[-x,belt,start],[0,0,s],slot ? .22 : s>0 ? .55 : .34)
    const z=s>0?lamp.front:lamp.back, level=s>0?lamp.headY:lamp.stopY
    for (const side of sides) {
      const centre=side*(s>0?lamp.headX:lamp.stopX)
      const lens=(x:number,w:number,k:number,colour:number)=>{
        const quad:V[]=[[x-w,level-.048,z],[x+w,level-.048,z],[x+w,level+.048,z],[x-w,level+.048,z]]
        rig.skin(colour,quad,[0,0,s],k)
      }
      lens(centre,lamp.span*.5,s>0?diode:brake,s>0?0xe2f5ff:0xff3724)
      lens(centre+side*(lamp.span*.5+.036),.032,9,0xffb143)
    }
  }
  const top = id===8 ? b.livery : id===14 ? metal.amber(0xccc8ba) : ink
  t.box(top,[0,(roof+y)*.5,(d+c)*.5],[2*v,roof-y,d-c])
  // Same tyre tangent, rotor and suspension coordinates as the full body.
  const r=camp?.radius ?? b.r, track=camp?.drive ?? b.track, w=camp?.section ?? b.halfTyre
  for (const z of camp?.stations ?? b.axles) for (const s of sides)
    g.articulated(-32-z,()=>t.turn(tyre,[s*track,r,z],[[-w,0],[-w,r],[w,r],[w,0]],8,
      [[s,0,0],Y,[0,0,s]]), r*.25)
}
