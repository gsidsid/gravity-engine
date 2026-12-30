import { formedTube, metal } from '../../port/metalwork'
import { oilFeed, pumpFinish, receiverFinish } from './servicesBedrock.ts'
import { X, Y, Z } from '../../vessel/geometry'
import { type Shop, bronze, chrome, ember, frame, gasket, hands, iron, paper,
  pilot, red, zinc } from './servicesKit.ts'
import { badge, hatch, lamp, note, punches, scuffs, seal, station } from './servicesSurface.ts'

const alluvium=metal.enamel(0x845440), tin=metal.satin(0x928473)
const soot=metal.carbon(0x332d2a), dust=metal.grit(0xab744c)

export function commutator(a:Shop){
  const {t,box,bolt}=a
  const door=station(a,-1.064,1.103,.571)
  badge(door,.217,.482,0,'C-419',.327)
  note(door,.083,.283,0,'ISOLATE',.422,.083,true)
  lamp(door,-.311,.294,0,.048,ember)
  seal(door,-.344,-.198,0)
  // Two rows of stamped through-holes on the filter door. A sealed
  // catch sits between them and can be removed independently.
  const left=station(a,-1.5795,1.103,-.11,'left')
  hatch(left,1.067,1.283,tin)
  punches(left,-.006,.389,.039,.824,.298,3,5,soot)
  punches(left,-.006,-.397,.039,.824,.289,3,4,alluvium)
  left.plate(frame,.067,.049,.039,.537,.141,.032)
  left.plate(zinc,.048,.066,.059,.391,.081,.022)
  seal(left,.349,.021,.039)
  for(const sign of hands){
    box(oil,-1.533,1.084+sign*.395,.497,.092,.217,.109)
    t.pipe(tin,[-1.55,.929+sign*.395,.547],[-1.55,1.229+sign*.395,.547],.032,8)
    box(soot,-1.061,1.143+sign*.553,-.768,.752,.057,.051)
    box(zinc,.28+sign*.882,.214,.429,.18,.149,.267)
  }
  // The end ring is hollow. Six flats on the inspection cap and a
  // separate keyed bearing plug remain visible under the screen.
  const end=station(a,1.635,1.069,-.09,'right')
  t.turn(tin,end.at(0,0,0),[[-.028,.212],[.021,.212],[.034,.195],[.034,.144],[.012,.137],[-.017,.137]],
    22,[end.n,end.u,Y])
  t.pipe(gasket,end.at(0,0,-.021),end.at(0,0,.022),.123,16)
  t.pipe(bronze,end.at(0,0,.014),end.at(0,0,.057),.087,6)
  end.plate(iron,0,0,.058,.077,.012,.013)
  for(let j=0;j<6;j++){
    const a=j*Math.PI/3
    end.screw(.173*Math.cos(a),.173*Math.sin(a),.034,.016)
  }
  for(let j=0;j<=10;j++){
    const r=Math.PI*(.27+j*.145)
    box(j===0?red:soot,-.876+.058*Math.cos(r),1.167+.058*Math.sin(r),.654,.006,.008,.004)
  }
  // Receiver box that closes over the hose gland. Braided transport
  // cables sit in their own saddles, clear of the isolation toggle.
  box(iron,-.647,.983,.547,.124,.234,.109)
  t.pipe(tin,[-.668,.99,.573],[-.668,.99,.621],.068,8)
  for(const x of [-.313,.141]){
    t.pipe(bronze,[x-.047,.541,.719],[x+.047,.541,.719],.057,9)
    box(frame,x,.494,.776,.117,.129,.044)
    bolt(x,.472,.798,.017)
  }
  for(const x of [-.163,1.127]){
    box(soot,x,1.064,.559,.19,.303,.097)
    box(zinc,x,1.067,.605,.081,.267,.019)
    for(const y of [.963,1.172])bolt(x,y,.6145,.019)
  }
  scuffs(station(a,0,0,.649+.019),.476,.291,0,1.41,47)
  scuffs(station(a,0,0,.7835),.269,1.956,0,2.549,713)
  punches(station(a,0,0,.4795),-.97,.246,0,.774,.121,3,2,oil)
  oilFeed(a)
}
const oil=metal.enamel(0x554943)

export function pneumatics(a:Shop){
  const {t,box,bolt}=a
  const pay=station(a,0,1.362,.572)
  badge(pay,0,-.485,0,'PT-07',.409)
  note(pay,0,.151,.0475,'SCAN',.277,.061)
  lamp(pay,-.239,.281,0,.032,pilot)
  lamp(pay,.238,.281,0,.032,ember)
  box(frame,0,1.28,.629,.299,.036,.031)
  for(let j=0;j<3;j++)box(paper,-.077+j*.053,1.281,.646,.032,.012,.007)
  const rear=station(a,0,1.323,-.7685,'back')
  hatch(rear,1.139,1.036,oil)
  punches(rear,.012,.215,.039,.834,.383,2,6,tin)
  seal(rear,-.342,-.189,.039)
  rear.plate(gasket,.094,-.229,.039,.484,.14,.031)
  rear.plate(chrome,.094,-.201,.058,.42,.066,.033)
  for(const s of hands){
    const x=s*.974
    const bin=station(a,x,.795,.789)
    note(bin,0,-.067,0,s<0?'10 KG':'PULL',.257,.056,s<0)
    for(const k of hands){
      box(iron,x+k*.206,.848,.795,.063,.082,.048)
      bolt(x+k*.354,.813,.821,.016)
      box(oil,x+k*.344,1.656,.606,.054,.074,.021)
      bolt(x+k*.344,1.659,.6165,.011)
    }
    formedTube(t,tin,[[x-.206,.848,.804],[x-.206,.848,.853],[x+.206,.848,.853],[x+.206,.848,.804]],.017,.028,8)
    // Pivot and return spring for each roller shutter.
    box(frame,x,1.346,.531,.579,.167,.022)
    for(let j=0;j<4;j++)box(oil,x,1.289+.039*j,.543,.554,.021,.018)
    t.pipe(zinc,[x-.29,1.212,.542],[x+.29,1.212,.542],.021,10)
    const plate=station(a,s*1.4805,.805,.159,s>0?'right':'left')
    hatch(plate,.883,.392,s>0?frame:alluvium)
    punches(plate,0,.004,.039,.603,.173,2,3,tin)
    const u=x+s*.002
    t.pipe(tin,[u,2.324,-.139],[u,2.348,-.139],.209,16)
    t.pipe(oil,[u,2.339,-.139],[u,2.356,-.139],.161,12)
    for(const k of hands)t.pipe(bronze,[u+k*.184,2.328,-.137],[u+k*.184,2.353,-.137],.016,6)
    const sealRing=station(a,x,1.371,-.866,'back')
    t.turn(tin,sealRing.at(0,0,-.002),[[-.019,.105],[.013,.105],[.013,.083],[-.011,.083]],14,[sealRing.n,sealRing.u,Y])
    sealRing.plate(iron,0,0,.004,.087,.066,.026)
    scuffs(station(a,x,0,.3355),0,.233,0,.93,s>0?615:551)
    box(soot,x,.174,.335,.691,.061,.043)
    box(zinc,x,.185,.361,.572,.023,.013)
  }
  scuffs(station(a,0,0,.7355),-.753,1.854,0,.613,598)
  receiverFinish(a)
}

// The locking bar spans the front pocket. The pressure block vents
// through the right return, below the hydraulic oil cap.
export function pressHead(a:Shop){
  const {t,box,bolt}=a
  const gate=station(a,-.393,1.725,.7165)
  note(gate,.437,.013,0,'HANDS CLEAR',.605,.092,true)
  seal(gate,.859,.014,0)
  lamp(gate,-.818,.003,0,.065,ember)
  const pump=station(a,1.244,1.027,.674)
  badge(pump,0,-.345,0,'CP-36',.341)
  for(const s of hands)
    lamp(pump,s*.152,.257,.0285,.041,s===1?ember:pilot)
  t.turn(zinc,[1.234,1.279,.7025],[[-.011,.078],[.043,.078],[.051,.071],[.051,.054],[-.008,.054]],18,[Z,X,Y])
  box(red,1.235,1.291,.784,.063,.011,.013)
  box(frame,-1.582,.803,-.039,.084,.723,1.093)
  const left=station(a,-1.624,.803,-.039,'left')
  hatch(left,1.063,.687,oil)
  punches(left,-.11,.046,.039,.524,.403,2,5,tin)
  seal(left,.291,.13,.039)
  const right=station(a,1.6185,.929,-.082,'right')
  hatch(right,1.057,.877,alluvium)
  punches(right,.018,-.149,.039,.804,.381,3,6,soot)
  right.plate(iron,0,.19,.039,.506,.143,.033)
  right.plate(zinc,0,.212,.053,.438,.047,.026)
  const rear=station(a,-.391,.819,-.692,'back')
  hatch(rear,1.842,.629,soot)
  for(const s of hands){
    rear.plate(tin,s*.624,.008,.047,.141,.48,.043)
    for(const j of hands)rear.screw(s*.624,j*.173,.0685,.024)
    const x=-.386+s*.618
    t.pipe(oil,[x,2.629,-.029],[x,2.668,-.029],.242,18)
    t.pipe(zinc,[x,2.657,-.029],[x,2.677,-.029],.117,8)
    box(iron,x,2.147,.198,.138,.079,.155)
    bolt(x,2.15,.2755,.038)
    box(iron,x,2.398,.201,.137,.06,.161)
    bolt(x,2.395,.2815,.031)
    const q=1.243+s*.124,z=-.086+s*.083
    t.pipe(bronze,[q,1.784,z],[q,1.86,z],.063,8)
    t.pipe(chrome,[q,1.837,z],[q,1.897,z],.048,8)
    t.pipe(bronze,[.383,2.259,z],[.533,2.259,z],.068,8)
    box(tin,x,.242,.757,.253,.086,.044)
    for(const j of hands)bolt(x+j*.09,.242,.779,.018)
  }
  t.pipe(iron,[-1.252,1.039,.706],[.457,1.039,.706],.033,11)
  for(const x of [-1.184,.398]){
    box(tin,x,1.039,.671,.099,.173,.125)
    bolt(x,1.087,.7335,.015)
  }
  scuffs(station(a,0,0,.7615),-.391,1.214,0,1.789,112)
  scuffs(station(a,0,0,.6975),1.053,.291,0,.871,643)
  // Aggregate repair at the feed end.
  box(dust,.939,.103,.81,.536,.064,.077)
  pumpFinish(a)
}
