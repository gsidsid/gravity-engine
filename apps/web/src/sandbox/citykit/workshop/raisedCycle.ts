// Keep the geometry of the actual exchange cycle at inspection distance.
// At street distance the stand still presents the same mudguards, crown
// heights, hub diameters and brake levers to a viewer looking up at it.
import { X, Y, Z, type Axes, type V, tau } from '../../vessel/geometry'
import { type Yard, pair } from '../mobility/coachwork.ts'
import { at, burnish, cast, charcoal, clock, dark, gun, nickel, shade, side, steel } from '../mobility/machining.ts'
import { foldFrame, foldWheels } from '../mobility/foldcycle.ts'
import { section } from '../mobility/spindle.ts'
import { sector } from '../mobility/sectors.ts'

const rim:Axes=[X,Y,Z]
const v=(x:number,y:number,z:number):V=>[x,.636+y,z-.005]

function standingRim(a:Yard,s:number) {
  const {g,ice,dust,m}=a
  const hub:V=[s*.078,.929,.142],b=side(s),r=s<0?.048:.032,h=section(a)
  g.turn(charcoal,hub,[[-h*.828,.156],[-h,.177],[-h*.68,.196],[0,.204],
    [h*.68,.196],[h,.177],[h*.828,.156],[-h*.828,.156]],16)
  g.band(shade,hub,-h*.62,h*.62,.16,.139,0,16)
  g.turn(gun,hub,[[-.043,0],[-.043,.019],[-.023,r],[.023,r],[.041,.018],[.071,.014],[.071,0]],10,b)
  if(ice){
    g.turn(m.frame,hub,[[-.017,r*.84],[-.023,.076],[-.01,.145],[.01,.145],[.023,.076],[.017,r*.84]],14,b)
  } else if(dust){
    for(let i=0;i<5;i++){
      const q=clock(rim,i*tau/5)
      g.beam(m.frame,at(hub,q,r*.72,0),at(hub,q,.146,.017),.032,.025)
      g.beam(m.trim,at(hub,q,.064,0),at(hub,q,.135,-.048),.014,.013)
    }
  } else {
    for(let i=0;i<12;i++){
      const t=(i+.21)*tau/12, hubAngle=t+(i%2?.435:-.435)
      g.beam(i%2?nickel:cast,at(hub,clock(rim,hubAngle),r*.84,0,(i%2?.016:-.016)),
        at(hub,clock(rim,t),.146,0),.0033,.0033)
    }
  }
  sector(a,s<0?m.panel:ice?m.inlay:dust?m.trim:m.frame,hub,rim,
    [[-h*1.12,.211],[-h*1.12,.219],[h*1.12,.219],[h*1.12,.211]],
    s<0?-1.11:-.63,s<0?1.36:1.102,s<0?42:31)
  for(const t of [-.45,.786]) {
    const q=clock(rim,t),k=at(hub,q,.215,0,s*.05)
    g.beam(cast,at(hub,q,.013,0,s*.056),k,.008,.008)
    g.pipe(steel,k,at(hub,q,.215,0,s*h*.87),.0066,6)
  }
}

// These features in particular survive when the cycle is held up against
// the light. Include the rollover edge of the insulated hand guards.
function controls(a:Yard) {
  const {g,ice,dust,m}=a
  const w=ice?.194:dust?.233:.213,y=ice?1.016:dust?.962:.997,z=ice?.251:dust?.303:.316
  for(const s of pair){
    const q=side(s),p=v(.071+s*(w-.134),y,z)
    const end=v(.071+s*(w-.004),y-.039,z+.053)
    const k=v(p[0]+s*.01,y-.042,z+.051)
    g.pipe(gun,p,k,.008,6)
    g.pipe(burnish,k,end,.0058,6)
    if(ice){
      const c=v(.071+s*(w-.05),y,z+.062)
      g.loft(m.panel,[[-.087,.012,.028,.006],[-.058,.023,.052,.011],
        [.05,.03,.061,.018,0,.006],[.078,.04,.039,.015,s*.036,0]],c,q)
      g.beam(gun,c,v(.071+s*w,y,z),.02,.023)
    }
  }
  if(ice)g.loft(dark,[[-.114,.083,.025,.012],[-.087,.108,.036,.016],
    [.009,.087,.032,.019,0,-.014],[.114,.046,.019,.01,0,-.01]],v(-.059,.879,-.024),[Z,X,Y])
  g.pipe(gun,v(-.059,.828,-.121),v(-.059,.836,-.185),.017,6)
}

export function raisedCycle(a:Yard) {
  if(a.fine)foldWheels(a,0,.725,.142)
  else for(const s of pair)standingRim(a,s)
  foldFrame(a,v)
  if(!a.fine)controls(a)
}
