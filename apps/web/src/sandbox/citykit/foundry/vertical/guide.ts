// One open storey of a duplex wall railway. The polished webbed bars
// on both faces are replaceable as a unit on the same bolt pitch.
// Only the running surfaces and cap seat match across the three types.
import { add, X,Y,Z,type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { cast } from '../mineral.ts'
import { front,shade,sides,vertical } from '../form.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  aft, ash, black, bolt, bolts, boot, brass, circle, clay, cold, dust, earth, felt, ice,
  label, lamp, left, moss, nickel, oil, opaque, point, red, right, salt, socket, steel,
  trunnion, vehicle, type Bench,
} from './frame.ts'

export const guide=vehicle('lift-guide',[3.18,1.18,7.18],{
  use:'Set on a pile cap. The ride channel faces the landing. The narrow return faces the service shaft. Bolt the traction head to the level crown.',
  clearance:[.45,.895,2.782,.21],
  sockets:[
    socket('ride-left',[-.91,2.185,.59],Z), socket('ride-right',[.91,2.185,.59],Z),
    socket('return-left',[-.52,3.44,-.59],aft[0]), socket('return-right',[.52,3.44,-.59],aft[0]),
    socket('crown',[0,7.18,0],Y),
  ],
},{alpine,ice:truss,badlands:ridge})

function track(b:Bench){
  const {g,fine}=b
  const cold=b.theme==='ice'
  for(const side of sides)for(const s of sides){
    const a=side>0?front:aft,x=(side>0?.91:.52)*s
    const c:V=[x,3.589,.548*side]
    const p=point(c)
    g.box(black,p(0,0,-.092*side),[.215,6.978,.101],.012)
    g.box(oil,p(-.011*s,0,-.035*side),[.068,6.966,.111],.006)
    g.box(cold?nickel:steel,p(0,0,.023*side),[.124,7.013,.038],.006)
    g.box(brass,p(.072*s,0,.005*side),[.041,6.849,.03],.005)
    const count=cold?5:7
    for(let i=0;i<count;i++){
      const y=6.441*(i/(count-1)-.5)
      const at=p(.068*s,y,-.097*side)
      g.box(i===1?red:steel,at,[.211,.173,.161],.014)
      if(fine){
        const tip=add(at,[.064*s,0,.0805*side])
        bolt(b,tip,a[0],.021)
        if(i%2===1)weep(g,tip,[.008*s,-.052,0],a[0],.022,83+i)
      }
    }
  }
  g.box(oil,[0,7.076,0],[1.397,.158,.773],.019)
  g.box(nickel,[0,7.146,0],[.781,.068,.582],.01)
  if(fine)for(const side of sides)for(const t of sides){
    bolt(b,[side*.551,7.155,.201*t],Y,.028)
  }
}

const block=metal.grit(0x6b6860)
const tar=metal.grit(0x3f403f)
const resin=metal.satin(0x584b40)
// Rain gallery on an existing poured frame. The repaired crossbeam is
// still carrying the original timber packers and a relief pipe.
function alpine(b:Bench){
  const {g,fine}=b
  track(b)
  g.loft(tar,[
    [0,1.542,.49,.022],[.246,1.538,.492,.016],
    [.308,1.477,.409,.026],[.602,1.347,.371,.019],
  ],[0,0,0],vertical)
  for(const s of sides){
    const x=1.063*s
    const face=s<0?left:right
    const col:V=[x,3.594,.327]
    cast(g,s<0?block:ash,col,front,.852,6.699,.736,fine,
      {lot:s+49,batter:s<0?[.337,.092]:[.073,.216],pitch:.161,ties:[2,9]})
    const outside:V=[1.489*s,1.684,.002]
    cast(g,s<0?ash:block,outside,face,.887,2.875,.433,fine,
      {lot:126+s,batter:[.094,.133],pitch:.131,ties:[2,5]})
    g.box(black,[s*.91,3.542,.371],[.231,6.845,.136],.009)
    // Through-wall bearing keys at the heels of the two shear walls.
    g.box(steel,[x,1.121,.414],[.591,.339,.23],.021)
    g.box(oil,[x+.092*s,1.144,.497],[.357,.241,.113],.009)
    const plate:V=[1.336*s,1.755,.509]
    g.box(black,add(plate,[0,0,-.107]),[.222,.621,.248],.013)
    g.box(black,plate,[.271,.709,.071],.008)
    g.box(resin,add(plate,[0,0,.036]),[.229,.644,.036],.005)
    if(fine){
      bolts(b,add(plate,[0,0,.054]),.153,.581,.019)
      for(const t of sides)bolt(b,[1.239*s,1.144+.066*t,.5535],Z,.026)
      weep(g,add(plate,[.0765,.291,.054]),[.004,-.31,0],Z,.053,5+s)
      scuff(g,add(plate,[-.084,-.243,.054]),add(plate,[.088,-.189,.054]),Z,.012,s,nickel)
    }
    g.loft(steel,[
      [.339,.076,.107,.008],[1.762,.103,.139,.013],
      [2.311,.071,.102,.006],[4.011,.081,.112,.008],
      [6.621,.062,.098,.009],
    ],[.516*s,0,-.36],vertical)
    for(const y of [.59,2.022,3.266,4.99,6.627]){
      g.box(black,[.651*s,y,-.326],[.562,.246,.221],.016)
    }
    // The plinth and head are intentionally heavier than the span.
    g.loft(ash,[
      [5.968,.178,.23,.008,-.079*s],[6.588,.398,.321,.019,.056*s],
      [6.852,.418,.399,.023,.083*s],
    ],[x,0,0],vertical)
    g.box(oil,[1.316*s,6.849,.016],[.271,.324,.827],.018)
    if(fine)for(const t of sides){
      const a=add(outside,[0,t*1.014,-.003])
      g.box(oil,a,[.072,.317,.511],.016)
      bolts(b,add(a,[.036*s,0,0]),.391,.193,.022,face)
      trunnion(b,add(a,[.036*s,0,0]),.077,face,black)
    }
  }
  // A suspended box girder is split and bolted around the guide studs.
  g.box(black,[0,6.949,-.031],[2.868,.268,.804],.024)
  g.box(moss,[0,6.719,-.011],[1.939,.377,.721],.029)
  for(const y of [.828,2.771,5.576]){
    g.loft(tar,[[-.982,.251,.271,.024],[-.603,.163,.253,.014],
      [.476,.159,.234,.013],[1.038,.226,.29,.015]],[0,y,.027])
    g.box(resin,[0,y-.094,.279],[1.315,.09,.163],.006)
    for(const s of sides)g.box(oil,[s*.486,y,.311],[.097,.364,.138],.009)
  }
  const brace:V=[0,3.794,-.167]
  g.loft(ash,[
    [-1.263,.119,.173,.017,-.049,-.06],[-.621,.133,.197,.021],[-.162,.177,.221,.039],
    [.942,.127,.158,.014,.047,.031],[1.311,.119,.191,.022,.091,.028],
  ],brace)
  const tag:V=[-.207,3.794,.103]
  g.box(black,tag,[.689,.321,.146],.013)
  g.box(moss,add(tag,[0,.001,.071]),[.628,.273,.058],.009)
  label(b,add(tag,[0,.001,.1]),'04',.194)
  if(fine)bolts(b,add(tag,[0,.001,.1]),.544,.181,.021)
  wetServices(b)
  cableRack(b)
}

function wetServices(b:Bench){
  const {g,fine,n}=b
  const x=.196
  const pipe=metal.turned(0x725748)
  const p=point([x,0,-.077])
  g.band(pipe,p(),.243,6.762,.098,0,.012,n,vertical)
  for(const [j,y] of [.796,1.711,2.859,4.102,5.513,6.411].entries()){
    g.band(black,p(0,y),-.087,.082,.133,.083,.008,n,vertical)
    g.box(moss,p(.207,y,-.041),[.401,.073,.134],.007)
    if(fine){
      gland(g,p(0,y+.169),Y,.098,n)
      g.band(nickel,p(0,y),-.044,.048,.137,.119,.004,n,vertical)
      const land=p(.107,y,.019)
      g.box(steel,land,[.051,.106,.094],.009)
      bolt(b,add(land,[0,.001,.047]),Z,.016)
      if(j===3)trunnion(b,add(land,[0,-.006,.047]),.044,front,brass)
    }
  }
  g.box(black,[-.458,3.498,.023],[.091,6.394,.108],.011)
  for(const y of [1.12,4.621,6.53]){
    g.beam(oil,[-.457,y,.023],[-.889,y-.236,.054],.081,.074,.007)
    if(fine)bolt(b,[-.458,y,.077],Z,.017)
  }
  const smaller=metal.enamel(0x4b4c44)
  formedTube(g,smaller,[[-.197,.365,.037],[-.197,1.251,.037],[-.297,1.405,-.033],[-.297,3.799,-.033],
    [-.183,4.133,.004],[-.183,6.611,.004]],.047,.086,n)
  for(let k=0;k<7;k++){
    const p:V=[-.161,1.157+k*.796,.016]
    g.box(black,p,[.68,.069,.137],.007)
    if(fine)for(const t of sides){
      g.box(steel,add(p,[.184*t,.003,.061]),[.155,.062,.052],.004)
      bolt(b,add(p,[.184*t,.003,.087]),Z,.014)
    }
  }
  // External drip return turns into the basement behind a clean-out.
  const a:V=[-1.322,3.317,.38]
  formedTube(g,oil,[[a[0],.249,.395],a,[-1.248,3.76,.38],[-1.248,6.39,.38],
    [-1.013,6.517,.363]],.072,.136,n)
  for(const y of [.494,2.336,4.133,5.698,6.239]){
    const q:V=[y>3.3?-1.248:-1.322,y,y>3.3?.38:.391]
    g.band(brass,q,-.049,.051,.096,.064,.004,n,vertical)
    g.box(steel,add(q,[.093,.004,-.079]),[.301,.071,.136],.006)
    if(fine)gland(g,add(q,[0,.123,0]),Y,.07,14)
  }
  const use:V=[-1.308,.721,.43]
  g.band(black,use,-.099,.052,.125,0,.006,n,front)
  g.band(resin,use,.022,.091,.111,0,.009,8,front)
  g.box(steel,add(use,[0,0,.096]),[.072,.072,.051],.008)
  if(fine)circle(b,add(use,[0,0,.091]),front,.082,6,.014)
}

// The back face of a wall railway is exposed from the service decks.
// Fix the protected cable droop high above the counterweight. The left
// cheek carries the bus isolator. The old inspection lamps remain lit.
function cableRack(b:Bench){
  const {g,fine,n}=b
  const wire=metal.cord(0x222124)
  for(const s of sides){
    const x=1.037*s
    cast(g,shade(ash,s<0?.823:1.094),[x,4.453,-.427],aft,.437,4.331,.159,fine,
      {lot:3+s,batter:[.046,.087],ties:[1,6],pitch:.116})
    for(const y of [.593,2.407,5.754]){
      const q:V=[x,y,-.414]
      g.box(black,q,[.492,.401,.12],.018)
      g.box(oil,add(q,[.041*s,0,-.064]),[.321,.294,.056],.01)
      trunnion(b,add(q,[.041*s,0,-.092]),.112,aft,resin)
      if(fine)bolts(b,add(q,[.041*s,0,-.092]),.247,.212,.014,aft)
    }
    // The edges of the replacement steel are welded in short runs.
    const post:V=[1.302*s,4.521,-.037]
    g.box(tar,post,[.241,2.293,.357],.039)
    g.box(black,add(post,[s*.103,0,0]),[.117,1.971,.319],.012)
    const side=s<0?left:right
    for(let i=0;i<9;i++){
      const c=add(post,[.146*s,-.831+.21*i,.069])
      g.box(steel,c,[.067,.127,.343],.013)
      g.pipe(wire,add(c,[.018*s,.067,.173]),add(c,[.018*s,-.068,.173]),.027,n)
      if(fine){
        bolt(b,add(c,[.0335*s,0,-.056]),side[0],.017)
        if(i%3===0)weld(g,add(c,[.0335*s,-.038,.107]),add(c,[.0335*s,.039,.107]),side[0],.006,31+i)
      }
    }
    formedTube(g,felt,[[x,2.942,.228],[1.448*s,3.219,.228],[1.448*s,5.691,.228],
      [1.216*s,5.918,.228],[1.216*s,6.336,.228]],.049,.107,n)
  }
  const q=point([1.316,2.798,-.443])
  g.box(black,q(),[.397,.633,.191],.021)
  g.box(moss,q(-.003,.021,-.091),[.344,.541,.058],.014)
  g.box(boot,q(-.003,.094,-.123),[.294,.166,.023],.011)
  for(let i=0;i<(fine?10:4);i++){
    const c=q(-.119+.248*i/(fine?9:3),.091,-.137)
    g.box(i===2?red:steel,c,[.013,.121,.014],.002)
  }
  g.box(oil,q(.019,-.122,-.127),[.194,.094,.03],.006)
  if(fine){
    bolts(b,q(-.003,.021,-.12),.286,.469,.017,aft)
    scuff(g,q(-.086,-.201,-.12),q(.017,-.224,-.12),aft[0],.018,83,steel)
  }
  const lead=point([1.272,4.043,.363])
  g.box(oil,lead(),[.242,1.27,.169],.023)
  g.box(black,lead(-.006,0,.094),[.178,1.127,.091],.016)
  g.box(opaque,lead(-.003,0,.141),[.143,1.014,.043],.009)
  g.box(lamp,lead(-.007,-.026,.155),[.044,.927,.041],.007)
  for(let i=0;i<7;i++){
    g.box(i===2?red:steel,lead(-.008,-.463+i*.152,.161),[.184,.023,.048],.005)
  }
  if(fine){
    bolts(b,lead(0,0,.0845),.169,1.203,.013)
    const link=point([1.308,4.709,.41])
    g.box(black,link(),[.083,.213,.057],.006)
    bolt(b,link(0,.051,.0285),Z,.018)
  }
  // Supplemental conduits behind the crosshead keep the wiring
  // supported across the gap between the corbels.
  for(let i=0;i<3;i++){
    const y=6.393-.118*i
    const tube=metal.elastic(i===0?0x412e24:0x292726)
    formedTube(g,tube,[[-1.059,y,-.136],[-.463,y,-.136],[-.184,y-.227,-.216],
      [.364,y-.207,-.216],[.667,y,-.119],[.981,y,-.119]],.031,.084,n)
  }
  if(fine)for(const s of sides){
    const p=point([s*.413,6.223,-.201])
    g.box(ironPatch,p(),[.106,.93,.183],.009)
    bolts(b,p(0,0,-.0915),.059,.845,.014,aft)
  }
}
const ironPatch=metal.enamel(0x463e38)

// Ice. Narrow shear truss on sprung insulated legs. The open diagonal
// chain of cradles carries an antifreeze return. The tall bypass coil
// is offset to clear the relief bellows on the neighbouring face.
function truss(b:Bench){
  const {g,fine,n}=b
  track(b)
  const foot=point([0,.088,0])
  g.box(black,foot(),[2.177,.176,.91],.027)
  g.box(steel,foot(0,.084,0),[1.851,.079,.727],.018)
  for(const s of sides){
    const x=.766*s
    g.box(ice,[.911*s,3.521,.374],[.144,6.865,.119],.017)
    g.box(ice,[.521*s,3.531,-.374],[.134,6.871,.119],.014)
    const bearing:V=[x,0,0]
    g.band(steel,bearing,.084,.372,.24,0,.016,n,vertical)
    g.band(boot,bearing,.256,.493,.193,0,.026,n,vertical)
    g.band(nickel,bearing,.419,.564,.232,.036,.014,n,vertical)
    g.band(black,bearing,.502,.641,.132,0,.013,n,vertical)
    if(fine){
      circle(b,add(bearing,[0,.564,0]),vertical,.194,8,.016)
      for(let j=0;j<4;j++){
        const t=.306+j*.031
        g.band(black,bearing,t,t+.014,.211,.186,.004,n,vertical)
      }
    }
    // The outer corners flex with heat. The gusset slots are closed
    // by a removable split shell, never by the running face.
    for(let j=0;j<5;j++){
      const y=.687+1.523*j
      const c:V=[x,y,0]
      g.beam(ice,[.514*s,y,-.394],[.908*s,y,.384],.182,.124,.017)
      g.box(black,c,[.287,.211,.386],.032)
      g.box(salt,[s*.927,y,.247],[.26,.265,.234],.023)
      const flank:V=[x+s*.137,y,.012]
      trunnion(b,flank,.103,s<0?left:right,ice)
      if(fine){
        const flange:V=[.419*s,y,-.318]
        g.box(steel,flange,[.185,.248,.101],.011)
        bolts(b,add(flange,[0,0,-.0505]),.102,.16,.013,aft)
      }
      if(j<4){
        const t=j%2?1:-1
        const a:V=[.717*s+t*.166*s,y+.067,t*.294]
        const q:V=[.717*s-t*.166*s,y+1.456,-t*.294]
        g.beam(steel,a,q,.103,.094,.011)
      }
    }
    g.beam(black,[.761*s,6.579,.026],[.547*s,7.112,.033],.264,.183,.022)
  }
  const spans=[.652,2.189,3.687,5.255,6.764]
  for(const [index,y] of spans.entries()){
    const s=index%2?1:-1
    g.beam(ice,[-.71,y,-.023],[.711,y,-.023],.129,.111,.019)
    g.box(black,[.151*s,y,.039],[.434,.179,.145],.016)
    if(index===4)continue
    const h=spans[index+1]-y
    const a:V=[.766*s,y,-.082]
    const q:V=[-.756*s,y+h,-.059]
    g.beam(oil,a,q,.129,.097,.017)
    const pad=point([0,y+h/2,-.071])
    g.box(steel,pad(),[.258,.266,.169],.023)
    g.box(ice,pad(0,-.011,.091),[.214,.212,.087],.018)
    if(fine){
      bolts(b,pad(0,-.011,.1345),.138,.143,.019)
      trunnion(b,pad(0,-.011,.1345),.039)
      bolts(b,pad(0,0,-.0845),.183,.196,.023,aft)
    }
  }
  // Storage tank and heat exchanger sit below the wind loading line.
  const t:V=[-.187,0,.182]
  g.turn(ice,t,[[.206,0],[.206,.137],[.283,.186],[.972,.186],
    [1.034,.16],[1.111,.083],[1.147,.064],[1.147,0]],n,vertical)
  g.band(salt,t,.297,.945,.204,.178,.016,n,vertical)
  for(const y of [.309,.899]){
    g.band(oil,t,y-.043,y+.039,.226,.186,.011,n,vertical)
    g.box(ice,add(t,[0,y,.197]),[.141,.116,.122],.016)
    if(fine)bolt(b,add(t,[0,y,.258]),Z,.022)
  }
  g.band(brass,t,1.068,1.19,.085,.038,.009,8,vertical)
  const line=[add(t,[0,1.098,0]),add(t,[0,1.447,0]),[.327,1.598,.196],
    [.327,5.749,.196],[.548,6.188,.119],[.556,6.846,.119]] as V[]
  formedTube(g,oil,line,.046,.187,n)
  for(let j=0;j<4;j++){
    const p:V=[.327,2.003+j*1.119,.196]
    g.band(steel,p,-.141,.128,.071,.042,.009,n,vertical)
    g.box(ice,add(p,[.197,0,.009]),[.38,.184,.148],.017)
    g.beam(black,add(p,[.142,0,.034]),add(p,[.581,.244,.188]),.116,.073,.009)
    if(fine){
      bolts(b,add(p,[.197,0,.083]),.299,.106,.014)
      gland(g,add(p,[0,.247,0]),Y,.046,16)
    }
  }
  const motor=point([.317,.487,.111])
  g.band(black,motor(),-.327,.278,.182,0,.013,n,front)
  g.band(ice,motor(),.224,.312,.202,.096,.017,n,front)
  g.band(boot,motor(),.241,.333,.089,0,.006,n,front)
  trunnion(b,motor(0,0,.331),.081,front,brass)
  if(fine)circle(b,motor(0,0,.312),front,.159,8,.019)
  guards(b)
  steamTrace(b)
}

function guards(b:Bench){
  const {g,fine,n}=b
  const tube=metal.satin(0x535f63)
  // Bypass pipe and sliding clamps. High and low thermal joints are
  // staggered across the return, so the pin can be driven out to −X.
  formedTube(g,tube,[[-.813,.687,.051],[-1.137,.687,.051],[-1.137,4.927,.051],
    [-.861,5.23,.051],[-.862,6.746,.051]],.078,.154,n)
  for(const [i,y] of [1.069,2.21,3.781,4.729].entries()){
    const c=point([-1.137,y,.051])
    const pin:V=c(0,0,0)
    g.band(i===0?red:ice,pin,-.066,.067,.108,.068,.011,n,vertical)
    g.box(steel,c(.169,0,.078),[.293,.089,.11],.009)
    g.beam(oil,c(.221,0,.072),[-.91,y+.113,.383],.083,.091,.008)
    if(fine){
      gland(g,c(0,.19),Y,.078,19)
      g.box(black,c(.015,0,.112),[.143,.097,.061],.006)
      bolt(b,c(.015,0,.1425),Z,.017)
    }
  }
  for(const y of [1.592,4.304]){
    const j:V=[-1.137,y,.051]
    g.band(boot,j,-.201,.211,.097,.059,.011,n,vertical)
    for(const t of sides){
      g.band(t<0?steel:ice,j,.209*t-.029,.209*t+.029,.128,.077,.006,n,vertical)
    }
    const teeth=fine?11:5
    for(let i=0;i<teeth;i++){
      const z=.345*((i+.5)/teeth-.5)
      g.band(i===1?oil:steel,j,z-.008,z+.008,.113,.091,.003,n,vertical)
    }
  }
  // The heater cleanout is reached between two wind hoods.
  for(let i=0;i<3;i++){
    const y=1.6+i*1.512
    const l=point([.897,y,-.116])
    g.loft(ice,[[-.468,.071,.143,.019,-.061],[-.272,.133,.216,.027],
      [.311,.103,.189,.034,.031],[.48,.091,.112,.029,.073]],l(),vertical)
    g.box(black,l(.073,.021,.082),[.156,.454,.291],.019)
    g.box(salt,l(.141,.012,.098),[.087,.517,.282],.013)
    const j=l(.169,.046,.092)
    g.box(black,j,[.079,.338,.198],.009)
    const count=fine?9:4
    for(let k=0;k<count;k++){
      const at=add(j,[.044,.289*((k+.5)/count-.5),0])
      g.box(k===2?nickel:oil,at,[.034,.019,.157],.003)
    }
    if(fine)bolts(b,l(.1845,.012,.098),.206,.436,.013,right)
  }
}

// A pressure feed supports all three wind hoods. The remaining pipe is
// carried on the side. Mark the branch isolator for frost.
function steamTrace(b:Bench){
  const {g,fine,n}=b
  const c:V=[.829,0,-.097]
  g.band(black,c,.346,6.694,.089,0,.011,n,vertical)
  for(let k=0;k<5;k++){
    const y=.711+k*1.519
    const p=point([.829,y,-.097])
    g.band(ice,p(),-.136,.139,.117,.079,.009,n,vertical)
    g.beam(steel,p(),p(.089,.017,.458),.107,.127,.013)
    const box=p(.112,.006,.036)
    g.box(black,box,[.149,.279,.178],.009)
    if(fine)bolts(b,add(box,[.0745,0,0]),.122,.193,.015,right)
  }
  const control=point([.903,5.931,-.086])
  g.loft(ice,[[-.489,.139,.116,.027],[-.309,.142,.193,.031],
    [.238,.214,.192,.036,.066],[.581,.103,.152,.026,-.029]],control(),vertical)
  const plate=control(.182,.029,.009)
  g.box(oil,plate,[.244,.421,.322],.023)
  g.box(blueBlack,add(plate,[.122,0,0]),[.044,.39,.29],.006)
  g.box(opaque,add(plate,[.148,.048,.006]),[.024,.141,.157],.007)
  g.box(cold,add(plate,[.162,.043,-.006]),[.012,.018,.102],.003)
  trunnion(b,add(plate,[.144,-.099,.033]),.061,right,red)
  if(fine)bolts(b,add(plate,[.144,0,0]),.231,.331,.014,right)
}
const blueBlack=metal.satin(0x2a3234)


// Badlands. One thick precast blade bears on a cracked basalt shoe.
// Oblique outrigger arms accept unequal thermal movement in the two
// guide strips. Wind is bled off through articulated baffles to the east.
function ridge(b:Bench){
  const {g,fine,n}=b
  track(b)
  g.loft(ash,[[0,1.285,.251,.042],[.361,1.187,.241,.019],
    [.762,.877,.231,.026,-.281],[1.394,.422,.278,.046,-.483],
  ],[0,0,0],vertical)
  g.loft(tar,[[.008,.329,.538,.037],[.481,.319,.383,.019],[.769,.236,.281,.045]],[-.343,0,0],vertical)
  g.box(black,[-.346,.318,.302],[1.027,.36,.326],.051)
  cast(g,dust,[-.399,3.647,.032],front,.861,6.586,.203,fine,
    {lot:47,ties:[2,9],pitch:.139,batter:[1.041,-.532]})
  cast(g,shade(dust,.812),[-.441,1.659,-.309],aft,.715,2.622,.216,fine,
    {lot:6,ties:[2,5],pitch:.108,batter:[-.143,.309]})
  for(const s of sides){
    g.box(black,[.915*s,3.59,.361],[.158,6.855,.154],.011)
    g.box(black,[.52*s,3.547,-.372],[.131,6.816,.171],.009)
    const post:V=[1.246*s,.42,.131]
    g.loft(clay,[[-.347,.196,.166,.026],[-.011,.212,.193,.021],
      [.34,.117,.139,.015,-.197*s],[1.381,.069,.096,.013,-.363*s,-.202],
    ],post,vertical)
    g.box(ironPatch,add(post,[0,-.063,0]),[.504,.119,.439],.016)
    if(fine)for(const t of sides)bolt(b,add(post,[.172*t,-.063,.2195]),Z,.022)
  }
  // The internal pivots bear on distinct outriggers. Each wing has a
  // front runner and a deeper support for the counterweight.
  for(let i=0;i<5;i++){
    const y=.957+1.423*i
    const x=-.409+.177*i
    const pos:V=[x,y,.233]
    const t=i%2===0?-1:1
    const l=-.918-x,r=.918-x
    g.loft(i===3?oil:clay,[
      [l-.081,.058,.067,.009,.169*t,.106],
      [l+.051,.106,.107,.013,.174*t,.082],[-.103,.171,.119,.021],
      [.124,.166,.129,.011],[r-.041,.093,.127,.013,-.135*t,.069],
      [r+.064,.073,.105,.011,-.149*t,.096],
    ],pos)
    const back=add(pos,[0,.011,-.518])
    g.beam(oil,[-.536,y+.073,-.347],[.542,y-.036,-.346],.145,.148,.012)
    g.box(black,back,[.311,.358,.193],.024)
    g.box(ironPatch,[x,y,-.051],[.252,.269,.472],.033)
    g.box(steel,pos,[.379,.298,.246],.027)
    trunnion(b,add(pos,[0,-.006,.123]),.138,front,clay)
    trunnion(b,add(back,[0,0,-.0965]),.119,aft,earth)
    for(const s of sides){
      const a:V=[.913*s,y-.098*t*s,.341],q:V=[.536*s,y-.012,-.361]
      g.beam(oil,a,q,.112,.114,.009)
      const collar=add(a,[0,-.103*t*s,-.011])
      g.box(oil,collar,[.278,.134,.234],.011)
      if(fine){
        const c=add(collar,[.139*s,0,0])
        bolts(b,c,.149,.056,.014,s===1?right:left)
      }
    }
    if(fine){
      const cam=add(pos,[-.271*t,.016,.081])
      g.box(t<0?brass:steel,cam,[.113,.207,.157],.017)
      bolt(b,add(cam,[0,.009,.0785]),Z,.023)
      weep(g,add(cam,[0,.009,.0785]),[.009,-.076,0],Z,.018,i+17)
    }
  }
  g.loft(black,[[-1.193,.137,.159,.019],[-.763,.099,.273,.019],[-.368,.127,.266,.014],
    [.28,.136,.251,.011],[.818,.076,.231,.013],[1.024,.113,.174,.016]],[0,6.939,.011])
  g.box(clay,[.286,6.812,-.013],[.566,.436,.671],.031)
  // Screen shutters come out from the side. Leave the outer spine just
  // forward of the lower kicker, with the cap back under the runner.
  const sweep=point([1.243,3.713,.007])
  g.band(oil,sweep(),-2.198,2.936,.064,0,.008,n,vertical)
  for(const y of [-2.091,-.342,1.121,2.147,2.807]){
    const hub=sweep(0,y,0)
    g.band(ironPatch,hub,-.071,.088,.104,.056,.011,n,vertical)
    g.beam(black,hub,[.962,3.61+y,.329],.082,.149,.008)
    if(fine)bolt(b,add(hub,[0,0,.104]),Z,.021)
  }
  for(let i=0;i<10;i++){
    const c:V=sweep(.052+.021*Math.cos(i*.8),2.591-.409*i,0)
    const m=i===3?ash:shade(earth,.81+.184*Math.sin(i*5.178))
    const w=.209+.041*Math.cos(i*.507)
    g.loft(m,[
      [-.364,w*.669,.029,.004,.019,.149],
      [-.296,w,.061,.012,0,.133],[.271,w-.023,.058,.009,-.036,-.116],
      [.376,w*.714,.059,.011,-.047,-.117],
    ],c,front)
    g.box(steel,add(c,[.037,-.114,.349]),[w*1.583,.063,.117],.009)
    if(fine){
      for(const t of sides)bolt(b,add(c,[.037+t*w*.57,-.114,.4075]),Z,.013)
      scuff(g,add(c,[-.036,-.108,.4075]),add(c,[.073,-.116,.4075]),Z,.011,27+i,brass)
    }
  }
  ridgeDrives(b)
  ridgeSkirt(b)
}

function ridgeDrives(b:Bench){
  const {g,fine,n}=b
  const swivel=point([-1.023,3.486,.071])
  g.band(black,swivel(),-2.539,2.714,.069,0,.011,n,vertical)
  const cable:V[]=[[-1.361,.671,.046],[-1.361,2.209,.046],[-1.193,2.626,.052],
    [-1.193,5.279,.052],[-1.298,5.634,.052],[-1.298,6.419,.052],[-1.006,6.691,.091],[-1.006,6.871,.091]]
  formedTube(g,felt,cable,.043,.142,n)
  for(const y of [1.229,1.924,2.839,4.513,5.827,6.082]){
    const x=y<2.5?-1.361:y>5.6?-1.298:-1.193
    const at:V=[x,y,.051]
    g.band(brass,at,-.067,.069,.068,.031,.008,n,vertical)
    g.box(ironPatch,[(x-1.008)*.5,y,.041],[-x-.993,.088,.092],.008)
    const q:V=[-1.026,y,.061]
    g.band(steel,q,-.068,.068,.101,.053,.006,n,vertical)
    g.beam(black,q,[-.904,y-.041,.342],.089,.123,.009)
    if(fine){
      gland(g,add(at,[0,.122,0]),Y,.043,n)
      bolt(b,add(q,[0,0,.101]),Z,.018)
    }
  }
  const c=swivel(-.158,.041,-.014)
  g.box(ironPatch,c,[.421,1.039,.519],.041)
  trunnion(b,add(c,[0,.127,.2595]),.166,front,oil)
  const pin=add(c,[-.198,-.076,0])
  g.box(oil,pin,[.129,.576,.434],.027)
  g.box(black,add(pin,[-.056,0,0]),[.057,.476,.361],.018)
  const v=add(pin,[-.077,-.011,.026])
  g.box(opaque,v,[.053,.269,.16],.007)
  g.box(lamp,add(v,[-.029,.006,0]),[.014,.141,.043],.003)
  if(fine)bolts(b,add(pin,[-.0845,0,0]),.289,.394,.014,left)
  const panel:V=[-.937,.43,-.39]
  g.box(black,panel,[.519,.561,.181],.024)
  g.box(oil,add(panel,[0,.041,-.081]),[.487,.402,.106],.013)
  for(let i=0;i<(fine?9:4);i++){
    const q=add(panel,[0,.182-.294*i/(fine?8:3),-.147])
    g.box(steel,q,[.338,.018,.054],.003)
  }
  if(fine)bolts(b,add(panel,[0,.041,-.134]),.41,.326,.014,aft)
}

// Controls can be reached with the motor side of the lift exposed at
// the top floor. The end stop is backed by the buttress behind the mast.
function ridgeSkirt(b:Bench){
  const {g,fine,n}=b
  const c=point([-.327,.317,.465])
  g.box(black,c(),[.847,.259,.087],.017)
  g.box(clay,c(.059,0,.039),[.638,.189,.081],.009)
  if(fine){
    bolts(b,c(.059,0,.0795),.549,.119,.016)
    label(b,c(.054,0,.0795),'JACK 02',.056)
    weep(g,c(.333,.06,.0795),[-.003,-.118,0],Z,.027,63)
  }
  const a=point([-1.311,.754,.104])
  g.box(black,a(),[.239,.326,.256],.021)
  g.box(steel,a(-.087,-.051,.074),[.134,.441,.207],.013)
  trunnion(b,a(-.154,-.049,.059),.088,left,brass)
  g.box(black,a(.022,-.211,.036),[.182,.294,.258],.015)
  if(fine)for(let i=0;i<3;i++)g.box(nickel,a(.024,-.249+.067*i,.168),[.121,.032,.033],.005)
  // Replaceable catch shoe. One set of pins in the receiving lug and
  // a keeper over the dirty end of the spring.
  const p=point([.49,.579,.351])
  g.box(black,p(),[.347,.232,.166],.012)
  g.box(steel,p(0,-.023,.076),[.252,.133,.132],.019)
  g.band(boot,p(),-.426,.097,.117,0,.008,n,vertical)
  g.band(steel,p(),-.422,-.199,.067,0,.008,n,vertical)
  const count=fine?8:4
  for(let i=0;i<count;i++){
    const y=-.339+.206*i/(count-1)
    g.band(nickel,p(),y-.009,y+.009,.135,.079,.003,n,vertical)
  }
  g.box(earth,p(0,-.442,-.098),[.381,.19,.491],.026)
  g.box(black,p(0,-.027,.143),[.146,.077,.026],.006)
  if(fine){
    for(const t of sides)bolt(b,p(.046*t,-.027,.156),Z,.017)
    bolt(b,a(.061,-.03,.128),Z,.021)
  }
  // A calibrated travel post trails the counterweight.
  const pos:V=[.276,3.639,-.314]
  g.box(black,pos,[.104,6.309,.091],.012)
  const marks=fine?39:14
  for(let i=0;i<marks;i++){
    const p=add(pos,[-.003,5.856*(i/(marks-1)-.5),-.044])
    g.box(i%4===0?earth:brass,p,[i%4===0?.094:.052,.027,.016],.003)
  }
  for(let i=0;i<5;i++){
    const q=add(pos,[.117,1.416*(i-2),.013])
    g.box(steel,q,[.248,.066,.093],.007)
    if(fine)bolt(b,add(q,[.058,0,-.0465]),aft[0],.016)
  }
  if(fine){
    const eye=point([1.313,1.762,.026])
    g.box(ironPatch,eye(),[.242,.091,.18],.013)
    bolt(b,eye(.121,0,.037),X,.018)
  }
}
