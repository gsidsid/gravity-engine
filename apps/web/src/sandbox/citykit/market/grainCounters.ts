import { Z } from '../../vessel/geometry'
import { type Bench, sides, web, coal, upright } from './craft.ts'
import { aged, ash, blueing, boltSet, iron, label, nickel, vent } from './fabrication.ts'
import { harness, linen, mesh, mill, pewter, tar } from './salvage.ts'
import { arch } from './architecture.ts'
import { crate } from './cart.ts'
import { sill } from './trade.ts'
import { counterTop } from './booth.ts'

export function coldArcade(b:Bench){
  const {g,m,fine}=b
  g.box(blueing,[1.117,.189,.837],[1.712,.19,.742],.027)
  g.loft(aged(m.panel,.79),[
    [.212,.351,.816,.079],[.394,.313,.778,.092],
    [.624,.303,.731,.121],[.917,.417,1.185,.101,.073,-.156],
  ],[1.127,0,.862],upright)
  g.box(m.inlay,[1.067,.549,1.144],[1.479,.389,.18],.033)
  g.box(aged(m.frame,.817),[1.063,.564,1.226],[1.348,.281,.096],.021)
  vent(b,[1.297,.561,1.274],.711,.196,pewter,4)
  label(b,[.717,.598,1.274],.27,.087,'WEIGH',linen,tar,true)
  g.box(m.glow,[.671,.487,1.272],[.307,.023,.018])
  sill(b,[.871,counterTop,.941],2.679,.969,aged(nickel,.938))
  g.box(m.frame,[.056,.804,.917],[.498,.249,.654],.023)
  web(b,aged(m.inlay,.621),.042,.117,.041,[[.837,1.211],[.561,.957],[.396,.961]])
  g.beam(pewter,[.042,.427,.922],[.404,.286,.919],.047,.073)
  // Closing gate around the insulated feed throat.
  g.box(m.inlay,[-1.552,2.579,.139],[.972,.356,.846],.047)
  g.box(aged(m.panel,.714),[-1.561,2.459,.137],[1.075,.179,.852],.019)
  for(const s of sides){
    const x=-1.553+.521*s
    g.box(m.frame,[x,1.986,.294],[.142,.799,.371],.021)
    g.box(coal,[x,1.971,.471],[.071,.544,.051],.007)
    g.box(m.glow,[x,1.994,.501],[.023,.411,.016])
  }
  if(fine)boltSet(b,[1.063,.564,1.274],1.243,.213,.023)
}

export function bagLine(b:Bench){
  const {g,m,fine}=b
  for(const x of [-.256,2.026]){
    arch(b,mill,[[x-.131,.101],[x,.691],[x+.053,.921]],1.226,.079,.101)
    g.box(iron,[x,.542,.567],[.081,.899,.11],.009)
    g.box(aged(m.trim,.628),[x,.798,.894],[.143,.137,.767],.009)
  }
  g.box(m.frame,[.889,.241,.908],[2.363,.099,.711],.013)
  crate(b,[.274,.289,.881],.819,.581,.371,aged(m.panel,.591),'HUSK')
  crate(b,[1.61,.289,.906],.624,.571,.411,aged(m.inlay,.728),'SEED')
  g.box(ash,[.862,.862,.919],[2.324,.124,.71],.013)
  sill(b,[.918,counterTop,.907],2.738,.859,aged(m.trim,.811))
  g.pipe(aged(iron,.748),[-.327,.404,1.218],[2.154,.404,1.219],.034,8)
  mesh(b,[.963,.548,1.262],Z,2.027,.519,.138,ash)
  if(fine){
    harness(b,[-.214,.843,.771],[2.071,.823,.851],.129,tar,2,.014)
    label(b,[.174,.971,1.3485],.411,.046,'DAY RATION',linen,tar,true)
  }
}
