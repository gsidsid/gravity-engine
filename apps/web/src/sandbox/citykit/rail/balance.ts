import { type V, type Axes, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, die, gun, nickel, rect,
  screw, side, steel, top } from '../mobility/machining.ts'
import { ash, docket, fleet, scale, tar } from '../mobility/fleet.ts'
import { chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { railEnds, running, seatRail, sleeper, balance, railX, zinc, dog, brass, safety,
  sand } from './track.ts'
import { jacket, jade, slate, cotton, stopRed, lamp, handle } from './stock.ts'
import { annex, windScale } from './readout.ts'

const deck=1.474, green=metal.enamel(0x384c48)
const orange=metal.enamel(0xb64931)

// The live pan clears the fixed approach rails by 8 mm. Only the four
// compression cells connect it to the floor. The gauge and railhead stay
// unchanged even though the web is shallower here than on the sleepers.
function pan(a:Yard) {
  const {g,fine,dust,ice}=a,m=jacket(a),n=fine?20:8
  for(const s of pair){
    const h=s*balance/2,z=s*(deck+.008)
    sleeper(a,0,s*1.672,1.211,991+s)
    for(const t of pair) {
      const x=railX*t
      seatRail(a,x,s*1.672)
      running(a,s>0?[[x,z],[x,h]]:[[x,h],[x,z]])
      const cell:V=[.421*t,0,1.083*s]
      g.band(tar,cell,0,.016,.165,0,.003,n,top)
      g.band(steel,cell,.014,.03,.15,0,.003,n,top)
      g.band(brass,cell,.024,.052,.096,0,.003,n,top)
      g.band(gun,cell,.051,.064,.128,0,.003,n,top)
      g.box(gun,[.663*t,.048,1.081*s],[.13,.096,.219],.006)
      g.box(zinc,[.673*t,.108,1.081*s],[.112,.034,.17],.005)
      g.box(safety,[.656*t,.129,1.079*s],[.069,.016,.119],.003)
      if(fine) {
        for(const k of pair)dog(a,[.683*t,.125,1.081*s+k*.066],top,.009)
        g.box(dark,[.654*t,.137,1.082*s],[.047,.005,.011])
        g.box(nickel,[.603*t,.108,1.082*s],[.042,.011,.029],.002)
        g.box(orange,[.594*t,.117,1.082*s],[.018,.01,.008])
      }
    }
    running(a,[[s*railX,-deck],[s*railX,deck]],.112)
  }
  g.box(gun,[0,.085,0],[1.093,.053,2*deck-.03],.006)
  for(const s of pair){
    const x=.497*s
    g.box(m,[x,.115,0],[.159,.071,2*deck-.012],.008)
    g.box(steel,[x,.146,.001],[.146,.027,2*deck-.039],.004)
    g.box(charcoal,[s*railX,.105,0],[.156,.014,2*deck],.002)
    if(fine){
      for(let j=0;j<17;j++){
        const z=-1.317+j*.164
        g.box(j%5===0?safety:cast,[x,.16,z],[.096,.009,.027],.002)
      }
      fretting(a,[s*.555,.1595,0],top,.019,.039,4,587+s)
    }
  }
  const count=dust?9:ice?4:6
  for(let j=0;j<count;j++){
    const step=2.891/count,z=-1.4455+(j+.5)*step
    const base=ice?slate:dust?scale:j%2?ash:cast
    g.box(base,[0,.119,z],[.456,.024,step-.007],.003)
    if(!fine)continue
    for(const s of pair){
      dog(a,[s*.191,.131,z+.036],top,.011)
      chip(a,[s*.151,.131,z+.071],top,.049,.081,381+s+j)
      for(let k=0;k<4;k++)g.box(j%3?nickel:gun,[s*(.029+k*.033),.132,z],[.009,.004,step-.061])
    }
  }
  // Fixed anti-slip walkways and armoured conduits beside the live pan.
  for(const s of pair){
    for(const d of pair){
      g.box(cast,[.787*s,.055,d*1.339],[.153,.11,.284],.006)
      g.box(steel,[.788*s,.099,d*.525],[.147,.198,.201],.005)
    }
    // Conduit bridge across the inspection gap. The cells remain
    // isolated from the fixed cabinet and moving surface.
    a.tube(ice?zinc:dust?scale:cast,[[.815*s,.132,-.579],[.936*s,.122,-.557],
      [.997*s,.081,-.46],[1.205*s,.078,-.449]],.029,.048)
    a.tube(cotton,[[.819*s,.091,.317],[.923*s,.068,.298],[.995*s,.056,.352],[1.182*s,.051,.35]],.024,.041)
    g.box(gun,[s*.797,.114,0],[.107,.086,3.217],.006)
    g.box(m,[s*.816,.181,0],[.172,.091,3.211],.009)
    if(fine){
      g.box(zinc,[s*.891,.224,0],[.027,.011,3.188],.002)
      for(let j=-3;j<=3;j++){
        const z=.427*j
        dog(a,[s*.778,.2265,z],top,.014)
        g.box(j===0?safety:steel,[.883*s,.197,z],[.047,.084,.046],.004)
      }
      g.pipe(cotton,[.757*s,.07,-1.235],[.757*s,.07,1.235],.029,10)
      for(const t of pair){
        const z=t*1.087
        g.pipe(steel,[.699*s,.067,z],[.79*s,.067,z],.019,10)
        g.box(cast,[.736*s,.062,z],[.068,.054,.071],.005)
        dog(a,[.736*s,.089,z],top,.01)
      }
    }
  }
}

// A geared indicator with a replaceable dial, two concentric calibration
// bands and a brake on the spindle. The static example shows the empty pan.
function dial(a:Yard,p:V,b:Axes) {
  const {g,fine}=a,n=fine?48:16
  const v=(x:number,y:number,d=0)=>at(p,b,x,y,d)
  g.turn(gun,p,[[-.291,0],[-.282,.273],[-.146,.398],[-.071,.418],[-.002,.402],[.001,0]],n,b)
  g.band(green,p,-.137,.079,.449,.381,.012,n,b)
  g.band(nickel,p,.046,.088,.413,.37,.006,n,b)
  g.band(sand,p,-.012,.029,.389,0,.006,n,b)
  g.band(cast,p,.024,.039,.355,.349,.001,n,b)
  const pointer=clock(b,1.943)
  g.beam(orange,at(p,pointer,0,-.083,.056),at(p,pointer,0,.277,.056),.026,.022,.003)
  g.band(gun,p,.024,.101,.055,0,.003,n,b)
  g.band(brass,p,.098,.119,.036,0,.002,n,b)
  g.box(gun,v(0,-.176,.029),[.022,.214,.088],.006,b)
  if(!fine)return
  for(let i=0;i<41;i++) {
    const r=clock(b,(20-i)*.09715)
    g.box(i>36?orange:gun,at(p,r,0,.305,.031),[.007,i%5?.007:.013,i%5?.027:.057],0,r)
    if(i%5===0) {
      const q=at(p,r,0,.231,.029)
      stamp(a,q,b,String(i/5),.053,gun)
    }
  }
  stamp(a,v(0,-.174,.04),b,'0000',.047,a.m.signal)
  stamp(a,v(0,-.271,.029),b,'KG X 500',.036,gun)
  for(let j=0;j<12;j++){
    const q=clock(b,tau*j/12)
    screw(a,at(p,q,.427,0,.079),q,.018)
  }
  dog(a,v(0,0,.119),b,.024)
}

function clockFrame(a:Yard) {
  const {g,fine,tube}=a
  for(const s of pair) {
    const x=s*1.274,v=(y:number,z:number):V=>[x,y,z]
    const b=side(s)
    g.box(tar,v(.037,0),[.492,.074,1.793],.011)
    g.box(cast,v(.106,0),[.444,.086,1.742],.011)
    for(const d of pair) {
      const foot=v(.232,d*.686)
      g.box(green,foot,[.351,.186,.284],.016)
      g.beam(jade,foot,v(2.597,d*.121),.167,.111,.017)
      g.beam(steel,[x-s*.054,.362,d*.627],[x-s*.053,2.497,d*.111],.051,.029,.005)
      if(fine){
        for(const k of pair)dog(a,at(foot,b,.068*k,.038,.1755),b,.02)
        g.box(nickel,v(1.286,.428*d),[.172,.088,.217],.008)
      }
    }
    g.box(gun,v(2.434,0),[.247,.267,.661],.017)
    g.beam(jade,[x,1.938,0],[x*.714,2.591,0],.176,.149,.012)
    g.pipe(nickel,v(.131,0),v(2.668,0),.039,fine?16:9)
    // A hanging balance stack rides between the two legs of the frame.
    g.band(gun,v(.501,0),-.256,.309,.171,.024,.012,fine?18:8,top)
    for(let j=0;j<5;j++) {
      const h=.318+.09*j
      g.band(j===2?brass:scale,v(h,0),0,.071,.226,.161,.005,fine?20:9,top)
      if(fine)g.box(steel,v(h+.034,.206),[.131,.038,.091],.003)
    }
    g.box(green,v(1.313,0),[.173,.141,.989],.011)
    if(s===1) {
      g.box(gun,v(1.498,-.198),[.376,.472,.498],.021)
      docket(a,[x+.201,1.553,-.201],b,.408,.151,'TARE')
      handle(a,[x+.204,1.404,-.264],[x+.206,1.404,-.103],orange)
      g.beam(steel,[x+.128,1.534,-.282],[x+.207,1.404,-.264],.027,.022,.003)
    } else {
      g.box(steel,v(.975,-.228),[.322,.117,.386],.013)
      g.box(orange,v(1.164,-.217),[.231,.309,.283],.012)
      lamp(a,v(1.165,-.412),back,.078,stopRed)
    }
    if(!fine)continue
    for(const d of pair) {
      g.beam(cast,[x+s*.081,1.367,.394*d],[x+s*.079,2.254,-.169*d],.038,.043,.005)
      dog(a,[x+s*.1235,2.443,d*.248],b,.023)
    }
    const bushing:V=[x,.237,-.664]
    g.box(cast,bushing,[.242,.172,.281],.009)
    die(a,green,[x,1.63,.014],b,rect(.355,.405),.073,.018,2)
    if(s===1)docket(a,[x-.206,1.536,-.196],side(-1),.408,.096,'NO 61')
    else docket(a,[x-.137,2.461,-.002],side(-1),.516,.117,'4000 KG')
    for(const d of pair){
      g.pipe(nickel,[x+.097*d,.141,-.641],[x+.097*d,.311,-.641],.019,10)
      dog(a,[x+.097*d,.311,-.641],top,.021)
      g.box(steel,[x+.041*d,2.437,-.329],[.058,.209,.045],.005)
      dog(a,[x+.041*d,2.447,-.3515],back,.016)
    }
    tube(cotton,[v(.185,.409),v(.499,.526),v(1.204,.304),v(1.309,.022)],.021,.067)
  }
  g.box(gun,[0,2.608,0],[2.893,.171,.317],.017)
  g.box(jade,[0,2.823,.014],[2.747,.277,.264],.013)
  for(const s of pair){
    g.box(steel,[0,2.93,.159*s],[2.87,.062,.037],.005)
    g.box(cast,[0,2.677,.156*s],[2.842,.067,.039],.005)
    for(let j=0;j<4;j++){
      g.beam(green,[s*(.427+j*.218),2.69,.161],[s*(.599+j*.218),2.921,.166],.043,.024,.005)
    }
    g.pipe(zinc,[s*1.27,2.472,0],[s*1.27,3.192,0],.051,fine?17:8)
    g.band(gun,[s*1.27,3.036,0],-.052,.086,.129,0,.008,fine?17:8,nose)
    g.beam(steel,[s*1.27,3.11,0],[s*.134,3.31,.017],.049,.058,.006)
    g.pipe(cotton,[s*1.272,3.156,-.031],[s*.256,3.339,-.138],.012,fine?11:6)
    g.box(steel,[s*.256,3.338,-.138],[.091,.043,.071],.005)
    g.band(cast,[s*1.27,3.036,-.069],-.038,.031,.063,0,.005,fine?18:9,nose)
    if(fine) {
      dog(a,[s*1.27,3.036,.086],nose,.033)
      dog(a,[s*1.27,3.036,-.107],back,.024)
      dog(a,[s*.256,3.3595,-.138],top,.011)
      chip(a,[s*.727,2.799,-.118],back,.232,.081,234+s)
      for(let j=0;j<7;j++)dog(a,[s*(.53+j*.128),2.932,-.1775],back,.014)
    }
  }
  dial(a,[0,3.022,-.224],back)
  g.box(green,[0,3.023,.096],[.624,.533,.314],.027)
  docket(a,[0,3.11,.266],nose,.519,.146,'W 016')
  if(fine) {
    for(let j=0;j<5;j++) {
      g.box(gun,[0,2.85+.031*j,.257],[.381,.019,.029],.003)
      g.box(steel,[0,2.855+.031*j,.274],[.341,.009,.012],.002)
    }
    tube(zinc,[[-.393,2.757,-.194],[-.553,2.776,-.221],[-.641,2.835,-.032]],.015,.067)
  }
}

export const weigh=fleet('drift-freight-weighbridge',[4.38,balance,3.57],{
  use:'Stop with all axles on the isolated 2.948 m pan. Release haul tension for a static reading. The straight route accepts a body up to 1.72 m wide and 2.27 m high from the supporting floor.',
  clearance:[.59,.31,.31,.41],
  sockets:railEnds(balance),
},a=>{
  pan(a)
  if(a.ice)annex(a)
  else if(a.dust)windScale(a)
  else clockFrame(a)
})

