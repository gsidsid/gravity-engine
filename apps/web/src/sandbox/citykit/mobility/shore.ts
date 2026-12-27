// The same breakaway power face can be serviced from a retractable cable,
// from a heated bus or by a field trolley. The casings and distribution
// equipment stay entirely behind the face when the cart couples.
import { type V,type Axes,X,Y,Z,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,charcoal,clock,dark,die,gun,nickel,rect,rivet,screw,side,steel,top } from './machining.ts'
import { amber,ash,chalk,docket,feet,flake,fleet,primer,scale,tar,tin } from './fleet.ts'
import { sector } from './sectors.ts'
import { spool } from './reel.ts'
import { coupler,linkHeight } from './connector.ts'
import { gauge,stamp } from './waybill.ts'
import { bleed,fretting,rust } from './yardwear.ts'
const steelBlue=metal.satin(0x556469),bark=metal.enamel(0x354344)
const plastic=metal.ceramic(0xb0ae9a),bakelite=metal.carbon(0x392f2b),rope=metal.elastic(0x252723)
const axle:Axes=[X,Y,Z]

function returnReel(a:Yard){
  const {g,m,fine,tube}=a
  feet(a,[0,.063,-.115],.84,.692,.063,.036)
  g.loft(bark,[[.041,.252,.312,.036,-.135],[.15,.222,.286,.032,-.12],
    [.57,.211,.198,.037,-.051],[.894,.183,.169,.029,-.074],
    [1.477,.152,.113,.022,-.1]],[0,0,0],[Y,Z,X])
  g.box(m.frame,[.012,.748,.183],[.438,.414,.272],.026)
  g.box(steel,[.018,.969,.206],[.561,.043,.333],.009)
  const c:V=[-.012,1.553,-.062]
  for(const s of pair){
    const x=s*.39
    g.beam(cast,[s*.155,.91,-.139],[x,1.396,-.118],.123,.094,.01)
    const p:V=[x,1.547,-.06]
    g.box(gun,p,[.121,.339,.217],.024)
    g.band(tin,p,-.072,.072,.121,0,.017,fine?24:8,side(s))
    if(!fine)continue
    const b=side(s)
    g.band(steel,p,.064,.094,.076,0,.009,16,b)
    for(let j=0;j<6;j++){
      const q=clock(b,tau*j/6)
      rivet(a,at(p,q,.096,0,.072),b,.011)
    }
    g.pipe(m.trim,[x,1.414,-.097],[x,1.651,-.151],.037,16)
    const lid:V=[s*.228,.659,-.082]
    die(a,tar,lid,b,rect(.323,.603),.132,.032,3)
    for(let i=-2;i<=2;i++) {
      const o=at(lid,b,0,.081*i)
      g.box(i===1?ash:cast,o,[.025,.212,.044],.006,b)
    }
    fretting(a,at(lid,b,0,-.239),b,.211,.019,7,834+s)
    tube(m.trim,[[s*.252,.197,-.192],[s*.263,.483,.111],
      [s*.242,.694,.119],[s*.196,.801,.068]],.021,.075)
  }
  g.pipe(nickel,[-.525,1.553,-.062],[.471,1.553,-.062],.055,fine?20:7)
  const lead=spool(a,c,axle,.372,.301,.024,rope,bark,1.571)
  tube(rope,[lead,[.262,1.162,.321],[.153,1.072,.324],[.099,.861,.194]],.024,.077)
  sector(a,steel,c,axle,[[-.381,.398],[-.381,.432],[.38,.435],[.38,.401]],-1.411,.724,32)
  tube(steel,[[-.296,1.302,-.253],[-.353,1.883,-.241],[.347,1.899,-.216],[.349,1.458,-.096]],.033,.082)
  if(!fine)return
  // Fused isolator and tally on the weather side.
  g.box(ash,[0,1.063,.057],[.421,.191,.231],.015)
  docket(a,[0,1.069,.188],nose,.386,.119,'QUAY 4',bark)
  g.box(gun,[.024,.339,.136],[.399,.279,.143],.018)
  for(let i=0;i<5;i++){
    const x=-.108+i*.066
    const p:V=[x,.359,.218]
    die(a,i===1?primer:cast,p,nose,rect(.051,.129),.029,.006,2)
    g.box(i===1?m.glow:dark,at(p,nose,0,.026,.003),[.023,.036,.009],.002)
  }
  rust(a,[-.079,.258,.2075],nose,.126,.048,731)
  const locker:V=[0,.652,-.291]
  die(a,bark,locker,back,rect(.278,.641),.167,.017)
  for(const s of pair)for(const k of pair)screw(a,at(locker,back,s*.107,k*.267),back,.018)
  bleed(a,at(locker,back,.106,.262),back,.363,.047,46)
  stamp(a,at(locker,back,0,.136),back,'320',.078,chalk)
  tube(wire,[[-.409,1.525,-.193],[-.498,1.078,-.293],[-.507,.733,-.288],
    [-.417,.185,-.312],[-.216,.131,-.258]],.021,.087)
}

function heater(a:Yard) {
  const {g,m,fine,tube}=a
  // V-connected cold transformer with a central expansion tank.
  for(const s of pair) {
    const x=.392*s
    feet(a,[x,.046,0],.451,.593,.046,.035)
    g.box(steelBlue,[x,.156,-.022],[.338,.29,.457],.021)
    g.beam(gun,[x,.21,-.137],[.28*s,1.292,-.171],.226,.196,.019)
    g.beam(m.inlay,[x,.186,.119],[.207*s,.708,.126],.116,.142,.01)
    const p:V=[x,1.064,-.052]
    g.turn(m.frame,p,[[-.665,0],[-.61,.124],[-.5,.155],[.162,.137],[.268,.09],[.286,0]],fine?30:9,top)
    for(let j=0;j<(fine?9:4);j++) {
      const y=-.461+j*(fine?.078:.182)
      g.band(j===3?m.inlay:plastic,p,y,y+(fine?.052:.104),.193,.101,.011,fine?23:9,top)
    }
    g.pipe(steel,at(p,top,0,0,.171),at(p,top,0,0,.431),.036,fine?17:7)
    tube(steelBlue,[[x,1.444,-.045],[s*.284,1.528,-.068],
      [s*.122,1.532,-.131],[.138*s,1.311,-.132]],.046,.082)
    if(!fine)continue
    for(let i=0;i<4;i++) {
      const y=.292+i*.034
      g.band(steel,p,y,y+.019,.062,.021,.004,16,top)
    }
    const b=side(s)
    const q:V=[s*.577,.164,-.017]
    die(a,gun,q,b,rect(.365,.173),.048,.014)
    for(let j=0;j<8;j++)g.box(j===3?amber:cast,at(q,b,-.129+.037*j,0,.009),[.029,.022,.093],.002,b)
    tube(nickel,[[s*.452,.232,.055],[s*.571,.387,.142],[s*.562,1.161,.143],
      [s*.412,1.318,.092],[s*.356,1.195,-.049]],.021,.088)
  }
  g.beam(steel,[-.387,.166,.043],[.386,.165,.041],.137,.183,.013)
  const p:V=[0,.635,-.094]
  g.box(m.frame,[0,.686,-.047],[.414,.922,.397],.039)
  g.box(steelBlue,[0,.72,.181],[.48,.461,.227],.023)
  g.box(tin,[0,.969,.181],[.417,.061,.291],.012)
  g.turn(m.panel,p,[[.336,.156],[.407,.191],[.941,.19],[1.022,.156],[1.093,.088],[1.11,0]],fine?28:10,top)
  g.band(m.inlay,p,.494,.62,.208,.152,.012,fine?28:10,top)
  g.band(steel,p,.888,.959,.202,.161,.008,fine?24:9,top)
  gauge(a,[0,1.391,.131],nose,.121)
  if(!fine)return
  docket(a,[0,1.186,.13],nose,.298,.094,'WARM',gun)
  g.box(steelBlue,[0,.395,.161],[.331,.176,.086],.013)
  g.box(tar,[0,.385,.204],[.278,.09,.014],.004)
  for(let j=0;j<7;j++) {
    const x=-.109+.037*j
    g.box(j<5?m.glow:gun,[x,.388,.213],[.023,.043,.009],.002)
  }
  for(const s of pair)tube(wire,[[s*.142,.293,-.126],[s*.248,.222,-.344],
    [s*.409,.318,-.272],[s*.378,.544,-.097]],.029,.091)
  g.pipe(nickel,[0,1.681,-.11],[0,1.781,-.11],.046,16)
  g.band(hard,[0,1.748,-.11],.017,.048,.069,0,.004,8,top)
}

const hard=metal.turned(0x756754)
function portable(a:Yard) {
  const {g,m,fine,tube}=a
  // A low drag cart. Ceramic knife links sit behind a roll cage. The sand
  // sloughs between the planks and away from the lower cable gland.
  for(const s of pair){
    const z=.238*s
    g.pipe(steel,[-.561,.193,z],[.574,.193,z],.046,fine?14:7)
    for(const d of pair) {
      const p:V=[.48*d,.193,z],b=side(d)
      g.turn(charcoal,p,[[-.071,.112],[-.073,.143],[-.047,.193],
        [.049,.193],[.076,.162],[.071,.117],[-.071,.112]],fine?24:12,b)
      g.band(steel,p,-.056,.057,.13,.041,.008,fine?20:8,b)
      g.band(flake,p,.048,.097,.087,0,.009,fine?18:7,b)
      if(!fine)continue
      for(let j=0;j<6;j++)screw(a,at(p,clock(b,tau*j/6),.054,0,.097),b,.019)
      for(let j=0;j<24;j++){
        const q=clock(b,j*tau/24)
        g.box(j%7?tar:ash,at(p,q,.174,0,.053),[.028,.022,.024],.002,q)
      }
    }
    g.beam(scale,[-.456,.244,z],[.417,.244,z],.116,.121,.009)
  }
  for(let j=0;j<6;j++)g.box(j===3?scale:ash,[0,.325,-.303+.118*j],[.792,.067,.112],.005)
  g.box(gun,[0,.496,.121],[.482,.288,.261],.014)
  g.box(flake,[0,.727,.174],[.456,.324,.252],.027)
  g.box(bakelite,[.022,.741,-.183],[.496,.779,.21],.024)
  g.box(steel,[0,.917,.12],[.552,.057,.367],.011)
  g.box(tar,[.016,1.157,-.141],[.627,.148,.262],.019)
  for(const s of pair) {
    const x=s*.338
    tube(m.frame,[[x,.168,.239],[x,1.199,.221],[x,1.43,-.082],
      [x,1.313,-.342],[x,.189,-.319]],.042,.108)
    const c:V=[s*.275,.506,-.149]
    g.turn(m.trim,c,[[-.169,.101],[-.126,.15],[.225,.133],[.249,.123],[.249,0]],fine?17:7,top)
    g.band(tar,c,-.068,-.001,.152,.109,.004,fine?18:8,top)
  }
  g.pipe(cast,[-.39,1.4,-.176],[.369,1.4,-.176],.041,fine?16:7)
  for(const x of [-.161,.016,.195]){
    const c:V=[x,1.023,.071]
    g.pipe(steel,at(c,top,0,0,-.108),at(c,top,0,0,.121),.024,fine?16:7)
    g.band(plastic,c,-.076,.071,.061,.017,.01,fine?18:6,top)
    if(fine){
      for(const y of [-.058,-.021,.018,.049])g.band(steel,c,y,y+.018,.073,.05,.003,16,top)
      g.beam(hard,at(c,top,0,0,.106),at(c,top,.062,.147,.168),.022,.037,.003)
      g.band(amber,c,.093,.124,.042,.017,.004,8,top)
    }
  }
  if(!fine)return
  tube(m.trim,[[-.363,.527,-.186],[-.436,.781,-.24],[-.452,.978,-.277],[-.311,1.247,-.157]],.025,.081)
  tube(rope,[[.331,.696,-.147],[.446,.864,.056],[.491,.587,.127],
    [.312,.476,.358],[.142,.541,.214]],.032,.082)
  const c:V=[.016,.771,-.304]
  die(a,primer,c,back,rect(.361,.548),.062,.03)
  for(let j=0;j<9;j++){
    const p=at(c,back,.006,-.169+.036*j)
    g.box(j!==2?gun:ash,p,[.038,.247,.019],.003,back)
  }
  docket(a,at(c,back,0,.204,.009),back,.312,.086,'DANGER',primer)
  docket(a,[.017,.444,.262],nose,.331,.101,'320 V',gun)
  rust(a,[-.056,.539,.2515],nose,.218,.055,51)
  g.pipe(dark,[-.148,1.399,-.178],[.167,1.399,-.178],.053,14)
  for(const s of pair) {
    const b=side(s),p:V=[s*.353,.569,-.34]
    g.band(steel,p,-.061,.039,.066,0,.007,15,b)
    g.box(primer,at(p,b,0,0,.043),[.014,.077,.036],.002,b)
    sleeve(a,[s*.338,.893,.216])
  }
}
function sleeve(a:Yard,p:V) {
  for(let j=0;j<6;j++){
    const y=.037*j
    a.g.band(j===1?amber:dark,p,y,y+.029,.053,.037,.004,15,top)
  }
}
export const shore=fleet('shore-rectifier',[1.31,1.04,2.014],{
  use:'Couple the power face to the rear service socket of a parked cart. Operate the shore isolator from the side and clear the rear for cooling.',
  clearance:[.66,.34,1.31,.55],
  sockets:[{name:'power',at:[0,linkHeight,.52],normal:[0,0,1]}],
},a=>{
  if(a.dust)portable(a)
  else if(a.ice)heater(a)
  else returnReel(a)
  const p:V=[0,linkHeight,.52]
  a.g.box(gun,at(p,nose,0,0,-.23),[.336,.293,.153],.021)
  coupler(a,p,nose,true)
})
