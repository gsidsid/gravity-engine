import { type V,type Axes } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,pair,nose } from './coachwork.ts'
import { at,back,cast,dark,die,gun,ivory,mix,nickel,rect,screw,shade,
  side,steel,top } from './machining.ts'
import { stamp } from './waybill.ts'
import { fretting,bleed } from './yardwear.ts'

// Two independent heated vaults. A fracture in one leaf does not shut
// down the other. Their perimeter gantries keep the load off the meters.
const jacket=metal.ceramic(0x818787),liner=metal.carbon(0x2a3332)
const splice=metal.enamel(0x505b5a),rubber=metal.elastic(0x181c20)
const signal=metal.optic(0xe7ce99)

function portal(a:Yard,x:number) {
  const {g,m,fine}=a,d=Math.sign(x)
  const stations=[[-.379,1.076],[-.349,1.112],[-.276,1.158],[.254,1.158],[.355,1.102],[.375,1.074]]
  const unit=(u:number,y:number,z:number):V=>[x+u,y,z]
  for(const z of [-.603,.428]) {
    g.loft(steel,stations.map(([u,y])=>[u*.979,.0245,.0305,fine?.006:0,y]),unit(0,0,z),[[1,0,0],[0,1,0],[0,0,1]])
    g.beam(liner,[x+d*.38,.106,z],[x+d*.38,1.094,z],.074,.064,fine?.008:0)
    if(fine) {
      const u=x+d*.38
      g.box(cast,[u,.172,z],[.104,.182,.119],.011)
      g.box(m.panel,[u,.654,z],[.084,.523,.087],.007)
      for(let j=0;j<4;j++){
        const y=.374+.151*j
        g.box(m.frame,[u,y,z],[.096,.031,.106],.004)
        screw(a,[u+d*.048,y,z],side(d),.014)
      }
      const plate:V=[u,.756,z+.049]
      die(a,m.inlay,plate,nose,rect(.067,.196),.012,.003,2)
      stamp(a,at(plate,nose,0,.043),nose,d<0?'01':'02',.023,ivory)
      for(let j=0;j<3;j++)g.box(j?nickel:m.accent,[u,.702+.014*j,z+.049],[.049,.007,.004])
      fretting(a,at(plate,nose,0,-.066),nose,.053,.005,5,186)
    }
  }
  for(const s of pair) {
    const u=x+s*.374
    g.beam(m.frame,[u,1.07,-.673],[u,1.07,.503],.08,.071,fine?.007:0)
    if(fine) {
      for(let j=0;j<7;j++) {
        const z=-.642+j*.166
        g.box(j===4?splice:steel,[u,1.085,z],[.088,.071,.046],.006)
        screw(a,[u+s*.044,1.084,z],side(s),.017)
      }
      a.tube(cast,[[u,1.032,-.621],[u,1.011,-.47],[u,1.012,.31],[u,1.047,.439]],.012,.037)
    }
  }
  // Overlapping trapezoidal cartridges with upstanding seams. The bottom
  // datum clears the two highest points of the handlebars by over 25 mm.
  const count=fine?6:2
  for(let i=0;i<count;i++) {
    const z=-.688+1.18*i/count,span=1.18/count-.004
    const cladding=i===1&&d===1?metal.ceramic(0x4d5456):jacket
    const b:Axes=[[1,0,0],[0,1,0],[0,0,1]]
    const h=i%2?.006:0
    g.loft(cladding,stations.map(([u,y])=>[u,.039,.5*span,.005,y+.043+h]),unit(0,0,z+span*.5),b)
    if(!fine)continue
    for(const s of pair){
      g.box(splice,unit(s*.227,1.245+h,z+.5*span),[.033,.015,span-.009],.002)
      screw(a,unit(s*.227,1.2525+h,z+.5*span),top,.014)
    }
    g.loft(steel,stations.map(([u,y])=>[u*.993,.032,.009,.003,y+.07]),unit(0,0,z+.001),b)
  }
  // Frost strip and caged cable tray along the side wall.
  const wall=unit(d*.394,.605,-.186)
  g.box(liner,wall,[.051,.865,.717],fine?.023:.012)
  g.box(splice,unit(d*.42,.747,-.154),[.037,.518,.614],fine?.007:0)
  g.box(steel,unit(d*.395,.251,-.186),[.058,.141,.668],fine?.004:0)
  g.box(liner,unit(0,1.182,.481),[.602,.105,.079],.009)
  g.box(signal,unit(d*.072,1.165,.519),[.192,.017,.011])
  if(!fine)return
  for(let j=0;j<7;j++) {
    const z=.074-.08*j
    g.box(j%2?jacket:mix(jacket,steel,.32),unit(d*.436,.719,z),[.023,.393,.041],.004)
    g.box(gun,unit(d*.439,.708,z),[.016,.271,.023],.003)
    screw(a,unit(d*.4475,.897,z),side(d),.012)
  }
  const joint=unit(d*.441,.46,-.19)
  die(a,cast,joint,side(d),rect(.66,.108),.029,.014,2)
  stamp(a,at(joint,side(d),.053,0),side(d),'HEAT 4',.046,shade)
  for(const s of pair)screw(a,at(joint,side(d),s*.294,0),side(d),.021)
  bleed(a,at(joint,side(d),-.294,-.009),side(d),.039,.024,10)
  stamp(a,unit(-d*.164,1.184,.5205),nose,d<0?'OPEN':'LOCK',.032,ivory)
  for(let i=-3;i<=3;i++){
    const u=d*.072+i*.028
    g.box(steel,unit(u,1.167,.523),[.005,.027,.008],.001)
  }
  for(const s of pair) {
    const u=d*(s<0?.373:.405)
    a.tube(nickel,[unit(u,.153,.436),unit(u,.178,.451),unit(u,.296,.437),
      unit(u,.339,.354),unit(u,.339,-.059)],.009,.024)
    g.pipe(rubber,unit(u,.335,.181),unit(u,.335,.042),.013,12)
    g.box(m.trim,unit(d*.396,.339,s*.211+.007),[.091,.036,.029],.005)
  }
  const rear=unit(0,.908,-.671)
  die(a,liner,rear,back,rect(.658,.277),.102,.021,3)
  for(let i=0;i<6;i++)g.box(m.frame,unit(0,.817+i*.036,-.674),[.563,.016,.021],.002)
  for(const s of pair)screw(a,unit(s*.3,.917,-.671),back,.021)
}
export function iceExchange(a:Yard) {
  const {g,m,fine}=a
  g.box(liner,[0,.608,-.546],[.313,1.093,.313],fine?.029:.009)
  g.box(m.panel,[0,.52,-.367],[.261,.817,.114],.009)
  // Thermal plenum behind each charger.
  g.box(steel,[0,.971,-.593],[1.553,.341,.163],fine?.018:.007)
  g.box(liner,[0,1.169,-.021],[.194,.109,1.119],.009)
  g.box(cast,[0,1.058,-.387],[.334,.361,.249],.012)
  thawController(a)
  for(const s of pair)portal(a,.455*s)
  if(fine) {
    die(a,m.inlay,[0,.601,-.298],nose,rect(.194,.239),.046,.014,2)
    for(let k=0;k<6;k++)g.box(k===0?m.accent:cast,[0,.523+.028*k,-.295],[.129,.009,.014],.001)
    for(const s of pair){
      a.tube(m.trim,[[s*.102,.136,-.504],[s*.122,.285,-.292],[s*.132,.653,-.302],
        [s*.14,.864,-.403]],.018,.05)
      for(let j=0;j<6;j++)g.band(dark,[s*.128,.331+.042*j,-.297],-.008,.009,.027,.016,.001,14,top)
    }
  }
}
// The mitt-operable pull knob hangs on the street side of the gantry.
// Its narrow housing leaves room for a bicycle in either slot at once.
function thawController(a:Yard) {
  const {g,m,fine}=a
  g.box(steel,[0,1.059,.395],[.133,.27,.114],fine?.01:.004)
  g.box(liner,[0,.997,.477],[.183,.352,.108],fine?.014:.004)
  g.box(shade,[0,1.069,.53],[.143,.107,.023],fine?.007:0)
  g.box(signal,[0,1.041,.541],[.086,.006,.004])
  const pin:V=[0,.926,.528]
  g.turn(steel,pin,[[-.015,.028],[-.011,.069],[.006,.066],[.02,.052],
    [.022,.034],[.009,.023]],fine?26:8,nose)
  g.turn(m.accent,pin,[[.006,.024],[.034,.026],[.044,.046],[.065,.044],[.069,.029],[.069,0]],fine?24:8,nose)
  if(!fine)return
  stamp(a,[0,1.083,.5415],nose,'PULL',.027,m.signal)
  g.pipe(charcoalJoint,[0,.898,.594],[0,.956,.594],.009,10)
  for(let j=0;j<4;j++)g.box(steel,[.012+.014*j,.857,.532],[.009,.014,.006],.001)
  for(const s of pair) {
    screw(a,[s*.06,.857,.531],nose,.009)
    a.tube(nickel,[[s*.084,1.169,.478],[s*.078,1.138,.563],
      [s*.078,.849,.563],[s*.068,.84,.497]],.01,.029)
    a.tube(rubber,[[s*.032,1.069,.446],[s*.032,1.078,.286],[s*.044,1.103,.168],
      [s*.044,1.108,-.27],[s*.061,1.053,-.36]],.015,.047)
  }
  fretting(a,[0,.84,.531],nose,.097,.005,7,120)
}
const charcoalJoint=metal.elastic(0x24211f)
