// A low transfer truck for canvas rolls and coil stock. The tiller is
// folded back at rest. The small adjustable chocks, strap ratchets and
// end shoes make the idle truck read as fully loaded in the transfer lane.
import { type V,type Axes,X,Y,Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,charcoal,clock,dark,die,gun,leather,nickel,ram,rect,rivet,screw,shade,side,steel,top } from './machining.ts'
import { amber,ash,chalk,docket,primer,scale,tar,tin,worn } from './fleet.ts'
import { bleed,fretting,rand,rust } from './yardwear.ts'
import { stamp } from './waybill.ts'
import { sector } from './sectors.ts'
const storm=metal.enamel(0x3e534e),palt=metal.enamel(0x555d56)
const rubber=metal.elastic(0x33302e),baking=metal.cord(0x665740)
const axle:Axes=[X,Y,Z]

function cradle(a:Yard) {
  const {g,m,fine,tube}=a
  const count=fine?12:5
  for(let i=0;i<count;i++){
    const z=-1.044+1.619*(i+.5)/count
    g.box(i===4?scale:worn,[0,.674,z],[1.238,.048,1.619/count-.007],fine?.003:.001)
    if(!fine)continue
    for(const d of pair) {
      rivet(a,[d*.55,.698,z],top,.009)
      fretting(a,[d*.314,.698,z+.027],top,.321,.021,5,i+d+43)
    }
  }
  for(const s of pair){
    const x=s*.652,b=side(s)
    g.box(palt,[x,.691,-.014],[.163,.148,2.341],.011)
    g.box(charcoal,[x,.746,-.282],[.09,.064,1.837],.011)
    tube(cast,[[x,.678,-.999],[x,.859,-.99],[x,1.062,-.798],
      [x,1.062,.161],[x,.951,.384],[x,.719,.401]],.032,.107)
    g.pipe(nickel,[x,.891,-.969],[x,.889,.38],.019,fine?14:6)
    for(const k of pair){
      const z=k*.817
      // Open tyre pocket. The upper face of both guards clears the bead
      // and returns to a bolted tab in the channel edge of the bed.
      const center:V=[s*.599,.259,z+(k>0?-.013:-.025)]
      sector(a,storm,center,axle,[[-.138,.284],[-.138,.308],[.137,.308],[.137,.284]],-.977,1.066,22)
      for(const d of pair) {
        const c:V=[s*.642,.624,z+.172*d]
        g.beam(gun,c,[s*.648,.473,z+.214*d],.046,.039,.004)
        if(!fine)continue
        const o:V=[s*.741,.677,z+.174*d]
        die(a,cast,o,b,rect(.133,.116),.048,.009)
        screw(a,o,b,.029)
        bleed(a,at(o,b,0,-.013),b,.041,.026,9+s+d)
      }
    }
    if(!fine)continue
    docket(a,[s*.746,.697,.044],b,.614,.097,'CUT 7',gun)
    rust(a,[s*.7335,.682,-.44],b,.223,.076,241+s)
    for(const z of [-.693,-.323,.096]){
      g.pipe(gun,[x,.733,z],[x,1.056,z],.024,12)
      g.band(tin,[x,.881,z],-.028,.034,.036,.013,.003,14,top)
      g.pipe(m.trim,[x,.89,z],[s*.473,.879,z],.019,12)
    }
    g.beam(steel,[s*.521,.687,-.84],[s*.534,.697,.311],.048,.041,.005)
  }
}

function load(a:Yard){
  const {g,fine}=a
  // A pair of smaller dark filter webs carry a larger bleached roll.
  // Profile variations show the wandering edge of the winding.
  const items:[V,number,number][]=[
    [[0,.937,-.629],.245,.486],[[0,.931,-.077],.237,.508],[[0,1.355,-.361],.267,.47],
  ]
  for(const [j,[p,r,h]] of items.entries()){
    const stock=j===0?rubber:j===1?ash:baking
    g.turn(stock,p,[[-h,.098],[-h,r-.018],[-h+.034,r],[-h+.142,r*.994],[h-.08,r],
      [h-.01,r-.006],[h,r-.019],[h,.094],[-h,.098]],fine?37:12)
    g.band(tar,p,-h-.032,h+.026,.101,.061,.008,fine?22:8)
    g.band(tin,p,-h-.039,h+.034,.066,.056,.004,fine?22:8)
    for(const d of pair) {
      const b=side(d)
      g.band(primer,p,h*.755*d-.029,h*.755*d+.028,r+.006,r-.006,.003,fine?32:10)
      if(!fine)continue
      const noise=rand(48*j+d+814)
      for(let i=0;i<9;i++){
        const radius=.105+i*(r-.136)*.113
        g.band(i%5===2?tar:stock,p,h-.008,h+noise()*.009+.001,radius+.006,radius,.001,29,b)
      }
      const q=clock(b,.385+j*2.26)
      g.box(chalk,at(p,q,.157,0,h+.007),[.016,.084,.118],.002,q)
      for(let i=0;i<7;i++)g.box(i===3?primer:gun,at(p,q,.143,i*.013-.04,h+.016),[.004,.037,.006],0,q)
      const c=at(p,q,.178,.011,h+.015)
      stamp(a,c,q,'7',.035,tar)
    }
  }
  // Two independent load straps, extending around the true outer radius
  // to slotted turnbuckles at the steel toe boards.
  for(const d of pair) {
    const x=d*.227
    const p:V=[x,1.355,-.361]
    sector(a,leather,p,axle,[[-.034,.257],[-.034,.276],[.034,.276],[.034,.257]],-1.271,1.225,19)
    for(const s of pair) {
      const c:V=[x,.742,-.361+s*.66]
      g.beam(leather,c,[x,1.45,-.361+s*.252],.021,.062,.003)
      g.box(gun,c,[.146,.118,.166],.014)
      g.pipe(steel,[x-.084,.782,c[2]],[x+.081,.781,c[2]],.025,fine?14:7)
      if(!fine)continue
      const b=s>0?nose:back
      die(a,scale,at(c,b,0,.011,.087),b,rect(.119,.063),.031,.007)
      g.box(amber,at(c,b,0,.01,.087),[.009,.062,.026],.002,b)
    }
    for(const z of [-.88,.172]){
      g.beam(cast,[d*.321,.691,z],[d*.324,.827,z],.112,.093,.017)
      g.box(dark,[d*.322,.816,z],[.19,.062,.091],.014)
    }
  }
}

function head(a:Yard) {
  const {g,fine,m,tube}=a
  g.loft(storm,[[.611,.302,.554,.04,.84],[.79,.361,.612,.07,.846],[.981,.332,.555,.071,.825],
    [1.177,.254,.483,.066,.809],[1.217,.181,.303,.026,.778]],[0,0,0],[Y,Z,X])
  const c:V=[0,.876,1.207]
  die(a,gun,c,nose,rect(.871,.238),.106,.042,fine?4:1)
  for(const s of pair){
    const p:V=[s*.339,.904,1.232]
    die(a,cast,p,nose,rect(.143,.134),.089,.026,fine?4:1)
    die(a,dark,at(p,nose,0,0,.011),nose,rect(.128,.102),.024,.012,fine?3:1)
    for(let j=0;j<(s===1?3:2);j++){
      const q=at(p,nose,0,.026-j*.026,.013)
      g.box(s===1?m.glow:amber,q,[.094,.012,.014],.002)
    }
    g.box(shade,at(p,nose,0,.051,.021),[.133,.014,.058],.002)
    if(!fine)continue
    for(const d of pair)rivet(a,at(p,nose,d*.042,-.04,.011),nose,.008)
    g.pipe(steel,at(p,nose,-.057,-.047,.032),at(p,nose,.057,-.047,.032),.006,8)
    g.pipe(steel,at(p,nose,-.055,-.047,.032),at(p,nose,-.055,.054,.032),.006,8)
    const b=side(s),o:V=[s*.618,.823,.827]
    die(a,palt,o,b,rect(.484,.261),.136,.021)
    for(let k=-3;k<=3;k++)
      g.box(k===2?ash:tar,at(o,b,.053*k,-.014,.017),[.061,.026,.161],.005,b)
    rust(a,at(o,b,.03,.091),b,.216,.033,s+672)
  }
  const base:V=[0,1.134,.853]
  g.band(gun,base,-.044,.123,.144,0,.016,fine?28:8,top)
  g.pipe(nickel,[0,1.223,.857],[0,1.606,1.036],.057,fine?20:8)
  g.box(m.frame,[0,1.573,1.023],[.276,.157,.172],.022)
  tube(steel,[[-.498,1.552,.884],[-.205,1.608,1.028],[.218,1.608,1.028],[.486,1.55,.889]],.025,.098)
  for(const s of pair){
    g.pipe(dark,[s*.289,1.594,.982],[s*.501,1.553,.88],.037,fine?14:6)
    tube(wire,[[s*.194,1.61,1.03],[s*.26,1.438,1.164],[s*.193,1.227,1.058],[s*.082,1.117,.936]],.012,.068)
  }
  if(!fine)return
  g.box(m.glass,[0,1.605,1.106],[.207,.074,.014],.006)
  stamp(a,[0,1.604,1.113],nose,'RUN',.042,m.glow)
  docket(a,at(c,nose,0,-.008,.008),nose,.434,.138,'4 KN',gun)
  for(const s of pair){
    g.pipe(m.trim,[s*.264,1.596,.989],[s*.511,1.462,.976],.016,12)
    ram(a,[s*.309,1.069,.951],[s*.109,1.44,1.014],.023,bark,6)
    screw(a,[s*.112,1.594,1.109],nose,.017)
  }
  fretting(a,[0,.963,1.207],nose,.474,.019,13,58)
  // The upper grille is raked to match the battery bonnet. Rubber mitres
  // and the kick catch carry the latching overhang clear of the work lamps.
  const L=Math.hypot(.196,.114)
  const b:Axes=[[0,.114/L,.196/L],X,[0,.196/L,-.114/L]]
  const o:V=[-.017,1.076,1.137]
  die(a,tar,o,b,rect(.759,.192),.066,.022)
  die(a,palt,at(o,b,0,0,.009),b,rect(.729,.169),.014,.016)
  for(let i=0;i<4;i++){
    const q=at(o,b,-.11,-.053+i*.036,.011)
    g.box(i===2?gun:dark,q,[.009,.418,.019],.002,b)
    g.box(cast,at(q,b,0,.011,.004),[.016,.435,.008],.002,b)
  }
  docket(a,at(o,b,.225,-.007,.021),b,.216,.112,'E 6',primer)
  for(const s of pair){
    screw(a,at(o,b,.341*s,.034,.009),b,.018)
    screw(a,at(o,b,.341*s,-.039,.009),b,.018)
    tube(nickel,[[s*.451,.848,1.137],[s*.474,1.002,1.121],
      [s*.473,1.139,.993],[s*.468,1.156,.696],[s*.479,1.044,.597]],.016,.047)
    const post:V=[s*.481,.888,1.111]
    g.box(m.frame,post,[.084,.089,.119],.009)
    g.box(m.glow,at(post,nose,0,0,.06),[.047,.029,.013],.003)
    g.beam(cast,[s*.541,.79,1.128],[s*.533,.79,1.217],.089,.096,.008)
    g.box(gun,[s*.534,.818,1.218],[.093,.186,.039],.013)
    screw(a,[s*.536,.873,1.2375],nose,.024)
    const charge:V=[s*.35,1.218,.749]
    die(a,ash,charge,top,rect(.203,.164),.108,.019)
    g.band(steel,charge,-.003,.022,.063,0,.005,20,top)
    g.band(tar,charge,.019,.036,.041,0,.005,8,top)
    g.pipe(amber,[s*.35,1.252,.713],[s*.35,1.253,.792],.011,10)
    tube(dark,[[s*.238,.731,1.25],[s*.34,.573,1.182],[s*.538,.441,1.139]],.019,.058)
    bleed(a,at(o,b,s*.318,.057,.009),b,.103,.038,121+s)
  }
  g.box(m.frame,[.149,1.213,.804],[.153,.065,.241],.016)
  g.box(m.glass,[.158,1.249,.803],[.097,.024,.177],.009)
  for(let j=0;j<5;j++)g.box(j===4?ash:m.signal,[.165,1.261,.735+.034*j],[.056,.006,.013],.001)
}
const bark=metal.enamel(0x343837)
export function tugCanal(a:Yard) {
  cradle(a)
  load(a)
  head(a)
}
