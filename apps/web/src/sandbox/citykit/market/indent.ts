// Counter validator. The folded ticket is held against the same stop in
// each version. The die head, drive and operator interface are local.
import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, upright, coal, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, nickel, plate, scuffs } from './fabrication.ts'
import { harness, linen, mill, oxide, pewter, runoff, scale, tar } from './salvage.ts'
import { cheek, push } from './machinery.ts'
import { letters } from './signs.ts'
import { chipped, clay, copper, grip, hazard, ink, mint, paper, radiator, safety, wheel, wornRim } from './tollworks.ts'
import { strand } from './tailor.ts'

function slipway(b:Bench){
  const {g,m,fine}=b
  g.box(blueing,[0,.024,-.043],[.391,.048,.432],.016)
  g.box(aged(m.frame,.832),[0,.061,-.044],[.368,.065,.412],.013)
  g.box(iron,[0,.097,.124],[.302,.027,.242],.008)
  for(const s of sides){
    g.box(pewter,[s*.088,.114,.121],[.031,.016,.227],.004)
    for(const u of sides)bolt(b,[s*.088,.122,.119+u*.081],.012,Y)
    g.pipe(aged(brass,.741),[s*.166,.069,.125],[s*.166,.099,.125],.016,10)
    bolt(b,[s*.166,.099,.125],.016,Y)
  }
  web(b,paper,0,.142,.0028,[[.111,.012],[.111,.242],[.073,.281],[.021,.281]])
  g.box(aged(m.inlay,.741),[0,.05,.282],[.128,.039,.002])
  letters(b,b.theme==='alpine'?'G 7':b.theme==='ice'?'N 1':'C12',[0,.05,.284],.025,paper)
  for(const s of sides){
    g.box(mill,[.128*s,.111,.15],[.029,.009,.153],.002)
    g.box(aged(m.trim,.891),[.129*s,.116,.209],[.022,.004,.028])
    if(fine)for(let j=0;j<6;j++)g.box(j===5?m.glow:brass,[.128*s,.1155,.087+j*.018],[.014,.002,.003])
  }
  if(!fine)return
  for(let i=0;i<7;i++){
    const z=i*.013+.078
    g.box(ash,[-.011,.1123,z],[i%3?.084:.111,.0019,.0035])
    g.pipe(tar,[.054,.111,z],[.054,.114,z],.0037,7)
  }
  g.box(m.inlay,[0,.1127,.198],[.134,.0018,.038])
  for(let i=-6;i<=6;i++)g.box(linen,[i*.008,.114,.199],[i%3?.002:.004,.0013,.024])
  scuffs(b,[-.123,.11,.218],X,Y,.04,.011,41)
}

function handPress(b:Bench){
  const {g,m,n,fine,tube}=b
  // Cast spine and upper jaw return over the platen. The crank end
  // rests against a stop pin on the right hand side of the casting.
  const cheekLine:[number,number][]=[[.063,-.037],[.099,-.224],[.24,-.211],[.387,-.129],[.388,-.021],[.25,.011]]
  cheek(b,aged(m.panel,.779),0,.219,cheekLine)
  cheek(b,aged(m.panel,.824),0,.207,[[.23,-.174],[.368,-.13],[.369,.15],[.307,.185],[.243,.144]])
  for(const s of sides){
    web(b,m.frame,s*.102,.036,.036,[[.072,-.198],[.257,-.176],[.357,-.122],[.356,.109]])
    g.pipe(iron,[s*.094,.291,-.083],[s*.153,.291,-.083],.057,n)
    bolt(b,[s*.153,.291,-.083],.028,[s,0,0])
    g.box(m.trim,[s*.104,.177,-.094],[.03,.088,.152],.009)
  }
  const c:V=[0,0,.082]
  g.band(aged(brass,.804),c,.209,.407,.068,0,.005,n,upright)
  g.band(nickel,c,.144,.48,.038,0,.002,n,upright)
  g.band(mill,c,.123,.16,.067,0,.009,n,upright)
  g.band(aged(m.trim,.715),c,.145,.173,.058,.042,.003,n,upright)
  g.pipe(iron,[.102,.291,-.083],[.233,.291,-.083],.026,n)
  g.beam(aged(m.frame,.739),[.164,.293,-.084],[.164,.487,.202],.043,.028,.004)
  g.pipe(blueing,[.137,.486,.201],[.308,.486,.201],.023,9)
  grip(b,[.181,.486,.201],[.301,.486,.201],.033,aged(m.inlay,.879))
  g.pipe(nickel,[-.21,.291,-.083],[-.136,.291,-.083],.032,n)
  wheel(b,[-.197,.291,-.083],.124,aged(clay,.831),6,.54)
  g.pipe(iron,[-.217,.291,-.083],[-.251,.291,-.083],.018,n)
  g.pipe(brass,[-.248,.291,-.083],[-.262,.291,-.083],.024,6)
  bolt(b,[-.262,.291,-.083],.019,[-1,0,0])
  bolt(b,[.233,.291,-.083],.03,X)
  plate(b,[0,.308,.175],.186,.093,.036,aged(m.trim,.91),.017)
  g.box(tar,[0,.306,.192],[.13,.064,.011],.004)
  letters(b,'GATE',[0,.306,.199],.031,linen)
  boltSet(b,[0,.308,.193],.152,.061,.012)
  // The eccentric is keyed to the crank spindle. Its pushrod terminates
  // on the crosshead above the return spring.
  g.pipe(mill,[-.114,.369,-.078],[.116,.369,-.078],.042,n)
  g.pipe(nickel,[-.104,.468,.082],[.104,.468,.082],.019,n)
  for(const s of sides){
    const x=s*.091
    g.pipe(aged(m.trim,.891),[x-.012,.369,-.078],[x+.012,.369,-.078],.048,n)
    g.beam(aged(brass,.854),[x,.392,-.057],[x,.468,.082],.027,.018,.004)
    g.pipe(iron,[x-.015,.468,.082],[x+.015,.468,.082],.023,n)
    bolt(b,[x+.015*s,.468,.082],.021,[s,0,0])
    g.box(blueing,[s*.104,.18,-.091],[.041,.058,.109],.006)
    bolt(b,[s*.1245,.18,-.092],.014,[s,0,0])
  }
  g.band(iron,c,.217,.236,.081,0,.003,n,upright)
  g.box(aged(m.frame,.741),[0,.14,.085],[.136,.033,.114],.008)
  g.box(aged(brass,.89),[0,.122,.09],[.107,.014,.088],.003)
  for(let j=-2;j<=2;j++)g.box(mill,[j*.019,.116,.094],[.011,.008,.069])
  g.pipe(iron,[0,.492,.082],[0,.53,.082],.022,n)
  g.pipe(aged(brass,.784),[-.063,.514,.082],[.064,.514,.082],.012,8)
  g.box(steelStop,[.134,.263,.008],[.084,.039,.047],.007)
  // Hand oiler, strainer collar and capillary feeds to the two bearings.
  const oiler:V=[0,0,-.237]
  g.box(aged(m.frame,.761),[0,.196,-.218],[.173,.124,.066],.009)
  g.band(aged(brass,.812),oiler,.206,.308,.051,0,.007,n,upright)
  g.band(aged(m.inlay,.718),oiler,.283,.363,.057,0,.009,n,upright)
  g.band(aged(m.trim,.877),oiler,.353,.375,.048,0,.004,n,upright)
  g.band(iron,oiler,.37,.397,.021,0,.003,7,upright)
  for(const s of sides){
    tube(copper,[[s*.037,.27,-.236],[s*.099,.27,-.236],[s*.124,.299,-.185],[s*.123,.292,-.094]],.009,.021)
    bolt(b,[s*.064,.201,-.251],.02,[0,0,-1])
  }
  if(fine){
    // The spring bears against two brass shoulders around the ram.
    const ring=Array.from({length:61},(_,j):V=>[.045*Math.sin(j*tau/15),.41+j*.0011,.082+.045*Math.cos(j*tau/15)])
    strand(b,iron,ring,.005,7)
    g.band(blueing,c,.471,.502,.051,0,.005,n,upright)
    runoff(b,[0,.224,-.251],[0,0,-1],.094,.099,aged(oxide,.68),527)
    g.band(brass,c,.493,.509,.044,0,.003,n,upright)
    chipped(b,[-.075,.273,.193],[.154,0,0],Z,.008,299)
    for(const s of sides){
      scuffs(b,[.119*s,.209,-.155],Z,[s,0,0],.125,.007,889+s)
      for(const t of sides)bolt(b,[.119*s,.204,-.096+.053*t],.012,[s,0,0])
    }
    scuffs(b,[-.059,.283,.1975],X,Z,.119,.006,74)
  }else g.band(blueing,c,.402,.502,.052,0,.006,n,upright)
}
const steelStop=aged(iron,1.29)

function feedDrive(b:Bench){
  const {g,m,fine,n,tube}=b
  g.loft(aged(m.frame,.849),[
    [.069,.111,.184,.037,-.128],[.171,.112,.201,.043,-.128],[.326,.083,.173,.024,-.161],
  ],undefined,upright)
  // Two inclined service arms carry the induction platen. Its bright
  // copper windings remain visible through the open heat shield above.
  for(const s of sides){
    const x=.183*s
    cheek(b,aged(m.panel,.916),x,.076,[
      [.076,-.213],[.089,-.042],[.195,.182],[.313,.152],[.409,-.128],[.313,-.239],
    ])
    cheek(b,aged(m.inlay,.946),s*.219,.029,[
      [.107,-.188],[.113,-.071],[.251,.103],[.333,-.098],[.293,-.186],
    ])
    g.box(m.frame,[x,.274,.15],[.079,.163,.093],.021)
    g.pipe(mill,[s*.195,.228,-.112],[s*.244,.228,-.112],.09,n*2)
    g.pipe(iron,[s*.239,.228,-.112],[s*.252,.228,-.112],.069,n)
    g.pipe(aged(m.inlay,.891),[s*.249,.228,-.112],[s*.266,.228,-.112],.059,n)
    bolt(b,[s*.266,.228,-.112],.024,[s,0,0])
    tube(m.frame,[[s*.186,.221,.062],[s*.283,.221,.062],[s*.283,.416,-.081],[s*.113,.416,-.081]],.014,.04)
    g.pipe(m.trim,[s*.211,.221,.062],[s*.237,.221,.062],.026,8)
    if(fine)for(let j=0;j<10;j++){
      const a=j*tau/10
      const pt=(r:number):V=>[s*.253,.228+r*Math.sin(a),-.112+r*Math.cos(a)]
      g.beam(j===2?m.glow:nickel,pt(.033),pt(.055),.009,.029)
    }
  }
  g.box(blueing,[0,.211,.074],[.334,.098,.173],.018)
  g.box(ink,[0,.171,.135],[.194,.041,.062],.006)
  g.pipe(nickel,[-.142,.135,.132],[.142,.135,.132],.014,n)
  for(const s of sides){
    g.box(ash,[s*.109,.154,.119],[.033,.073,.108],.009)
    g.pipe(coal,[s*.098,.134,.132],[s*.026,.134,.132],.023,n)
    g.box(m.glow,[s*.098,.164,.171],[.047,.009,.013])
  }
  plate(b,[0,.285,.176],.397,.164,.106,m.panel,.024)
  plate(b,[0,.285,.225],.369,.139,.041,aged(m.frame,.78),.016)
  g.box(m.glass,[-.041,.285,.246],[.209,.092,.014],.006)
  letters(b,'IN 1',[-.042,.29,.254],.052,m.signal)
  push(b,[.119,.289,.2455],.035,m.accent)
  for(let j=0;j<9;j++)g.box(j<6?mint:m.frame,[-.112+j*.018,.251,.253],[.012,.006,.002])
  // A stirrup hooks into the two hinge pivots. Air passes between the
  // ridges on the exchanger barrel and exits through the rear louvers.
  const c:V=[0,.393,-.089]
  g.band(iron,c,-.164,.164,.095,0,.009,n*2)
  for(const s of sides){
    g.pipe(aged(m.inlay,.879),[s*.127,.393,-.089],[s*.178,.393,-.089],.103,n*2)
    g.pipe(mill,[s*.172,.393,-.089],[s*.193,.393,-.089],.081,n)
    g.pipe(m.panel,[s*.187,.393,-.089],[s*.205,.393,-.089],.068,n)
    bolt(b,[s*.205,.393,-.089],.028,[s,0,0])
  }
  for(let j=-5;j<=5;j++){
    const x=.022*j
    g.band(j%3===0?safety:copper,c,x-.007,x+.004,.104,.088,fine?.002:0,n*2)
  }
  tube(aged(m.trim,.93),[[-.168,.422,-.07],[-.168,.531,-.07],[.168,.531,-.07],[.168,.422,-.07]],.013,.042)
  g.pipe(m.frame,[-.104,.531,-.07],[.104,.531,-.07],.02,n)
  g.box(iron,[0,.335,.064],[.348,.102,.112],.016)
  hazard(b,[0,.373,.12],.229,.024,7)
  radiator(b,[0,.209,-.236],[0,0,-1],.318,.179,6,aged(m.panel,.837))
  if(fine){
    boltSet(b,[0,.285,.2455],.333,.101,.012)
    chipped(b,[-.169,.227,.2455],[.342,0,0],Z,.012,725)
    runoff(b,[-.056,.24,.2455],Z,.217,.017,ink,49,17)
    for(const s of sides)chipped(b,[s*.173,.354,.229],[0,-.128,0],Z,.015,426+s)
    scuffs(b,[-.147,.34,.2455],X,Z,.27,.006,91)
  }
}

function turret(b:Bench){
  const {g,n,m,fine}=b,c:V=[0,0,-.083]
  g.turn(aged(m.panel,.683),c,[[.062,0],[.062,.142],[.127,.157],[.174,.1],[.451,.083],[.451,0]],n,upright)
  g.band(ash,c,.32,.411,.193,0,.013,n*2,upright)
  g.band(aged(m.trim,.827),c,.341,.403,.204,.176,.007,n*2,upright)
  g.band(aged(blueing,.907),c,.398,.427,.196,.15,.004,n*2,upright)
  g.band(iron,c,.423,.463,.119,0,.006,n,upright)
  g.band(brass,c,.421,.45,.126,.108,.003,n,upright)
  g.pipe(brass,[0,.44,-.083],[0,.53,-.083],.037,10)
  g.pipe(iron,[-.188,.505,-.083],[.188,.505,-.083],.018,9)
  for(const s of sides)grip(b,[.126*s,.505,-.083],[.219*s,.505,-.083],.029,aged(m.inlay,.729))
  bolt(b,[0,.53,-.083],.026,Y)
  // Six interchangeable dies with separate collars. The selected
  // plunger is extended, the remaining five are latched clear of the bed.
  for(let j=0;j<6;j++){
    const a=j*tau/6,p:V=[.168*Math.sin(a),0,-.083+.168*Math.cos(a)]
    const d=j===0?0:.039
    g.band(j===0?brass:iron,p,.201,.35,.047,0,.009,n,upright)
    g.band(j===0?nickel:aged(scale,.706),p,.133+d,.231,.031,0,.003,n,upright)
    g.band(aged(m.trim,.793),p,.118+d,.144+d,.058,0,.004,n,upright)
    g.band(j===0?ink:aged(oxide,.693),p,.113+d,.125+d,.049,0,.001,n,upright)
    g.band(mill,p,.216,.229,.051,.045,.001,n,upright)
    g.band(aged(m.frame,.892),p,.405,.439,.041,0,.006,n,upright)
    g.band(j===0?clay:pewter,p,.436,.454,.03,0,.003,8,upright)
    if(fine){
      bolt(b,[p[0],.454,p[2]],.024,Y)
      for(const h of [.249,.273,.297])g.band(aged(m.trim,.841),p,h,h+.007,.049,.046,0,n,upright)
    }
  }
  for(let i=0;i<18;i++){
    const a=(i+.5)*tau/18
    const p=(r:number):V=>[r*Math.sin(a),.374,-.083+r*Math.cos(a)]
    g.beam(i%3===0?safety:aged(m.frame,.916),p(.19),p(.218),i%3===0?.051:.036,.022,fine?.004:0)
  }
  plate(b,[0,.374,.129],.159,.096,.044,oxide,.016)
  g.box(ink,[0,.376,.151],[.126,.066,.012],.004)
  letters(b,'C12',[0,.377,.158],.039,m.glow)
  // Change the ink pad through the skirt, below the idle dies.
  g.box(mill,[0,.101,-.21],[.212,.074,.099],.011)
  g.box(iron,[0,.103,-.258],[.165,.051,.018],.004)
  g.box(ink,[0,.105,-.27],[.121,.028,.017],.005)
  g.box(aged(brass,.756),[0,.109,-.28],[.101,.009,.018],.002)
  for(const s of sides)bolt(b,[s*.068,.102,-.267],.011,[0,0,-1])
  g.box(carriage,[-.208,.16,-.098],[.083,.221,.049],.011)
  g.pipe(iron,[-.192,.237,-.091],[-.267,.237,-.091],.029,n)
  g.beam(pewter,[-.252,.237,-.09],[-.256,.191,.163],.033,.031)
  grip(b,[-.256,.191,.147],[-.256,.208,.278],.032,aged(clay,.753))
  bolt(b,[-.267,.237,-.091],.033,[-1,0,0])
  g.beam(brass,[-.238,.246,-.103],[-.212,.364,-.088],.023,.021)
  g.pipe(blueing,[-.181,.37,-.084],[-.243,.37,-.084],.026,9)
  bolt(b,[-.243,.37,-.084],.027,[-1,0,0])
  harness(b,[.142,.076,-.144],[.134,.325,-.064],.017,oxide,2,.006)
  if(fine){
    wornRim(b,c,.204,.352,.031,pewter,35)
    boltSet(b,[0,.374,.151],.137,.063,.009)
    scuffs(b,[-.064,.337,.151],X,Z,.118,.007,73)
  }
}
const carriage=aged(blueing,.723)

export function validator(b:Bench){
  slipway(b)
  if(b.theme==='alpine')handPress(b)
  else if(b.theme==='ice')feedDrive(b)
  else turret(b)
}
