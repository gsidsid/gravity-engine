import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { brass, carbon, glass, joint, lip, pair, steel } from './exhibit'
import { graphite, nickel, oxide, type Tool } from './yardTooling'
import { fittings } from './articleHardware'

const intake=metal.enamel(0x335058)
const ceramic=metal.ceramic(0x99a298)
const brassSeat=metal.turned(0x8d7357)
const water=metal.glass(0x21484a)
const mesh=metal.cord(0x434745)

// Pelagos. A demountable impeller in a volute casting. The shaft lock
// occupies the centre, leaving the ends of the curved vanes visible down
// the open intake. The twin recuperators stand off on vibration mounts.
export function supplyPump(f:Tool){
  const {detail,theme,accent}=f.p
  const {turn,cap,collar,run,gauge,tube}=fittings(f)
  const ice=theme==='ice',dust=theme==='badlands',x=-2.202
  const axis=detail>1?40:detail?24:12
  // Welded ears reach the blue carrier on the true tapered surface.
  for(const s of pair){
    f.pad(carbon,x+s*.341,.011,.228,.958,.112,.247,.045)
    f.pad(steel,x+s*.35,-.018,.107,1.037,.23,.267,.027)
    for(const k of pair)f.bolt(x+s*.346,k*.444,.266,.034)
  }
  cap(graphite,x,0,.126,.219,.478,0,.042,axis)
  cap(intake,x,0,.198,.349,.421,.293,.025,axis)
  cap(lip,x,0,.334,.384,.387,.307,.013,axis)
  cap(ice?ceramic:brassSeat,x,0,.321,.364,.299,.255,.006,axis)
  cap(joint,x,0,.202,.248,.33,0,0,axis)
  if(!detail){
    cap(steel,x,0,.231,.354,.108,0,0,10)
    f.pad(intake,-.633,.02,1.079,.733,.118,.304,.091)
    return
  }
  const blades=detail>1?9:6
  for(let i=0;i<blades;i++){
    const angle=i*Math.PI*2/blades
    const point=(a:number,r:number,h:number):V=>f.point(x+r*Math.cos(a+angle),r*Math.sin(a+angle),h)
    const p=point(.13,.079,.272),q=point(.025,.166,.284),r=point(-.251,.29,.261)
    // Each pair of overlapping blade roots captures the shaft and the
    // backing ring. The cut cleaves away from the neighbouring pocket.
    f.p.t.beam(i%3?steel:oxide,p,q,.069,.024,.005)
    f.p.t.beam(i%3?steel:oxide,q,r,.067,.022,.004)
    if(detail>1)f.bolt(x+.35*Math.cos(angle),.35*Math.sin(angle),.382,.022)
  }
  turn(nickel,x,0,[[.205,0],[.205,.093],[.289,.114],[.347,.082],
    [.375,.064],[.375,.036],[.289,.036],[.289,0]],detail>1?24:12)
  cap(dust?brassSeat:graphite,x,0,.339,.367,.042,0,.002,6)
  cap(joint,x,0,.378,.398,.372,.363,0,axis)
  cap(graphite,x,0,.214,.284,.448,.362,.016,axis)
  // Tangential discharge passes above the cartridge pair. The return
  // trunk carries a smaller bore, with a split yoke and a sight gauge.
  const high:V[]=[[x-.08,.364,.287],[x+.088,.532,.287],[-.114,.532,.287],[.041,.377,.287]]
  const low:V[]=[[x+.06,-.346,.296],[x+.211,-.497,.296],[-.04,-.497,.296],[.095,-.362,.296]]
  run(intake,high,.073,detail>1?16:8)
  run(oxide,low,.062,detail>1?16:8)
  for(const s of pair){
    const loop=s>0?high:low
    collar(nickel,loop[1],loop[2],.481,.093,.122)
    collar(brassSeat,loop[1],loop[2],.597,.083,.054,8)
    const y=s>0?.364:-.335
    f.pad(carbon,.076,y,.316,.33,.109,.287,.09)
    cap(s>0?steel:intake,.083,y,.214,.352,.141,0,.014,16)
    cap(lip,.083,y,.337,.398,.111,.066,.011,16)
    cap(s>0?glass:brass,.083,y,.344,.378,.073,0,.004,8)
  }
  const branch:V[]=[[x+.32,-.023,.273],[-1.597,-.023,.273],[-1.597,-.479,.273]]
  run(steel,branch,.074)
  collar(nickel,branch[0],branch[1],.174,.096,.075,8)
  f.pad(intake,-1.591,-.037,.228,.199,.124,.324,.059)
  gauge(-1.59,-.045,.31,.094,water)
  for(const [i,a] of [-1.107,-.494].entries()){
    const hi:V=[a,.552,.288],lo:V=[a,-.523,.288]
    const drum=ice?.201:dust?.157:.183
    const radial=detail>1?20:12
    tube(i===1?steel:graphite,lo,hi,.102,radial)
    tube(i===0?brassSeat:lip,[a,-.262,.291],[a,.301,.291],drum,radial)
    for(const s of pair){
      const y=.018+s*.304
      f.pad(joint,a,y,.417,.119,.117,.312,.022)
      collar(intake,lo,hi,y+.523,drum+.029,.143,radial)
      collar(s>0?nickel:brassSeat,lo,hi,y+.523-s*.061,drum+.037,.032,radial)
      if(detail>1)collar(graphite,lo,hi,y+.523+s*.097,.129,.057,8)
    }
    if(ice){
      tube(ceramic,[a,-.157,.294],[a,.216,.294],.216,radial)
      collar(accent,lo,hi,.613,.225,.053,radial)
    }else if(dust){
      f.pad(graphite,a,.021,.334,.399,.357,.458,.054)
      f.grille(a,.028,.343,.401,.443,3,oxide)
    }else{
      f.pad(mesh,a,.037,.148,.414,.436,.483,.026)
      f.pad(i===0?water:glass,a,.049,.092,.327,.472,.497,.014)
      if(detail>1)for(let j=0;j<4;j++){
        const r=-.053+j*.069
        f.pad(nickel,a+.038,r,j===0?.086:.047,.011,.491,.506)
      }
    }
  }
  f.pad(carbon,x-.691,-.002,.271,.918,.113,.229,.074)
  for(const s of pair){
    cap(s===1?brass:steel,x-.687,.211*s,.187,.301,.097,0,.006,12)
    cap(joint,x-.687,.211*s,.276,.333,.073,0,.006,8)
    f.bolt(x-.686,.211*s,.334,.046)
  }
}
