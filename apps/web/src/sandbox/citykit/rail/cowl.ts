import { type Axes, type V, X } from '../../vessel/geometry'
import { signs } from '../../motorpool/shop'
import { formedTube, metal } from '../../port/metalwork'
import { rail } from './expressFixtures'
import { type Pilot, edge, inside, ironwork, rim, rubber, sill } from './pilot'
import { pillar } from './cowlPillar'

// The two panes are fixed at 45 degrees. Work in the same frame as
// the wiper shoe, measuring v along the glass and d out from the bed.
const i=Math.SQRT1_2
const die:Axes=[[0,i,i],X,[0,i,-i]]
const at=(x:number,v:number,d:number):V=>[x,3.208+i*(v+d),10.599+i*(d-v)]
const brass=metal.satin(0xb89061)

function spindle({t,ice,sand}:Pilot,s:number){
  // The plain shaft stays inside the new eccentric boot. Its lowest
  // edge bears on the heater box, its upper edge clears the laminate.
  const x=.377*s
  t.turn(rubber,at(x,-1.073,0),
    [[.041,.057],[.072,.073],[.103,.073],[.119,.057],[.119,0]],12,die)
  t.turn(ice?edge:rim,at(x,-1.044,0),[[.098,.043],[.151,.043],[.161,.035],[.161,0]],12,die)
  t.turn(sill,at(x,-1.044,0),[[.156,.026],[.172,.026],[.172,0]],6,die,0,Math.PI*2,true)
  t.box(edge,at(x,-1.044,.171),[.008,.034,.008],0,die)

  // Feed comes off the distribution block and turns into a banjo
  // fitting under the arm. A short ferrule remains exposed for service.
  const q=.549*s
  t.turn(sand?brass:rail,at(q,-1.138,0),[[.023,.039],[.081,.039],[.087,.03],[.087,0]],8,die)
  formedTube(t,ice?ironwork:rubber,[at(q,-1.138,.072),at(q,-1.138,.119),
    at(.484*s,-1.138,.119),at(.4*s,-1.068,.089)],.012,.022,6)
  t.pipe(brass,at(q,-1.138,.081),at(q,-1.138,.097),.019,8)
}

// A narrow slot runs between an overhanging edge and the demister lip.
// Deep returns on both sides leave the glazing and lower grille clear.
function trough(p:Pilot,s:number){
  const {t,r,ice,sand,body,shell}=p
  const x=1.033*s,shoe=ice?shell:sand?ironwork:rim
  t.box(rubber,at(x,-1.145,.008),[.091,1.757,.129],0,die)
  if(!r.near){
    t.box(shoe,at(x,-1.186,.057),[.052,1.684,.055],0,die)
    return
  }
  t.loft(shoe,[
    [.014,.865,.029,0],[.067,.865,.029,0],[.089,.842,.018,0,0,.006],
  ],at(x,-1.186,0),die)
  t.box(body,at(x,-1.092,.039),[.069,1.706,.027],0,die)
  const count=sand?5:ice?3:4
  for(let k=0;k<=count;k++){
    const u=.649+k*1.172/count
    t.box(rail,at(u*s,-1.133,.059),[.031,.029,.074],0,die)
  }
  if(ice)t.box(edge,at(1.222*s,-1.127,.059),[.018,1.173,.014],0,die)
  if(sand)for(let k=0;k<count;k++)
    t.box(inside,at(s*(.649+(k+.5)*1.172/count),-1.145,.064),[.032,.193,.017],0,die)
  for(const u of [.204,1.859]){
    t.box(ironwork,at(s*u,-1.146,.065),[.042,.073,.123],0,die)
    t.pipe(edge,at(s*u,-1.141,.081),at(s*u,-1.141,.098),.015,6)
  }
  spindle(p,s)
}

export function cowl(p:Pilot){
  const {t,r,ice,sand}=p
  for(const s of signs){
    trough(p,s)
    // Folded edge trim is entirely over the outboard mounting land.
    // Both panes retain the full factory opening in their pressure seal.
    const x=1.969*s
    t.box(ice?rim:sand?ironwork:rail,at(x,-.021,.081),[.032,.037,1.762],0,die)
    if(r.near){
      t.box(edge,at(x,-.024,.096),[.012,.012,1.649],0,die)
      for(const v of [-.644,.616]){
        t.box(sill,at(1.986*s,v,.095),[.044,.082,.108],0,die)
        t.pipe(rim,at(x,v,.11),at(x,v,.133),.016,6)
      }
    }
    pillar(p,s)
  }
}
