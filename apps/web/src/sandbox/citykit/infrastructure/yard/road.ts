import { type V, add, roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, across, front, upright, down, socket, oil, line, gasket } from '../stock.ts'
import {
  aft, bearing, bezel, bolt, braid, bronzePatina, chevrons, clip, cubic,
  iron, number, pinhead, scuff, side, spot, stamp, table, tag, tone, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, patch, rust, salt } from '../aging.ts'
import { spring, supply, works } from './fittings.ts'
import { jointer } from './cutter.ts'
import { pack, diesel } from './compaction.ts'

/** Wear shoes are wider on snow, narrow for trench work in the dry yards.
 * The folded nose rises over a lip. Only the base sits on the work plane. */
function tamperFoot(a:Stock,c:V){
  const {g,m,frost,dust,fine,cut}=a,w=frost?.224:dust?.168:.185
  g.loft(iron,[[0,.221,w-.016,.034],[.027,.247,w,.029],[.041,.236,w-.006,.023]],c,upright)
  g.box(m.tread,[0,.059,.103],[.313,.051,.353],cut*.39)
  g.loft(frost?m.trim:scuff,[[.214,w-.013,.011,.006,0,.031],
    [.255,w-.016,.013,.007,0,.054],[.294,w-.041,.012,.006,0,.089]],c,front)
  for(const s of signs){
    const x=.073*s
    g.beam(m.frame,[x,.073,.262],[x,.152,.164],.033,.028,cut*.29)
    g.beam(m.frame,[x,.071,-.053],[x,.157,.044],.031,.029,cut*.29)
    if(!fine)continue
    g.box(frost?salt:bluing,[s*(w-.016),.04,.092],[.036,.023,.326],.005)
    for(const v of signs)bolt(a,[.128*s,.0845,.094+.101*v],table,.018)
    g.beam(s===1?rust:m.trim,[s*(w-.074),.052,.338],[s*(w-.083),.099,.393],.009,.028,.003)
    for(const z of [-.038,.059,.208])pinhead(a,[s*(w-.016),.0515,z],table,.009)
  }
  g.band(m.frame,c,.061,.225,.117,0,.018,a.facets,upright)
  g.band(zinc,c,.097,.121,.128,.089,.004,a.facets,upright)
  g.band(m.trim,c,.188,.314,.096,0,.008,a.facets,upright)
  if(fine){
    g.band(bitumen,c,.181,.199,.121,.104,.003,a.facets,upright)
    g.band(scuff,c,.204,.233,.119,.094,.005,a.facets,upright)
  }
}

function tamper(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?18:8
  const c:V=[0,0,.102]
  tamperFoot(a,c)
  g.band(iron,c,.269,.651,.106,0,.019,n,upright)
  g.band(m.inlay,c,.52,.769,.151,0,.021,n,upright)
  if(frost){
    for(let j=0;j<7;j++){
      const u=.201+j*.047
      g.turn(j===2?m.tread:m.inlay,c,[[u-.017,.101],[u,.153],[u+.021,.149],[u+.036,.102]],n,upright)
    }
    g.box(m.panel,[0,.694,.066],[.451,.23,.349],cut)
    g.loft(m.inlay,[[.98,.202,.204,.071],[1.063,.235,.237,.042],
      [1.147,.224,.221,.039],[1.198,.159,.187,.047]],[0,0,.076],upright)
    g.band(iron,c,.507,.571,.169,.101,.011,n,upright)
    for(const s of signs){
      // The release shoes slide along the pack. The outer hoop keeps
      // the cable and its elbow off the ground when laid on its side.
      const x=.228*s,b=side(s)
      g.box(m.panel,[x,1.087,.072],[.058,.151,.331],cut*.53)
      line(a,m.trim,[[x,.692,-.074],[.275*s,.677,.204],[.272*s,.793,.316],[.248*s,1.122,.296],[.181*s,1.126,.198]],.019,.052)
      if(fine){
        g.box(m.inlay,[.253*s,1.077,.021],[.039,.099,.137],.007)
        for(const z of [.013,.172])bolt(a,[s*.2255,.684,z],b,.024)
        bleed(a,[s*.2255,.69,.172],b,.051,.069,m.panel,salt)
        stamp(a,m.frame,[.248*s,.69,.076],b,clip(.081,.094,.019),.039,.007)
        pinhead(a,[.248*s,.694,.076],b,.024)
      }
    }
  }else if(dust){
    for(const s of signs){
      spring(a,[.199*s,.161,.146],[.196*s,.604,.057],.032,7,bronzePatina)
      g.box(m.frame,[.113*s,.146,.139],[.193,.064,.092],cut*.47)
      g.box(m.inlay,[.139*s,.614,.055],[.159,.082,.146],cut*.5)
      if(fine){
        for(const y of [.146,.614])pinhead(a,[(y<.3?.2095:.2185)*s,y,y<.3?.139:.055],side(s),.019)
        g.beam(zinc,[.103*s,.065,.196],[.196*s,.152,.168],.028,.022,.004)
      }
    }
    g.band(m.tread,c,.264,.476,.137,.094,.021,n,upright)
    g.band(zinc,c,.297,.339,.142,.107,.006,n,upright)
    g.band(zinc,c,.411,.464,.148,.11,.007,n,upright)
  }else{
    spring(a,[0,.241,.102],[0,.554,.102],.133,6,m.inlay)
    // Two guide rods steady the impact stage. The rods sit beyond the spring OD.
    for(const s of signs){
      const x=.134*s
      g.pipe(zinc,[x,.067,.241],[x,.661,.241],.015,n)
      g.band(m.trim,[x,0,.241],.079,.153,.023,.008,.004,10,upright)
      if(fine){
        g.band(oil,[x,0,.241],.457,.556,.021,.011,.004,10,upright)
        g.band(m.accent,[x,0,.241],.487,.529,.023,.014,.003,10,upright)
      }
    }
    g.box(iron,[0,.602,.089],[.29,.134,.398],cut)
  }
  supply(a,[0,.842,.013],.418,.439,.456)
  for(const s of signs){
    const x=.249*s
    line(a,m.frame,[[x*.569,.671,.013],[x,.781,-.171],[x,1.094,-.346],[x,1.223,-.37]],.023,.059)
    g.pipe(bitumen,[x,1.101,-.346],[x,1.226,-.37],.032,n)
    g.box(iron,[.184*s,.751,-.105],[.074,.102,.199],cut*.51)
    g.band(bitumen,[0,.768,-.112],.198,.263,.069,0,.009,a.facets,side(s))
    if(fine){
      bearing(a,[.26*s,.768,-.112],side(s),.054,zinc)
      g.pipe(m.trim,[x,.948,-.264],[x,1.014,-.301],.029,10)
      g.pipe(m.accent,[x,.945,-.262],[x,.963,-.272],.031,10)
    }
  }
  if(frost){
    // An insulated forward cage encloses the heated wrist rest and linkages.
    for(const s of signs)g.beam(iron,[.24*s,1.166,-.356],[.147*s,1.134,.176],.037,.048,cut*.42)
    g.box(m.inlay,[0,1.142,-.052],[.386,.043,.352],cut*.34,roll(-.064))
    g.box(iron,[0,1.21,-.351],[.531,.068,.13],cut*.69)
    g.box(iron,[0,1.175,-.171],[.276,.061,.106],cut*.37)
    g.box(m.panel,[0,1.221,-.182],[.361,.086,.138],cut)
    g.box(m.panel,[0,1.107,.298],[.356,.124,.076],cut*.56)
    stamp(a,iron,[0,1.108,.351],front,clip(.271,.083,.017),.028,.005)
    if(fine){
      for(let i=-2;i<=2;i++)g.box(i<1?m.signal:m.frame,[i*.037,1.107,.352],[.022,.039,.008],.002)
      for(const s of signs){
        g.box(m.frame,[s*.132,1.181,.102],[.044,.067,.296],.007)
        for(const z of [.037,.201])pinhead(a,[s*.132,1.2145,z],table,.013)
      }
      patch(a,[0,1.199,.121],table,.139,.106,m.panel)
      stamp(a,iron,[0,1.269,-.181],table,clip(.231,.075,.007),.013,.004)
      for(const x of [-.061,0,.06])g.box(x===0?m.accent:zinc,[x,1.272,-.182],[.038,.017,.041],.003)
      const q:V=[0,.844,.284]
      stamp(a,m.inlay,q,front,clip(.253,.136,.027),.086,.008)
      vents(a,spot(q,front,0,0,.008),front,.19,.073,3,iron)
    }
  }else if(dust){
    g.pipe(zinc,[-.262,1.22,-.367],[.266,1.22,-.367],.027,n)
    for(const s of signs)g.pipe(gasket,[.098*s,1.22,-.367],[.276*s,1.22,-.367],.033,n)
    line(a,bronzePatina,[[-.139,.844,.021],[-.216,.935,.116],[-.216,1.233,.129]],.023,.052)
    const stack:V=[-.216,1.117,.129]
    g.band(iron,stack,-.071,.151,.059,.016,.009,12,upright)
    // A tangential dust trap clears the exhaust. Its removable bowl
    // and snorkel sit forward of the motor, inside the impact hoop.
    const pot:V=[.119,0,.29]
    g.turn(iron,pot,[[.742,0],[.748,.042],[.806,.078],[1.015,.078],
      [1.039,.059],[1.041,0]],n,upright)
    g.band(m.trim,pot,.813,.994,.084,.049,.007,n,upright)
    line(a,bluing,[[.116,1.017,.291],[.125,1.139,.277],[.112,1.137,.026],[.11,1.037,-.026]],.035,.062)
    line(a,m.frame,[[-.16,.65,.136],[-.202,.704,.318],[-.176,.726,.4],[.205,.732,.389],[.216,.764,.16]],.023,.052)
    g.pipe(iron,[.109,.867,.153],[.115,.872,.241],.037,n)
    if(fine){
      for(let j=0;j<4;j++)g.band(m.trim,stack,-.034+j*.042,-.019+j*.042,.065,.054,.003,10,upright)
      g.band(carbon,stack,.112,.143,.039,0,0,12,upright)
      for(const y of [.827,.968])g.band(zinc,pot,y,y+.021,.089,.068,.003,n,upright)
      g.box(m.frame,[.116,.898,.371],[.101,.076,.026],.005)
      number(a,'F2',[.116,.898,.384],front,.038)
      g.box(m.trim,[-.11,1.054,-.029],[.182,.064,.201],.014)
      g.band(scuff,[-.118,0,-.027],1.064,1.119,.072,0,.007,n,upright)
      patch(a,[-.11,1.119,-.028],table,.061,.062,rust)
      braid(a,cubic([-.159,.848,-.144],[-.287,.804,-.301],[-.252,.694,-.024],[-.132,.612,.061]),.012,oil)
    }
  }else{
    g.pipe(zinc,[-.262,1.22,-.367],[.266,1.22,-.367],.027,n)
    g.pipe(gasket,[-.204,1.22,-.367],[.206,1.22,-.367],.033,n)
    g.band(m.trim,[-.088,1.062,.023],-.029,.067,.071,0,.007,12,upright)
    g.band(iron,[-.088,1.106,.023],.013,.036,.062,0,.007,12,upright)
    g.box(iron,[.139,1.044,.018],[.043,.121,.483],.009)
    // A forward lifting arch and reed guard bolt to the crankcase,
    // leaving the fuel cap and the wrist clearance behind it accessible.
    line(a,m.trim,[[-.167,.711,.127],[-.206,.822,.263],[-.204,1.131,.239],
      [-.155,1.176,.174],[.157,1.176,.174],[.213,1.098,.237],[.206,.791,.223],[.154,.651,.143]],.023,.054)
    g.pipe(bitumen,[-.108,1.176,.174],[.093,1.176,.174],.032,n)
    g.box(iron,[0,.846,.246],[.341,.114,.082],cut*.56)
    if(fine){
      vents(a,[-.039,1.014,.247],front,.223,.078,3,m.inlay)
      chevrons(a,[0,.848,.292],front,.204,.057,5,m.accent)
      for(const s of signs){
        bolt(a,[s*.137,.841,.287],front,.019)
        g.box(m.trim,[s*.157,.993,.04],[.043,.192,.383],.009)
      }
      for(let i=0;i<8;i++){
        const t=i*Math.PI/4
        g.box(zinc,[-.088+.066*Math.cos(t),1.11,.023+.066*Math.sin(t)],[.016,.041,.016],.003)
      }
      braid(a,cubic([-.092,1.003,-.16],[-.185,.944,-.331],[-.214,.728,-.278],[.013,.707,-.12]),.015,oil)
    }
  }
  if(!fine)return
  g.box(iron,[.205,1.212,-.362],[.063,.069,.092],.007)
  braid(a,cubic([.209,1.217,-.357],[.277,1.164,-.296],[.308,.968,-.263],[.108,.822,-.159]),.009,gasket)
  g.pipe(m.accent,[.192,1.216,-.394],[.12,1.188,-.406],.009,7)
  const back:V=[-.027,.91,frost?-.245:dust?-.187:-.223]
  bezel(a,back,aft,.238,.132,.018,.074,.012,iron,m.inlay)
  vents(a,add(back,[.028,.019,-.005]),aft,.112,.064,3,zinc)
  for(const s of signs)pinhead(a,add(back,[s*.091,-.032,.00552]),aft,.011)
  const lower:V=[.007,.756,dust?-.222:frost?-.207:-.215]
  stamp(a,m.frame,lower,aft,clip(.236,.126,.022),.081,.009)
  for(const s of signs)bolt(a,add(lower,[s*.092,.009,0]),aft,.014)
  tag(a,add(lower,[0,.011,-.004]),aft,.137,'isolation')
  bleed(a,add(lower,[-.092,.012,0]),aft,.034,.052,m.frame,frost?salt:rust)
  const frontPlate:V=[0,.679,frost?.253:dust?.265:.301]
  stamp(a,m.inlay,frontPlate,front,clip(.212,.119,.023),.079,.007)
  tag(a,add(frontPlate,[0,0,.004]),front,.161,'warning')
}

function roller(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?32:12
  for(const s of signs) {
    const z=.571*s,c:V=[0,.315,z]
    g.band(tone(scuff,carbon,s>0?.317:.233),c,-.413,.412,fine?.313:.315,0,.009,n,across)
    for(const b of signs) {
      const end=side(b)
      g.band(iron,c,.403*b-.021,.403*b+.026,.297,.169,.013,n,across)
      g.band(oil,c,.405*b-.077,.405*b+.079,.158,0,.021,n,across)
      g.box(m.inlay,[.461*b,.459,z],[.074,.329,.286],cut)
      g.box(m.frame,[.451*b,.591,z],[.11,.123,.754],cut)
      if(!fine)continue
      const point=spot(c,end,0,0,.502)
      bearing(a,point,end,.134,m.trim)
      for(let i=0;i<6;i++){
        const t=Math.PI*i/3
        bolt(a,spot(c,end,.241*Math.cos(t),.241*Math.sin(t),.426),end,.017)
      }
      for(const x of [.176,.328])g.band(joint(x),c,(x-.013)*b-.009,(x-.013)*b+.008,.315,.274,.002,n,across)
    }
    // The centre wear band lands at the floor datum in both detail modes.
    if(fine)g.band(bluing,c,-.019,.018,.315,.274,.002,n,across)
    const lip=z+.327*s
    g.box(iron,[0,.468,lip],[.91,.121,.113],cut)
    g.box(m.tread,[0,.404,lip],[.784,.111,.059],cut*.42)
    g.box(m.panel,[0,.654,z],[.936,.078,.703],cut)
    if(fine)for(let j=-2;j<=2;j++)pinhead(a,[j*.171,.456,lip+.0565*s],s>0?front:aft,.018)
  }
  g.box(m.frame,[0,.491,0],[.707,.302,.541],cut)
  g.band(iron,[0,.515,0],-.139,.17,.183,0,.021,n,upright)
  for(const s of signs) {
    g.box(iron,[.382*s,.607,0],[.167,.199,.591],cut)
    if(fine) {
      g.pipe(zinc,[.413*s,.569,.29],[.413*s,.569,-.288],.046,12)
      g.band(m.trim,[.413*s,.569,.031],-.201,.156,.068,.032,.006,12,front)
    }
  }
  if(frost)pack(a)
  else if(dust)diesel(a)
  else {
    supply(a,[0,.871,-.337],.693,.444,.691)
    g.box(m.panel,[0,.818,.478],[.691,.293,.47],cut)
    g.box(zinc,[0,.952,.471],[.724,.081,.493],cut)
    g.band(iron,[.145,.974,.524],-.024,.064,.093,0,.009,n,upright)
    if(fine){
      patch(a,[-.083,.83,.713],front,.317,.17,m.inlay)
      for(const s of signs){
        const q:V=[.354*s,.832,.449]
        stamp(a,iron,q,side(s),clip(.336,.133,.022),.031,.006)
        for(const j of signs)bolt(a,spot(q,side(s),.132*j,.023),side(s),.019)
        bleed(a,spot(q,side(s),-.132,.019),side(s),.042,.072,iron)
        g.pipe(zinc,[.319*s,.982,.291],[.319*s,.983,.649],.017,9)
      }
      g.band(zinc,[.145,1.01,.524],-.003,.016,.102,.071,.004,n,upright)
      line(a,gasket,[[.211,.842,.506],[.391,.772,.521],[.418,.664,.739],[.386,.491,.783]],.024,.079)
    }
  }
  // A weir wets each steel drum. The dry machine has a scraper comb.
  for(const s of signs) {
    const z=s*.819
    if(dust) {
      g.box(iron,[0,.652,z],[.919,.115,.175],cut)
      for(let j=0;j<9;j++)g.beam(m.trim,[(j-4)*.096,.699,z],[(j-4)*.096,.536,z+.091*s],.041,.019,cut*.28)
    }else{
      g.pipe(frost?m.inlay:bronzePatina,[-.46,.492,z+.084*s],[.457,.492,z+.084*s],.024,n)
      for(const x of [-.311,0,.311])g.pipe(iron,[x,.469,z],[x,.513,z+.122*s],.031,8)
    }
    if(fine){
      const at:V=[.459*s,.664,z]
      g.box(iron,at,[.089,.149,.158],.009)
      pinhead(a,spot(at,side(s),0,0,.0445),side(s),.019)
    }
  }
  if(frost||dust)return
  // Folding tiller is stowed upright over the rear brake.
  for(const s of signs){
    const x=.353*s
    g.beam(iron,[x,.627,-.686],[x,1.297,-.941],.054,.059,cut*.39)
    g.pipe(gasket,[x,1.271,-.94],[x*.624,1.312,-.951],.041,n)
    if(fine)bearing(a,[s*.39,.681,-.701],side(s),.082,m.trim)
  }
  g.pipe(m.trim,[-.351,1.303,-.949],[.345,1.303,-.949],.031,n)
  g.box(m.inlay,[0,1.263,-.917],[.318,.164,.123],cut)
  {
    for(const s of signs)g.pipe(iron,[s*.193,.959,-.611],[s*.193,1.219,-.452],.023,n)
    g.box(m.trim,[0,1.172,-.471],[.443,.056,.241],cut)
    if(fine)g.box(iron,[0,1.208,-.474],[.381,.043,.216],.009)
  }
  if(fine) {
    g.box(iron,[0,1.337,-.905],[.304,.056,.151],.011)
    g.pipe(zinc,[.067,1.311,-.906],[.092,1.416,-.89],.019,10)
    g.pipe(m.accent,[.057,1.418,-.889],[.121,1.418,-.887],.023,8)
    braid(a,cubic([0,1.201,-.923],[-.042,.769,-1.018],[.366,.827,-.661],[.136,.781,-.511]),.021,gasket)
  }
  function joint(x:number) {return x>.2?zinc:iron}
}

export const road=[
  works('impact-tamper',[.63,.89,1.29],'Face the foot along the trench. Keep the rear grip reachable for compaction passes.',[.318,.63,.44,.336],tamper,
    [socket('shoe',[0,0,.102],down)]),
  works('diamond-jointer',[1.01,1.91,1.14],'Align the right blade with a pavement joint. Reserve a straight run forward.',[.511,.95,1.42,.38],jointer,
    [socket('kerf',[.379,0,.542],down)]),
  works('twin-drum-roller',[1.09,2,1.45],'Stage behind the paver with clearance behind the folding tiller.',[.55,1.134,1.74,.492],roller,
    signs.map(s=>socket(s>0?'front-drum':'rear-drum',[0,0,s*.571],down))),
]
