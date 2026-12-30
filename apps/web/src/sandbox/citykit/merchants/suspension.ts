import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V, Coating } from '../../vessel/geometry'
import { merchant, type Merchant } from './shops'
import { signature, impression } from './lettering'
import { ovenSign } from './bakeSigns'
import { hanger } from './hanger'
import { datum, finishes, edgeWear } from './paint'

const steel=metal.satin(0x626660),brass=metal.turned(0xb88a58)
const gum=metal.elastic(0x1c1f1b),joint=metal.satin(0x403e37)
const pair=[-1,1]

// The bakery leases two roof sockets. A reused angle spans them, with
// a short hand-painted field, an independent grain device and two short
// removable hangers. Empty space under the angle opens onto the ovens.
export function bakery(g:Works,theme:PortTheme,lod:number){
  const t=g.g,n:V=[0,0,1]
  const m=merchant(theme,'DAY BREAD'),{field,bead,wall,letter,leaf}=finishes(m)
  if(theme!=='alpine')return ovenSign(g,m,lod)
  const at=datum([-1.823,2.438,1.017],n)
  const box=(p:Coating,x:number,y:number,z:number,w:number,h:number,d:number)=>
    t.box(p,at(x,y,z),[w,h,d])
  const fine=lod===2,cap=.514
  const run=impression(m,3.393,cap,'name')
  const width=run.width+.416,x=.274,h=.636
  box(joint,0,.213,-.096,4.787,.109,.129)
  box(bead,0,.282,-.081,4.281,.052,.118)
  for(const s of pair){
    const stud=s*5.628*.379
    box(steel,stud,.19,-.102,.193,.183,.126)
    if(fine)t.pipe(brass,at(stud,.169,-.043),at(stud,.169,-.023),.031,9)
    const a=x+s*(width*.5-.091)
    box(brass,a,.109,-.097,.077,.403,.108)
  }
  box(field,x,-.009,-.033,width-.09,h,.081)
  for(const s of pair){
    const a=x+s*(width*.5-.052)
    t.pipe(bead,at(a,-.339,-.036),at(a,.316,-.036),.048,lod?12:6)
    if(fine)t.pipe(steel,at(a,-.288,-.036),at(a,-.253,-.036),.053,10)
  }
  if(fine)edgeWear(t,m,(a,b,c)=>at(x+a,b,c),n,width-.243,-.295,.0075)
  const u=x-width*.5-.433
  box(wall,u,.023,-.069,.624,.578,.097)
  box(field,u,-.027,-.031,.571,.597,.067)
  box(brass,u,.284,-.056,.687,.043,.129)
  box(gum,u,.231,-.097,.186,.133,.121)
  signature(g,m,at(u,-.021,.032),.482,.491,.034,lod,'seal',n,leaf)
  signature(g,m,at(x,-.008,.034),3.393,cap,.039,lod,'name',n,letter)
}

// The seat and both cantilevers are part of the raised canopy. Every
// signmaker picks up these same four steel pieces inside the reveal.
export function flag(g:Works,m:Merchant,x:number,y:number,top:number){
  const t=g.g
  const {wall}=finishes(m)
  const steelwork=(p:Coating,v:number,z:number,a:number,b:number,c:number)=>
    t.box(p,[x,y+v,z],[a,b,c])
  const shank=top-y
  steelwork(joint,(shank+.039)*.5,-.918,.153,shank-.039,.173)
  steelwork(wall,.148,-.779,.211,.326,.494)
  steelwork(steel,.284,-.618,.117,.173,.707)
  steelwork(joint,-.128,-.567,.166,.312,.558)
  hanger(g,m,x,y)
}
