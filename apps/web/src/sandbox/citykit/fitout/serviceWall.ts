import type { Works } from '../../port/kit'
import { formedTube } from '../../port/metalwork'
import type { PortTheme } from '../../berths/reserve'
import { Z } from '../../vessel/geometry'
import { type ReturnLight } from '../tenants/returnsPlan'
import { type Bench, bench, edge, linen, pair, seal, zinc, soot } from '../tenants/workbench'
import { iron, mesh, casting, tin, brass, gauge, sleeve } from './wallFittings'
import { pressRack } from './pressRack'
import { toolboard } from './toolboard'

// High-level hot/cold manifolds belong to the bath, above the pressure
// door lintel and wholly behind the existing suspended air curtain.
function header(b: Bench) {
  const { t, box, at, fine, lod, ice, dry, coat, accent } = b
  const r=ice ? .091 : .057, n=fine ? 12 : 8
  const x=dry ? .794 : ice ? -.532 : -.059
  box(iron,0,4.099,.038,3.152,.908,.106)
  for (const s of pair) {
    const y=4.089+s*.183
    t.pipe(ice?sleeve:s<0?brass:tin,at(-1.521,y,.175),at(1.519,y,.175),r,n)
    for(const a of [-1.406,1.401]) {
      box(coat,a,y,.146,.188,.208,.217)
      if(lod)t.pipe(zinc,at(a-.039,y,.175),at(a+.039,y,.175),r+.021,n)
      b.bolt(a,y,.2545)
    }
    if(lod) {
      const q=s<0 ? -.994 : 1.144
      t.pipe(s>0?accent:edge,at(q-.047,y,.175),at(q+.048,y,.175),r+.011,n)
      t.pipe(casting,at(q+.054,y,.175),at(q+.09,y,.175),r+.015,n)
    }
  }
  box(casting,x,4.117,.229,.87,.726,.164)
  gauge(b,x-.156,4.131,.311,ice?.53:dry?-.498:.057)
  if(lod) {
    box(soot,x+.197,4.104,.316,.172,.384,.028)
    const side=ice?1:-1
    for(let j=0;j<5;j++)box(j===1?accent:zinc,x+.195,4.102+side*(j-2)*.063,.332,.119,.034,.01)
    for(const s of pair) {
      b.bolt(x+s*.367,4.401,.311)
      b.bolt(x+s*.367,3.819,.311)
    }
  }
  if(dry&&lod) {
    // Downhill condensate trap with a replaceable drain leg.
    formedTube(t,brass,[at(-.68,3.907,.166),at(-.68,3.71,.166),at(-.328,3.71,.166),at(-.328,3.907,.166)],.031,.074,n)
    box(zinc,-.518,3.719,.144,.12,.104,.135)
  }
}

function extraction(b: Bench) {
  const { box, stamp, fine, lod, ice, dry, accent, coat, wear } = b
  // The canopy duct sits only 197 mm off the wall on the Copper stove.
  // The coarse mesh shadows the louvers without touching the grease trap.
  const y=4.044,w=dry?1.146:ice?2.164:1.813,x=dry?.943:ice?.496:.576
  box(iron,0,y,.022,3.429,.736,.065)
  box(mesh,x,y,.056,w,.572,.027)
  for(const s of pair) {
    box(zinc,x+s*w*.5,y,.079,.048,.649,.087)
    box(coat,x,y+s*.297,.078,w-.052,.053,.079)
    if (fine)b.bolt(x+s*w*.5,y+.203,.1225,.011)
  }
  if(lod) {
    const n=ice?7:dry?4:5
    for(let j=0;j<n;j++) {
      const q=y+(.5-(j+.5)/n)*.523
      box(casting,x,q,.084,w-.049,.044,.052)
      if(fine)box(tin,x,q-.015,.112,w-.111,.008,.015)
    }
  }
  const a=dry?-.806:ice?-1.128:-1.026
  const width=dry?1.501:ice?.777:1.139
  box(coat,a,y,.061,width,.497,.088)
  box(seal,a,y,.104,width-.106,.307,.034)
  if(!lod)return
  stamp(ice?'HOT':dry?'EXTRACT':'FILTER',linen,a,y,.121,.112)
  box(accent,a,y-.212,.107,width-.191,.04,.012)
  wear(a,y+.247,.105,width-.083,.053,dry?8:3,1)
}

/** The returns case already provides the structural mounting plane.
 * Do not draw a second wall through its shop window or into the aisle. */
export function serviceWall(g: Works, theme: PortTheme, lod: number, p: ReturnLight) {
  const b=bench(g,theme,lod,[0,0,p.wall],Z)
  switch (p.name) {
    case 'TOOL HIRE': toolboard(b); break
    case 'STEAM PRESS': pressRack(b); break
    case 'BATHS': header(b); break
    case 'BROTH': extraction(b); break
  }
}
