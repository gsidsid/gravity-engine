// Exchanges for air-handler consumables. Stock arrangement follows
// the local contaminant and the way the spent media has to be handled.
import { type V, type Coating, X, Y, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, upright, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, capHook, iron, label, latch, nickel, noise, plate, scuffs } from './fabrication.ts'
import { extract, harness, haze, mesh, mill, oxide, patch, pewter, runoff, scale, tar } from './salvage.ts'
import { cheek, push, shoe } from './machinery.ts'
import { arch } from './architecture.ts'
import { letters } from './signs.ts'
import { cubic, strand } from './tailor.ts'
import { chipped, clay, copper, hazard, ink, manometer, mint, paper, radiator, safety, wheel } from './tollworks.ts'

// The open edge of each pleat traps soot. The dark edges recede into
// the cloth between folds and clumps build up behind the retaining bars.
function grid(b:Bench,[x,y,z]:V,w:number,h:number,stock:Coating,dirty=false){
  const {g,m,fine}=b
  g.box(blueing,[x,y,z],[w,h,.064],.012)
  const rows=fine?17:9,pitch=(h-.019)/rows
  web(b,dirty?aged(stock,.629):stock,x,w-.029,.009,
    Array.from({length:rows*2+1},(_,i):[number,number]=>[y+(i/2-rows/2)*pitch,z+(i%2?.054:.027)]))
  if(fine&&dirty)for(let j=0;j<rows;j++){
    const y0=y+(j+.5-rows/2)*pitch
    for(let i=0;i<9;i++){
      const key=23*i+j*.341
      const deposit=.5+.233*Math.sin(i*2.41+j*.517)+.267*Math.cos(i*.87-j*.89)
      if(deposit<.39||noise(key+.36)<.15)continue
      const u=x+w*((i+.389+.436*noise(key))/9-.5)*.896,r=w*(.018+.047*noise(key+.1))
      const d=.004+.018*noise(key+6)*deposit
      const a:V=[u-r,y0,z+.053],c:V=[u+r,y0+.0005,z+.052],k:V=[u,y0+.001,z+.06+d]
      const tint=aged(scale,.59+.512*noise(key+.79))
      for(const s of sides){
        const v:V=[u+s*r*.369,y0+s*.916*pitch,z+.038]
        g.face([a,v,k],tint,Z)
        g.face([v,c,k],aged(tint,.87),Z)
      }
    }
  }
  for(const s of sides){
    g.box(aged(pewter,.783),[x+s*(w*.5-.023),y,z+.034],[.044,h-.006,.066],.005)
    g.box(iron,[x,y+s*(h*.5-.019),z+.031],[w-.042,.036,.073],.007)
    g.box(aged(m.trim,.777),[x+s*w*.197,y,z+.063],[.021,h-.047,.017])
    if(fine){
      if(dirty)runoff(b,[x+s*w*.197,y+.358*h,z+.0715],Z,.016,h*.71,tar,44+s,5)
      for(const t of sides)bolt(b,[x+s*w*.197,y+t*(h*.5-.04),z+.0715],.012)
    }
  }
  boltSet(b,[x,y,z+.067],w-.046,h-.104,.017)
}

function press(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.028,.983,.836,.13,mill)
  g.box(aged(m.frame,.782),[0,.871,-.225],[.812,1.556,.374],.033)
  g.box(aged(m.inlay,.684),[0,.459,.086],[.802,.615,.34],.021)
  grid(b,[0,.469,.247],.728,.544,haze,true)
  capHook(b,[0,.809,.281],.361,.125)
  g.box(ash,[0,.803,.012],[.873,.101,.557],.014)
  for(const s of sides){
    const x=.369*s
    g.box(iron,[x,1.087,.098],[.119,.549,.324],.014)
    g.pipe(aged(m.trim,.821),[x,.817,.257],[x,1.484,.257],.034,n)
    g.pipe(iron,[x,1.359,.053],[x,1.359,.328],.039,n)
    bolt(b,[x,1.359,.328],.047)
    for(const y of [.921,1.236]){
      g.pipe(mill,[x,y-.041,.257],[x,y+.04,.257],.053,n)
      g.box(aged(m.panel,.824),[x,y,.257],[.142,.056,.11],.014)
      bolt(b,[x,y,.312],.022)
    }
    g.box(aged(m.trim,.821),[s*.381,.472,.263],[.051,.503,.067],.007)
    for(const y of [.328,.615]){
      g.pipe(iron,[s*.379,y-.078,.275],[s*.379,y+.077,.275],.036,n)
      g.pipe(aged(brass,.889),[s*.379,y-.05,.275],[s*.379,y+.034,.275],.041,n)
    }
    bolt(b,[s*.381,.81,.2905],.03)
  }
  grid(b,[0,1.087,.102],.632,.508,aged(paper,.842))
  g.box(aged(m.panel,.776),[0,1.505,-.021],[.924,.373,.533],.042)
  manometer(b,[-.219,1.507,.257],.177,'KPA',1.341)
  plate(b,[.174,1.507,.251],.374,.286,.044,mill,.018)
  push(b,[.277,1.55,.273],.051,aged(clay,.926))
  g.box(m.glass,[.108,1.543,.273],[.164,.091,.022],.007)
  letters(b,'04',[.109,1.546,.286],.066,mint)
  label(b,[.163,1.424,.273],.242,.059,'SWAP',paper,tar,true)
  if(!fine)letters(b,'SWAP',[.163,1.424,.2765],.036,tar)
  // The accumulator is strapped to the return side. The upper impulse
  // line runs over the crown of the head to the gauge. Dirty air vents
  // through a separate low duct, below the clean cartridge.
  const pot:V=[-.535,0,-.106]
  g.turn(aged(m.inlay,.749),pot,[[.356,0],[.356,.053],[.409,.097],[.468,.112],[1.175,.112],
    [1.224,.093],[1.258,.061],[1.258,0]],n*2,upright)
  g.band(brass,pot,1.24,1.318,.058,0,.005,n,upright)
  for(const y of [.517,1.074]){
    g.band(iron,pot,y,y+.077,.125,.107,.004,n*2,upright)
    g.box(aged(m.frame,.731),[-.45,y+.036,-.099],[.211,.095,.127],.012)
    g.box(nickel,[-.535,y+.036,.013],[.106,.061,.031],.005)
    bolt(b,[-.535,y+.036,.0285],.023)
  }
  tube(copper,[[-.535,1.303,-.106],[-.535,1.802,-.106],[-.215,1.802,-.106],[-.215,1.632,-.106]],.031,.077)
  tube(iron,[[-.535,.418,-.106],[-.535,.244,-.106],[-.334,.244,-.106]],.036,.075)
  g.pipe(ink,[-.51,.619,-.005],[-.51,1.047,-.005],.03,n)
  g.pipe(aged(brass,.838),[-.51,.613,.015],[-.51,1.058,.015],.014,n)
  // A side handwheel drives the sliding platen. The top tie bar and
  // release comb carry the load into the uprights on either side.
  g.pipe(mill,[.363,1.118,.117],[.56,1.118,.117],.093,n)
  wheel(b,[.563,1.118,.117],.228,aged(clay,.783),7,.14)
  g.pipe(iron,[-.582,1.395,-.107],[-.508,1.395,-.107],.049,n)
  g.pipe(brass,[-.566,1.395,-.137],[-.566,1.395,-.017],.025,9)
  g.pipe(aged(clay,.774),[-.633,1.395,-.022],[-.499,1.395,-.022],.018,9)
  g.box(iron,[.187,1.703,-.091],[.33,.082,.249],.016)
  g.box(mill,[.187,1.749,-.091],[.209,.061,.133],.009)
  tube(aged(brass,.812),[[.448,.65,.085],[.448,.773,.205],[.448,1.424,.205],[.338,1.424,.1]],.018,.049)
  g.pipe(iron,[.378,.657,.089],[.45,.657,.089],.041,n)
  g.box(mill,[0,1.293,.218],[.541,.068,.116],.007)
  hazard(b,[0,1.294,.276],.481,.042,7)
  radiator(b,[.406,.506,-.207],X,.267,.412,7,aged(m.panel,.773))
  radiator(b,[0,.547,-.412],[0,0,-1],.677,.41,7,aged(m.panel,.79))
  if(fine){
    boltSet(b,[.174,1.507,.273],.335,.246,.018)
    patch(b,[0,1.191,-.412],[0,0,-1],.617,.484,ash)
    chipped(b,[-.38,1.62,.2455],[.795,0,0],Z,.029,52)
    chipped(b,[-.359,.772,.2905],[.711,0,0],Z,.022,31)
    scuffs(b,[-.351,.789,.2905],X,Z,.712,.012,83,nickel,11)
    runoff(b,[.151,1.621,.273],Z,.147,.043,tar,77,8)
    runoff(b,[.406,1.214,-.211],X,.214,.372,aged(oxide,.641),62,17)
  }
}

function drawers(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.086,1.09,.727,.172,blueing)
  g.box(aged(m.inlay,.697),[0,.478,-.088],[.932,.704,.592],.037)
  g.box(mill,[0,.907,-.233],[.862,.876,.343],.019)
  for(const s of sides){
    const x=.43*s
    cheek(b,aged(m.panel,.86),x,.231,[
      [.29,-.344],[.316,.243],[.954,.336],[1.457,-.06],[1.385,-.41],[1.07,-.447],
    ])
    g.box(aged(m.inlay,.834),[x,.567,.242],[.16,.46,.14],.033)
    g.box(m.glow,[x,.567,.312],[.022,.306,.012])
    radiator(b,[s*.5455,.809,-.096],[s,0,0],.41,.474,7,m.frame)
    tube(aged(m.inlay,.859),[[x,1.286,-.227],[s*.623,1.286,-.227],[s*.623,.448,-.227],[x,.448,-.227]],.026,.073)
    g.box(iron,[s*.568,1.227,-.215],[.091,.119,.134],.013)
    bolt(b,[s*.6135,1.227,-.216],.04,[s,0,0])
  }
  for(let j=0;j<3;j++){
    const y=.349+j*.193
    g.box(coal,[0,y,.196],[.653,.171,.151],.013)
    plate(b,[0,y,.262],.615,.139,.089,aged(m.panel,.771+.037*j),.023)
    g.box(ash,[-.128,y,.308],[.202,.073,.036],.009)
    letters(b,'H'+(3-j),[-.162,y,.327],.042,paper)
    g.box(j===2?m.signal:ink,[-.073,y,.326],[.03,.014,.005])
    g.box(aged(m.inlay,.815),[.123,y,.311],[.218,.08,.023],.009)
    g.box(mill,[.123,y-.013,.324],[.174,.041,.018],.006)
    for(const s of sides)bolt(b,[.269*s,y,.3065],.021)
    if(fine)chipped(b,[-.284,y-.059,.3065],[.553,0,0],Z,.017,128+j)
  }
  // A partly extracted cassette rides on nested steel runners. The
  // pleating is a single folded sheet, with a keyed pull at the cold end.
  g.box(blueing,[0,.872,.188],[.804,.103,.628],.017)
  g.box(aged(m.panel,.802),[0,.897,.233],[.636,.137,.62],.018)
  const slots=fine?19:11
  web(b,paper,0,.546,.009,Array.from({length:slots*2+1},(_,i):[number,number]=>[i%2?1.016:.959,.056+.448*i/(slots*2)]))
  for(const s of sides){
    g.box(aged(m.inlay,.746),[s*.299,.957,.248],[.048,.141,.576],.006)
    g.box(iron,[s*.339,.888,.361],[.046,.082,.373],.008)
    g.box(nickel,[s*.361,.904,.383],[.024,.031,.302],.004)
    g.box(pewter,[s*.109,1.015,.267],[.027,.018,.497])
    for(const z of [.294,.433,.501])bolt(b,[.373*s,.904,z],.021,[s,0,0])
  }
  g.box(iron,[0,.938,.532],[.681,.157,.074],.017)
  capHook(b,[0,.913,.569],.276,.078)
  hazard(b,[0,.985,.569],.399,.028,8)
  g.box(aged(m.frame,.833),[0,1.225,-.136],[.725,.426,.379],.041)
  plate(b,[0,1.245,.069],.561,.217,.071,aged(m.inlay,.64),.028)
  g.box(m.glass,[0,1.256,.103],[.473,.131,.041],.011)
  letters(b,'H1 OUT',[0,1.262,.125],.069,m.signal)
  for(const s of sides){
    g.box(mill,[s*.299,1.253,.053],[.052,.197,.043],.009)
    for(let j=0;j<4;j++)g.box(j===3?m.frame:m.glow,[s*.298,1.193+j*.038,.075],[.022,.024,.009])
    g.box(aged(m.trim,.721),[s*.413,.959,.301],[.12,.171,.111],.012)
    bolt(b,[s*.413,.926,.3565],.032)
    g.box(aged(m.inlay,.784),[s*.413,1.002,.356],[.083,.033,.018],.004)
  }
  g.pipe(nickel,[-.307,1.069,.077],[.307,1.069,.077],.028,n)
  // An ultraviolet wash hood extends past the readout. The exposed lamp
  // is shielded at either side and mounted on a pair of articulated stays.
  for(const s of sides){
    const x=s*.354
    cheek(b,aged(m.frame,.917),x,.083,[[1.274,-.181],[1.377,.081],[1.676,.347],[1.683,.237],[1.469,-.178]])
    g.pipe(iron,[s*.314,1.393,-.034],[s*.447,1.393,-.034],.073,n)
    g.pipe(pewter,[s*.442,1.393,-.034],[s*.472,1.393,-.034],.051,n)
    bolt(b,[s*.472,1.393,-.034],.034,[s,0,0])
    g.beam(iron,[x,1.183,.099],[x,1.598,.313],.041,.044,.006)
    g.pipe(blueing,[x,1.154,.084],[x,1.372,.195],.039,n)
  }
  g.box(m.frame,[0,1.643,.262],[.829,.108,.264],.019)
  g.box(aged(m.panel,.958),[0,1.711,.241],[.914,.102,.334],.032)
  g.box(m.glass,[0,1.618,.394],[.704,.059,.023],.006)
  g.box(m.signal,[0,1.617,.406],[.632,.019,.01])
  g.pipe(m.signal,[-.319,1.58,.277],[.319,1.58,.277],.025,n)
  tube(pewter,[[-.278,1.683,.206],[-.278,1.848,.206],[.278,1.848,.206],[.278,1.683,.206]],.019,.056)
  g.pipe(coal,[-.138,1.848,.206],[.138,1.848,.206],.032,n)
  strand(b,aged(m.inlay,.821),cubic([-.312,1.619,.202],[-.348,1.529,-.322],[-.347,1.718,-.563],[-.346,1.245,-.368],fine?16:8),.024,8)
  if(fine){
    boltSet(b,[0,.937,.569],.563,.087,.019)
    g.box(m.panel,[0,1.427,-.164],[.823,.097,.339],.029)
    radiator(b,[0,.92,-.4045],[0,0,-1],.591,.523,8,aged(m.trim,.699))
    chipped(b,[-.372,1.701,.408],[.731,0,0],Z,.018,67)
    for(const s of sides)runoff(b,[s*.5455,.504,-.137],[s,0,0],.286,.216,aged(m.frame,.782),266+s,19)
  }
}

export function pleats(b:Bench,c:V,r:number,h:number,stock:Coating){
  const {g,n,fine}=b
  const rows=fine?24:13
  g.band(aged(stock,.764),c,.007,h-.007,r*.928,0,.011,n*2,upright)
  for(let j=0;j<rows;j++){
    const a=j*tau/rows,x=c[0]+.94*r*Math.cos(a),z=c[2]+.94*r*Math.sin(a)
    g.pipe(j%4?stock:aged(stock,.84),[x,c[1]+.032,z],[x,c[1]+h-.032,z],.084*r,5)
  }
  for(const y of [0,h-.052])g.band(ash,c,y,y+.052,r*1.081,.812*r,.009,n*2,upright)
  g.band(aged(pewter,.829),c,h*.431,h*.541,r*1.04,r*.876,.008,n*2,upright)
}

// Side-mounted blowdown fan, return cradle and vertical clean stock.
// A swing guard gives clearance to lift the long element out sideways.
function cyclone(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,.021,1.319,.902,.146,oxide)
  g.box(mill,[0,.253,-.096],[1.061,.249,.603],.016)
  g.box(aged(m.panel,.581),[-.249,.801,-.2],[.539,1.021,.437],.019)
  g.box(blueing,[.228,.691,-.119],[.453,.751,.518],.027)
  extract(b,[.222,.679,.154],.21)
  g.box(aged(m.trim,.771),[.232,.408,.135],[.369,.082,.053],.009)
  hazard(b,[.233,.411,.1615],.317,.048,7)
  const dirty:V=[-.239,.356,.202],fresh:V=[.213,1.184,-.054]
  pleats(b,dirty,.182,.746,aged(scale,.788))
  for(const s of sides){
    const x=-.239+s*.228
    g.pipe(iron,[x,.286,.222],[x,1.338,.235],.023,9)
    g.box(aged(m.frame,.746),[x,.398,.228],[.084,.103,.137],.014)
    bolt(b,[x,.398,.2965],.028)
    g.pipe(aged(brass,.856),[x,.912,.233],[x,1.075,.233],.035,n)
    g.box(ash,[x,1.109,.195],[.089,.089,.202],.013)
    bolt(b,[x,1.109,.296],.029)
  }
  // A wire bail holds the spent drum against a sprung bottom seat.
  g.band(iron,dirty,-.065,.032,.207,.137,.011,n*2,upright)
  tube(aged(m.trim,.724),[[-.477,.741,.211],[-.477,.741,.443],[-.007,.741,.443],[-.007,.741,.211]],.018,.067)
  g.box(mill,[-.246,.741,.443],[.183,.092,.071],.011)
  letters(b,'OLD',[-.246,.745,.48],.044,paper)
  g.box(iron,[-.251,1.177,.019],[.608,.157,.726],.013)
  label(b,[-.263,1.181,.382],.236,.081,'DUST',paper,tar,true)
  if(!fine)letters(b,'DUST',[-.263,1.181,.3855],.041,tar)
  mesh(b,[.565,.778,-.066],X,.632,.998,.114,aged(m.frame,.788))
  arch(b,ash,[[.426,.249],[.591,.667],[.523,1.561],[.363,1.73]],-.213,.071,.097)
  for(const y of [.433,1.096]){
    g.box(iron,[.484,y,-.311],[.202,.078,.122],.012)
    g.pipe(aged(m.trim,.713),[.572,y-.076,-.351],[.572,y+.076,-.351],.042,n)
  }
  g.pipe(mill,[.214,1.01,-.072],[.214,1.196,-.05],.216,n)
  pleats(b,fresh,.178,.557,aged(paper,.879))
  g.band(m.frame,fresh,.536,.673,.214,0,.011,n*2,upright)
  g.band(aged(m.trim,.737),fresh,.665,.719,.218,0,.009,n*2,upright)
  g.band(aged(m.inlay,.859),fresh,.006,.068,.201,.173,.006,n*2,upright)
  for(let j=0;j<5;j++){
    const a=(j+.5)*tau/5
    const p=(h:number):V=>[.213+.191*Math.sin(a),h,-.054+.191*Math.cos(a)]
    g.pipe(aged(iron,.834),p(1.209),p(1.747),.013,8)
    bolt(b,p(1.903),.031,Y)
  }
  g.box(aged(m.inlay,.811),[-.262,1.477,-.088],[.47,.425,.429],.033)
  plate(b,[-.26,1.54,.132],.379,.161,.053,aged(iron,.712),.018)
  g.box(m.glass,[-.26,1.545,.157],[.327,.109,.023],.007)
  letters(b,'02',[-.302,1.548,.17],.072,m.glow)
  for(let j=0;j<4;j++)g.box(j===3?pewter:mint,[-.215+j*.022,1.542,.169],[.014,.063,.004])
  push(b,[-.387,1.37,.1265],.039,m.accent)
  latch(b,[-.149,1.369,.1265])
  tube(aged(m.trim,.814),[[-.413,1.611,-.194],[-.413,1.816,-.194],[-.156,1.816,-.194],[-.156,1.636,-.194]],.024,.062)
  g.pipe(ink,[-.355,1.816,-.194],[-.218,1.816,-.194],.033,n)
  // Cam arms lift the retaining plate for a cartridge swap.
  for(const s of sides){
    const x=-.239+s*.228
    g.pipe(mill,[x,1.293,.173],[x,1.293,.281],.049,n)
    bolt(b,[x,1.293,.281],.031)
    g.beam(aged(m.trim,.827),[x,1.293,.255],[x,1.286,.349],.031,.044,.004)
  }
  g.pipe(iron,[-.492,1.286,.349],[.013,1.286,.349],.026,n)
  g.pipe(aged(safety,.728),[-.361,1.286,.349],[-.096,1.286,.349],.035,n)
  g.box(blueing,[-.24,.233,.253],[.493,.116,.147],.011)
  g.box(aged(m.trim,.839),[-.241,.242,.331],[.364,.064,.021],.005)
  g.box(ink,[-.245,.241,.337],[.256,.03,.016])
  g.box(iron,[-.241,.252,.353],[.21,.023,.033],.003)
  // Separated air and return hoses dive behind the stock and terminate
  // at the fan housing. Vertical clamps keep them out of the dirty bay.
  tube(aged(m.panel,.853),[[.219,1.781,-.196],[.219,1.781,-.51],[.219,.72,-.51],[.219,.72,-.312]],.076,.143)
  for(const y of [.882,1.489]){
    g.pipe(aged(iron,.793),[.219,y-.042,-.51],[.219,y+.039,-.51],.087,n)
    g.pipe(brass,[.219,y-.019,-.51],[.219,y+.013,-.51],.092,n)
  }
  harness(b,[-.464,1.598,-.209],[.176,1.817,-.227],.304,oxide,2,.018)
  tube(aged(m.trim,.767),[[-.461,.548,-.083],[-.594,.548,-.083],[-.594,1.367,-.083],[-.424,1.367,-.083]],.029,.063)
  radiator(b,[-.277,.812,-.4185],[0,0,-1],.343,.658,8,aged(m.trim,.751))
  if(fine){
    scuffs(b,[-.446,1.139,.382],X,Z,.397,.01,33)
    boltSet(b,[-.24,.23,.3265],.439,.068,.021)
    runoff(b,[-.247,.312,.2055],Z,.355,.149,aged(oxide,.734),583,15)
    patch(b,[-.5185,.874,-.222],[-1,0,0],.276,.439,aged(m.panel,.473))
    chipped(b,[-.506,1.231,.382],[.522,0,0],Z,.023,84)
    chipped(b,[-.431,1.636,.1265],[.331,0,0],Z,.026,195)
    runoff(b,[-.253,1.433,.1265],Z,.227,.183,aged(oxide,.726),77,26)
    boltSet(b,[-.25,1.174,.382],.486,.089,.019)
  }
}

export function screens(b:Bench){
  if(b.theme==='alpine')press(b)
  else if(b.theme==='ice')drawers(b)
  else cyclone(b)
}
