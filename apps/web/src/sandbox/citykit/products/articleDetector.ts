import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { brass, carbon, glass, joint, lip, pair, steel } from './exhibit'
import { graphite, nickel, oxide, type Tool } from './yardTooling'
import { fittings } from './articleHardware'

const violet=metal.glass(0x302038)
const coated=metal.glass(0x152d39)
const black=metal.carbon(0x12151b)
const plum=metal.enamel(0x543f4c)
const tungsten=metal.satin(0x645f59)
const silk=metal.ceramic(0xb8b5a6)

// Long Arc. An open measuring slit, reference camera and a carriage
// travelling between the two limit switches. Both ways sit on the real
// lower chine. The upper glare trap and feed line sit outside the travel.
export function detector(f:Tool){
  const {theme,detail,accent}=f.p
  const {tube,collar,cap,turn,run}=fittings(f)
  const cold=theme==='ice',dust=theme==='badlands'
  const optic=-.883,rail=1.134
  const head=cold?.652:dust?1.844:1.462
  const sides=detail>1?36:detail?20:12
  f.pad(black,1.127,.073,5.393,1.128,.211,.278,.119)
  f.pad(plum,optic,.075,1.211,1.013,.25,.346,.148)
  cap(tungsten,optic,.079,.324,.436,.443,.326,.018,sides)
  cap(black,optic,.079,.312,.358,.374,0,.01,sides)
  cap(coated,optic,.079,.344,.372,.279,0,.008,sides)
  // The filter at the end of the vacuum line.
  f.pad(carbon,3.337,.071,.83,1.054,.238,.317,.074)
  const top:V=[3.354,.48,.413],low:V=[3.354,-.328,.413]
  tube(tungsten,low,top,.133,detail>1?20:10)
  tube(cold?silk:accent,[3.354,-.136,.415],[3.354,.317,.415],.183,detail>1?24:12)
  // The split collimator lips, separated in relief. Nothing opaque
  // covers the aperture at the bottom of the slit.
  f.pad(glass,rail,.112,2.717,.334,.261,.304)
  for(const s of pair){
    const y=.112+s*.145
    f.pad(graphite,rail,y,2.756,.134,.265,.392,.026)
    f.pad(s>0?steel:oxide,rail,y-s*.034,2.713,.045,.359,.423)
    const way=.103+s*.336
    f.pad(s>0?plum:steel,rail,way,2.746,.154,.261,.33,.03)
    tube(nickel,[-.198,way,.357],[2.489,way,.357],.044)
  }
  f.pad(plum,head,.099,.487,.88,.314,.455,.071)
  if(!detail)return
  // A light-tight stepped barrel with only a small part of its first
  // lens exposed. Internal baffles become darker towards the optical axis.
  turn(brass,optic,.079,[[.381,.302],[.381,.347],[.446,.355],
    [.473,.323],[.473,.292],[.413,.274],[.381,.302]],sides)
  cap(black,optic,.079,.355,.423,.29,.225,.01,sides)
  cap(nickel,optic,.079,.402,.432,.267,.245,.006,sides)
  cap(violet,optic,.079,.369,.387,.194,0,.006,sides)
  cap(lip,optic,.079,.381,.401,.194,.176,.005,sides)
  for(let j=0;j<6;j++){
    const a=(j+.5)*Math.PI/3
    f.bolt(optic+.398*Math.cos(a),.079+.398*Math.sin(a),.436,.029)
  }
  if(detail>1){
    // Focus witness key on the ring, then a captively retained dust cap
    // cable that disappears behind the disconnected service bottle.
    f.pad(silk,optic-.028,.392,.051,.059,.451,.487,.008)
    const line:V[]=[[-1.287,.231,.357],[-1.441,.385,.357],[-1.779,.385,.357],[-1.977,.187,.357],[-2.617,.187,.357]]
    run(graphite,line,.034)
    collar(nickel,line[1],line[2],.151,.047,.134)
    collar(oxide,line[3],line[4],.383,.065,.183,8)
  }

  // The carriage rides above the slot. Split guides and a cutaway
  // surround the violet sensing window. A balance weight sits behind.
  f.pad(graphite,head,.084,.394,.628,.421,.494,.042)
  f.pad(nickel,head,.115,.337,.248,.476,.523,.026)
  f.pad(violet,head,.115,.224,.149,.497,.541,.02)
  for(const s of pair){
    f.pad(tungsten,head,.107+s*.331,.604,.166,.333,.473,.034)
    f.pad(s===1?silk:oxide,head+.017,.107+s*.332,.311,.082,.465,.495,.013)
    for(const k of pair){
      f.bolt(head+k*.224,.107+s*.338,.474,.031)
      f.pad(black,rail+k*1.242,.109+s*.329,.137,.28,.249,.446,.03)
    }
    const y=.079+s*.307
    f.pad(graphite,3.354,y,.457,.179,.287,.403,.034)
    collar(brass,low,top,.407+s*.241,.197,.123,16)
    collar(lip,low,top,.407+s*.311,.173,.037,16)
    f.pad(steel,3.615,y,.23,.136,.301,.452,.032)
    f.bolt(3.615,y,.452,.041)
  }
  const feed:V[]=[[2.406,-.238,.361],[2.653,-.238,.361],[2.868,-.023,.361],[3.273,-.023,.361]]
  run(oxide,feed,.049)
  collar(nickel,feed[2],feed[3],.153,.075,.126)
  const hood=dust?.575:.49
  f.pad(plum,rail,.651,2.966,.105,.214,hood,.027)
  f.pad(lip,rail,.647,2.856,.048,hood-.027,hood+.018)
  if(detail>1){
    // Short and long marks on the fixed optical scale. The cursor is
    // part of the carriage. No markings move with the hull's paint UV.
    f.pad(black,rail,-.392,2.745,.116,.252,.349,.013)
    for(let j=-12;j<=12;j++){
      const x=rail+j*.102
      const major=j%4===0
      f.pad(major?silk:nickel,x,-.378,.012,major?.082:.038,.342,.365)
    }
    f.pad(brass,head,-.333,.049,.24,.356,.433,.008)
    f.bolt(head,-.326,.434,.021)
    if(cold){
      for(const k of pair)f.pad(silk,3.352+k*.127,.089,.143,.293,.46,.607,.056)
    }else if(dust){
      f.pad(black,3.362,.094,.449,.431,.381,.587,.075)
      f.grille(3.361,.09,.469,.441,.575,4,tungsten)
    }else{
      f.pad(carbon,3.353,.081,.151,.321,.541,.609,.033)
      f.pad(coated,3.354,.075,.072,.236,.596,.63,.015)
    }
  }
}
