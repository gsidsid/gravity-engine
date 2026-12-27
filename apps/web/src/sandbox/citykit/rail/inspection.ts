// Three ways to survey the same line. Main axle stations and end fittings
// stay fixed for the service stand and weighbridge.
import { type V, type Axes, X, Y, Z, tau, along } from '../../vessel/geometry'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, clock, dark, die, gun, nickel, rivet,
  shade, side, steel, top } from '../mobility/machining.ts'
import { ash, docket, fleet, scale, tar } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { hand, carriage, panel, dog, zinc, blacking, brass, fire } from './track.ts'
import { feelers, underframe, grate, jade, lamp, handle, cotton, stopRed } from './stock.ts'
import { sled } from './sled.ts'
import { sunCar } from './sun-car.ts'

const axle:Axes=[X,Y,Z]
function rocker(a:Yard) {
  const {g,fine,tube}=a
  const z=.601, level=.356
  for(const s of pair) {
    grate(a,[s*.326,.6,0],.356,1.781,ash)
    g.box(jade,[s*.138,.559,0],[.051,.086,1.827],.007)
    g.box(gun,[0,.531,.341*s],[.909,.06,.078],.005)
    g.box(steel,[s*.485,.617,0],[.049,.066,1.918],.005)
    g.box(jade,[s*.483,.636,0],[.054,.038,1.816],.004)
    if(fine){
      fretting(a,[s*.51,.642,.486],side(s),.329,.01,12,307+s)
      rust(a,[s*.471,.655,-.156],top,.019,.091,888+s)
      chip(a,[s*.51,.625,-.362],side(s),.172,.015,541+s)
    }
    const b=side(s)
    docket(a,[s*.512,.619,.009],b,.276,.077,s<0?'Q19':'Q19  6')
    for(const d of pair) {
      // Narrow splayed legs leave a slot through the tower for the rod.
      const base:V=[s*.119,.6,d*.327]
      g.box(cast,base,[.11,.061,.163],.008)
      g.beam(jade,base,[s*.096,1.407,0],.072,.058,.008)
      if(fine){
        dog(a,[s*.119,.63,.378*d],top,.0125)
        g.beam(cast,[s*.147,.661,d*.308],[s*.126,1.349,.026*d],.022,.019,.003)
        g.box(scale,[s*.489,.62,d*.814],[.067,.078,.045],.004)
        dog(a,[s*.5225,.619,d*.814],b,.011)
        fretting(a,[s*.483,.655,d*.465],top,.036,.018,4,694+d+s)
      }
    }
    g.beam(cast,[s*.12,.633,.001],[s*.115,1.066,0],.05,.05,.004)
    g.beam(steel,[s*.113,.922,-.199],[s*.113,.922,.197],.056,.051,.004)
    const p:V=[s*.126,1.411,0]
    g.box(jade,p,[.059,.161,.194],.021)
    g.band(steel,p,.024,.065,.071,0,.007,fine?20:8,b)
    g.band(brass,p,.061,.077,.044,.016,.002,fine?18:8,b)
    g.pipe(nickel,[0,1.411,0],[s*.214,1.411,0],.027,fine?14:8)
    if(fine){
      for(let j=0;j<6;j++)dog(a,at(p,clock(b,j*tau/6),.056,0,.065),b,.008)
      g.pipe(fire,[s*.183,1.477,0],[s*.183,1.499,0],.007,9)
    }
  }
  // Split crank web, rod eye and steel flywheel. Both are keyed onto the
  // rear axle. The web's pin is eccentric by 108 mm.
  const fly:V=[.04,level,-z]
  g.band(gun,fly,-.022,.021,.14,.107,.003,fine?28:12)
  g.band(nickel,fly,-.017,.017,.144,.136,.002,fine?28:12)
  for(let k=0;k<6;k++){
    const u=clock(axle,k*tau/6)
    g.beam(cast,at(fly,u,.023,0),at(fly,u,.115,.016),.019,.023,.002)
    if(fine)rivet(a,at(fly,u,.125,0,.021),u,.006)
  }
  const low:V=[-.026,.373,-.494],high:V=[-.026,1.337,-.412]
  g.beam(steel,low,high,.031,.027,fine?.003:0)
  if(fine)g.beam(nickel,[-.04,.421,-.491],[-.04,1.291,-.416],.017,.012,.002)
  for(const q of [low,high]){
    g.band(cast,q,-.024,.024,.039,0,.003,fine?18:8)
    g.band(brass,q,-.044,.02,.021,0,.001,fine?14:7)
  }
  g.pipe(steel,low,[.047,low[1],low[2]],.018,fine?12:7)

  const p0:V=[0,1.411,0]
  g.band(cast,p0,-.078,.078,.072,0,.005,fine?20:8)
  for(const s of pair){
    const next:V=[0,1.411+s*.112,s*.625]
    const b=along(p0,next)
    g.loft(jade,[[.009,.068,.056,.007],[.137,.061,.048,.005],
      [.552,.031,.032,.005],[.649,.029,.036,.006]],p0,b)
    g.band(steel,next,-.28,.28,.021,0,.003,fine?15:8)
    g.band(gun,next,-.055,.055,.039,.018,.004,fine?16:8)
    for(const d of pair) {
      handle(a,at(next,side(d),0,0,.136),at(next,side(d),0,0,.285),d===s?blacking:scale)
      if(fine){
        const k=side(d)
        dog(a,at(next,k,0,.029,.055),k,.014,brass)
        g.band(nickel,next,.094*d-.004,.094*d+.004,.025,.019,.001,11)
      }
    }
    if(fine) {
      // Stop collar and its square-headed keeper.
      const v=at(p0,b,0,0,.511)
      g.box(steel,v,[.042,.082,.082],.006,b)
      dog(a,at(v,b,.04,0),[b[1],b[2],b[0]],.009)
    }
  }

  // Inspection pack at the front with its own cable reel, slotted
  // instrument cover and a protective hoop carried by the transom.
  g.box(shade,[0,.639,.729],[.483,.076,.408],.013)
  die(a,jade,[0,.735,.903],nose,[[-.229,-.077],[.23,-.077],[.23,.027],
    [.183,.114],[-.189,.114],[-.229,.036]],.305,.014,3)
  g.box(cast,[0,.851,.747],[.374,.019,.259],.006)
  docket(a,[.084,.748,.918],nose,.185,.064,'ECHO 2')
  lamp(a,[-.125,.753,.969],nose,.071)
  tube(steel,[[-.452,.64,.886],[-.451,.843,.914],[-.357,.913,.915],
    [.357,.913,.915],[.451,.843,.914],[.452,.64,.886]],.017,.056)
  for(const s of pair){
    feelers(a,s,.989,jade)
    tube(cotton,[[.217*s,.716,.799],[.332*s,.686,.812],[.336*s,.629,.933],[.337*s,.524,.979]],.014,.048)
    g.box(steel,[.298*s,.648,-.823],[.182,.107,.114],.012)
    lamp(a,[.304*s,.65,-.91],back,.037,stopRed)
    if(fine) {
      g.box(gun,[.47*s,.699,.893],[.028,.067,.043],.003)
      dog(a,[.484*s,.706,.893],side(s),.008)
      rust(a,[.477*s,.655,-.442],top,.028,.116,151+s)
      bleed(a,[.5095*s,.614,-.119],side(s),.021,.012,104+s)
      for(const d of pair)dog(a,[s*.161,.8605,.747+.105*d],top,.009)
    }
  }
  if(!fine)return
  for(let i=-4;i<=4;i++){
    g.box(tar,[.026*i,.86,.746],[.018,.005,.187],.001)
    g.box(zinc,[.026*i+.005,.864,.747],[.007,.007,.182],.001)
  }
  chip(a,[.062,.685,.903],nose,.134,.024,519)
  fretting(a,[.007,.851,.8765],nose,.244,.012,12,951)
  g.box(dark,[.081,.699,.904],[.156,.018,.008],.002)
  for(let i=0;i<7;i++)g.box(i<4?a.m.signal:cast,[.019+i*.02,.699,.908],[.012,.009,.002])
  // Bowden brake with tension adjuster on the left upright.
  tube(cotton,[[-.189,1.421,0],[-.201,1.189,.036],[-.218,.822,.261],[-.381,.724,.294],[-.436,.631,.35]],.009,.059)
  g.beam(steel,[-.186,1.417,0],[-.276,1.389,.209],.021,.024,.003)
  handle(a,[-.276,1.389,.203],[-.276,1.392,.331],fire)
}

export const inspection=fleet('drift-inspection-trolley',[1.4,hand,1.87],{
  use:'Manual permanent-way inspection car on a removable straight panel. Centre the drawheads 380 mm over rail. Leave a boarding strip and hand clearance at both sides.',
  clearance:[.72,.22,.22,.46],sockets:carriage(hand),
},a=>{
  panel(a,hand,5)
  underframe(a,hand,.601,.164)
  if(a.ice)sled(a)
  else if(a.dust)sunCar(a)
  else rocker(a)
})

