import { metal } from '../../../port/metalwork'
import type { Car } from '../../../urban/fleet/schedule'
import type { Axes, V } from '../../../vessel/geometry'
import { device } from '../../merchants/marks'
import { datum } from '../../merchants/paint'
import { manufacturer, salesMark } from './registry'

// [height, face depth, through-key] in metres at X=0. The rows sit on
// real fascia panels. Leave both the lights and rear number tray free.
type Bed=[height:number,z:number,depth:number]
const stamps:readonly [Bed,Bed][]=[
  [[.500,2.437,.034],[.800,2.377,.009]],
  [[.850,2.045,.021],[.850,2.044,.011]],
  [[.475,3.212,.009],[.700,3.188,.022]],
  [[.825,2.870,.013],[.875,2.830,.013]],
  [[.586,2.432,.022],[.700,2.387,.012]],
  [[1.225,3.005,.013],[.875,3.198,.013]],
  [[.850,2.045,.021],[.850,2.044,.011]],
  [[.475,3.212,.009],[.700,3.188,.022]],
  [[.825,2.834,.013],[.875,2.855,.013]],
  [[.875,2.398,.015],[.800,2.367,.013]],
  [[.663,2.418,.013],[.712,2.418,.013]],
  [[.694,2.418,.013],[.768,2.418,.013]],
  [[.865,2.418,.013],[.826,2.418,.013]],
  [[.739,2.856,.013],[.787,2.856,.013]],
  [[.760,2.046,.012],[.843,2.046,.012]],
  [[1.044,2.869,.016],[.842,2.869,.016]],
  [[1.060,3.182,.013],[.865,3.182,.013]],
  [[.582,2.196,.018],[.654,2.191,.017]],
]
const zinc=metal.satin(0x878b87),satin=metal.turned(0xdddace)
const gum=metal.elastic(0x171b1b),ash=metal.carbon(0x302f2d)

// The nose carries an escutcheon. A brass pin, chrome inlay or porcelain
// tab is used here instead of an illuminated sign on a moving vehicle.
// In particular, stock 72 is reserved for body paint and the plate die.
export function crest({t,theme,fine}:Car,id:number){
  const make=manufacturer(id)
  const m=salesMark(theme,make)
  const luxury=make==='ROTHE',urban=make==='SEN'
  const paint=metal.amber(m.ground),edge=metal.turned(m.edge)
  const relief=luxury?satin:urban?metal.amber(m.ink):metal.amber(m.ink)
  for(const s of [-1,1]){
    const [h,z,d]=stamps[id][s<0?1:0]
    const n:V=[0,0,s],at=datum([0,h,s*z],n)
    const wide=id!==11&&(s<0||!urban)
    if(id===11){
      // The Nami carries the round porcelain pin at both ends. The
      // gasket keys into the press and a rolled zinc bezel traps the
      // ceramic, with the standard tidal mark proud of its surface.
      const face:Axes=[n,[s,0,0],[0,1,0]],c=at(0,0,0),count=fine?24:12
      t.turn(gum,c,[[-d,.036],[-.002,.038]],count,face)
      t.turn(zinc,c,[[-.002,.038],[.0025,.036],[.003,.033]],count,face)
      t.turn(paint,c,[[.003,.033],[.0025,.032],[.0025,0]],count,face)
    }else{
      const span=wide?(luxury?.198:.151):.082
      t.box(gum,at(0,0,-d*.5),[span,.073,d],fine?.002:0)
      t.box(luxury?edge:zinc,at(0,0,-.0005),[span-.004,.07,.004],fine?.0012:0)
      t.box(paint,at(0,0,.0019),[span-.008,.065,.0026])
    }
    device(t,m.device,datum(at(0,0,.0053),n),n,0,.057,relief,ash,.0039,fine)
    if(fine&&wide){
      for(const a of [-1,1]){
        if(luxury){
          // Recessed wings in the same gauge as the grille slats.
          for(let j=0;j<3;j++){
            const w=.052-j*.009
            t.box(j===0?satin:edge,at(a*(.035+.5*w),.013-.012*j,.003),[w,.005,.003])
          }
        }else if(urban){
          t.box(satin,at(a*.051,0,.003),[.025,.004,.003])
        }else{
          t.pipe(zinc,at(a*.055,0,.002),at(a*.055,0,.005),.008,8)
          t.pipe(ash,at(a*.055,0,.004),at(a*.055,0,.0058),.0035,6)
        }
      }
    }
  }
}
