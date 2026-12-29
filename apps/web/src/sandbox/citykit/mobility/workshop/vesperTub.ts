import { X, Y, Z, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, sides, iron, seal, steel, fibre } from '../../../urban/fleet/schedule'
import { lining, black, obsidian } from '../motor/die'
import { cast, flint } from './marqueShell'

const suede=metal.cord(0x3f4144)
const hide=[metal.cord(0x774833),metal.cord(0x445569),metal.cord(0x836042)]

// Under the front laminate, keep the physical silhouette inside the
// sheared optical envelope. The guide openings run right through the
// carrier. Their upper bridge supports a fixed, integral head cushion.
function pair(b:Car,s:number){
  const {t,fine}=b
  const cover=hide[b.theme==='ice'?1:b.theme==='badlands'?2:0]
  const x=.337*s
  for(const row of [0,1]){
    const z=row?-.736:.111
    t.box(black,[x,.606,z],[.317,.133,.338])
    t.box(suede,[x,.699,z],[row?.403:.433,.103,row?.392:.429],fine?.041:.022)
  }
  t.loft(lining,[
    [0,.193,.061,.042],[.156,.207,.072,.054,0,-.033],
    [.265,.204,.071,.047,0,-.056],[.326,.171,.058,.034,0,-.069],
  ],[x,.698,-.024],[Y,X,Z])
  t.box(black,[x,1.064,-.102],[.046,.116,.071],.011)
  for(const q of sides){
    const from:V=[x+q*.127,1.011,-.091],to:V=[x+q*.109,1.108,-.112]
    t.beam(cast,from,to,.021,.049)
    if(fine){
      t.beam(cover,[x+q*.164,.756,.016],[x+q*.167,.942,-.012],.074,.071,.022)
      t.beam(steel,[x+q*.133,1.016,-.084],[x+q*.124,1.055,-.094],.007,.038)
    }
  }
  t.loft(cover,[
    [0,.133,.047,.027],[.076,.121,.051,.026,0,-.016],[.118,.101,.036,.021,0,-.025]
  ],[x,1.092,-.108],[Y,X,Z])

  // Fold-flat second row and low parcel blind under the backlight.
  t.loft(suede,[
    [0,.182,.05,.024],[.161,.181,.059,.036,0,-.034],[.316,.149,.038,.022,0,-.067]
  ],[x,.701,-.871],[Y,X,Z])
  t.box(lining,[x,1.027,-.939],[.106,.082,.053])
  t.box(cover,[x,1.078,-.944],[.228,.091,.094],.028)
  t.box(fibre,[s*.324,.747,-1.236],[.201,.303,.238])
  if(!fine)return
  // The belt is returned to the lower rail. Anchor the top in the
  // fixed quarter post, slightly inboard of the moving window.
  t.beam(black,[s*.589,.558,-.416],[s*.599,.752,-.411],.081,.063)
  t.beam(lining,[s*.589,.743,-.406],[s*.706,1.166,-.581],.022,.042)
  t.box(cast,[s*.706,1.162,-.581],[.042,.034,.088],.009)
  t.beam(iron,[s*.703,1.168,-.581],[s*.723,1.168,-.601],.024,.062)
  t.box(cast,[s*.416,.897,-1.268],[.243,.019,.279],.008)
}

// One instrument hood with a short-stroke column. No through-glass
// emitter on the back of the terminal or the passenger side.
export function vesperTub(b:Car){
  if(!b.mid)return
  const {t,fine}=b
  for(const s of sides)pair(b,s)
  t.box(lining,[0,.86,-1.412],[1.275,.069,.747],.022)
  t.box(flint,[0,.899,-1.063],[1.261,.018,.021])
  t.box(black,[0,.661,.842],[1.11,.196,.198],.018)
  t.box(fibre,[0,.805,.812],[1.306,.212,.332],.044)
  t.box(iron,[-.337,.908,.631],[.409,.145,.172],.031)
  t.box(obsidian,[-.337,.915,.544],[.366,.106,.017],.008)
  t.box(iron,[0,.773,.547],[.205,.173,.438],.021)
  t.box(cast,[0,.887,.593],[.213,.134,.081],.016)
  if(!fine)return
  const hub:V=[-.337,.871,.402]
  t.pipe(steel,[-.337,.858,.592],hub,.038,10)
  t.box(seal,hub,[.127,.074,.047],.012)
  for(const s of sides){
    const u=hub[0]+s*.139
    t.beam(cast,[hub[0]+s*.03,.874,.402],[u,.838,.396],.023,.021)
    t.beam(lining,[u,.804,.389],[u,.937,.415],.034,.036,.011)
    t.beam(lining,[u,.937,.415],[hub[0]+s*.082,.972,.419],.031,.032)
    t.beam(lining,[u,.804,.389],[hub[0]+s*.087,.771,.382],.029,.032)
  }
  t.box(lining,[-.337,.97,.419],[.179,.032,.034],.011)
  t.box(lining,[-.337,.771,.382],[.186,.029,.028],.009)
}
