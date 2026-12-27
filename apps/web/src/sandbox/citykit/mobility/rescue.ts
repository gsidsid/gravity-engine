// Recovery gear fits into the recess alongside a ferry gate. The ring is
// carried only at the canal. An ice drag and a sand-cut winch take its place
// at the frozen and arid docks, each with a different way to recover the line.
import { type V,type Axes,tau,X,Y,Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,cast,charcoal,clock,dark,die,gun,nickel,rect,rivet,screw,side,steel,top } from './machining.ts'
import { amber,ash,docket,feet,flake,fleet,primer,scale,tar,tin } from './fleet.ts'
import { ring } from './dockside.ts'
import { bleed,fretting,rust } from './yardwear.ts'
import { spool } from './reel.ts'
import { stamp } from './waybill.ts'

const marine=metal.enamel(0x39504f),rusted=metal.grit(0x6e4634)
const wrap=metal.cord(0x805e43),wax=metal.cord(0x887856)
const hard=metal.turned(0x806e5e),oxidised=metal.satin(0x645245),steelBlue=metal.satin(0x425660)
const axle:Axes=[X,Y,Z]
function canal(a:Yard) {
  const {g,m,tube,fine}=a
  feet(a,[0,.063,0],1.18,.633,.063,.034)
  // Two bent stiles carry a demountable boarding ladder. A ring hangs
  // forward of it, with the rope bag lashed behind the first two rungs.
  for(const s of pair){
    const x=s*.391
    g.beam(marine,[x,.038,-.212],[x,2.097,-.154],.091,.105,fine?.013:.003)
    g.beam(cast,[x,.044,.226],[x,.586,-.143],.056,.071,.005)
    tube(nickel,[[x,.204,-.026],[x,1.816,-.052],[x,1.849,-.262],[x,1.567,-.247]],.028,.08)
    for(const y of [.257,1.609]) {
      g.box(oxidised,[x,y,-.083],[.143,.117,.239],fine?.011:0)
      if(!fine)continue
      const c:V=[x,y,.05]
      die(a,gun,c,nose,rect(.123,.089),.034,.009)
      for(const d of pair)screw(a,at(c,nose,d*.032,0),nose,.018)
    }
    if(fine)for(let i=0;i<4;i++){
      const y=.728+.22*i
      g.box(i===1?amber:cast,[x,y,-.04],[.064,.084,.061],.006)
    }
  }
  for(let i=0;i<6;i++){
    const y=.227+i*.278,z=-.026-i*.004
    g.pipe(steel,[-.395,y,z],[.394,y,z],fine?.029:.034,fine?14:8)
    if(fine){
      g.band(ash,[0,y,z],-.276,.276,.034,.023,.003,16)
      for(let j=-5;j<=5;j++)g.band(charcoal,[0,y,z],j*.043-.009,j*.043+.009,.037,.032,.001,14)
    }
  }
  g.box(tar,[.006,1.911,-.164],[.945,.28,.204],.016)
  docket(a,[.006,1.923,-.048],nose,.856,.176,'RESCUE',primer)
  // Swaged collar and pull latch engage the ring inside its bore.
  g.box(marine,[0,1.328,.054],[.223,.089,.233],.011)
  g.pipe(oxidised,[0,1.314,.149],[0,1.489,.205],.032,fine?18:6)
  ring(a,[0,1.13,.184],nose)
  const bag:V=[-.107,.444,.078]
  g.loft(wrap,[[-.235,.122,.078,.037],[-.174,.165,.102,.039],
    [.143,.176,.114,.044],[.226,.129,.082,.038]],bag)
  tube(wax,[[.109,.401,.115],[.197,.482,.291],[.293,.652,.324],
    [.321,1.265,.251],[.242,1.374,.186]],.017,.089)
  g.box(m.glow,[0,1.787,-.042],[.627,.019,.072],fine?.003:0)
  tube(wire,[[-.39,1.96,-.161],[-.532,1.784,-.231],
    [-.491,.716,-.246],[-.362,.169,-.164]],.014,.063)
  for(const y of [.452,1.104]){
    g.box(steel,[-.427,y,-.199],[.141,.107,.096],fine?.012:0)
    if(fine)screw(a,[-.4975,y,-.195],side(-1),.026)
  }
  a.w.lamp([0,1.763,.019],0xffb17a,.29,-.17)
  if(!fine)return
  for(const x of [-.267,.018]){
    g.box(tar,[x,.452,.196],[.056,.289,.039],.004)
    g.box(nickel,[x,.446,.22],[.073,.062,.018],.005)
    g.box(dark,[x,.44,.23],[.051,.034,.008])
  }
  docket(a,[-.123,.487,.202],nose,.173,.076,'30 M')
  g.band(steel,[0,1.381,.182],-.042,.039,.054,.029,.005,20,top)
  g.pipe(amber,[-.072,1.397,.209],[.081,1.398,.209],.018,14)
  rust(a,[.022,.063,.217],top,.327,.139,292)
}

function drag(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair){
    const x=s*.334
    feet(a,[x,.041,-.045],.267,.622,.041,.024)
    g.box(gun,[x,.117,-.031],[.173,.199,.411],.014)
    g.beam(steelBlue,[x,.105,-.187],[x,1.916,-.24],.099,.122,.013)
    g.beam(tin,[x,.107,.131],[x,1.029,-.22],.086,.094,.009)
    tube(steel,[[x,.153,.181],[x,1.936,-.092],[x,2.113,-.086],[x,2.131,-.277],
      [x,1.877,-.289]],.031,.059)
  }
  // Full-length drag tray with a flared, upturned shovel. The canvas
  // retainers follow its cant. Carry holes pass clear of the head and tail.
  g.loft(steelBlue,[[.147,.226,.053,.019,0,-.096],[.34,.369,.064,.031,0,-.021],
    [1.738,.355,.06,.024,0,.154],[1.902,.281,.046,.021,0,.142],
    [2.061,.147,.032,.018,0,.071]],[0,0,0],top)
  const n=Math.hypot(1,.121),b:Axes=[[0,.121/n,1/n],X,[0,1/n,-.121/n]]
  const p:V=[0,1.101,.032]
  die(a,m.inlay,p,b,[[-.272,-.758],[.271,-.758],[.291,.483],[.139,.762],[-.157,.762],[-.289,.501]],.162,.048,fine?4:2)
  for(let j=0;j<5;j++) {
    const y=-.559+j*.257
    const c=at(p,b,0,y,.014)
    g.box(j===3?m.inlay:m.tread,c,[.049,.544,.223],.017,b)
    if(j%2===0||!fine)continue
    const q=clock(b,j===1?.17:-.157)
    const o=at(p,b,0,y,.047)
    g.box(j===1?amber:tar,o,[.027,.661,.082],.006,q)
    g.box(cast,at(o,q,.126,0,.023),[.029,.135,.099],.006,q)
    g.box(dark,at(o,q,.126,0,.036),[.014,.094,.073],.003,q)
  }
  const e=at(p,b,0,.639,.041)
  die(a,ash,e,b,rect(.367,.178),.062,.032,2)
  docket(a,at(e,b,0,0,.014),b,.299,.109,'DRAG',steelBlue)
  g.box(m.frame,[-.463,.784,-.069],[.256,.791,.351],.027)
  g.box(m.inlay,[-.481,.826,.076],[.238,.626,.148],.016)
  if(!fine)return
  g.pipe(cast,[-.484,1.152,-.096],[-.487,1.372,-.098],.074,18)
  g.band(nickel,[-.487,1.344,-.098],-.027,.052,.091,.043,.009,22,top)
  tube(wire,[[-.459,1.108,.033],[-.541,1.28,.112],[-.552,1.437,.048],
    [-.342,1.477,-.13]],.023,.077)
  const q:V=[-.482,.891,.166]
  die(a,tar,q,nose,rect(.192,.399),.051,.014)
  stamp(a,at(q,nose,0,.123),nose,'37',.082,m.glow)
  for(let j=0;j<6;j++)g.box(j===2?amber:tin,at(q,nose,0,.015-j*.032),[.122,.014,.011],.002)
  bleed(a,at(p,b,.219,.543),b,.098,.039,91)
  // Insulated resistive strips are stitched into each panel with a
  // service loop below the leg section and an encapsulated bus strip.
  for(let j=0;j<5;j++) {
    const o=at(p,b,0,-.559+j*.257,.0385)
    for(const d of pair) {
      g.box(charcoal,at(o,b,0,d*.079),[.005,.419,.011],.002,b)
      for(let i=-7;i<=7;i++){
        g.box(j===2&&i===5?amber:ash,at(o,b,.027*i,d*.079,.002),[.004,.016,.004],.001,b)
      }
      rivet(a,at(o,b,.23*d,0),b,.009,cast)
    }
    fretting(a,at(o,b,-.012,.05),b,.213,.008,9,j+38)
  }
  const bus=at(p,b,.242,-.703,.027)
  g.box(steel,bus,[.074,.119,.143],.009,b)
  die(a,gun,at(bus,b,0,0,.046),b,rect(.097,.109),.023,.009)
  for(const d of pair)g.band(d===1?amber:steel,at(bus,b,0,.025*d,.051),-.014,.011,.018,0,.003,12,b)
  tube(dark,[bus,[.213,.239,.199],[-.096,.189,.192],[-.381,.295,.169],[-.466,.491,.122]],.014,.055)
  g.pipe(steel,[-.431,.544,.108],[-.456,.463,.136],.039,14)
  for(const s of pair) {
    for(const y of [-.628,-.26,.201,.52]){
      const grip=at(p,b,s*.294,y)
      g.box(nickel,grip,[.12,.096,.113],.013,b)
      g.box(m.trim,at(grip,b,0,0,.057),[.023,.051,.091],.003,b)
      screw(a,at(grip,b,0,0,.0685),b,.023)
    }
    tube(m.trim,[[s*.346,.187,-.224],[s*.399,.523,-.251],
      [s*.401,1.482,-.318],[s*.341,1.835,-.219]],.024,.074)
  }
}
function winch(a:Yard){
  const {g,fine,tube,m}=a
  const p:V=[-.112,.951,.018]
  for(const s of pair) {
    const x=s*.409-.087
    feet(a,[x,.054,0],.269,.663,.054,.029)
    g.beam(rusted,[x,.047,-.232],[x,1.077,.041],.124,.167,.019)
    g.beam(steel,[x,.036,.226],[x,.866,.045],.081,.083,.009)
    g.band(gun,[x,.938,.019],-.081,.082,.152,0,.014,fine?23:7)
    if(fine) {
      const c:V=[x+s*.086,.938,.019]
      const b=side(s)
      g.band(scale,c,-.042,.024,.119,.047,.01,17,b)
      for(let j=0;j<7;j++)screw(a,at(c,clock(b,j*tau/7),.084,0,.024),b,.023)
      g.box(flake,[x,.336,-.15],[.169,.262,.201],.007)
      rust(a,[x,.332,-.0495],nose,.127,.096,822+s)
    }
  }
  g.pipe(steel,[-.631,.95,.013],[.661,.95,.013],.048,fine?19:7)
  const terminal=spool(a,p,axle,.371,.262,.019,wax,primer,-Math.PI/2)
  tube(wax,[terminal,[.136,1.387,-.247],[.496,1.702,-.085],
    [.497,1.914,-.061],[.496,1.959,.103],[.495,1.913,.235],[.494,1.232,.238]],.018,.082)
  g.beam(steel,[.351,.94,-.048],[.138,1.38,-.28],.072,.062,.008)
  g.band(steel,[.161,1.337,-.21],-.078,.071,.062,.018,.004,fine?18:6)
  g.band(hard,[.496,1.213,.238],-.047,.064,.037,0,.004,fine?16:7,top)
  g.band(steel,[.496,1.12,.238],-.025,.027,.073,.041,.008,fine?23:9,nose)
  g.pipe(tin,[.484,1.091,.233],[.533,1.002,-.14],.018,fine?12:6)
  g.beam(gun,[-.518,.274,-.179],[.377,.274,-.179],.097,.115,.008)
  g.box(ash,[-.107,.404,-.178],[.51,.266,.211],.014)
  docket(a,[-.116,.408,-.058],nose,.391,.126,'FALL',gun)
  // Folded davit and a swinging reeving block above the reel. No hook or
  // snatch line occupies the swept space in front of the cable.
  g.pipe(m.frame,[.529,.16,-.201],[.542,1.691,-.195],.071,fine?16:6)
  g.beam(oxidised,[.526,.256,-.181],[.274,.131,-.206],.116,.146,.008)
  g.beam(flake,[.544,1.657,-.192],[.496,1.884,.159],.094,.136,.007)
  g.pipe(steel,[.348,1.798,.071],[.622,1.798,.071],.042,fine?16:6)
  g.band(cast,[.495,1.798,.071],-.065,.071,.144,.031,.014,fine?21:8)
  g.band(m.trim,[.495,1.798,.071],.043,.086,.101,.041,.005,fine?21:7)
  for(const d of pair){
    const o:V=[.495+d*.082,1.798,.071],b=side(d)
    g.band(oxidised,o,-.043,.023,.157,.114,fine?.003:0,fine?24:12,b)
    if(fine)for(let i=0;i<7;i++)rivet(a,at(o,clock(b,i*tau/7),.134,0,.023),b,.009)
  }
  if(fine)for(const y of [.336,.982,1.418,1.628]){
    const c:V=[.533,y,-.2]
    g.band(steel,c,-.028,.031,.087,.056,.003,16,top)
    g.box(m.trim,at(c,nose,0,0,.092),[.066,.042,.068],.006)
    screw(a,at(c,nose,0,0,.126),nose,.022)
  }
  const c:V=[.604,.938,.02]
  g.beam(steel,c,[.611,.712,.211],.048,.077,fine?.005:0)
  g.pipe(dark,[.538,.71,.21],[.674,.71,.21],.029,fine?12:6)
  g.band(m.accent,c,-.037,.076,.052,0,fine?.004:.003,fine?14:8)
  g.box(gun,[-.491,1.026,.108],[.143,.243,.168],.011)
  const box:V=[-.496,1.034,.212]
  die(a,flake,box,nose,rect(.152,.199),.045,.008,fine?3:1)
  for(const s of pair) {
    const q=at(box,nose,0,s*.043)
    if(fine)g.band(tin,q,-.012,.013,.034,.021,.001,14,nose)
    g.band(s===1?amber:rusted,q,-.009,.019,.026,0,.003,fine?14:8,nose)
  }
  tube(wire,[box,[-.631,.917,.171],[-.604,.262,.038],
    [-.441,.138,-.204],[-.306,.32,-.215]],.014,.068)
  fretting(a,[-.142,.486,-.0725],nose,.26,.017,11,147)
}

export const rescue=fleet('cut-rescue',[1.41,.788,2.19],{
  use:'Point the retrieval gear toward the emergency aisle. Leave a clear approach and extraction space in front of the stand.',
  clearance:[.31,.14,1.94,.74],
  sockets:[
    {name:'footing',at:[0,0,0],normal:[0,-1,0]},
    {name:'rescue-aisle',at:[0,0,.394],normal:[0,0,1]},
  ],
},a=>{
  if(a.ice)drag(a)
  else if(a.dust)winch(a)
  else canal(a)
})
