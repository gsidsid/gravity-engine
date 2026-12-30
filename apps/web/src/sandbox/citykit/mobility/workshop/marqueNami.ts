import { type Car, sides, iron } from '../../../urban/fleet/schedule'
import { type Body, chalk, flint, orbit, repeater, teal } from './marqueShell'
import { end, pin, top } from '../heavy/form'
import type { V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { coal, edge, garnet } from './shop'
import { namiEnds } from './namiEnds'
import { namiDoors } from './namiDoors'
import { namiWing } from './namiWell'

// Forward control with a deep screen, slim rear post and minimal hood.
// The second hinge lies above the rear window, under the ceramic spoiler.
export const nami:Body={
  ink:teal,accent:chalk,paintwork,
  frame:{
    rear:-2.061,front:1.611,arch:.386,welt:.034,wing:namiWing,
    // The rail lands and posts are the production glazing hard points.
    // Use a separate, level outer ledge through both doors. The belt
    // can return into the glazing without dragging the pressing with it.
    ribs:[
      [-2.097,.29,.821,.874,.951,.766,1.026,0],
      [-2.061,.265,.836,.884,.966,.776,1.054,.004],
      [-1.93,.254,.864,.905,.882,.811,1.022,0],
      [-1.712,.25,.883,.921,.826,.839,.994,0],
      [-1.51,.25,.888,.922,.814,.843,.974,0],
      [-1.09,.25,.894,.919,.812,.838,.95,0],
      [-.937,.25,.893,.91,.812,.837,.942,.013],
      [-.63,.25,.895,.907,.812,.833,.924,.017],
      [-.184,.25,.896,.906,.812,.828,.899,.018],
      [.108,.25,.896,.906,.812,.829,.901,.018],
      [.944,.25,.894,.91,.812,.831,.906,.013],
      [1.07,.25,.889,.919,.812,.838,.911,0],
      [1.49,.25,.878,.923,.81,.816,.882,0],
      [1.611,.25,.864,.922,.796,.798,.859,0],
      [1.91,.261,.854,.892,.763,.778,.822,0],
      // Keep the crown outboard all the way through the lamp saddle.
      // Only the bumper pressing turns the corner into the front face.
      [2.058,.265,.853,.887,.745,.769,.803,.0014],
      [2.144,.267,.85,.878,.733,.752,.792,0],
    ],
  },
  posts:[
    [-2.061,-1.326,.608,1.393],
    [-1.51,-.991,.673,1.511],
    [-.184,-.221,.734,1.599],
    [.944,.537,.706,1.589],
    [1.611,.878,.632,1.486],
  ],
}

function roof(b:Car){
  const {t,mid,fine}=b
  // Small ceramic aerial and compliant rearward whip on a rubber boot.
  edge(b,[0,1.714,-.491],top,coal,.152,.254,.086,.032)
  t.pipe(coal,[0,1.683,-.536],[0,1.79,-.604],.034,mid?12:6,.017)
  t.pipe(flint,[0,1.781,-.603],[0,1.851,-.711],.011,mid?10:6,.006)
  if(!mid)return
  if(fine)for(const s of sides)pin(b,[s*.059,1.715,-.478],top,.008)
}

// Bridge the lower demister and the main screen with one swept hinge
// rail. The lower bead follows the bowed outer glass and its narrow
// upper strip sits inside the washer's rest position.
function transit(b:Car){
  const count=b.fine?16:b.mid?10:6
  const rows:V[][]=[]
  for(let j=0;j<=count;j++){
    const u=2*j/count-1,tip=Math.max(0,Math.abs(u)-.828)
    const x=.777*u,y=1.038-.011*u*u,z=2.094-.027*u*u-.026*tip
    const p=(v:number,k:number):V=>[x,y+v,-z-k]
    rows.push([p(-.017,-.048),p(-.017,.026),p(-.011,.035),p(-.003,.036),
      p(.002,.034),p(.01,.025),p(.014,-.019),p(.004,-.049)])
  }
  press(b,coal,rows,-1,0,3)
  press(b,b.mid?flint:coal,rows,-1,3,4)
  press(b,orbit,rows,-1,4)
}

// A separate fairing turns over the rear hinge and carries the upper
// brake repeater. The pillar finish runs from the jamb of the small
// lower pane to the inner edge of the ceramic roof gutter.
function liftgate(b:Car){
  const {t,mid,fine}=b
  // A shallow visor shares the crown at the hinge line. The lower
  // pressure ledge sweeps forward to the two jambs. The repeater is
  // sunk under the lip, where the underside can shade its clear lens.
  const stations=fine?[0,.214,.334,.434,.505,.554,.594,.616]:
    mid?[0,.292,.487,.569,.616]:[0,.486,.616]
  const rows=[...stations.slice(1).reverse().map(x=>-x),...stations].map(x=>{
    const u=Math.abs(x)/.616,w=u*u,sweep=.083*w*w
    const y=1.425-.011*w-.022*w*w
    const p=(z:number,h:number):V=>[x,y+h*(1-.366*w),z+sweep*(-z-1.25)/.211]
    const foot=p(-1.269,-.036)
    if(!fine)return [foot,p(-1.439,-.026),p(-1.456,-.014),p(-1.458,.013),
      p(-1.412,.021),p(-1.314,.044),p(-1.27,.032),foot]
    return [foot,p(-1.363,-.031),p(-1.439,-.024),p(-1.449,-.019),p(-1.451,-.013),
      p(-1.45,.004),p(-1.459,.006),p(-1.461,.011),p(-1.455,.015),p(-1.429,.018),
      p(-1.382,.028),p(-1.328,.042),p(-1.304,.043),p(-1.287,.036),p(-1.266,.015),foot]
  })
  press(b,coal,rows,-1,0,fine?6:3)
  press(b,flint,rows,-1,fine?6:3,fine?8:4)
  press(b,b.ink,rows,-1,fine?8:4)
  for(const j of [0,rows.length-1]){
    const r=rows[j]
    const p:V=[r[0][0],1.383,-1.342]
    for(let i=1;i<r.length;i++)t.face([p,r[i-1],r[i]],coal,[j?1:-1,0,0])
  }
  edge(b,[0,1.419,-1.464],end(-1),garnet,.431,.014,.046,.004)
  transit(b)
  for(const s of sides){
    t.beam(iron,[s*.776,1.038,-2.069],[s*.828,.979,-1.826],.036,.035,mid?.008:0)
    if(!mid)continue
    edge(b,[s*.438,1.41,-1.396],end(-1),coal,.083,.029,.076,.008)
    if(fine)t.pipe(flint,[s*.468,1.41,-1.388],[s*.403,1.41,-1.388],.012,10)
  }
}

// The Alpine driver's window rolls down. A bonded inner laminate
// faces the cabin at the opposite door even in the street and skyline
// drawings, where the full upholstery and inner trim are not loaded.
function lining(b:Car){
  if(b.theme!=='alpine'||b.fine)return
  const n:[number,number,number]=[-1,0,0]
  b.t.face([[.814,.887,-.201],[.703,1.598,-.221],[.682,1.586,.547],
    [.817,.887,.96]],orbit,n)
  b.t.beam(coal,[.795,.951,-.209],[.797,.955,.932],.041,.028)
  b.t.beam(iron,[.71,1.558,-.229],[.684,1.548,.55],.021,.034)
}

function paintwork(b:Car){
  namiEnds(b)
  liftgate(b)
  lining(b)
  roof(b)
  for(const s of sides){
    namiDoors(b,s,nami.frame)
    repeater(b,s,nami.frame,.227)
  }
}
