import { metal } from '../../port/metalwork'
import { type V, Z } from '../../vessel/geometry'
import { type Bench, forward, sides, upright } from '../market/craft'
import { aged, ash, blueing, iron, nickel } from '../market/fabrication'
import { mill, pewter, tar } from '../market/salvage'
import { dial } from '../market/service'
import { signature } from './lettering'
import { merchant } from './shops'
import { finishes } from './paint'

const brass=metal.turned(0xa17547),straw=metal.grit(0xaf8a5b)
const olive=metal.enamel(0x35534a),paper=metal.grit(0xcbb992),ink=metal.carbon(0x26333a)
const salt=metal.ceramic(0x9db7b2),ironRed=metal.enamel(0x823522)
type Jar=(b:Bench,at:V,h:number,lot:number)=>void

// Small commissioned marks on existing load-bearing surfaces. Copper
// hangs a dyed canvas tail on the two canopy stays. The cooper uses a
// hot die on oak. The ice counter has a replaceable porcelain badge.
export function tradingPost(b:Bench){
  const {w,theme,g,fine,n}=b
  const name=merchant(theme,'GROCER'),stock=finishes(name)
  if(theme==='badlands'){
    g.pipe(brass,[-1.339,2.044,.393],[-.426,2.044,.393],.026,n)
    for(const x of [-1.231,-.533]){
      g.box(iron,[x,2.037,.392],[.077,.082,.076],.01)
      g.box(straw,[x,2.006,.437],[.054,.121,.023],.004)
    }
    g.loft(straw,[[0,.429,.081,.008],[.022,.442,.091,.011]],[-.882,1.913,.427],forward)
    g.box(ironRed,[-.878,1.827,.45],[.869,.017,.012],.004)
    signature(w,name,[-.892,1.918,.452],.688,.119,.005,Number(fine),'name',Z,ink)
  }else if(theme==='ice'){
    g.box(iron,[.227,.388,.503],[1.183,.211,.066],.024)
    g.box(salt,[.227,.383,.538],[1.095,.192,.031],.016)
    signature(w,name,[.227,.384,.557],.792,.147,.006,Number(fine),'signature',Z,ink,stock.field)
    if(fine)for(const s of sides)g.pipe(nickel,[.227+s*.482,.382,.534],[.227+s*.482,.382,.559],.021,8)
  }else{
    g.box(ash,[-.044,.712,.464],[1.271,.234,.079],.014)
    for(const s of sides){
      const x=-.044+s*.543
      g.box(iron,[x,.704,.495],[.069,.289,.046],.008)
      if(fine)g.pipe(brass,[x,.678,.508],[x,.678,.529],.023,8)
    }
    signature(w,name,[-.081,.713,.507],.877,.162,.006,Number(fine),'name',Z,paper)
  }
}

// A removable mandrel winds a cap down on the single jar clamped
// into the wet bench. The ratchet has enough travel to clear the seat.
export function capping(b:Bench,y:number,jar:Jar){
  const {g,n,fine}=b
  const x=.127,z=.227
  g.box(olive,[x,y+.037,.131],[.41,.086,.481],.024)
  g.band(iron,[x,y,z],.07,.113,.121,.032,.007,n,upright)
  jar(b,[x,y+.11,z],.202,5)
  g.pipe(pewter,[x,y+.067,.024],[x,y+.558,.024],.041,n)
  g.box(olive,[x,y+.492,.123],[.174,.142,.338],.029)
  g.pipe(nickel,[x,y+.348,z],[x,y+.608,z],.035,n)
  g.band(brass,[x,y,z],.301,.381,.087,.049,.009,n,upright)
  g.pipe(iron,[x,y+.501,.258],[x,y+.501,.325],.066,n)
  g.beam(nickel,[x,y+.501,.307],[x+.352,y+.649,.307],.034,.041,.006)
  g.pipe(olive,[x+.297,y+.625,.307],[x+.457,y+.693,.307],.032,n)
  // Only one sealed jar waits by the till.
  jar(b,[.644,y-.001,.328],.258,11)
  if(!fine)return
  g.pipe(brass,[x,y+.5,.302],[x,y+.5,.343],.029,6)
  for(let i=0;i<5;i++)g.band(iron,[x,y,z],.382+.018*i,.391+.018*i,.042,.031,0,n,upright)
}

// The pressure head dispenses cold brine directly over a slotted drain.
// A clean receiver is parked under the spigot. The cold trap occupies the
// original side brackets, leaving the register and the cleaning gap.
export function filling(b:Bench){
  const {g,m,n,fine,tube}=b
  const x=-.113,y=.814,z=.157
  g.box(aged(nickel,.768),[.412,y-.032,.128],[1.647,.091,.701],.016)
  g.box(blueing,[.416,y+.047,.448],[1.538,.112,.092],.011)
  g.box(tar,[.513,y+.017,.218],[.704,.027,.322],.006)
  g.band(iron,[x,y,.039],.009,.148,.21,0,.016,n,upright)
  g.turn(m.panel,[x,y,.039],[[.127,0],[.127,.166],[.187,.188],
    [.624,.188],[.698,.163],[.731,.121],[.746,.03],[.746,0]],n*2,upright)
  for(const v of [.183,.614])g.band(nickel,[x,y,.039],v,v+.038,.196,.181,.007,n,upright)
  g.pipe(iron,[x,y+.389,.182],[x,y+.389,.252],.119,n)
  dial(b,[x,y+.389,.263],.099)
  const a=.457
  tube(mill,[[x,y+.662,.039],[x,y+.862,.039],[a,y+.862,.039],
    [a,y+.864,z],[a,y+.341,z]],.032,.053)
  g.band(blueing,[a,y,z],.489,.695,.071,0,.008,n,upright)
  g.pipe(nickel,[a,y+.541,z],[a+.217,y+.598,z],.019,n)
  g.pipe(m.accent,[a+.158,y+.585,z],[a+.263,y+.615,z],.028,n)
  g.band(nickel,[a,y,z],.331,.387,.043,.018,.006,n,upright)
  const receiver:V=[a,y+.027,z]
  g.turn(salt,receiver,[[0,0],[0,.081],[.019,.091],[.19,.091],[.218,.072],
    [.242,.072],[.242,.062],[.211,.062],[.181,.083],[.024,.083],[.024,0]],n,upright)
  g.band(nickel,receiver,.222,.234,.074,.068,.002,n,upright)
  g.box(m.inlay,[.982,y+.209,.027],[.335,.386,.29],.023)
  g.box(salt,[.984,y+.432,.072],[.37,.134,.396],.019)
  g.pipe(iron,[.982,y+.254,.143],[.982,y+.254,.226],.078,n)
  g.pipe(brass,[.982,y+.254,.209],[.982,y+.254,.242],.054,n)
  if(!fine)return
  for(let j=-2;j<=2;j++)g.box(aged(nickel,.671),[.517+.111*j,y+.029,.253],[.019,.011,.254],.003)
  for(const s of sides)g.box(blueing,[.985+.141*s,y+.435,.23],[.027,.104,.119],.005)
  g.box(tar,[.983,y+.433,.261],[.177,.061,.037],.007)
  g.box(m.signal,[.988,y+.438,.279],[.094,.017,.009])
}

// The dry-goods stall uses a mechanical scale clamped to the shade
// side of the slab. Keep the pan clear of the prep board at the rear.
export function weighing(b:Bench,y:number,jar:Jar){
  const {g,n}=b
  const x=.106,z=.34
  g.box(ironRed,[x,y+.034,z],[.409,.084,.312],.017)
  g.pipe(iron,[x,y+.064,z-.053],[x,y+.293,z-.053],.063,n)
  g.pipe(nickel,[x,y+.18,z-.028],[x,y+.18,z+.073],.11,n)
  dial(b,[x,y+.18,z+.084],.103)
  g.box(aged(pewter,.841),[x,y+.293,z-.051],[.448,.039,.326],.011)
  jar(b,[x+.031,y+.311,z-.052],.195,7)
}
