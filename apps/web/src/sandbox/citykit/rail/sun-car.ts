import { type V, type Axes, X, Y, Z, tau, add, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, gun, rivet,
  side, steel, top } from '../mobility/machining.ts'
import { docket, scale } from '../mobility/fleet.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { skin } from '../mobility/sectors.ts'
import { shock } from '../mobility/suspension.ts'
import { dog, brass, blacking, rust, zinc, sand } from './track.ts'
import { grate, umber, ochre, lamp, handle, cotton, stopRed, feelers } from './stock.ts'

const hide=metal.grit(0x674b38),canvas=metal.grit(0x926f4b),liner=metal.cord(0x474035)
const axle:Axes=[X,Y,Z]
function crank(a:Yard) {
  const {g,fine,tube}=a
  const p:V=[-.301,.971,.241],n=fine?32:12
  g.band(steel,p,-.018,.018,.245,.216,.005,n)
  g.band(blacking,p,-.016,.016,.253,.241,.003,n)
  g.band(umber,p,-.029,.027,.083,0,.006,n)
  g.band(brass,p,-.036,.039,.054,.016,.003,n)
  for(let j=0;j<5;j++){
    const b=clock(axle,j*tau/5+.143)
    g.beam(ochre,at(p,b,.062,0),at(p,b,.223,.018),.037,.021,.003)
    if(fine){
      g.beam(zinc,at(p,b,.069,0,-.009),at(p,b,.222,.017,-.009),.012,.008,.002)
      dog(a,at(p,b,.066,0,-.029),side(-1),.0085)
    }
  }
  const c:V=[-.301,.356,.601]
  // Stepped drive down to an inboard sprocket. The guard covers the
  // descending belt run. The exposed wider return can be tensioned.
  const hub:V=[-.181,.971,.241], roll:V=[-.181,c[1],c[2]]
  g.pipe(gun,[-.361,.971,.241],[.246,.971,.241],.022,fine?12:7)
  g.band(steel,hub,-.027,.029,.122,.015,.003,n)
  g.band(cast,roll,-.024,.023,.069,.025,.004,fine?18:8)
  for(const s of pair) {
    const dir=.53+.077*s, x=Math.cos(dir)*s,z=Math.sin(dir)*s
    const v:V=[0,x,z]
    g.beam(dark,add(hub,mul(v,.121)),add(roll,mul(v,.067)),.039,.016,.002)
    const lower:V=[s*.234,.601,.484]
    g.beam(steel,lower,[s*.214,.971,.241],.057,.049,.006)
    g.band(gun,[s*.219,.971,.241],-.037,.036,.059,0,.006,fine?16:8)
    g.beam(umber,[s*.216,.971,.243],[s*.326,.597,.041],.034,.043,.004)
    const rim:V=[s*(s<0?.351:.238),.971,.241]
    const end:V=[rim[0],.971+s*.106,.241+s*.129]
    g.beam(cast,rim,end,.032,.022,.003)
    handle(a,end,[end[0]+s*.131,end[1],end[2]],hide)
    if(fine) {
      dog(a,rim,side(s),.014)
      g.band(charcoal,hub,s*.021-.004,s*.021+.004,.128,.114,.001,18)
    }
  }
  g.box(scale,[-.412,.614,.345],[.069,.063,.057],.004)
  tube(zinc,[[-.413,.598,.345],[-.411,.934,.47],[-.392,1.195,.308],
    [-.275,1.268,.238],[-.231,1.149,.11],[-.23,.738,.045]],.012,.058)
}

function shadeSail(a:Yard) {
  const {g,fine,tube}=a
  // The ridge starts at the rear rollover hoop. Tensioning stays pull
  // either leading corner down to separate, uneven bosses on the deck.
  const sheet=(u:number,v:number):V=>{
    const x=2*u-1,k=Math.sin(Math.PI*v)
    return [x*(.399+.109*v-.042*k),
      1.814-.103*x*x+.042*x-.214*v*v-.062*k*(1-x*x)+.009*Math.sin(17*u+4*v)*k,
      -.841+1.206*v+.092*v*x+.014*Math.sin(3*Math.PI*u)*k]
  }
  skin(a,canvas,liner,sheet,16,13,.009)
  for(const v of [0,1]){
    tube(umber,Array.from({length:10},(_,j)=>sheet(j/9,v)),.012,.029)
  }
  for(const s of pair) {
    const u=(s+1)/2,c=sheet(u,0),d=sheet(u,1)
    tube(scale,[[s*.39,.582,-.749],[s*.388,1.49,-.841],c],.024,.071)
    g.beam(cast,[s*.399,.602,-.411],[s*.389,1.143,-.803],.032,.043,.004)
    g.pipe(steel,[s*.438,.64,.728],d,.014,fine?10:6)
    g.pipe(gun,c,d,.013,fine?10:6)
    g.band(ochre,d,-.021,.022,.031,0,.003,fine?14:7)
    if(!fine)continue
    for(let i=0;i<13;i++){
      const v=i/13,w=(i+1)/13
      const p=sheet(u,v)
      g.pipe(blacking,p,sheet(u,w),.008,7)
      if(i%3===0){
        const q=add(c,mul([d[0]-c[0],d[1]-c[1],d[2]-c[2]],v))
        g.pipe(sand,p,[q[0],q[1]-.01,q[2]],.004,6)
      }
    }
    for(const i of [.09,.55,.897]) {
      const p=sheet(i,s>0?1:0)
      rivet(a,p,top,.007,brass)
    }
  }
  if(!fine)return
  for(const x of [.114,.826]){
    const strap=(u:number,v:number)=>add(sheet(x+.039*u,v),[0,.008,0])
    skin(a,liner,hide,strap,2,13,.014)
  }
}

export function sunCar(a:Yard) {
  const {g,fine,tube}=a
  g.box(scale,[0,.554,-.388],[.9,.072,.992],.008)
  g.box(gun,[0,.55,.553],[.926,.074,.19],.008)
  g.box(umber,[0,.579,.784],[.898,.073,.234],.009)
  for(const s of pair) {
    // Dual toe ledges on the narrow side, not a full timber floor.
    grate(a,[.339*s,.622,.306],.228,.76,scale)
    g.box(gun,[s*.428,.609,-.425],[.104,.066,.847],.009)
    g.box(umber,[s*.408,.591,-.778],[.137,.119,.099],.01)
    g.box(zinc,[s*.44,.61,.728],[.102,.089,.114],.009)
    tube(ochre,[[s*.419,.615,-.767],[s*.558,.742,-.699],[s*.566,.751,-.15],[s*.436,.614,-.117]],.018,.057)
    shock(a,[s*.226,.579,-.507],[s*.18,.77,-.387],.033,steel,5)
    g.beam(steel,[s*.176,.582,-.127],[s*.173,.788,-.387],.034,.029,.004)
    lamp(a,[s*.307,.666,-.896],back,.047,stopRed)
    g.box(gun,[s*.305,.647,-.791],[.137,.126,.103],.011)
    if(fine){
      g.box(dark,[s*.462,.607,-.402],[.041,.047,.305],.007)
      dog(a,[s*.4825,.606,-.51],side(s),.011)
      chip(a,[s*.433,.642,-.26],top,.037,.119,897+s)
    }
  }
  // Sling seat with separate corded bolsters and back stays.
  g.box(cast,[0,.763,-.329],[.521,.051,.431],.017)
  const cushion=(u:number,v:number):V=>[(2*u-1)*.247,
    .793+.061*(2*u-1)**2+.017*Math.cos(v*5),-.543+.441*v]
  const backrest=(u:number,v:number):V=>[(2*u-1)*(.242-.063*v),
    .834+.471*v,-.537-.148*v+.063*(2*u-1)**2]
  skin(a,hide,liner,cushion,16,7,.026)
  skin(a,canvas,liner,backrest,14,8,.027)
  for(const s of pair) {
    const u=(s+1)/2
    tube(steel,[[s*.237,.768,-.143],cushion(u,1),backrest(u,0),backrest(u,1),[s*.139,1.268,-.68]],.017,.035)
    g.beam(cast,[s*.234,.778,-.489],[s*.158,1.249,-.659],.032,.027,.005)
    if(fine){
      g.pipe(blacking,cushion(u,0),cushion(u,1),.013,9)
      g.pipe(blacking,backrest(u,0),backrest(u,1),.012,9)
    }
  }
  g.pipe(steel,[-.172,1.27,-.675],[.182,1.27,-.675],.021,fine?12:7)
  crank(a)
  shadeSail(a)
  // Oil bath particle collector. Each drive has a sealed lubrication
  // line to both wheels and a filter return clipped to the splash plate.
  g.box(umber,[0,.714,.803],[.713,.19,.209],.027)
  g.box(cast,[0,.817,.813],[.594,.038,.155],.005)
  lamp(a,[-.204,.753,.949],nose,.086)
  docket(a,[.131,.723,.922],nose,.299,.081,'SILT 9')
  const p:V=[.328,.743,.632],n=fine?20:9
  g.band(gun,p,-.13,.211,.091,0,.008,n,top)
  g.band(ochre,p,-.037,.159,.107,.083,.004,n,top)
  g.turn(cast,p,[[.17,.046],[.18,.113],[.205,.114],[.236,.041],[.236,0]],n,top)
  for(const s of pair){
    feelers(a,s,.984,umber)
    tube(cotton,[[s*.279,.736,.836],[s*.408,.696,.86],[s*.384,.537,.937]],.011,.045)
  }
  if(!fine)return
  for(let k=0;k<16;k++){
    const b=clock(top,k*tau/16)
    g.box(k%3===1?brass:rust,at(p,b,.106,0,.058),[.182,.012,.011],.002,b)
  }
  tube(zinc,[[.318,.868,.552],[.321,.851,.49],[.395,.733,.537],[.393,.613,.537]],.011,.036)
  for(const i of pair)dog(a,[i*.249,.836,.809],top,.012)
  fretting(a,[-.177,.817,.8905],nose,.164,.012,9,712)
  bleed(a,[.104,.673,.9075],nose,.044,.051,144)
}

