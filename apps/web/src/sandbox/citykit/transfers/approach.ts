import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Yard, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { commandYard } from '../fabric/command'
import { cast, legend, pad, slab, weld } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import { frost, jade, routes, shade } from './finishes'
import { arrow, cityCode, district } from './approachMarks'
import { firePoint } from './approachCabinet'

const name = (key:number) => key === 4 ? 'DISTRICT' : routes[key].name

// Roof mounts stand on the unoccupied strip between the office fronts
// and the approach. The left cheek catches the wind load in two posts.
function identifier(d:Yard,key:number,mode:number,end:number) {
  const { box, mid, fine, t, dry, ice } = d
  const route=routes[key]
  const x=-24.14
  const sign=end ? 'CENTRAL' : name(key)
  const kind=mode===2 ? 'RAIL' : mode===3 ? 'HAUL' : 'ROAD'
  for(const s of sides) {
    const a=x+s*8.833
    pad(d,a,20.158,2.496,2.783,9.978,10.518,.331,d.spine,.073)
    box(weld,a,12.673,20.432,.583,4.873,.837,.068)
    if (!mid) continue
    // Back stays stop on the mounting pad. Their angle is exactly 45°.
    t.beam(d.lip,[a,10.388,19.127],[a,11.63,20.369],.284,.327,.042)
    box(cast,a,10.537,20.268,1.701,.208,1.475,.076)
    if(fine)for(const k of sides)
      t.pipe(zinc,[a+k*.638,10.588,19.724],[a+k*.638,10.789,19.724],.111,6)
  }
  slab(d,[x,13.111,24.276,4.428,[.523,.269,.751,.279]],20.706,21.461,shade,.164,d.lip)
  slab(d,[x-9.767,13.147,4.142,3.904,.381],21.399,21.653,route.paint,.077)
  district(d,key,x-9.767,13.147,21.653,2.902)
  // At approach distance the silhouette, colour key and actual lettering
  // are still present. Only the smaller route header drops out.
  legend({...d,mid:true},sign,x+2.026,12.402,21.481,17.418,1.818,frost)
  box(route.paint,x+2.007,13.561,21.483,17.782,.167,.112)
  if (ice) {
    // A full-height heated sill and exposed lower copper cap.
    box(d.hull,x+.101,10.991,21.329,23.387,.344,1.338,.071)
    box(d.lip,x+.117,11.111,21.936,22.831,.172,.256)
  } else if (dry) {
    box(d.service,x-.164,15.208,21.904,23.322,.273,1.531,.081)
    for(const i of [-2,-1,0,1,2])
      box(weld,x+5.191*i,15.039,21.728,.249,.406,1.113)
  } else {
    // Range's open tension rail has a separate shallow rain gutter.
    box(d.service,x+.109,10.842,20.668,21.349,.424,.713,.124)
    box(d.lip,x+.108,10.633,20.899,21.157,.172,.486)
  }
  if(!mid)return
  legend(d,cityCode(d),x-5.506,14.292,21.481,2.432,.818,jade)
  legend(d,kind,x+8.062,14.302,21.481,3.577,.791,frost)
  // Frost has a closed double heater. The desert wind guard has
  // wider spaced cooling slots. The middle strip is the cable trough.
  box(ink,x+.829,14.303,21.518,9.715,.428,.166)
  if (ice) {
    for (const s of sides) box(d.feature,x+.828,14.299+.098*s,21.587,9.238,.091,.115)
  } else {
    const count=dry?7:13
    for(let i=0;i<count;i++)box(i===0?jade:d.lip,x+.817+9.39*((i+.5)/count-.5),
      14.306,21.598,8.137/count,.196,.116)
  }
  if(!fine)return
  for(const q of [-1,1]) {
    const a=x+q*10.862
    box(rib,a,13.06,20.706,.573,3.524,.416,.068)
    for(const s of sides) {
      const u=q>0 ? x+11.438 : x-11.617
      const z=q>0 ? 21.461 : 21.653
      t.pipe(zinc,[u,13.12+1.31*s,z-.036],[u,13.12+1.31*s,z+.101],.082,6)
    }
  }
  // The whole cable run stays behind the folded sign.
  t.pipe(ink,[x-8.883,12.088,20.673],[x+8.892,12.088,20.673],.161,10)
}

function fascia(d:Yard,key:number,mode:number,end:number) {
  const { mid, fine, box, t }=d
  const paint=routes[key].paint
  const destination=end ? name(key) : 'CENTRAL'
  for(const [x,w,caption] of [[-22.771,16.611,'CITY LIFTS'],[0,21.262,'TO '+destination],
    [27.208,13.962,mode===3?'HAULAGE':'FREIGHT']] as const){
    slab(d,[x,9.235,w,1.411,.238],21.953,22.558,shade,.079,weld)
    const a=x-w*.5+1.417
    box(paint,a,9.237,22.571,1.651,1.163,.134)
    arrow(d,a,9.237,22.638,.893,x<0?1:0)
    if(mid){
      legend(d,caption,x+.826,9.242,22.578,w-3.681,.993,frost)
      if(fine) for(const s of sides) {
        const u=x+s*(w*.5-.377)
        t.pipe(zinc,[u,9.236,22.503],[u,9.236,22.66],.069,6)
      }
    }
  }
  // At walking height, an illuminated marker sits in the
  // gap to the right of the staffed window and outside the 5.6 m aisle.
  if(!mid)return
  const side=returnWall(d,11.2,12.269,-1)
  slab(side,[0,2.93,5.301,1.057,.117],-.08,.174,shade,.042)
  legend(side,'TICKETS',-.419,2.921,.194,3.32,.467,jade)
  arrow(side,1.873,2.928,.174,.588,3)
  box(d.service,11.172,1.072,12.269,.326,1.831,5.398,.067)
  for(let i=0;i<5;i++){
    const a=10.257+i*1.002
    box(i===0?paint:d.lip,11.015,1.089,a,.082,1.562,.931)
    if(fine)box(rib,10.941,1.493,a,.106,.085,.511)
  }
}

/** Local to the same transfer hall. Both ends receive the outer district
 * key. End zero is the outstation, end one the city terminal. */
export function approach(g:Works,theme:PortTheme,detail:number,purpose:number,mode:number,end:number) {
  const d=commandYard(g,theme,detail)
  const key=purpose>=1 && purpose<routes.length ? purpose : 4
  identifier(d,key,mode,end)
  fascia(d,key,mode,end)
  if(d.mid)firePoint(returnWall(d,-11.2,12.151))
}
