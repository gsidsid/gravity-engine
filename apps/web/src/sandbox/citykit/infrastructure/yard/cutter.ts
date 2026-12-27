/** The changeable teeth are real sectors. The angular origin is centred
 * on a tooth so both detail levels meet the kerf at the same contact. */
import { type V, Y, Z, add, roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, steel, oil, line, gasket } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, chevrons, clip, cubic, grime, iron,
  number, pinhead, scuff, side, slip, spot, stamp, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, patch, rust, salt } from '../aging.ts'
import { manometer } from '../overhead/pressure.ts'
import { supply, truck } from './fittings.ts'

const spindle:V=[.379,.343,.542]

function saw(a:Stock){
  const {g,m,dust,frost,fine}=a,c=spindle,n=fine?36:16
  g.band(iron,c,-.276,.079,.063,0,.008,n,across)
  g.band(steel,c,-.012,.012,.324,0,.003,n,across)
  g.band(zinc,c,-.014,.013,.313,.283,.002,n,across)
  const teeth=fine?24:12,half=Math.PI/teeth-.009
  for(let j=0;j<teeth;j++){
    const t=j*2*Math.PI/teeth
    g.turn(j%4===1?scuff:iron,c,[[-.008,.311],[-.017,.327],[-.017,.343],[.017,.343],[.017,.327],[.008,.311]],2,across,t-half,t+half)
    if(fine) {
      const radial=(r:number)=>spot(c,across,r*Math.cos(t+half),r*Math.sin(t+half),.014)
      g.pipe(bluing,radial(.292),radial(.324),.003,5)
    }
  }
  g.band(oil,c,-.079,.066,.116,.027,.014,n,across)
  g.band(scuff,c,-.037,.071,.096,.047,.011,n,across)
  const stock=dust?m.tread:frost?m.inlay:m.panel
  const arc=fine?22:12
  // Separate inboard plate, rolled outer skin and bolted inspection cover.
  // The swept cap is radially clear of the teeth even at its chord centres.
  g.turn(stock,c,[[-.094,.361],[-.091,.389],[-.075,.406],[.074,.406],[.096,.391],[.096,.361]],arc,across,-1.676,1.642)
  g.turn(iron,c,[[-.096,.091],[-.096,.385],[-.062,.381],[-.062,.083]],arc,across,-1.605,1.61)
  g.turn(frost?m.panel:iron,c,[[.037,.105],[.052,.377],[.078,.378],[.086,.126],[.069,.102]],arc,across,-1.563,1.558)
  g.band(m.frame,c,.056,.092,.139,.078,0,fine?20:10)
  if(!fine)return
  g.turn(zinc,c,[[.089,.322],[.112,.339],[.111,.364],[.075,.358]],arc,across,-1.604,1.656)
  bearing(a,add(c,[.091,0,0]),side(1),.107,m.trim)
  for(let j=0;j<7;j++){
    const t=-1.341+.445*j
    const q=(r:number,x:number)=>spot(c,across,r*Math.cos(t),r*Math.sin(t),x)
    g.beam(j===0?rust:m.trim,q(.119,.085),q(.329,.078),.023,.027,.004)
    bolt(a,q(.307,.091),side(1),.013)
  }
  const plate:V=[.481,.576,.589]
  stamp(a,m.frame,plate,side(1),clip(.197,.069,.012),.037,.006)
  number(a,'A31',plate,side(1),.049)
}

function drive(a:Stock){
  const {g,m,fine,cut,frost,dust}=a
  // Enclosed belt, external tensioner and full-width arbor under the pan.
  g.pipe(slip,[-.324,.343,.542],[.163,.343,.542],.054,a.facets)
  g.pipe(m.frame,[-.329,.556,.129],[.031,.556,.129],.062,a.facets)
  const cover:V=[-.354,.451,.327],b=side(-1)
  stamp(a,frost?m.panel:m.frame,cover,b,[[-.327,.074],[-.294,-.018],[.173,-.236],
    [.288,-.211],[.334,-.117],[.267,.008],[-.111,.226],[-.252,.229]],.096,.018)
  for(const [y,z] of [[.343,.542],[.556,.129]]){
    const p:V=[-.351,y,z]
    g.band(m.inlay,p,-.065,.022,.107,0,cut*.33,a.facets,b)
    if(fine)bearing(a,add(p,[-.021,0,0]),b,.074,m.trim,12)
  }
  if(fine){
    chevrons(a,[-.358,.451,.336],b,.171,.059,4,m.accent)
    for(const k of signs)bolt(a,[-.355,.443+.059*k,.376-.171*k],b,.016)
    const y=dust?.213:.159
    g.pipe(iron,[dust?-.218:-.295,y,-.357],[-.293,.398,-.077],.033,8)
    g.box(zinc,[-.285,.354,-.113],[.081,.127,.097],.012)
    bleed(a,[-.3255,.384,-.093],b,.037,.086,zinc,rust)
  }
}

function controls(a:Stock) {
  const {g,m,fine,cut,frost,dust}=a
  const z=dust?-.689:frost?-.846:-.873
  if(dust){
    g.box(iron,[0,.311,-.589],[.316,.146,.192],cut)
    g.beam(m.frame,[0,.292,-.557],[0,.989,z],.109,.129,cut)
    g.pipe(m.trim,[-.231,.965,z],[.231,.965,z],.032,8)
    for(const s of signs){
      line(a,m.trim,[[.068*s,.904,z],[.247*s,.958,z],[.311*s,1.044,-.841],[.249*s,1.056,-.922]],.024,.052)
      g.pipe(bitumen,[.274*s,1.01,-.762],[.281*s,1.052,-.897],.039,10)
    }
  } else for(const s of signs){
    const x=.205*s
    g.beam(m.frame,[x,.326,-.368],[x,1.052,z],.059,.067,cut*.33)
    g.pipe(iron,[x,.442,-.459],[x,.465,.068],.027,9)
    g.pipe(bitumen,[x,.969,z+.055],[x,1.103,z-.008],.036,a.facets)
    if(fine)for(const y of [.403,.546]) {
      const p:V=[x+.034*s,y,-.368-.646*(y-.291)]
      bolt(a,p,side(s),.016)
    }
    if(frost)g.beam(m.panel,[.211*s,.664,-.563],[.212*s,.979,-.761],.127,.097,cut)
  }
  if(!dust)g.pipe(oil,[-.251,1.087,z],[.254,1.087,z],.033,a.facets)
  const panel:V=[0,.958,dust?z:z+.077]
  g.box(iron,panel,[.417,.121,.137],cut*.58)
  if(fine){
    const q=add(panel,[0,0,-.073])
    stamp(a,m.inlay,q,aft,clip(.384,.103,.015),.017,.004)
    tag(a,add(q,[-.049,0,-.002]),aft,.196,'warning')
    g.beam(zinc,add(panel,[.124,.01,0]),add(panel,[.106,.109,.039]),.028,.027,.004)
    g.pipe(m.accent,add(panel,[.061,.11,.041]),add(panel,[.144,.11,.028]),.024,8)
    braid(a,cubic(panel,[.439,.519,z],[.384,.263,-.117],[.179,.387,.127]),.014,gasket)
  }
}

function guide(a:Stock){
  const {g,m,fine,frost,dust}=a
  if(dust){
    // A replaceable grit skirt draws swarf into the tangential pickup.
    for(const z of [.157,.919]){
      const p:V=[.381,.269,z]
      g.box(iron,p,[.201,.137,.052],a.cut*.37)
      for(let j=0;j<6;j++)g.box(j===3?carbon:bitumen,[.299+.033*j,.148,z],[.029,.188,.044])
      if(fine)bolt(a,[.4815,.276,z],side(1),.018)
    }
    g.beam(m.tread,[.384,.483,.155],[.376,.323,.158],.108,.16,a.cut*.46)
  }else if(frost){
    g.box(m.inlay,[-.089,.209,.71],[.619,.087,.193],a.cut)
    g.beam(m.panel,[-.383,.121,.647],[-.383,.143,.777],.131,.089,a.cut*.47)
    g.box(gasket,[-.084,.104,.797],[.678,.159,.051],a.cut*.31)
    g.box(m.trim,[-.084,.163,.814],[.684,.057,.042],a.cut*.24)
    if(fine)for(let j=-2;j<=2;j++)bolt(a,[-.087+.131*j,.164,.835],front,.016)
  }else{
    // A hinged guide wheel tracks a reference line offset from the kerf.
    g.pipe(m.trim,[-.198,.271,.617],[-.198,.285,.896],.022,8)
    g.pipe(zinc,[-.219,.278,.881],[.183,.278,.881],.026,10)
    g.beam(m.inlay,[-.193,.271,.634],[.166,.279,.883],.032,.043,a.cut*.28)
    g.pipe(iron,[.163,.269,.879],[.163,.079,.879],.022,8)
    g.pipe(m.accent,[.163,.062,.879],[.163,.133,.879],.043,8)
    if(fine)g.band(scuff,[.163,.058,.879],-.026,.026,.048,.019,.006,12)
  }
}

/** The blade is to the right of the machine. Its guard stops above the
 * kerf and the blade touches pavement without burying the running gear. */
export function jointer(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?32:12
  if(dust)truck(a,.331,-.359,.213,.117)
  else truck(a,.237,-.359,.159,.103)
  truck(a,.224,.428,.105,.091)
  // The deep centre pan necks in at both wheel pairs. The sill and
  // handle feet pass over the top of the rear tyres.
  const beam=dust?.244:.174
  g.loft(m.frame,[[-.596,.077,beam,.027,.269],[-.478,.113,beam,.02,.253],
    [-.183,.107,beam,.021,.254],[-.093,.096,.262,.017,.264],[.228,.108,.252,.022,.245],
    [.309,.112,.167,.016,.231],[.548,.109,.168,.017,.234],[.608,.088,.271,.019,.241],
    [.717,.056,.216,.013,.228]],[0,0,0],[Z,Y,[-1,0,0]])
  g.box(m.inlay,[0,.351,-.328],[.484,.048,.527],cut*.39)
  if(fine){
    const end:V=[0,.262,-.609]
    stamp(a,zinc,end,aft,clip(.314,.123,.019),.068,.006)
    for(const x of signs)bolt(a,[.121*x,.261,-.609],aft,.016)
    g.band(m.frame,end,-.014,.063,.052,0,.007,10,aft)
    g.pipe(slip,[-.073,.257,-.655],[.078,.257,-.655],.012,8)
    number(a,'L2',[.041,.349,-.5915],aft,.033)
  }
  g.box(iron,[.158,.319,.521],[.394,.214,.247],cut)
  saw(a)
  guide(a)
  drive(a)
  controls(a)
  supply(a,[-.014,.55,.138],.487,.447,.586)
  const shoe:V=[-.017,.374,.673]
  stamp(a,iron,shoe,front,clip(.343,.211,.049),.199,.014)
  if(fine){
    patch(a,shoe,front,.249,.147,grime)
    bleed(a,[.006,.271,.731],front,.046,.061,zinc)
    for(const s of signs){
      const x=s*.158
      g.pipe(zinc,[x,.347,.677],[x,.374,.419],.016,8)
      pinhead(a,[x,.406,.673],front,.016)
    }
  }
  if(frost){
    g.loft(m.panel,[[.34,.226,.228,.067],[.47,.261,.236,.047],[.84,.159,.192,.063]],[-.019,0,-.256],upright)
    g.box(oil,[-.019,.552,-.275],[.501,.081,.479],cut*.59)
    // Replaceable battery cassette lifts clear of the heated outer shroud.
    const battery:V=[-.021,.876,-.244]
    g.box(m.inlay,battery,[.458,.164,.361],cut)
    g.box(m.panel,add(battery,[0,.083,0]),[.491,.092,.402],cut)
    line(a,iron,[[-.146,.951,-.241],[-.146,1.093,-.241],[.138,1.093,-.241],[.138,.951,-.241]],.024,.052)
    for(const s of signs){
      g.box(m.trim,[.238*s,.88,-.137],[.038,.197,.087],cut*.31)
      if(fine)bolt(a,[s*.257,.901,-.137],side(s),.018)
    }
    g.box(m.inlay,[0,.61,.116],[.613,.294,.332],cut)
    g.loft(m.panel,[[-.138,.249,.252,.071,.641],[.235,.257,.26,.048,.638],[.489,.141,.184,.039,.551]],[0,0,0],[Z,Y,[-1,0,0]])
    if(fine){
      vents(a,[-.011,.581,.513],front,.273,.108,4,m.frame)
      g.box(zinc,[0,.897,-.737],[.483,.037,.181],.011,roll(-.539))
      const q:V=[.319,.623,.117]
      stamp(a,m.frame,q,side(1),clip(.251,.186,.039),.056,.009)
      vents(a,add(q,[.014,0,0]),side(1),.19,.129,4,m.trim)
      bleed(a,[.319,.698,.014],side(1),.048,.127,m.frame,salt)
    }
    line(a,bronzePatina,[[-.233,.627,-.121],[-.259,.841,.041],[-.243,.834,.429],[-.151,.395,.626],[-.133,.194,.723]],.021,.073)
    line(a,bitumen,[[.172,.612,-.227],[.249,.779,-.114],[.301,.825,.511],[.359,.681,.53]],.019,.061)
  }else if(dust) {
    const tank:V=[-.074,0,-.317]
    g.turn(m.tread,tank,[[.327,0],[.376,.116],[.688,.159],[.94,.157],[1.034,.074],[1.034,0]],n,upright)
    for(const v of [.456,.892]){
      g.band(iron,tank,v-.028,v+.03,.168,.109,.013,n,upright)
      g.beam(m.trim,[-.181,v,-.434],[-.244,.343,-.491],.047,v>.6?.041:.036,cut*.36)
    }
    const collector:V=[.194,0,-.333]
    g.turn(m.inlay,collector,[[.468,.037],[.53,.051],[.773,.107],[.957,.107],[.994,.079],[.994,0]],n,upright)
    g.band(m.trim,collector,.863,.914,.121,.086,.005,12,upright)
    g.pipe(iron,[.193,.488,-.329],[.195,.277,-.341],.037,10)
    line(a,bluing,[[.196,.991,-.332],[.19,1.074,-.34],[-.071,1.069,-.347]],.034,.053)
    if(fine){
      g.box(m.frame,[.196,.782,-.434],[.122,.146,.063],.009)
      number(a,'B1',[.196,.791,-.4655],aft,.067)
      for(const z of [-.241,-.446])g.pipe(zinc,[.194,.528,z],[.198,.846,z],.013,8)
    }
    g.band(m.inlay,tank,.991,1.121,.118,.036,.011,n,upright)
    line(a,iron,[[.367,.391,.183],[.41,.336,-.092],[.393,.872,-.201],[.251,.815,-.291],[.196,.814,-.33]],.057,.117)
    if(fine)for(let j=0;j<8;j++)g.band(bitumen,[.401,.428+j*.044,-.124-j*.009],-.007,.011,.067,.049,.003,12,upright)
  }else {
    g.box(m.inlay,[-.017,.537,-.381],[.431,.398,.416],cut)
    g.band(m.inlay,[.002,.831,.188],-.193,.196,.128,0,.029,n,across)
    for(const s of signs){
      g.box(iron,[.119*s,.817,.167],[.038,.228,.274],.011)
      g.band(scuff,[.119*s,.831,.188],-.031,.029,.142,.113,.006,n,across)
    }
    if(fine){
      g.band(iron,[-.034,.947,.193],-.028,.042,.047,0,.006,12,upright)
      line(a,copperOxide,[[-.137,.869,.193],[-.246,.894,.168],[-.233,.773,.317],[-.164,.661,.36]],.018,.051)
    }
    g.box(m.trim,[-.019,.734,-.39],[.434,.047,.423],cut*.48)
    g.band(iron,[.041,.748,-.432],-.031,.074,.077,0,.006,n,upright)
    line(a,bronzePatina,[[.146,.621,-.322],[.266,.614,-.282],[.272,.707,.147],[.371,.651,.321]],.018,.065)
    if(fine) {
      patch(a,[-.2325,.534,-.391],side(-1),.252,.201)
      manometer(a,[.246,.546,-.365],side(1),.097)
      for(const z of [-.54,-.244])g.box(m.frame,[.191,.561,z],[.041,.389,.045],.006)
      line(a,iron,[[-.211,.345,-.445],[-.262,.729,-.471],[-.239,.804,-.387]],.019,.042)
    }
  }
  if(!fine)return
  stamp(a,zinc,[.006,.241,.731],front,clip(.303,.09,.012),.055,.006)
  for(const j of signs)pinhead(a,[.092*j,.241,.731],front,.016)
}

