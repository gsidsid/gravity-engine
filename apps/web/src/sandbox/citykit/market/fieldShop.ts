// Three technologies for receiving and servicing shortwave traffic. Each
// root sits at the same fixed wing nut so a repair stand can swap antennae.
import { type V, X, Y, Z, add, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, coal, tin, steel, web } from './craft.ts'
import { type Bay, type Point, arch, plank, hanger, workshopDeck } from './architecture.ts'
import { aged, ash, blueing, bolt, boltSet, brass, buff, caution, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'
import { dish } from './radio.ts'
import { cutout, downpipe, harness, haze, linen, mesh, mill, patch, pewter, power, runoff, scale, tar, west } from './salvage.ts'
import { shutter } from './fascia.ts'
import { componentLight, lineLight, soakLight } from './fieldShopLights.ts'
import { fieldShopSill } from './fieldShopSill.ts'

const oxide=metal.enamel(0x613d31), gantry=metal.enamel(0x62502e)
const galvanised=metal.grit(0x575b5d),dust=metal.grit(0x6f553f), claret=metal.grit(0x42322d)
const laminate=metal.glass(0x24333c), chalk=metal.ceramic(0x929690), flex=metal.cord(0x231e1d)
const joint:V=[-.784,3.071,-.649]

function whip(b:Bench,x:number,z:number,h:number){
  const {g,m,n}=b
  g.band(m.frame,[x,3.013,z],-.041,.189,.126,0,.012,n,upright)
  g.pipe(steel,[x,3.154,z],[x,h,z],.024,n,.011)
  for(let j=0;j<4;j++){
    const d=.339-j*.054
    g.pipe(m.trim,[x-d,h-.649+j*.137,z],[x+d,h-.649+j*.137,z],.012,8)
  }
}

// A rail-side workshop fabricated by the freight yard. The open corner
// reaches over the service lane, letting a trolley sling broken radios
// between the test bench and the loading apron.
function alpine(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,n,fine,tube}=b
  const cap=f-.164
  for(const s of sides){
    const x=s*u
    g.box(iron,[x,1.436,r+.09],[.216,2.698,.196],.021)
    g.box(blueing,[x,.178,-.086],[.259,.175,3.401],.023)
    g.box(iron,[x,.912,-.339],[.153,1.367,2.601],.026)
    g.box(oxide,[x+s*.077,.899,-.334],[.044,1.251,2.533],.018)
    for(let j=0;j<6;j++){
      const z=r+.497+j*.405
      g.box(ash,[x+s*.103,.897,z],[.031,1.241,.059],.008)
    }
    // Deep tapered outriggers carry the projecting canopy without
    // occupying either corner of the frontage.
    g.beam(gantry,[x,.177,.184],[x,2.903,cap-.136],.213,.13,.018)
    g.beam(oxide,[x,.264,.168],[x,2.871,r+.181],.127,.163,.011)
    g.box(blueing,[x,.353,.186],[.309,.435,.536],.024)
    for(const y of [.281,.441])bolt(b,[x+s*.1545,y,.224],.061,[s,0,0])
    g.beam(nickel,[x,1.419,.931],[x,2.859,-.548],.086,.071)
    g.box(oxide,[x,2.776,-.012],[.253,.262,3.541],.027)
    for(let i=0;i<4;i++)g.box(m.glass,[x,2.132,r+.428+i*.486],[.049,1.132,.466],.017)
    for(let j=0;j<5;j++)g.box(steel,[x,2.111,r+.186+j*.486],[.09,1.207,.029],.007)
    tube(iron,[[x,1.214,r+.231],[x+s*.149,1.214,r+.231],[x+s*.149,1.214,.144],[x+s*.149,.404,.144]],.036,.092)
    tube(brass,[[x,1.105,r+.382],[x+s*.144,1.105,r+.382],[x+s*.144,1.105,-.175],[x+s*.144,.438,-.175],[x,.438,-.175]],.021,.066)
  }
  // Recessed roof carries a crimped leading edge and a rack of spare
  // mast sections. Cable stays carry the front gantry above a clear bay.
  g.box(galvanised,[0,2.912,-.323],[5.376,.177,2.924],.035)
  const path:Point[]=[[2.903,.976],[2.917,1.289],[3.207,f+.017]]
  web(b,oxide,0,5.463,.096,path)
  for(let j=0;j<9;j++){
    const x=(j-4)*.652
    web(b,nickel,x,.049,.073,path.map(([y,z])=>[y+.042,z-.017]))
    if(fine)for(let k=0;k<4;k++)bolt(b,[x,3.0005,-1.454+.601*k],.028,Y)
  }
  for(const s of sides){
    const x=s*2.376
    g.beam(oxide,[x,2.994,r+.249],[x,3.964,.366],.146,.133,.018)
    g.pipe(iron,[x,3.951,.357],[x,3.191,f-.132],.029,n)
    g.pipe(iron,[x,3.933,.321],[x,2.992,.655],.054,n)
    g.pipe(gantry,[x-.136,3.916,.347],[x+.136,3.916,.347],.103,n)
    g.box(gantry,[x,2.781,cap-.058],[.323,.401,.258],.029)
    boltSet(b,[x,2.782,cap+.071],.202,.292,.038)
    if(fine)g.box(m.glow,[x,2.654,cap+.065],[.176,.032,.029],.009)
  }
  g.box(blueing,[0,2.763,cap],[5.219,.178,.097],.012)
  for(const s of sides)g.box(gantry,[0,2.768+s*.108,cap-.013],[5.286,.063,.221],.009)
  for(let j=0;j<3;j++){
    const x=-1.246+j*.299
    g.pipe(steel,[x,2.734,cap-.126],[x,2.734,cap+.149],.073,n)
    g.pipe(ash,[x,2.734,cap+.136],[x,2.734,cap+.175],.048,n)
    bolt(b,[x,2.734,cap+.175],.036)
  }
  const x=-.943
  g.box(oxide,[x,2.562,cap],[.859,.254,.257],.028)
  g.box(blueing,[x,2.419,cap],[.767,.082,.197],.013)
  for(const s of sides){
    g.pipe(flex,[x+s*.139,2.421,cap],[x+s*.054,2.164,cap],.009,7)
    g.pipe(gantry,[x,2.154,cap+s*.013],[x,2.154,cap+s*.051],.081,n)
  }
  g.pipe(ash,[x,2.154,cap-.021],[x,2.154,cap+.021],.071,n)
  tube(steel,[[x,2.148,cap],[x,1.976,cap],[x+.097,1.976,cap],[x+.097,2.049,cap]],.018,.044)
  label(b,[x,2.562,cap+.1285],.62,.127,'250 KG',caution,coal)
  if(fine)scuffs(b,[x-.397,2.472,cap+.1285],X,Z,.781,.013,81,nickel,12)
  // The five removable sign cassettes leave slivers of sky between.
  for(let j=0;j<5;j++){
    const q=.084+j*.429
    plate(b,[q,2.606,cap+.101],.421,.581,.169,aged(blueing,.911+.049*j),.035)
    plate(b,[q,2.618,cap+.181],.383,.492,.043,aged(oxide,.973+.037*j),.024)
    letters(b,'RELAY'[j],[q,2.621,cap+.208],.245,j===1?metal.optic(0xeab37e):m.glow)
    runoff(b,[q,2.818,cap+.2025],Z,.289,.384,tar,67+j*4.39,11)
    if(fine)for(const s of sides)bolt(b,[q+s*.131,2.373,cap+.194],.016)
  }
  // The workshop's original west shutter is locked over the side
  // lights. The lighter counterweight is a length of old coupling iron.
  mesh(b,[-2.636,2.117,-.513],west,1.973,.996,.112)
  patch(b,[-2.64,2.111,-.781],west,.574,.398,pewter)
  for(const s of sides){
    const x=s*u
    for(let j=0;j<4;j++){
      const q=r+.428+j*.486
      runoff(b,[x+s*.0245,2.61,q],[s,0,0],.368,.679,tar,61+j*3.63,11)
    }
    g.box(iron,[x,.362,1.464],[.188,.261,.221],.021)
    g.pipe(mill,[x,.216,1.428],[x,1.819,.889],.046,n)
  }
  cutout(b,[2.354,1.024,1.098],.454,.692,'DC09',aged(oxide,.776))
  downpipe(b,2.513,1.177,.261,2.728,.061)
  tube(blueing,[[2.521,.327,1.426],[2.521,.327,1.157],[2.521,.227,1.157]],.041,.068)
  harness(b,[2.278,1.245,1.177],[2.547,2.62,1.566],.213,power,3)
  harness(b,[-2.48,2.76,1.551],[-1.243,2.606,1.668],.206,flex,3)
  patch(b,[2.68,.779,-.462],X,.838,.793,aged(oxide,.636))
  mesh(b,[2.682,.803,.078],X,1.112,.924,.106)
  if(fine){
    label(b,[2.376,2.832,cap+.071],.151,.089,'R',tar,linen)
    scuffs(b,[-2.267,2.888,cap+.0975],X,Z,4.109,.018,17,pewter,37)
  }
  g.box(iron,[-.784,2.979,-.649],[.726,.147,.668],.021)
  dish(b,joint,.537)
  whip(b,.691,-.866,4.126)
  strand(b,flex,cubic([.691,3.138,-.866],[.826,2.996,-.658],[-.632,3.006,-.316],[-.782,3.129,-.651],13),.016,8)
}

// Thermal module. No moving dish above the snow line, only a sealed
// radome and two cast mounting cradles for lifting the whole shop.
function polar(b:Bench,{u,front:f,back:r,width}:Bay){
  const {g,m,n,fine,tube}=b
  const path=(low:number):Point[]=>[[-2.148,low],[-u,.711],[-u,2.281],[-2.038,2.992],[2.038,2.992],[u,2.281],[u,.711],[2.148,low]]
  arch(b,m.panel,path(.15),-.241,.216,3.018)
  for(const z of [r+.263,-.541,.478,1.201]){
    arch(b,iron,path(.16),z,.297,.16)
    arch(b,m.trim,path(.18),z+.061,.323,.092)
    if(fine)arch(b,m.seam,path(.185),z+.093,.342,.029)
  }
  for(const s of sides){
    const x=s*u
    g.box(m.inlay,[x-s*.116,.204,-.068],[.637,.269,3.684],.075)
    g.box(ash,[x-s*.141,.31,-.053],[.609,.143,3.579],.041)
    g.box(m.frame,[x-s*.171,.468,f-.362],[.415,.426,.493],.053)
    g.box(m.accent,[x-s*.171,.598,f-.253],[.341,.131,.364],.026)
    g.box(m.inlay,[x-s*.068,1.52,1.295],[.353,1.836,.314],.083)
    g.box(m.panel,[x-s*.06,1.551,1.431],[.293,1.684,.199],.067)
    for(let j=0;j<3;j++){
      const z=-1.008+j*.943
      g.box(m.frame,[x+s*.088,1.532,z],[.162,.974,.827],.053)
      g.box(m.glass,[x+s*.153,1.587,z],[.083,.694,.673],.028)
      g.box(m.trim,[x+s*.166,1.183,z],[.091,.089,.712],.022)
      if(fine)for(let i=0;i<6;i++)g.box(m.inlay,[x+s*.193,1.331+i*.103,z],[.03,.042,.64],.008)
    }
    tube(m.trim,[[x,.985,r+.392],[x+s*.188,.985,r+.392],[x+s*.188,.985,1.001],[x,.985,1.001]],.041,.088)
    g.box(blueing,[x-s*.059,1.456,1.534],[.237,1.071,.072],.034)
    g.box(m.glow,[x-s*.058,1.493,1.569],[.067,.706,.048],.014)
    for(const q of [-1.429,.566]){
      const v=s*1.738
      g.box(m.inlay,[v,3.107,q],[.487,.181,.351],.041)
      tube(iron,[[v-.133,3.123,q],[v-.133,3.373,q],[v+.133,3.373,q],[v+.133,3.123,q]],.046,.089)
    }
    // The upper hatch floats on gas springs. A shaped coax cover
    // protects the cables on the lower fixed member.
    g.pipe(iron,[x-s*.088,1.967,1.422],[x-s*.224,2.682,1.653],.044,n)
    g.pipe(tin,[x-s*.194,2.499,1.596],[x-s*.289,3.162,1.811],.026,n)
    hanger(b,[x-s*.121,2.201,1.415],[x-s*.527,2.809,1.415],m.inlay)
  }
  shutter(b,width-.692,1.194,.236,m.trim)
  web(b,m.inlay,0,4.728,.243,[[2.711,1.258],[3.107,1.849]])
  web(b,m.panel,0,4.869,.187,[[2.794,1.163],[3.183,1.795]])
  g.box(m.frame,[0,3.139,f],[4.787,.267,.203],.049)
  for(const s of sides){
    const x=s*1.942
    g.box(m.accent,[x,3.181,f+.101],[.631,.123,.044],.017)
    if(fine)boltSet(b,[x,3.182,f+.123],.537,.066,.021)
  }
  plate(b,[0,3.133,f+.015],2.323,.397,.172,blueing,.086)
  letters(b,'RELAY',[-.101,3.127,f+.107],.191,m.glow)
  label(b,[.832,3.111,f+.101],.303,.137,'A9',haze,linen)
  // Ice trapped under the hatch destroyed the original coil. Its
  // replacements run outside the return, where they can be isolated.
  for(const s of sides){
    const x=s*u
    patch(b,[x+s*.107,2.146,.887],[s,0,0],.559,.35,aged(m.panel,.638))
    for(const z of [-1.008,-.065,.878]){
      runoff(b,[x+s*.169,1.987,z],[s,0,0],.744,.731,mill,62+Math.abs(z*33),15)
      scuffs(b,[x+s*.2115,1.192,z-.286],Z,[s,0,0],.547,.026,31,iron,9)
    }
    g.pipe(mill,[x-s*.272,.295,1.581],[x-s*.272,.295,1.794],.119,n)
    g.pipe(scale,[x-s*.272,.295,1.748],[x-s*.272,.295,1.822],.09,n)
    tube(m.trim,[[x-s*.272,.324,1.784],[x-s*.272,.323,1.901],[x-s*.272,.904,1.901],[x-s*.272,.904,1.432]],.034,.078)
  }
  cutout(b,[2.34,1.243,1.498],.514,.582,'HF12',iron)
  harness(b,[2.32,1.431,1.597],[2.384,2.238,1.489],.141,power,2)
  harness(b,[-2.291,2.629,1.375],[-.486,2.721,1.318],.335,flex,2)
  runoff(b,[-.27,3.281,f+.101],Z,1.431,.282,mill,47,16)
  mesh(b,[-2.756,1.49,-.984],west,.877,1.048,.107)
  g.band(iron,joint,-.159,.181,.695,0,.026,n*2,upright)
  g.band(m.inlay,joint,.132,.244,.659,0,.016,n*2,upright)
  g.turn(chalk,joint,[[.217,.636],[.397,.63],[.663,.569],[.914,.412],[1.035,.204],[1.062,0]],n,upright)
  g.band(m.accent,joint,.323,.379,.638,.602,.003,n,upright)
  for(const s of sides){
    const v=.867+s*.244
    g.box(nickel,[v,3.19,-.494],[.392,.234,.702],.057)
    for(let j=0;j<5;j++)g.box(m.inlay,[v,3.298,-.726+j*.117],[.307,.107,.047],.013)
  }
}

// A scavenged panel array pivots against the morning sun. Fold-away
// louvres at each end shade the instruments without stalling the breeze.
function dry(b:Bench,{u,front:f,back:r}:Bay){
  const {g,m,n,fine,tube}=b
  const z=.383
  for(const s of sides){
    const x=s*u
    g.box(iron,[x,.291,-.097],[.263,.402,3.467],.037)
    g.box(aged(claret,1.24),[x,.796,-.213],[.184,.723,3.102],.028)
    for(const t of sides){
      const q=t*1.549
      g.pipe(ash,[x,.092,q],[x,2.886,q],.087,n)
      for(const y of [.296,1.192,2.392,2.739])g.band(brass,[x,y,q],-.057,.057,.121,0,.012,n,upright)
    }
    g.box(m.inlay,[x,2.803,.029],[.203,.174,3.506],.034)
    for(let j=0;j<7;j++){
      const v=r+.493+j*.402
      g.beam(j===0?iron:dust,[x,1.099,v],[x,2.783,v+.232],.233,.059,.013)
      if(fine)g.pipe(iron,[x+s*.035,1.205,v+.028],[x+s*.035,2.704,v+.221],.012,7)
    }
    g.box(ash,[x,1.191,-.072],[.236,.09,3.047],.019)
    tube(iron,[[x,1.658,1.529],[x,1.658,f],[x,2.941,f],[x,2.941,1.053]],.041,.092)
  }
  // Counterweight rail and inclined solar wing with removable glass tiles.
  g.box(ash,[0,2.908,-.161],[5.394,.142,3.237],.037)
  g.box(iron,[0,3.001,-.699],[4.711,.141,.457],.02)
  dish(b,joint,.537)
  whip(b,-2.043,-1.247,4.176)
  for(const d of [-1.066,1.279]){
    hanger(b,[1.965,2.978,d],[1.114,3.486,d],dust)
    hanger(b,[.277,2.946,d],[1.086,3.481,d+.048],m.trim)
    g.pipe(nickel,[1.108,3.481,d-.112],[1.108,3.481,d+.168],.114,n)
  }
  g.pipe(iron,[1.106,3.484,-1.294],[1.106,3.484,1.532],.067,n)
  const axis:V=[.937,.349,0], normal:V=[-.349,.937,0]
  const origin:V=[1.142,3.551,.038]
  const p=(a:number,d:number,h:number):V=>add(origin,add(mul(axis,a),add(mul(normal,h),mul(Z,d))))
  g.box(iron,origin,[3.122,.127,3.283],.023,[axis,normal,Z])
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    const a=(i-1)*1.022,d=(j-1.5)*.803
    g.box(nickel,p(a,d,.081),[1.011,.074,.797],.021,[axis,normal,Z])
    g.box(laminate,p(a,d,.119),[.974,.032,.754],.009,[axis,normal,Z])
    if(fine)for(let k=-2;k<=2;k++)g.box(aged(steel,.731),p(a+k*.171,d,.136),[.006,.005,.745],0,[axis,normal,Z])
  }
  g.box(aged(dust,.797),[0,2.745,1.647],[5.267,.162,.273],.026)
  for(let j=0;j<12;j++){
    const x=-2.384+j*.431
    if(x<-.213||x>.749)g.box(j%2===0?dust:claret,[x,2.553+.031*Math.cos(j),1.696],[.423,.317,.077],.019)
  }
  // Replacement luminous letters in the original oxide sign tray.
  g.box(oxide,[-1.471,2.728,1.806],[2.106,.716,.126],.019)
  g.box(claret,[-1.476,2.726,1.867],[2.014,.633,.049],.017)
  letters(b,'RELAY',[-1.581,2.766,1.898],.258,metal.optic(0xffd291))
  label(b,[-1.412,2.493,1.891],.791,.091,'KHZ 118',ash,buff)
  if(fine){
    scuffs(b,[-2.337,2.452,1.8915],X,Z,1.821,.013,16,dust,14)
    boltSet(b,[-1.476,2.726,1.8915],1.858,.521,.043)
  }
  const a:V=[1.022,2.767,1.653],c:V=[2.473,2.797,1.632]
  strand(b,flex,cubic(a,[1.351,2.032,1.693],[1.963,2.327,1.699],c,17),.021,8)
  for(const s of sides){
    const x=s*u
    g.box(iron,[x,.884,1.512],[.329,.578,.406],.031)
    vent(b,[x,.907,1.708],.271,.396,m.trim,7)
  }
  // Retired cells below the array retain the original split feed.
  // Corrugated jumper leads loop to the next live inverter bay.
  g.box(mill,[1.963,.281,1.317],[.971,.334,.628],.049)
  for(let j=0;j<3;j++){
    const x=1.653+j*.309
    g.band(aged(haze,.69+.092*j),[x,0,1.452],.416,.813,.143,0,.021,n,upright)
    g.pipe(mill,[x,.767,1.452],[x,.863,1.452],.117,n)
    g.pipe(nickel,[x,.836,1.452],[x,.944,1.452],.063,n)
    if(j)harness(b,[x-.31,.908,1.458],[x,.921,1.458],.063,power,2,.011)
  }
  mesh(b,[1.961,.697,1.618],Z,.964,.627,.093)
  harness(b,[2.242,.921,1.453],[2.45,2.732,1.543],.239,flex,2,.019)
  for(const s of sides){
    const x=s*(u+.091)
    runoff(b,[x+s*.001,1.078,-.141],[s,0,0],2.169,.547,tar,39,41)
  }
  patch(b,[-u-.092,.779,-.128],west,.873,.532,haze)
  cutout(b,[-2.496,1.536,1.508],.577,.649,'48V',aged(oxide,.717))
  harness(b,[-2.523,1.793,1.568],[-2.461,2.692,1.621],.109,flex,3)
  runoff(b,[-1.491,2.986,1.8915],Z,1.81,.493,tar,61,23)
  runoff(b,[2.581,1.106,1.715],Z,.146,.289,tar,21,7)
  plank(b,aged(iron,.855),[-2.467,2.917],[-1.496,3.053],z,.097,1.821,.014)
}

export function fieldShop(b:Bench,p:Bay){
  workshopDeck(b,p)
  fieldShopSill(b)
  if(b.theme==='alpine'){
    alpine(b,p)
    componentLight(b)
  }else if(b.theme==='ice'){
    polar(b,p)
    soakLight(b)
  }else{
    dry(b,p)
    lineLight(b)
  }
}
