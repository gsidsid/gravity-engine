import { type Car, sides, iron } from '../../../urban/fleet/schedule'
import { type Body, chalk, flint, orbit, repeater, teal } from './marqueShell'
import { end, pin, top } from '../heavy/form'
import type { V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { coal, edge } from './shop'
import { namiEnds } from './namiEnds'
import { namiDoors } from './namiDoors'
import { namiWing } from './namiWell'
import { namiFloor, namiRails } from './namiPlan'
import type { Rib } from '../motor/monocoque'

// The glass sits 11 mm down into the rail. Register each door with
// its actual seal, including the start of the tapered rear quarter.
function landing(i:number,heel:number,width:number,ledge:number,shoulder:number,recess=0):Rib{
  const [z,y,x]=namiRails[i]
  return [z,heel,width,ledge,shoulder,x,y+.011,recess]
}

// Carry the hatch hinge through the rear sail into the cant rail.
// The gently rising shoulder clears the rolled front door glass.
export const nami:Body={
  ink:teal,accent:chalk,paintwork,blind:1,
  frame:{
    floor:namiFloor,
    rear:namiRails[0][0],front:namiRails[5][0],arch:.386,welt:.034,wing:namiWing,
    ribs:[
      [-2.097,.29,.821,.874,.951,.766,1.026,0],
      landing(0,.265,.836,.884,.966,.004),
      [-1.93,.254,.864,.905,.937,.811,1.046,0],
      landing(1,.25,.883,.921,.914),
      [-1.51,.25,.888,.922,.903,.843,1.020,0],
      [-1.09,.25,.894,.919,.895,.838,1.000,0],
      landing(2,.25,.893,.91,.891,.013),
      [-.63,.25,.895,.907,.883,.833,.980,.017],
      landing(3,.25,.896,.906,.872,.018),
      [.108,.25,.896,.906,.869,.829,.958,.018],
      landing(4,.25,.894,.91,.857,.013),
      [1.07,.25,.889,.919,.855,.838,.946,0],
      landing(5,.25,.878,.923,.844),
      // Pull the door weatherstrip out into a single shoulder above
      // the strut top. The return is narrow enough to clear the lamp
      // cartridge. The bonnet has a separate, parallel leading edge.
      [1.611,.25,.864,.922,.843,.796,.932,0],
      [1.91,.261,.854,.897,.838,.799,.918,0],
      [2.058,.265,.853,.886,.835,.796,.907,.0014],
      [2.144,.267,.85,.878,.833,.789,.898,0],
    ],
  },
  posts:namiRails.map(([z,,,head,y,x])=>[z,head,x,y]),
}

function roof(b:Car){
  const {t,mid,fine}=b
  // Small ceramic aerial and compliant rearward whip on a rubber boot.
  edge(b,[0,1.615,-.491],top,coal,.152,.254,.086,.032)
  t.pipe(coal,[0,1.584,-.536],[0,1.691,-.604],.034,mid?12:6,.017)
  t.pipe(flint,[0,1.682,-.603],[0,1.826,-.777],.011,mid?10:6,.006)
  if(!mid)return
  if(fine)for(const s of sides)pin(b,[s*.059,1.616,-.478],top,.008)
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

// The high stop repeater is bonded into the backlight. The fairing
// turns over its hinge without superimposing an unpowered red stripe.
function liftgate(b:Car){
  const {t,mid,fine}=b
  // A shallow visor shares the crown at the hinge line. The lower
  // pressure ledge sweeps forward to the two jambs. Its underside
  // shades the upper stop lamp on the screen.
  const stations=fine?[0,.277,.422,.524,.585,.616]:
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
    const p:V=[r[0][0],1.392,-1.319]
    for(let i=1;i<r.length;i++)t.face([p,r[i-1],r[i]],coal,[j?1:-1,0,0])
  }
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
  const [a,y,x,c,h,w]=namiRails[3],[d,k,m,e,l,v]=namiRails[4]
  // Hold the inside face behind the entire outer laminate, including
  // the coarse single-chord drawing, with its top on the headlining.
  b.t.face([[x-.061,y-.001,a],[w-.059,h,c],[v-.058,l,e],
    [m-.061,k-.008,d]],orbit,n)
  if(!b.mid)return
  b.t.beam(coal,[x-.079,y+.063,a-.025],[m-.081,k+.06,d-.012],.041,.028)
  b.t.beam(iron,[w-.052,h-.041,c-.008],[v-.05,l-.041,e+.013],.021,.034)
}

function paintwork(b:Car){
  namiEnds(b)
  liftgate(b)
  lining(b)
  roof(b)
  for(const s of sides){
    namiDoors(b,s,nami.frame)
    // Keep the lens in the fixed quarter, forward of the moving
    // glass guide even at the lowest driving position.
    repeater(b,s,nami.frame,.074)
  }
}
