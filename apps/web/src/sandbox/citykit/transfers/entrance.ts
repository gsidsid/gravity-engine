import { type Yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { label } from '../../port/legends'
import { cast, intake, pad, screw, slab, weld } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { sign } from './finishes'
import { amber, downlight, lock, metro, oxide, reader, service, shoe, slate, warm } from './lockwork'

const reed=metal.enamel(0x224741)
const weather=metal.grit(0xb7bfc0)
const iceSeal=metal.elastic(0x22343c)
const baffle=metal.satin(0x77604b)

// Parcel collection is inside the drip line at interchange stations.
// The little bays have separate hinged doors and one common lock bar.
function collection(d:Yard,x:number,z:number,w:number) {
  const {box,mid,fine}=d
  slab(d,[x,1.387,w,2.24,.113],z-.091,z+.041,slate,.029)
  const pitch=(w-.108)/2
  for(const s of sides) {
    const a=x+s*pitch*.5
    const n=mid?s===1?3:4:2
    const h=1.651/n
    for(let j=0;j<n;j++){
      const y=.352+h*(j+.5)
      box(j===1&&s<0?d.service:d.alum,a,y,z+.061,pitch-.019,h-.028,.072)
      if(!mid)continue
      const u=a-s*(pitch*.5-.091)
      box(rib,u,y,z+.098,.084,.15,.026)
      box(j===1?amber:zinc,u,y+.022,z+.113,.061,.038,.015)
      if(fine)box(zinc,a+s*(pitch*.5-.053),y,z+.097,.044,h-.119,.021)
    }
  }
  if(mid)sign(d,x,2.251,z+.041,w-.231,label.baggage)
  else box(warm,x,2.248,z+.054,w-.372,.095,.068)
}

// Open rain shelter. The long gutter falls to the exposed pair of
// leaders at the west end. A clear span to the east opens a side view
// through the shelter, with a low bench beyond the lift portal.
function channel(d:Yard,k:number) {
  const {box,t,mid,fine}=d
  const p=k===0?-.37:k===1?.22:-.08
  lock(d,.328)
  pad(d,-3.215,-.3555,2.062,2.366,0,3.494,.222,d.service,.054)
  pad(d,-3.22,-.371,2.191,2.557,.061,.298,.276,weld,.034)
  pad(d,3.136,-1.183,2.052,.66,0,3.251,.142,d.hull,.025)
  if(k===0) {
    box(slate,3.161,.021,-.448,1.552,.042,1.073)
    pad(d,3.161,-.448,1.726,1.119,.021,2.759,.133,d.spine,.042)
    collection(d,3.161,.1115,1.537)
    box(reed,3.16,2.739,-.313,1.808,.163,1.349,.073)
    box(warm,3.156,2.663,.263,1.358,.051,.071)
  } else {
    // The seat is supported by two separate cast legs, clear of the
    // finger guards at the roller shutter and the swinging bin cover.
    for(const s of sides)box(cast,3.158+s*.591,.221,-.469,.131,.442,.512)
    box(weld,3.148,.448,-.477,1.697,.096,.659,.018)
    for(const s of sides)box(d.lip,3.146,.518,-.479+s*.151,1.654,.067,.269)
    box(rib,3.136,.877,-.846,1.684,.452,.119)
    box(ink,3.144,1.859,-.802,1.769,1.127,.121)
    box(d.sheen,3.141,1.853,-.735,1.606,.977,.047)
    if(mid) {
      for(const s of sides)box(zinc,3.143+s*.741,.957,-.788,.06,.348,.052)
      // Hang the exit at the front of the rain tray, beyond both
      // leaders. A panel at the seat is hidden by the post on approach.
      for(const a of [-.564,.564]){
        const q=3.006+a
        box(weld,q,2.957,1.297,.097,.417,.148)
        if(fine)box(zinc,q,3.058,1.301,.186,.135,.266)
      }
      sign(d,3.006,2.724,1.305,1.306,label.wayOut)
      // Keep the local route diagram on the sheltered wall.
      for(const a of [-.479,-.137,.364]){
        box(reed,3.144+a,2.044,-.704,.036,.236,.077)
        box(a<0?warm:d.light,3.144+a,2.078,-.656,.063,.067,.041)
      }
      box(amber,3.121,2.021,-.674,1.02,.028,.035)
      for(let i=0;i<4;i++)box(i===0?warm:d.lip,2.978,1.754-.087*i,-.687,1.02-.071*i,.027,.06)
      box(warm,3.145,2.492,-.782,1.426,.097,.203)
    }
    if(k===2) {
      // The windward return stops 770 mm short of the weather edge.
      box(reed,4.106,1.603,-.082,.145,3.206,1.916)
      for(let i=0;i<5;i++)box(i===0?d.feature:d.lip,4.182,1.587,-.701+.324*i,
        .152,2.641,.087)
      box(amber,4.107,1.864,.878,.092,.992,.061)
    }
  }
  // One flat rain tray and an offset raised lantern. The exposed air
  // gap lets air through a ventilated infill. Nothing is free floating.
  pad(d,0,.007,8.93,3.199,3.106,3.312,.373,slate,.046)
  pad(d,0,.016,8.976,3.163,3.287,3.418,.326,d.lip,.052)
  const width=k===0?4.224:k===1?6.214:7.301
  pad(d,p,-.265,width,2.202,3.354,3.987,.209,d.service,.031)
  pad(d,p,-.154,width+.473,2.633,3.932,4.138,.277,reed,.046)
  if(k===2) {
    for(const s of sides)pad(d,2.214*s,-.22,2.539,1.962,4.102,4.39,.216,d.hull,.044)
  } else {
    const x=k===1?-1.198:.164
    pad(d,x,-.248,2.974,1.873,4.102,4.357,.233,d.hull,.06)
    if(mid)for(let i=0;i<5;i++)box(rib,x,4.362,-.938+.347*i,2.562,.042,.226)
  }
  // The long rail doubles as the rain channel over the passenger side.
  box(ink,0,3.192,1.57,8.153,.157,.129)
  box(warm,0,3.167,1.638,7.813,.044,.019)
  for(const s of sides) {
    const x=s*3.935
    box(d.service,x,1.569,1.076,.206,3.138,.242)
    box(zinc,x,.284,1.078,.338,.568,.381)
    t.beam(d.lip,[x,2.456,1.081],[x-.689*s,3.145,1.081],.109,.17)
    t.beam(d.lip,[x,2.394,1.072],[x,3.158,.308],.151,.129)
    if(fine)for(const y of [.627,2.301,2.833])
      box(zinc,x,y,1.077,.242,.069,.266)
  }
  // Rainwater discharges through the west cheek. Two brackets carry
  // the folded gutter at roof level. The hanging blade and arrow are
  // separately replaceable, with a clear slot between their returns.
  const brow=1.536, a=p-1.763
  for(const s of sides) {
    box(weld,p+s*1.751,3.796,1.124,.145,.752,.635)
    box(d.lip,p+s*1.746,4.123,1.237,.219,.136,.607)
  }
  box(reed,p,4.211,1.304,4.39,.123,.547)
  box(zinc,p,4.268,1.588,4.404,.063,.093)
  box(slate,p+.389,3.813,1.463,3.412,.748,.146)
  box(d.service,a,3.792,1.449,.737,.783,.174)
  box(d.lip,p+.378,3.449,1.421,3.473,.072,.157)
  box(ink,a,3.674,1.343,.427,.456,.156)
  metro(d,p+.316,3.83,brow,3.199,.625)
  downlight(d,a,3.842,brow,.543,amber)
  if(mid) {
    box(zinc,p-2.123,4.137,1.466,.12,.239,.194)
    box(weld,p-2.148,4.071,1.357,.154,.108,.247)
    const fins=k===2?4:3
    for(let j=0;j<fins;j++){
      const x=p-1.082+j*2.78/(fins-1)
      box(rib,x,3.862,1.36,.067,.647,.118)
      box(d.lip,x,4.105,1.318,.112,.211,.234)
    }
    if(fine)for(const x of [p-2.071,p-1.453,p-1.263,p+2.022]){
      screw(d,x,4.111,brow,.014)
      screw(d,x,3.511,brow,.013)
    }
  }
  if(mid) {
    const x=-3.228
    service(d,x,1.467,.827,1.421,2.119,reed)
    sign(d,x,2.178,.896,1.196,label.transit)
    reader(d,x,.896)
    for(let i=0;i<6;i++)box(d.lip,x,2.688+.053*i,.846,1.274,.026,.144)
    const end=returnWall(d,-4.246,-.328,-1)
    intake(end,0,2.321,0,1.58,.913,9,d.lip)
    service(end,0,1.003,0,1.601,1.391,d.hull)
    service(inland(d,-3.215,-1.541),0,1.71,0,1.634,2.403,d.spine)
    service(inland(d,3.136,-1.513),0,1.659,0,1.677,2.428,d.spine)
    for(let i=0;i<4;i++) {
      const x=p+(i-1.5)*width*.226
      box(slate,x,3.675,-1.374,.194*width,.397,.091)
      if(fine)for(let j=0;j<4;j++)box(d.lip,x,3.548+j*.086,-1.424,.187*width,.024,.071)
    }
  }
  for(const x of [-3.992,-3.738]) {
    t.pipe(oxide,[x,.034,.936],[x,3.139,.936],.083,fine?16:8)
    if(mid)for(const y of [.411,1.089,2.417,3.023])
      box(d.lip,x,y,.889,.217,.068,.204)
  }
  if(fine) {
    for(const s of sides) for(let i=0;i<=4;i++)
      box(slate,s*4.034,3.425,-.971+.5*i,.384,.028,.392)
    for(let i=0;i<6;i++)box(weld,-3.044+1.219*i,3.105,1.413,.039,.097,.283)
  }
}

// A heated snow lock. Most of the roof is the head of the sliding car,
// shielded between two hollow cheeks. Deep seals, storm doors and a
// service grille keep the intake above the banks at the pavement edge.
function cleat(d:Yard,k:number) {
  const {box,t,mid,fine}=d
  lock(d,.859)
  const shoulders=k===2?[4.076,4.073]:k===1?[4.534,3.594]:[3.579,4.403]
  for(const s of sides) {
    const x=s*3.283, top=shoulders[s<0?0:1]
    pad(d,x,-.166,2.281,2.768,0,top,.303,d.hull,.092)
    pad(d,x,-.153,2.344,2.867,.032,.44,.344,d.spine,.087)
    pad(d,x,-.17,2.336,2.841,top-.166,top+.081,.357,weather,.043)
    // Raised end curb above the service hatch takes the snow load.
    for(const a of sides)
      box(d.lip,x+a*.728,top+.108,-.173,.147,.121,2.078,mid?.027:0)
    const post=x-.747*s
    slab(d,[post,1.872,.521,3.531,[.076,.075,.21,.186]],.97,1.534,d.service,.072,d.lip)
    slab(d,[post,1.893,.269,3.218,.061],1.512,1.561,ink,.014)
    box(warm,post,2.049,1.563,.109,2.478,.027)
    const at=x+.181*s
    shoe(d,at,1.218,1.163)
    const baggage=k===1&&s<0
    if(baggage) {
      collection(d,at,1.218,1.144)
      intake(d,at,2.898,1.218,1.161,.711,8,d.lip)
    } else {
      service(d,at,1.342,1.218,1.114,1.684,d.spine)
      intake(d,at,2.773,1.218,1.126,.931,k===2?7:11,d.lip)
    }
    if(top>4.24) {
      slab(d,[x,3.729,1.808,.853,.163],1.156,1.312,d.service,.036)
      downlight(d,x,3.745,1.312,.997)
      if(mid) for(const a of sides)
        box(zinc,x+a*.681,3.736,1.331,.058,.373,.058)
    }
    if(!mid)continue
    if(!baggage) {
      // Field-replaceable crash skin and vertical compression dogs.
      for(const a of sides) {
        const y=1.354+.601*a
        box(d.lip,at+.516*s,y,1.308,.091,.173,.088)
        if(fine)screw(d,at+.516*s,y,1.352,.026)
      }
      box(ink,at,1.857,1.299,.869,.241,.067)
      for(const a of sides)box(a>0?d.feature:warm,at+a*.19,1.864,1.333,.301,.078,.015)
    }
    const end=returnWall(d,x+s*1.1405,-.179,s<0?-1:1)
    service(end,0,1.593,-.044,1.878,2.341,d.hull)
    for(let i=0;i<3;i++)
      end.box(d.lip,0,.745+i*.142,.039,1.604,.066,.064)
    intake(end,0,3.071,0,1.799,.448,5)
    const rear=inland(d,x,-1.537)
    service(rear,0,1.272,0,1.786,1.877,d.service)
    intake(rear,0,2.79,0,1.701,.692,7)
    if(fine) {
      if(!baggage)for(let j=0;j<8;j++) {
        const u=x+.588*s
        box(d.lip,u,.573+j*.201,1.289,.128,.082,.029)
      }
      for(const z of [-.862,.478])
        t.pipe(zinc,[x,top+.053,z],[x,top+.112,z],.096,12)
    }
  }
  // Insulated door chamber. The side towers receive the lintel rather
  // than extending an unbroken strip over the whole row of plant.
  pad(d,0,-.076,5.072,2.949,3.052,3.974,.309,d.service,.077)
  // Heated header. Ceramic pressure plates clamp a sealed, replaceable
  // glass enamel rail. Cast locks retain two exposed cartridge pairs.
  box(weld,0,3.343,1.412,4.462,.921,.198)
  box(iceSeal,0,3.333,1.503,3.967,.821,.076)
  box(d.service,0,3.337,1.541,3.912,.769,.046)
  box(d.alum,0,3.804,1.481,4.439,.132,.327)
  box(weather,0,2.934,1.512,4.231,.094,.117)
  metro(d,0,3.358,1.564,3.781,.629)
  for(const s of sides) {
    const x=s*2.137
    box(d.alum,x,3.328,1.458,.299,.876,.231)
    box(rib,x,3.361,1.566,.191,.563,.044)
    for(const q of sides){
      const pin=x+q*.048
      if(mid)t.pipe(q===s?amber:zinc,[pin,3.128,1.586],[pin,3.592,1.586],.031,fine?12:8)
      else box(q===s?amber:zinc,pin,3.362,1.589,.053,.447,.051)
    }
    for(const y of [3.123,3.598]){
      box(slate,x,y,1.584,.212,.083,.113)
      if(fine)for(const q of sides)screw(d,x+.074*q,y,1.639,.012)
    }
  }
  pad(d,0,.024,5.472,3.202,3.868,4.056,.436,weather,.062)
  const hood=k===2?3.871:2.587
  pad(d,0,-.436,hood,2.122,4.022,4.538,.321,d.service,.083)
  pad(d,0,-.427,hood+.079,2.156,4.46,4.674,.315,weather,.059)
  if(k===2)for(const s of sides){
    // Snow guide rails align with the sliding pocket. Cast angles at
    // the top tie the cold-side jamb to the lintel above.
    const x=s*1.295
    box(d.service,x,1.374,1.221,.249,2.748,.664)
    box(d.lip,x,.966,1.557,.208,1.181,.099)
    box(warm,x,2.119,1.544,.081,.773,.05)
    t.beam(d.alum,[x,2.172,1.334],[x+.581*s,2.753,1.334],.182,.195)
  }
  if(!mid)return
  intake(d,0,4.258,.625,hood-.642,.342,5)
  for(const s of sides) {
    const x=s*1.102
    box(d.feature,x,2.762,1.281,2.158,.121,.478)
    for(let j=0;j<3;j++) {
      const z=.747+j*.231
      box(d.lip,x,4.064,z,2.132,.043,.042)
    }
    if(fine)for(let j=0;j<4;j++)screw(d,s*(.386+j*.407),3.003,1.564,.021)
  }
  box(ink,0,2.696,1.299,2.233,.077,.13)
  // The lens remains exposed below the removable P1 sleeve.
  box(weld,0,2.649,1.308,2.173,.056,.254)
  box(warm,0,2.623,1.308,2.059,.028,.107)
}

// Offset filter stack. A shaded, open inspection gallery is separated
// from the fare equipment by a ribbed dust wall. The outer grilles are
// individually removable without bringing a crane across the carriageway.
function scrubber(d:Yard,k:number) {
  const {box,t,mid,fine}=d
  lock(d,.176)
  const tall=k===1?4.087:4.485
  const tower=-3.198, back=k===1?-.143:-.201
  pad(d,tower,back,2.333,2.743,0,tall,.284,d.hull,.057)
  pad(d,tower,-.087,2.555,2.992,.027,.487,.355,d.spine,.051)
  pad(d,tower,back,2.406,2.864,tall-.137,tall+.081,.343,d.alum,.052)
  const nose=back+1.3715
  shoe(d,tower,nose+.011,1.901)
  intake(d,tower,1.704,nose,1.71,2.111,12,baffle)
  const name=tower-.021
  slab(d,[name,3.366,2.02,.772,[.135,.04,.11,.189]],nose-.038,nose+.179,slate,.04,d.lip)
  if(mid)sign(d,name,3.371,nose+.179,1.624,label.transit)
  else downlight(d,name,3.349,nose+.179,.717)
  for(const s of sides) {
    const x=tower+s*.951
    box(oxide,x,1.674,nose+.08,.136,2.448,.272)
    if(mid)for(let j=0;j<5;j++) {
      box(baffle,x,.701+j*.485,nose+.213,.171,.184,.049)
      if(fine)screw(d,x,.701+j*.485,nose+.239,.027)
    }
  }
  if(tall>4.3)for(let i=0;i<3;i++)box(slate,tower,3.952+i*.118,nose+.019,1.601,.072,.082)
  if(mid) {
    const end=returnWall(d,-4.3645,back,-1)
    for(const s of sides)service(end,s*.473,2.058,0,.859,2.717,d.spine)
    intake(end,0,3.702,0,1.866,.454,5,baffle)
    const rear=inland(d,tower,back-1.335)
    service(rear,0,1.876,0,1.697,2.266,oxide)
  }
  // Offset tower and ventilated bridge leave the eastern corner open.
  // Both columns bear on anti-strike pucks. The condenser stands over
  // the rear column with its copper return dropping into a valve chest.
  const east=k===1?3.798:k===2?4.165:4.014
  if(k===2) {
    pad(d,3.135,.369,1.388,.886,0,2.74,.139,d.service,.047)
    collection(d,3.135,.812,1.273)
    for(let j=0;j<3;j++)
      box(baffle,3.132,2.677+.116*j,.481,1.403,.071,1.221)
    for(const s of sides)
      box(oxide,3.135+s*.495,2.889,.167,.084,.74,.21)
  }
  for(const s of sides) {
    const z=s*1.213
    pad(d,east,z,.497,.539,0,.625,.088,weld,.045)
    pad(d,east,z,.322,.365,.519,3.441,.053,oxide,.019)
    box(d.feature,east,.589,z,.391,.07,.421)
    t.beam(baffle,[east,2.62,z],[east-.778,3.398,z],.167,.141)
    if(mid)for(let i=0;i<3;i++)
      box(d.lip,east,2.339+.109*i,z,.348,.039,.382)
  }
  pad(d,.996,-.084,6.808,2.777,3.073,3.283,.295,d.service,.046)
  pad(d,.99,-.033,6.915,3.127,3.359,3.526,.292,baffle,.061)
  // Separated horizontal solar blades above the insulated ceiling.
  const n=k===2?4:k===1?8:6
  for(let i=0;i<n;i++) {
    const z=-1.331+2.618*i/(n-1)
    box(i===n-1?d.feature:slate,1.011,3.329,z,6.762,.169,.133)
  }
  const marker=k===2?-.206:.201
  // A cast sun breaker spans two supports on the main filter bank.
  // The white-hot dust-facing blade has a carbon underside. Keep the
  // two pressings clear of the maintenance label on the west column.
  const west=marker-.294, fareLight=marker+1.919
  box(ink,marker,3.047,1.452,4.207,.131,.212)
  box(oxide,west,3.424,1.468,3.658,.784,.128)
  box(cast,fareLight,3.457,1.444,.709,.701,.176)
  box(baffle,marker,3.826,1.337,4.463,.119,.402)
  box(ink,marker,3.823,1.545,4.521,.069,.169)
  box(d.alum,marker,3.849,1.583,4.607,.074,.129)
  for(const x of [west-1.355,west+1.148,fareLight+.169]){
    box(cast,x,3.592,1.368,.113,.537,.199)
    if(mid)box(weld,x,3.716,1.301,.174,.126,.224)
  }
  metro(d,west,3.442,1.532,3.452,.628)
  downlight(d,fareLight,3.429,1.532,.541,amber)
  if(mid){
    // Vents under the projecting return, well below the cap line.
    for(let i=0;i<3;i++) {
      const x=marker-.179+(i-1)*1.227
      box(i===0?d.feature:baffle,x,3.028,1.569,1.14,.048,.077)
    }
    if(fine)for(const x of [west-1.777,west+1.782,fareLight-.289,fareLight+.287]){
      screw(d,x,3.182,1.532,.017)
      screw(d,x,3.691,1.532,.017)
    }
  }
  const right=k===2?2.157:2.842
  const width=k===2?3.64:2.477
  pad(d,right,-.567,width,1.768,3.484,k===1?4.39:4.166,.223,d.spine,.032)
  const cap=k===1?4.327:4.11
  pad(d,right,-.549,width+.114,1.915,cap,cap+.141,.274,d.hull,.046)
  for(const s of sides) {
    const x=right+s*width*.273
    pad(d,x,-.546,width*.442,1.366,cap+.091,cap+.244,.143,slate,.039)
    if(mid)for(let i=0;i<6;i++)box(baffle,x,cap+.245,-1.066+i*.209,width*.343,.059,.086)
  }
  if(mid)intake(d,right,3.816,.317,width-.48,.398,6,baffle)
  box(weld,3.021,.019,-1.07,1.411,.038,.688)
  pad(d,3.021,-1.07,1.45,.913,.025,1.182,.148,d.service,.025)
  service(d,3.03,.687,-.614,1.118,.712,d.hull)
  const count=k===0?3:2
  for(let i=0;i<count;i++) {
    const x=2.691+i*.301
    t.pipe(i===0?slate:oxide,[x,1.111,-.984],[x,3.141,-.984],.107,fine?16:8)
    if(mid)for(const y of [1.331,2.463,2.959])
      t.pipe(d.lip,[x,y-.067,-.984],[x,y+.067,-.984],.128,fine?14:8)
  }
  if(mid) {
    for(let i=0;i<3;i++)box(weld,3.048,1.27+i*.74,-1.192,1.692,.085,.256)
    box(d.alum,2.984,2.345,-.786,1.021,.461,.23)
    sign(d,2.981,2.356,-.671,.787,label.warning)
  }
}

export function street(d:Yard,pattern=0) {
  const k=pattern===2?2:pattern===1?1:0
  if(d.ice)cleat(d,k)
  else if(d.dry)scrubber(d,k)
  else channel(d,k)
}
