// Brass transit tokens are returned on a dished shelf. Each magazine
// accepts one diameter. A wheel, a heated ratchet or a hand-feed drum
// sits between the stock and the tray depending on the district.
import { type V, tau, X, Y, Z } from '../../vessel/geometry'
import { type Bench, sides, forward, upright, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { haze, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { cheek, push } from './machinery.ts'
import { cubic, strand } from './tailor.ts'
import { chipped, grip, hazard, ink, mint, paper, radiator, safety, wheel, wornRim, copper, clay } from './tollworks.ts'
import { letters } from './signs.ts'

export function token(b:Bench,c:V,r:number,value:number){
  const {g,n,fine}=b
  const stock=value%2===0?brass:nickel
  g.band(stock,c,0,.004,r,.0046,fine?.0005:0,n,upright)
  if(!fine)return
  g.band(aged(stock,.818),c,.0038,.0046,r*.886,r*.806,.0002,n,upright)
  g.box(mill,[c[0]+r*.529,c[1]+.004,c[2]],[r*.143,.0005,r*.47])
}

// Flared stamped scoop. The return tongue stops short of the coins and
// the raised hem catches loose change when the counter vibrates.
function tray(b:Bench){
  const {g,m,fine}=b
  g.box(coal,[0,.009,-.051],[.388,.018,.352],.005)
  g.loft(aged(m.frame,.832),[
    [.012,.182,.203,.027,-.051],[.036,.182,.203,.026,-.051],[.056,.17,.188,.024,-.052],[.092,.165,.188,.024,-.047],
  ],undefined,upright)
  web(b,pewter,-.038,.26,.016,[[.127,.096],[.071,.104],[.056,.18],[.056,.247],[.082,.261]])
  for(const s of sides){
    const x=-.038+s*.128
    cheek(b,aged(iron,.743),x,.014,[[.076,.098],[.047,.202],[.051,.253],[.084,.257],[.122,.096]])
    g.pipe(nickel,[x,.116,.108],[x,.082,.256],.006,7)
    bolt(b,[x+.007*s,.094,.143],.011,[s,0,0])
  }
  token(b,[-.031,.0638,.211],.022,2)
  token(b,[.043,.0637,.216],.026,1)
  g.pipe(brass,[-.18,.082,.262],[.104,.082,.262],.008,9)
  if(fine){
    token(b,[-.089,.0638,.209],.026,3)
    token(b,[-.034,.06815,.213],.022,2)
    token(b,[-.134,.0638,.222],.018,4)
    for(let i=0;i<5;i++)scuffs(b,[-.148,.064,.189+i*.013],X,Y,.222,.004,17+i,brass,6)
  }
}

function stack(b:Bench){
  const {g,m,fine,n,tube}=b
  // A removable magazine and sprung follower for each denomination.
  // The empty length of each sight slot varies with actual stock in it.
  g.box(aged(m.panel,.819),[0,.164,-.026],[.416,.174,.323],.024)
  g.box(mill,[0,.239,-.047],[.433,.054,.313],.012)
  g.box(aged(m.panel,.674),[0,.399,-.14],[.313,.365,.086],.012)
  for(let i=-1;i<=1;i++){
    const x=.121*i
    const axis:V=[x,0,-.019]
    g.band(aged(brass,.747),axis,.251,.572,.049,0,.004,n,upright)
    for(const v of [.267,.518]){
      g.band(aged(iron,.855),axis,v,v+.038,.058,.045,.003,n,upright)
      g.box(m.trim,[x,v+.019,.031],[.081,.036,.026],.005)
      if(fine)g.band(aged(nickel,.822),axis,v+.007,v+.012,.059,.054,0,n,upright)
    }
    g.box(blueing,[x,.413,.026],[.049,.239,.021],.007)
    g.box(ink,[x,.415,.036],[.033,.194,.009])
    const q=13-6*i
    for(let j=0;j<q;j++)g.box(i===0?pewter:aged(brass,.952+.037*(j%3)),[x,.324+j*.009,.04],[.028,.006,.008])
    g.box(i===1?clay:m.signal,[x,.326+q*.009,.043],[.038,.008,.007])
    letters(b,['1','2','5'][i+1],[x,.286,.045],.026,tar)
    g.band(m.frame,axis,.571,.607,.054,0,.004,n,upright)
    g.band(m.trim,axis,.604,.621,.045,0,.003,n,upright)
    g.box(ash,[x,.62,-.019],[.063,.009,.011],.002)
    if(fine)for(let j=0;j<8;j++)
      g.box(paper,[x-.02,.335+j*.023,.0365],[j%2?.005:.009,.002,.0018])
  }
  g.box(aged(m.frame,.878),[0,.562,-.047],[.403,.051,.215],.012)
  g.box(aged(m.trim,.91),[0,.566,.058],[.335,.054,.021],.005)
  label(b,[0,.567,.0685],.226,.041,'CHANGE',tar,paper)
  if(!fine)letters(b,'CHANGE',[0,.567,.0719],.025,paper)
  boltSet(b,[0,.566,.0685],.303,.027,.011)
  // The crank holds a stack against the feed stop until the latch clears.
  g.pipe(ash,[-.239,.193,-.063],[-.187,.193,-.063],.052,n)
  wheel(b,[-.249,.193,-.063],.129,aged(clay,.882),5,.22)
  grip(b,[-.26,.307,-.036],[-.33,.307,-.036],.016)
  g.pipe(iron,[-.271,.307,-.036],[-.233,.307,-.036],.009,9)
  tube(copper,[[.16,.558,-.068],[.242,.558,-.068],[.242,.202,-.068],[.19,.202,-.068]],.011,.03)
  for(const y of [.281,.498]){
    g.box(ash,[.194,y,-.071],[.104,.027,.042],.006)
    bolt(b,[.246,y,-.071],.014,X)
  }
  plate(b,[0,.164,.133],.378,.152,.049,aged(m.frame,.94),.018)
  g.box(ink,[-.047,.15,.157],[.198,.067,.017],.006)
  g.box(iron,[-.047,.169,.167],[.183,.015,.014],.003)
  g.box(blackBar,[-.045,.131,.165],[.172,.014,.011])
  for(let j=0;j<3;j++){
    const x=(j-1)*.061-.046
    g.box(j===2?clay:mint,[x,.202,.157],[.037,.008,.007])
    g.box(brass,[x,.141,.161],[.042,.004,.023])
  }
  push(b,[.112,.169,.1575],.04,aged(brass,.887))
  if(fine){
    chipped(b,[-.17,.101,.1575],[.324,0,0],Z,.016,701)
    chipped(b,[-.144,.5447,.0685],[.293,0,0],Z,.009,113)
    boltSet(b,[0,.164,.1575],.337,.111,.012)
    runoff(b,[-.074,.116,.1575],Z,.139,.022,tar,42,12)
    radiator(b,[0,.404,-.183],[0,0,-1],.257,.243,7,aged(m.panel,.908))
    patch(b,[0,.157,-.1875],[0,0,-1],.297,.124,aged(m.frame,.74))
    scuffs(b,[-.177,.229,.1575],X,Z,.344,.006,24)
  }
}
const blackBar=aged(coal,.492)

function magazine(b:Bench){
  const {g,m,n,fine,tube}=b
  // Twin insulated drums feed heated gates. One of the insulated
  // sleeves is drawn forward, revealing the copper winding on the cuff.
  g.box(aged(m.inlay,.788),[0,.18,-.031],[.411,.236,.374],.029)
  g.loft(aged(m.panel,.942),[
    [.236,.135,.182,.027,-.027],[.319,.194,.23,.047,-.027],[.37,.19,.224,.04,-.025],
  ],undefined,upright)
  plate(b,[0,.177,.14],.399,.156,.064,m.frame,.022)
  g.box(m.glass,[-.059,.186,.172],[.184,.093,.017],.007)
  letters(b,'03',[-.073,.189,.1816],.061,m.signal)
  for(let i=0;i<5;i++)g.box(i===4?iron:m.glow,[.004,.161+.012*i,.181],[.016,.006,.002])
  push(b,[.11,.186,.172],.039)
  g.box(coal,[-.066,.123,.17],[.189,.02,.017])
  g.box(pewter,[-.066,.131,.179],[.164,.007,.012])
  g.box(aged(m.frame,.887),[0,.412,-.164],[.434,.219,.112],.033)
  for(const s of sides){
    const x=.123*s, c:V=[x,.424,0],d=s<0?.039:0
    g.band(iron,c,-.217,.111,.094,0,.009,n*2,forward)
    g.band(aged(m.panel,s<0?.816:.949),c,-.145,.044,.111,0,.01,n*2,forward)
    for(const z of [-.126,.015]){
      g.band(m.frame,c,z,z+.019,.117,.105,.003,n*2,forward)
      g.box(iron,[x,.535,z+.0095],[.068,.027,.032],.005)
      bolt(b,[x,.5485,z+.01],.016,Y)
    }
    g.box(m.frame,[x,.519,-.169],[.137,.042,.069],.011)
    g.box(ink,[x,.541,-.169],[.105,.009,.029],.003)
    g.box(pewter,[x,.544,-.183],[.117,.012,.01])
    const u=.045+d
    g.band(aged(m.inlay,.861),c,u,.168+d,.098,0,.012,n*2,forward)
    g.band(mill,c,.165+d,.197+d,.082,0,.006,n*2,forward)
    g.band(pewter,c,.188+d,.209+d,.069,.053,.004,n,forward)
    g.box(ink,[x,.424,.201+d],[.119,.027,.027],.004)
    for(const t of sides){
      g.box(nickel,[x,.424+t*.016,.212+d],[.111,.009,.014],.003)
      g.box(t>0?m.signal:aged(m.inlay,.774),[x,.424+t*.041,.197+d],[.041,.009,.005])
    }
    if(s<0)for(let j=0;j<4;j++)
      g.band(j===1?safety:copper,c,.047+j*.009,.053+j*.009,.097,.092,.001,n,forward)
    g.box(steel,[.198*s,.26,-.038],[.092,.148,.255],.023)
    radiator(b,[.244*s,.26,-.038],[s,0,0],.197,.115,4,aged(m.panel,.859))
    tube(m.inlay,[[x,.467,-.186],[x,.467,-.253],[.277*s,.467,-.253],[.277*s,.176,-.208],[.171*s,.176,-.121]],.014,.033)
    const u0=.197*s
    tube(m.trim,[[u0,.439,.106],[.287*s,.439,.106],[.287*s,.183,.09],[.175*s,.183,.09]],.012,.038)
    if(fine){
      g.box(iron,[.277*s,.297,.09],[.057,.029,.041],.006)
      bolt(b,[s*.3055,.297,.09],.015,[s,0,0])
      for(const z of [.111,.141])
        g.band(m.trim,c,z+d,z+.008+d,.101,.095,.001,n*2,forward)
    }
  }
  hazard(b,[.004,.318,.167],.189,.025,6)
  if(fine){
    boltSet(b,[0,.177,.172],.348,.108,.014)
    scuffs(b,[-.17,.244,.172],X,Z,.305,.006,31)
    chipped(b,[-.18,.11,.172],[.35,0,0],Z,.022,123)
    radiator(b,[0,.409,-.22],[0,0,-1],.151,.17,6,pewter)
    patch(b,[0,.178,-.218],[0,0,-1],.287,.124,haze)
    runoff(b,[.008,.248,.156],Z,.307,.028,aged(m.inlay,.522),9,11)
  }
}
const steel=aged(blueing,1.197)

function drum(b:Bench){
  const {g,m,n,fine}=b
  const c:V=[0,.294,-.054]
  g.box(aged(m.inlay,.791),[0,.133,-.075],[.374,.114,.258],.018)
  g.band(mill,c,-.167,.171,.151,0,.009,n*2)
  for(const s of sides){
    const x=.172*s
    cheek(b,aged(m.panel,.728),x,.045,[[.071,-.193],[.062,.064],[.301,.064],[.403,-.014],[.379,-.122]])
    g.pipe(aged(m.trim,.846),[s*.161,.294,-.054],[s*.211,.294,-.054],.081,n)
    g.pipe(iron,[s*.199,.294,-.054],[s*.237,.294,-.054],.035,n)
    bolt(b,[s*.237,.294,-.054],.021,[s,0,0])
    g.beam(aged(m.panel,.953),[x,.359,-.073],[x*.937,.564,-.131],.029,.022,.005)
    g.box(aged(oxide,.909),[s*.191,.107,-.079],[.041,.066,.208],.011)
    if(fine)for(const z of [-.148,-.019])bolt(b,[s*.2115,.107,z],.018,[s,0,0])
  }
  g.beam(pewter,[.222,.294,-.054],[.222,.147,.045],.028,.014)
  g.pipe(blueing,[.209,.147,.045],[.363,.147,.045],.013,9)
  grip(b,[.246,.147,.045],[.358,.147,.045],.022,aged(scale,.843))
  // Ratchet and spring-loaded pawl sit on the opposite end to the crank.
  wheel(b,[-.229,.294,-.054],.127,aged(brass,.87),7)
  for(let j=0;j<18;j++){
    const a=j*tau/18
    const p=(r:number,t:number):V=>[-.229,.294+r*Math.cos(a+t),-.054+r*Math.sin(a+t)]
    g.beam(aged(brass,.705+.05*(j%4)),p(.118,0),p(.143,.026),.021,.025)
  }
  g.pipe(mill,[-.192,.178,.076],[-.269,.178,.076],.028,10)
  g.beam(aged(clay,.786),[-.251,.18,.075],[-.249,.252,.073],.015,.033)
  bolt(b,[-.269,.178,.076],.027,[-1,0,0])
  strand(b,pewter,cubic([-.245,.211,.075],[-.243,.136,.19],[-.173,.111,.143],[-.157,.09,.084],fine?13:6),.004,6)
  g.box(iron,[0,.433,-.048],[.314,.053,.091],.01)
  const hopper:V=[0,0,-.048]
  g.turn(aged(m.trim,.814),hopper,[
    [.407,.061],[.479,.061],[.549,.179],[.577,.186],[.577,.178],[.553,.171],[.473,.053],[.421,.053],
  ],n*2,upright)
  g.band(iron,hopper,.571,.589,.194,.174,.003,n*2,upright)
  g.band(aged(m.panel,.862),hopper,.56,.572,.19,.175,.002,n*2,upright)
  // The grate screens out oversize stock. A few pieces have jammed
  // against the throat, still visible through the parallel fingers.
  for(let i=-3;i<=3;i++){
    const x=.049*i,d=Math.sqrt(.18**2-x*x)
    g.pipe(aged(pewter,.894),[x,.573,-.048-d],[x,.573,-.048+d],.005,6)
  }
  if(fine){
    for(let i=0;i<3;i++)token(b,[-.019+i*.02,.459+.0041*i,-.054+i*.008],.024,2+i)
    wornRim(b,hopper,.194,.575,.01,nickel,29)
  }
  plate(b,[0,.297,.092],.267,.144,.051,oxide,.031)
  label(b,[.008,.318,.1175],.194,.061,'TOKEN',paper,tar,true)
  if(!fine)letters(b,'TOKEN',[.008,.318,.1209],.029,tar)
  g.box(tar,[-.025,.253,.118],[.174,.035,.039],.007)
  for(let i=0;i<4;i++)g.box(i===2?m.signal:brass,[-.084+i*.041,.254,.137],[.026,.017,.007])
  for(let j=-3;j<=3;j++)g.band(aged(m.trim,.714),c,j*.042-.008,j*.042+.011,.154,.147,fine?.002:0,n*2)
  if(fine){
    boltSet(b,[0,.297,.1175],.211,.101,.011)
    scuffs(b,[-.103,.274,.1175],X,Z,.181,.007,23,nickel)
    chipped(b,[-.11,.235,.1175],[.22,0,0],Z,.012,478)
    chipped(b,[-.193,.111,.064],[.04,0,0],Z,.031,404)
    patch(b,[0,.131,-.204],[0,0,-1],.274,.089,oxide)
    g.box(mill,[0,.304,-.202],[.289,.119,.049],.014)
    radiator(b,[0,.308,-.2265],[0,0,-1],.262,.094,4,aged(m.trim,.893))
  }
}

export function tokens(b:Bench){
  tray(b)
  if(b.theme==='alpine')stack(b)
  else if(b.theme==='ice')magazine(b)
  else drum(b)
}
