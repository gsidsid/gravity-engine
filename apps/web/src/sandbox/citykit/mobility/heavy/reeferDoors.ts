import { type V } from '../../../vessel/geometry'
import { type Car, steel, alloy, iron, seal, sides } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { amber, end, flank, grit, hydraulic, insert, oil, pin, tail, vent } from './form'
import { dish, scrub } from '../workshop/shop'

const face=metal.ceramic(0xd9d6bd),rim=metal.turned(0xa0a398)
const oxide=metal.satin(0x786659),reflector=metal.amber(0xd3a74f)
const batch=metal.cord(0xb7b299),cool=metal.enamel(0x357674)

function recorder(b:Car){
  const {t,fine}=b
  const f=end(-1)
  // Liquid dial and ride-through logger share a single recessed door.
  // The hood clears the needle glass. The lower cartridge pulls out.
  insert(b,iron,[.446,2.195,-3.14],f,.39,.448,.043,.066,.008)
  insert(b,hydraulic,[.445,2.195,-3.148],f,.346,.419,.028,.034)
  t.box(steel,[.447,2.405,-3.158],[.368,.026,.095],fine?.005:0)
  const c:V=[.443,2.255,-3.148]
  const at=(x:number,y:number,d:number):V=>[c[0]+x,c[1]+y,c[2]-d]
  t.turn(oil,c,[[-.021,0],[-.021,.124],[.019,.124],[.028,.11],[.028,0]],fine?24:14,f)
  t.pipe(face,at(0,0,.01),at(0,0,.032),.098,fine?24:14)
  t.beam(tail,at(.022,-.017,.032),at(-.059,.051,.035),.011,.012)
  t.box(seal,[.443,2.054,-3.153],[.248,.062,.052])
  t.box(batch,[.419,2.054,-3.176],[.177,.033,.017])
  t.box(cool,[.531,2.054,-3.18],[.027,.032,.018])
  if(!fine)return
  t.pipe(steel,at(0,0,.06),at(0,0,.023),.019,10)
  for(let i=-3;i<=3;i++){
    const a=i*.657,dx=Math.sin(a),dy=Math.cos(a)
    t.beam(i===3?tail:iron,at(.069*dx,.069*dy,.032),at(.09*dx,.09*dy,.034),.009,.01)
  }
  for(const s of sides)pin(b,[.443+s*.155,2.096,-3.148],f,.011)
}

// Anti-snag guards are separate from the door seals and hinges.
// The replaceable skid plates sit low where the loading dock meets
// the insulation. The left leaf keeps the consignment sleeve dry.
export function rearHardware(b:Car,s:number){
  const {t,mid,fine}=b
  const f=end(-1)
  t.box(hydraulic,[s*.465,1.427,-3.096],[.481,.214,.054])
  if(!mid)return
  t.box(rim,[s*.466,1.429,-3.119],[.439,.139,.026])
  t.box(tail,[s*.469,1.371,-3.13],[.423,.021,.015])
  t.box(face,[s*.381,1.371,-3.138],[.214,.023,.012])
  // Pair of bronze collars over the compression bar, each with an
  // individual curved keeper ear entering the stamped door return.
  for(const y of [1.589,2.316]){
    t.pipe(oxide,[s*.148,y-.032,-3.129],[s*.148,y+.032,-3.129],.039,fine?12:8)
    t.box(iron,[s*.196,y,-3.117],[.127,.052,.059])
    if(fine)pin(b,[s*.229,y,-3.1465],f,.011)
  }
  if(s>0)recorder(b)
  else{
    const x=-.459
    // Flashed lip, clear catch and paper keeper. The delivery docket
    // is slid into the channel from above and folds below its hem.
    dish(b,[x,2.183,-3.138],f,hydraulic,.436,.382,.044,.021,seal,.018)
    t.box(batch,[-.463,2.201,-3.127],[.278,.247,.019])
    t.box(iron,[x,2.334,-3.137],[.346,.048,.034])
    t.box(steel,[x,2.101,-3.139],[.371,.122,.017])
    t.box(rim,[x,2.165,-3.148],[.398,.026,.023])
    if(fine){
      t.box(cool,[-.539,2.25,-3.136],[.071,.069,.011])
      t.box(oxide,[-.416,2.345,-3.153],[.119,.029,.014])
      for(const u of [-.597,-.31])pin(b,[u,2.334,-3.154],f,.009)
    }
  }
  if(fine){
    scrub(b,[s*.456,1.451,-3.132],f,.379,.058,821+s)
    // The rod can only turn when this safety catch has been raised.
    t.box(oil,[s*.413,1.697,-3.164],[.065,.069,.05],.007)
    t.box(amber,[s*.414,1.702,-3.19],[.036,.034,.018],.005)
    for(const y of [1.473,2.151,2.46])
      t.pipe(iron,[s*.949,y-.026,-3.121],[s*.949,y+.026,-3.121],.036,10)
  }
}

// Stamped inward ribs frame a pair of exterior slide locks. The
// centre panel on the delivery side is the pressure equaliser and
// retains its own shutter even at the road level of detail.
export function stiffener(b:Car,s:number,j:number,z:number){
  const {t,mid,fine}=b
  const f=flank(s),p=(x:number,y:number):V=>[s*x,y,z]
  insert(b,j===1?b.ink:b.livery,p(1.118,1.912),f,.405,1.067,.056,.057,.012)
  if(j===1){
    insert(b,iron,p(1.126,2.086),f,.307,.544,.029,.033)
    if(!mid)return
    vent(b,p(1.139,2.111),f,.266,.392,8,hydraulic)
    t.box(steel,p(1.126,1.862),[.047,.042,.244])
    t.box(reflector,p(1.131,1.555),[.035,.058,.276])
    if(fine)for(const q of sides){
      const v=z+q*.109
      t.box(iron,[1.122,1.649,v],[.035,.108,.029],.005)
      pin(b,[1.1395,1.674,v],f,.01)
    }
    return
  }
  if(!mid)return
  insert(b,hydraulic,p(1.127,2.164),f,.149,.437,.024,.04,.005)
  insert(b,steel,p(1.132,1.551),f,.192,.038,.009,.041)
  insert(b,grit,p(1.138,2.167),f,.092,.339,.018,.047,.004)
  t.pipe(steel,p(1.132,1.551),p(1.132,1.966),.015,8)
  for(const q of sides){
    const v=z+q*.136
    t.box(rim,[s*1.114,1.895,v],[.021,.841,.027])
    if(fine)t.box(steel,[s*1.119,1.901,v+q*.012],[.014,.81,.014])
  }
  if(!fine)return
  t.box(iron,p(1.127,1.872),[.053,.058,.079],.006)
  pin(b,p(1.1535,1.872),f,.012)
  for(const y of [2.044,2.276])t.pipe(steel,p(1.123,y),p(1.152,y),.018,8)
  t.pipe(amber,p(1.137,2.155),p(1.16,2.155),.027,12)
}

// The hatch is all insulation. A fold-down grab rail, a manual
// pressure release and two hard rubber landing pads let the smaller
// service door be opened at any station without breaking the main seal.
export function hatchGear(b:Car){
  const {t,fine}=b
  const f=flank(1)
  for(const s of sides){
    const z=-.614+s*.263
    t.box(iron,[1.174,2.167,z],[.046,.105,.062],fine?.009:0)
    t.box(hydraulic,[1.166,1.608,z],[.052,.073,.069])
    if(fine){
      for(const y of [2.14,2.193])pin(b,[1.197,y,z],f,.006)
      scrub(b,[1.197,2.166,z],f,.038,.039,229+s)
    }
  }
  t.pipe(steel,[1.177,2.166,-.884],[1.177,2.166,-.344],.021,fine?12:8)
  t.pipe(seal,[1.174,2.166,-.784],[1.174,2.166,-.444],.025,fine?12:8)
  t.box(oil,[1.182,1.606,-.62],[.023,.036,.513])
  if(!fine)return
  for(const v of [-.817,-.41]){
    t.pipe(oxide,[1.156,1.608,v],[1.195,1.608,v],.027,12)
    t.pipe(iron,[1.19,1.608,v],[1.199,1.608,v],.016,8)
  }
  scrub(b,[1.171,1.651,-.612],f,.362,.022,472)
  t.box(alloy,[1.18,2.107,-.084],[.021,.022,.094])
}
