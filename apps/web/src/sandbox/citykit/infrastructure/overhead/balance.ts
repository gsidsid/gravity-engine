/** Direct spring winding, pressure balance and a gravity fall all terminate
 * at the same rotating socket. The weight train has its own pair of guide
 * rods. The fall winds on one large sheave and two small return pulleys. */
import { type V, type Coating, Y, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, line, gasket } from '../stock.ts'
import {
  aft,bearing,bolt,braid,bronzePatina,clip,ferrule,iron,pinhead,scuff,side,slip,
  spot,stamp,tag,tone,underside,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,rust,salt,tangent } from '../aging.ts'
import { manometer } from './pressure.ts'
import { plate } from './build.ts'

export function balancer(a:Stock) {
  const {g,m,fine}=a,n=fine?24:12
  plate(a,0,0,.627,.51)
  if(a.frost) piston(a)
  else if(a.dust) gravity(a)
  else scroll(a)
  // A swivel thrust race beneath the conical ferrule takes torque off
  // the fall. Its cushioned stop hits the face of the fairlead.
  const p:V=[0,2.321,0],eye:V=[0,2.022,0]
  g.turn(iron,p,[[-.227,.057],[-.169,.061],[-.138,.049],[-.081,.056],[-.079,.069],[.054,.069],
    [.132,.044],[.193,.04],[.213,.026],[.213,0]],n,upright)
  g.band(m.inlay,p,-.077,.067,.073,.057,.013,n,upright)
  g.band(m.tread,p,.133,.21,.105,.034,.014,n,upright)
  g.band(m.trim,p,-.173,-.117,.071,.036,.007,n,upright)
  g.band(zinc,eye,-.035,.035,.11,.057,.012,n,front)
  if(a.frost){
    // Opposed release paddles give a gloved hand a purchase on the
    // insulated catch. The upper ferrule is the stop for the rod boot.
    for(const s of signs){
      g.beam(m.frame,[.051*s,2.379,0],[.115*s,2.209,0],.055,.076,a.cut*.38)
      g.box(m.panel,[.112*s,2.224,0],[.049,.102,.095],a.cut*.52)
      if(fine)pinhead(a,[.072*s,2.345,.039],front,.015,zinc)
    }
  }else if(a.dust){
    // Sand cannot settle in the thrust race under this inverted skirt.
    g.turn(m.tread,p,[[-.103,.11],[-.063,.101],[.031,.074],[.042,.063],[.033,.057]],n,upright)
    g.band(iron,p,-.124,-.092,.118,.076,.006,n,upright)
    if(fine)for(const s of signs)bolt(a,[0,2.23,.107*s],s>0?front:aft,.016)
  }else{
    // The stopper is split across the line so it can be replaced without
    // unreeving the drum. Its two wings carry the clamping screws.
    for(const s of signs){
      g.box(m.panel,[.108*s,2.488,0],[.071,.074,.081],a.cut*.45)
      if(fine)bolt(a,[.111*s,2.488,.0405],front,.021)
    }
  }
  if(fine){
    g.band(bluing,p,.097,.127,.062,.029,.007,n,upright)
    g.band(gasket,p,-.113,-.089,.063,.029,.004,n,upright)
    for(const s of signs){
      g.band(iron,eye,.024,.041,.083,.053,.004,n,s>0?front:aft)
      pinhead(a,[0,2.177,.071*s],s>0?front:aft,.013)
    }
    if(!a.dust)for(let k=0;k<6;k++){
      const t=k*Math.PI/3
      g.pipe(m.trim,[.071*Math.sin(t),2.273,.071*Math.cos(t)],[.071*Math.sin(t),2.357,.071*Math.cos(t)],.007,6)
    }
  }
}

/** Tapered cheek and a turned rope groove. The radius passed here is
 * the running pitch of the cable centre, not the radius of the rim. */
function pulley(a:Stock,p:V,r:number,skin:Coating) {
  const {g,m,fine}=a,n=fine?24:10
  const spoke=r>.1,k=spoke?1:.683
  g.turn(skin,p,[[-.052*k,spoke?.152:.012],[-.049*k,r+.023*k],[-.031*k,r+.03*k],[-.021*k,r+.021*k],
    [-.017*k,r-.009*k],[.016*k,r-.009*k],[.026*k,r+.024*k],[.032*k,r+.029*k],
    [.051*k,r+.022*k],[.052*k,spoke?.152:.012],[-.052*k,spoke?.152:.012]],n,front)
  g.band(iron,p,-.109*k,.103*k,.306*r,0,.006*k,n,front)
  if(spoke)for(let j=0;j<6;j++){
    const t=(j+.24)*Math.PI/3
    const at=(r0:number,d:number,z:number)=>spot(p,front,r0*Math.sin(t+d),r0*Math.cos(t+d),z)
    g.beam(m.frame,at(.059,.082,0),at(.177,-.081,0),.062,.052,a.cut*.29)
    if(fine)g.band(bluing,at(.176,0,0),-.069,.067,.024,0,.004,10,front)
  }
}

function gravity(a:Stock) {
  const {g,m,fine,cut,facets:n}=a
  const p:V=[0,4.167,0],idler:V=[-.148,3.746,0],returner:V=[-.064,3.618,0]
  pulley(a,p,.212,m.trim)
  pulley(a,idler,.064,zinc)
  pulley(a,returner,.064,zinc)
  for(const s of signs){
    const b=s>0?front:aft
    stamp(a,m.frame,[0,4.253,.153*s],b,clip(.158,.507,[.053,.053,.018,.021]),.079,.011)
    g.band(iron,p,.096,.157,.089,0,.013,n,b)
    g.beam(iron,[-.025,4.241,.109*s],[-.154,3.744,.111*s],.054,.051,cut*.31)
    g.box(m.inlay,[-.112,3.671,.083*s],[.207,.324,.062],cut)
    g.beam(bluing,[.006,4.047,.132*s],[-.036,3.641,.109*s],.046,.042,cut*.31)
    // Short jibs outboard of the travelling crib carry the stopping rods.
    g.box(iron,[.243,4.429,.113*s],[.179,.088,.107],cut*.41)
    g.pipe(slip,[.294,4.451,.109*s],[.294,2.613,.109*s],.017,n)
    // Captive rear guard for a broken fall. The moving stack runs inside
    // its channel on bronze slippers. The bright rods are the front guides.
    g.box(m.frame,[.348,3.483,.131*s],[.04,1.76,.064],cut*.36)
    for(const y of [2.637,4.354])g.box(iron,[.308,y,.116*s],[.115,.084,.073],cut*.34)
    if(fine){
      for(const y of [2.635,4.354])bolt(a,[.342,y,.1525*s],b,.018)
      g.band(bluing,[.294,2.68,.109*s],-.034,.022,.039,.014,.004,10,upright)
      g.band(gasket,[.294,2.71,.109*s],-.021,.013,.041,.016,.003,10,upright)
    }
    for(const y of [2.641,4.366]){
      g.band(m.tread,[.294,y,.109*s],-.036,.036,.041,.009,.007,n,upright)
      if(fine)g.band(zinc,[.294,y,.109*s],-.021,.022,.044,.022,.004,n,upright)
    }
    if(fine){
      bearing(a,[0,4.167,.157*s],b,.062,m.trim)
      for(const c of [idler,returner])bearing(a,add(c,[0,0,.115*s]),b,.038,m.trim)
      for(const h of [4.306,4.395])bolt(a,[0,h,.153*s],b,.024)
    }
  }
  g.box(iron,[-.048,3.505,0],[.18,.087,.164],cut*.88)
  const arc=(c:V,r:number,start:number,span:number,n:number)=>Array.from({length:n+1},(_,k):V=>{
    const t=start+span*k/n
    return [c[0]+r*Math.cos(t),c[1]+r*Math.sin(t),0]
  })
  braid(a,[[.212,3.262,0],...arc(p,.212,0,Math.PI,fine?24:10),
    ...arc(idler,.064,Math.PI,Math.PI/2,fine?9:5),
    ...arc(returner,.064,Math.PI/2,-Math.PI/2,fine?9:5),[0,2.449,0]],.014,bitumen,fine?8:6)
  // Lead castings of unequal weights on a floating guide shoe. The
  // bronze friction pad of the left-hand jaw can be removed in place.
  const carrier:V=[.212,3.039,0]
  g.box(iron,carrier,[.157,.594,.107],cut*.61)
  g.band(bluing,carrier,.321,.409,.055,0,.014,n,upright)
  g.band(iron,carrier,.249,.36,.071,0,.009,n,upright)
  g.box(iron,[.294,2.598,0],[.137,.072,.292],cut*.47)
  for(let j=0;j<5;j++){
    const p:V=[.199,2.847+.108*j,0]
    g.box(j===3?m.trim:j%2?m.tread:bluing,p,[.243,j===3?.068:.099,.245],cut*.74)
    if(fine){
      for(const s of signs){
        const b=s>0?front:aft
        g.band(j===0||j===4?bronzePatina:zinc,add(p,[.095,0,.109*s]),-.049,.047,.034,.015,.005,10,upright)
        pinhead(a,add(p,[-.059,0,.1225*s]),b,.021)
      }
      if(j===2)bleed(a,add(p,[-.059,0,.1225]),front,.033,.053,bluing,rust)
    }
  }
  for(const s of signs){
    const p:V=[.188,3.051,.148*s],b=s>0?front:aft
    stamp(a,m.frame,p,b,clip(.078,.556,[.021,.021,.011,.011]),.041,.006)
    if(fine){
      for(const j of signs)bolt(a,spot(p,b,0,.237*j),b,.022)
      stamp(a,m.trim,spot(p,b,0,.041,.006),b,clip(.059,.154,.009),.009,.002)
      pinhead(a,[-.181,3.592,.115*s],b,.015)
    }
  }
  if(fine){
    ferrule(a,[.212,3.442,0],Y,.021)
    ferrule(a,[0,3.458,0],[0,-1,0],.027)
    for(const s of signs)bolt(a,[.294,2.562,.109*s],underside,.024)
  }
}

function piston(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:12,p:V=[0,3.974,0],bank:V=[.253,3.931,-.065]
  g.turn(m.inlay,p,[[-.762,.103],[-.636,.137],[-.517,.174],[.31,.174],[.473,.126],[.518,.112]],n,upright)
  g.band(m.panel,p,-.367,.267,.191,.133,.017,n,upright)
  for(const j of [-.586,-.391,.277,.417])g.band(iron,p,j-.031,j+.033,.188,.094,.007,n,upright)
  g.band(zinc,p,-1.491,-.519,.061,0,.009,n,upright)
  g.turn(iron,p,[[-.904,.071],[-.881,.089],[-.857,.123],[-.728,.131],[-.679,.129],[-.619,.108]],n,upright)
  // Return air accumulator, isolating seat, braided bleed pipe and fixed
  // gauge port. The bottom two fasteners retain the wiper cartridge.
  g.turn(m.trim,bank,[[-.402,0],[-.39,.042],[-.344,.088],[.338,.088],[.384,.049],[.397,0]],n,upright)
  for(const j of signs){
    const y=3.933+.244*j
    g.box(iron,[.196,y,-.069],[.209,.061,.166],cut*.49)
    g.band(m.inlay,[.253,y,-.065],-.042,.043,.109,.069,.006,n,upright)
    // External tie rods hold the two end caps in compression. The lower
    // yoke carries the wiper, independent of the accumulator skin.
    const z=.13*j
    g.pipe(slip,[-.199,3.281,z],[-.199,4.37,z],.019,fine?12:6)
    for(const h of [3.374,4.332]){
      g.beam(m.frame,[-.089,h,.071*j],[-.231,h,.146*j],.084,.095,cut*.45)
      if(fine)g.band(zinc,[-.199,h,z],-.073,-.031,.041,0,.006,6,upright)
    }
    if(fine) {
      for(const y of [3.432,4.349]){
        g.box(m.frame,[-.152,y,.111*j],[.068,.089,.086],.011)
        bolt(a,[-.186,y,.111*j],side(-1),.024)
      }
    }
  }
  g.box(m.inlay,[-.201,3.889,0],[.112,.507,.243],cut)
  stamp(a,m.panel,[-.262,3.896,0],side(-1),clip(.218,.429,[.052,.052,.019,.019]),.039,.008)
  line(a,bluing,[[-.139,4.291,-.016],[-.299,4.208,-.019],[-.299,4.024,-.019],[-.243,4.021,-.019]],.024,.036)
  if(fine){
    const p:V=[-.202,3.879,.144]
    stamp(a,iron,p,front,clip(.106,.332,.027),.053,.007)
    for(const y of [3.771,3.991])pinhead(a,[-.205,y,.144],front,.019)
    g.box(m.signal,[-.204,3.884,.145],[.041,.013,.007])
    bleed(a,[-.214,3.986,.144],front,.023,.071,iron,salt)
  }
  const q:V=[.215,3.927,.099]
  g.box(m.frame,q,[.177,.221,.216],cut*.57)
  manometer(a,[.219,3.946,.234],front,.081)
  line(a,m.inlay,[[.063,4.307,-.061],[.251,4.341,-.061],[.253,4.226,-.061]],.027,.068)
  line(a,slip,[[.253,3.664,-.065],[.253,3.423,-.065],[.092,3.401,-.024]],.021,.064)
  if(fine){
    ferrule(a,[.253,3.534,-.065],Y,.029)
    const f=tangent(p,upright,.191,n,0,-.068)
    stamp(a,bluing,spot(f.c,f.axes,0,0,.004),f.axes,clip(.041,.254,.008),.013,.004)
    const tagBase:V=[-.017,3.983,.202]
    stamp(a,m.frame,tagBase,front,clip(.166,.193,.029),.055,.007)
    tag(a,add(tagBase,[0,.021,.005]),front,.138,'pressure')
    for(const j of signs)pinhead(a,add(tagBase,[.052*j,-.063,0]),front,.012,m.trim)
    bleed(a,[-.069,3.92,.202],front,.028,.027,m.frame,salt)
    g.band(zinc,p,-.869,-.833,.134,.072,.008,n,upright)
    for(let k=0;k<6;k++){
      const t=k*Math.PI/3
      g.pipe(slip,[.123*Math.sin(t),3.172,.123*Math.cos(t)],
        [.123*Math.sin(t),3.275,.123*Math.cos(t)],.008,6)
    }
  }
  // A continuous moulded bellows has a narrow neck at the piston wiper.
  const rib:[number,number][]=[[-1.37,.049],[-1.354,.086]]
  for(let j=0;j<8;j++) {
    const v=-1.346+.054*j
    rib.push([v,.083],[v+.017,.112],[v+.031,.111],[v+.051,.081])
  }
  rib.push([-.905,.087],[-.878,.056])
  g.turn(gasket,p,rib,n,upright)
  g.band(m.inlay,p,-1.381,-1.332,.093,.046,.011,n,upright)
}

function scroll(a:Stock){
  const {g,m,fine,cut}=a,n=fine?32:12,p:V=[.071,4.014,-.024]
  // A bolted two-cheek hanger and cross-pin carry the drum axle. The
  // curved case remains clear of the pin when the load swings sideways.
  g.band(iron,[.041,4.367,0],-.186,.159,.069,0,cut*.37,fine?16:8,front)
  g.box(m.frame,[.041,4.425,-.033],[.139,.144,.181],cut*.5)
  for(const s of signs){
    const b=s>0?front:aft
    const q:V=[.041,4.348,.166*s]
    stamp(a,m.panel,q,b,[[-.159,-.143],[-.049,-.21],[.166,-.129],[.081,.058],[-.064,.087]],.079,.01)
    if(fine){
      bearing(a,spot(q,b,0,.019),b,.052,iron,12)
      for(const j of signs)bolt(a,spot(q,b,.091*j,-.097),b,.022)
    }
  }
  g.band(bluing,p,-.174,.123,.273,0,.037,n,front)
  g.band(iron,p,-.076,.078,.299,.241,.012,n,front)
  g.band(m.inlay,p,.066,.164,.293,.235,.012,n,front)
  g.band(zinc,p,.147,.184,.278,.225,.009,n,front)
  g.band(m.frame,p,-.202,-.158,.23,.033,.009,n,front)
  g.band(iron,p,-.216,.211,.072,0,.008,n,front)
  // The return pulley is tucked behind the driven flange, offset from
  // the shaft so the cable can leave tangentially beneath the drum.
  g.box(m.inlay,[.052,3.697,-.038],[.213,.178,.205],cut*.67)
  const q:V=[.058,3.685,.021]
  pulley(a,q,.058,tone(m.trim,iron,.43))
  g.band(iron,[0,3.629,0],-.086,.069,.077,0,.011,n,upright)
  g.pipe(scuff,[0,3.599,0],[0,2.447,0],.016,n)
  g.turn(m.frame,[0,3.535,0],[[-.051,.054],[-.033,.074],[.043,.081],[.069,.033],
    [.068,.026],[-.051,.03],[-.051,.054]],fine?16:8,upright)
  // An outboard ratchet brake catches a runaway drum. Its pawl sits
  // against the rim of the mainspring case, above the setting worm.
  stamp(a,m.tread,[-.231,4.106,.109],front,clip(.192,.344,[.023,.041,.068,.047]),.244,.013)
  g.beam(iron,[-.248,4.132,.134],[-.087,4.247,.149],.057,.056,cut*.39)
  if(fine){
    bearing(a,[-.246,4.132,.158],front,.05,bronzePatina,12)
    g.pipe(m.trim,[-.115,4.229,.131],[-.108,4.228,.203],.023,8)
    tag(a,[-.234,4.04,.114],front,.142,'warning')
    for(let j=0;j<8;j++){
      const angle=1.61+j*.103
      const tooth=(r:number,t:number)=>spot(p,front,r*Math.cos(t),r*Math.sin(t),.092)
      g.beam(zinc,tooth(.287,angle),tooth(.312,angle-.051),.013,.014,.002)
    }
    // Flat strip mainspring wound from a hub slot against an anchor pin.
    // Both edges are returned, so the winding has a visible thickness.
    const count=94
    const at=(k:number,r:number,z:number):V=>{
      const t=k/count,angle=.413+t*9.2*Math.PI,w=.064+.177*t+r
      return spot(p,front,w*Math.cos(angle),w*Math.sin(angle),z)
    }
    for(let k=0;k<count;k++){
      const angle=.413+(k+.5)/count*9.2*Math.PI
      const hint:V=[Math.cos(angle),Math.sin(angle),0]
      const face=(r:number,z:number,i:number)=>at(k+i,r,z)
      for(const s of signs){
        const r=.006*s
        g.face([face(r,.107,0),face(r,.171,0),face(r,.171,1),face(r,.107,1)],s>0?slip:iron,[s*hint[0],s*hint[1],0])
      }
      g.face([face(-.006,.171,0),face(.006,.171,0),face(.006,.171,1),face(-.006,.171,1)],scuff,[0,0,1])
    }
    for(let k=0;k<3;k++){
      const t=.566+k*2*Math.PI/3
      const v=(r:number,z:number)=>spot(p,front,r*Math.cos(t),r*Math.sin(t),z)
      g.beam(m.frame,v(.047,.187),v(.262,.186),.033,.044,.006)
      bolt(a,v(.252,.202),front,.019,m.trim)
    }
    bearing(a,spot(p,front,0,0,.211),front,.079,m.trim)
    bearing(a,spot(p,front,0,0,-.216),aft,.086,m.trim)
    for(let k=0;k<8;k++){
      const t=.189+k*Math.PI/4
      bolt(a,spot(p,aft,.203*Math.cos(t),.203*Math.sin(t),.202),aft,.018)
    }
    bearing(a,add(q,[0,0,.078]),front,.041,m.trim)
    g.band(m.trim,[0,3.565,0],-.018,.024,.083,.041,.007,n,upright)
    // Adjustment worm and pawl, held away from the wound strip.
    const r:V=[-.194,3.942,.074]
    g.box(m.frame,r,[.135,.22,.149],.018)
    g.pipe(zinc,[-.237,3.768,.067],[-.233,4.081,.067],.026,n)
    g.band(iron,[-.233,3.773,.067],-.037,.053,.049,0,.005,6,upright)
    g.pipe(m.inlay,[-.334,3.785,.067],[-.137,3.785,.067],.017,9)
    for(const y of [3.89,4.012])bolt(a,[-.234,y,.1485],front,.018)
    const lead:V=[-.155,4.172,.117]
    braid(a,[lead,[-.229,4.238,.093],[-.235,4.331,.086],[-.179,4.485,.032]],.013,bitumen)
  }
}

