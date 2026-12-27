import { type V, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, die, gun, nickel,
  screw, side, steel, top, ram } from '../mobility/machining.ts'
import { docket, fleet, scale, tar } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { gauge, stamp } from '../mobility/waybill.ts'
import { shock } from '../mobility/suspension.ts'
import { railEnds, panel, stop, railX, drawY, zinc, dog, brass, safety, sand, darkRust, redLead } from './track.ts'
import { jacket, jade, slate, porcelain, umber, ochre, cotton, stopRed, lamp } from './stock.ts'


const fade=metal.enamel(0x994c36),seal=metal.elastic(0x373734)
const noseZ=-stop*.5

// Opposed cast jaws hook under the head of the rail. Outboard clamp
// blocks are fixed. The longer two shoes can slide up to the last block.
function shoe(a:Yard,s:number,z:number,length:number,fixed=false) {
  const {g,fine}=a,x=railX*s
  const p:V=[x,.186,z]
  const v=(d:number,h:number,k:number)=>at(p,top,d,-k,h)
  g.box(gun,v(0,.039,0),[.21,.069,length],.008)
  for(const t of pair){
    g.box(fixed?darkRust:cast,v(.055*t,-.008,0),[.064,.072,length-.016],.005)
    g.box(steel,v(.027*t,-.036,0),[.035,.017,length-.024],.003)
    if(!fine)continue
    for(const k of pair) {
      const u=(length*.5-.061)*k
      g.band(nickel,v(.059*t,.067,u),-.102,.028,.014,0,.002,10,top)
      dog(a,v(.059*t,fixed?.115:.094,u),top,.019,fixed?brass:cast)
    }
    g.box(fixed?safety:scale,v(.089*t,-.007,0),[.011,.032,length*.596],.002)
  }
}

function slide(a:Yard) {
  const {g,fine,ice,dust}=a
  for(const s of pair){
    const x=railX*s
    shoe(a,s,-.795,.429)
    shoe(a,s,dust?.597:.633,.39)
    shoe(a,s,1.175,.276,true)
    g.box(gun,[x,.298,.004],[.121,.091,1.931],.006)
    g.box(jacket(a),[x,.347,-.024],[.188,.036,1.847],.005)
    g.box(steel,[x,.278,1.175],[.186,.046,.215],.004)
    if(fine){
      g.box(nickel,[x+.064*s,.301,-.171],[.013,.049,1.361],.002)
      for(const k of pair)dog(a,[x+s*.07,.302,-.171+k*.593],side(s),.012)
      fretting(a,[x+.094*s,.348,-.201],side(s),1.334,.016,23,911+s)
      bleed(a,[x+.06*s,.32,.711],side(s),.04,.041,773+s)
      for(let i=0;i<4;i++){
        const z=1.067+i*.059
        g.box(i%2?zinc:safety,[x+s*.061,.223,z],[.034,.044,.022],.002)
      }
    }
  }
  // The sacrificial rubber collar sits behind the contact plate. The
  // last cut is the datum of the carriage, at rail height plus 380 mm.
  const p:V=[0,drawY,noseZ]
  const n=fine?28:10
  g.band(cast,p,.047,.434,.083,0,.006,n,nose)
  g.band(gun,p,.157,.258,.149,.067,.007,n,nose)
  g.turn(seal,p,[[.026,.08],[.026,.133],[.064,.159],[.147,.155],[.171,.144],[.173,.081]],n,nose)
  g.box(ice?zinc:dust?scale:steel,[0,drawY,noseZ+.028],[.328,.258,.056],.018)
  if(!fine)return
  for(let i=0;i<7;i++){
    const r=.045+i*.015
    g.band(i===0?nickel:dark,p,r,r+.007,.161,.135,.002,n,nose)
  }
}

function truss(a:Yard) {
  const {g,fine,tube}=a
  const end=-.997
  g.box(gun,[0,.525,end],[1.289,.269,.196],.013)
  for(const s of pair) {
    g.box(jade,[.423*s,.557,-1.106],[.459,.273,.066],.011)
    g.box(tar,[.441*s,.554,-1.159],[.386,.229,.078],.011)
    for(let i=0;i<(fine?6:2);i++){
      const x=.441*s+(i-(fine?2.5:.5))*(fine?.059:.168)
      g.box(i===0?seal:charcoal,[x,.561,-1.195],[fine?.048:.14,.186,.026],.004)
    }
    const x=.349*s
    // Riveted cheek plates climb well above the cross beam. Twin
    // diagonal spring cartridges take the first shock before sliding.
    const v=(z:number,y:number):V=>[x,y,z]
    g.beam(jade,v(-.924,.406),v(-.689,1.144),.132,.096,.012)
    g.beam(steel,v(-.709,1.076),v(.659,.394),.109,.095,.009)
    g.beam(cast,v(-.822,.623),v(.026,.362),.068,.069,.007)
    g.band(gun,v(-.684,1.067),-.099,.095,.113,0,.008,fine?22:8,side(s))
    g.band(brass,v(-.684,1.067),.079,.119,.079,0,.006,fine?18:8,side(s))
    const start:V=[x+.121*s,.96,-.606],finish:V=[x+.121*s,.389,.522]
    shock(a,start,finish,.069,fade,9)
    for(const q of [start,finish]) {
      g.band(gun,q,-.135,.071,.068,0,.005,fine?18:8,side(s))
      g.band(zinc,q,.061,.087,.049,0,.002,fine?13:8,side(s))
      dog(a,at(q,side(s),0,0,.087),side(s),.021)
    }
    g.box(cast,v(.557,.389),[.189,.114,.295],.007)
    tube(cast,[[s*.392,.595,-.98],[s*.581,.842,-.935],[s*.592,.869,-.738],[s*.408,.921,-.724]],.024,.063)
    if(fine){
      for(const k of pair){
        dog(a,[s*.422+.172*k,.671,-1.139],back,.014)
        chip(a,[s*.422+.099*k,.437,-1.139],back,.079,.026,141+s+k)
        dog(a,[s*.392,.446,.549+.097*k],top,.015)
      }
      dog(a,[s*.468,1.067,-.684],side(s),.026)
      g.box(jade,[s*.425,.423,-.624],[.072,.173,.193],.009)
      g.box(cast,[s*.462,.432,-.611],[.029,.112,.134],.004)
      dog(a,[s*.4765,.444,-.611],side(s),.018)
    }
  }
  g.box(gun,[0,.96,-.706],[.834,.301,.118],.016)
  g.box(fade,[0,.955,-.771],[.796,.242,.03],.006)
  g.box(steel,[0,.962,-.639],[.611,.123,.041],.005)
  docket(a,[0,.979,-.608],nose,.536,.098,'DRIFT 06')
  // One lit stop flag, set above the outer cheek.
  g.pipe(steel,[-.318,1.122,-.69],[-.318,1.473,-.69],.038,fine?14:8)
  g.box(jade,[-.318,1.421,-.691],[.274,.247,.211],.029)
  lamp(a,[-.318,1.423,-.829],back,.093,stopRed)
  g.box(steel,[-.319,1.558,-.738],[.321,.027,.381],.006)
  if(!fine)return
  stamp(a,[0,.954,-.786],back,'STOP',.134,sand)
  for(const s of pair) {
    screw(a,[s*.357,1.031,-.786],back,.023)
    bleed(a,[s*.357,1.016,-.786],back,.14,.044,119+s)
  }
  chip(a,[-.133,.873,-.786],back,.133,.038,141)
  tube(cotton,[[-.301,1.389,-.6],[-.245,1.226,-.546],[-.244,.981,-.599]],.012,.053)
}

function cold(a:Yard) {
  const {g,fine,tube}=a
  g.loft(slate,[[-1.16,.206,.153,.04,0,.54],[-1.001,.609,.223,.047,0,.573],
    [-.693,.564,.241,.065,0,.607],[-.521,.417,.164,.037,0,.496]],[0,0,0],nose)
  g.box(gun,[0,.471,.682],[1.053,.249,.294],.021)
  g.box(porcelain,[0,.618,.689],[.957,.083,.296],.019)
  for(const s of pair){
    const x=.362*s
    const tail:V=[x,.497,.684],pad:V=[x,.618,-.743]
    if(fine)ram(a,tail,pad,.147,slate,9)
    else {
      g.pipe(slate,tail,pad,.131,10)
      g.pipe(charcoal,[x,.56,-.163],pad,.153,10)
    }
    g.box(steel,[x,.45,.078],[.302,.141,.933],.011)
    // A clipped running board carries the bleed valve and the paired
    // return hoses. The central trough stays open for inspection.
    g.box(cast,[.506*s,.434,.042],[.169,.107,1.314],.008)
    g.box(porcelain,[x,.722,.152],[.348,.119,.831],.024)
    const p:V=[x,.819,.314]
    g.band(gun,p,-.087,.119,.092,0,.005,fine?19:8,top)
    g.band(safety,p,.076,.121,.098,.064,.003,fine?18:8,top)
    tube(zinc,[[x,.844,.327],[.523*s,.84,.312],[.561*s,.552,.296],[.56*s,.513,-.349],[.418*s,.561,-.731]],.021,.069)
    g.box(dark,[x,.584,-1.031],[.378,.231,.22],.021)
    g.box(slate,[x,.583,-1.155],[.366,.218,.052],.009)
    g.box(gun,[x,.587,-1.189],[.244,.217,.043],.008)
    for(let j=-2;j<=2;j++){
      g.box(j===0?steel:seal,[x,.587+.04*j,-1.21],[.22,.032,.018],.004)
    }
    if(s===1){
      g.box(safety,[.519,.646,-1.148],[.072,.121,.081],.008)
      g.box(stopRed,[.514,.636,-1.192],[.038,.08,.011],.003)
    }
    if(fine) {
      for(const k of pair) {
        g.box(steel,[x,.78,.108+k*.288],[.365,.019,.037],.003)
        dog(a,[x+.116*s,.7895,.108+k*.288],top,.011)
      }
      for(let i=0;i<6;i++){
        g.box(gun,[x,.782,-.088+.041*i],[.192,.016,.023],.003)
        g.box(zinc,[x,.79,-.082+.041*i],[.181,.006,.009],.001)
      }
      bleed(a,[x,.652,-1.181],back,.163,.091,310+s)
      chip(a,[x,.7815,.498],top,.164,.056,390+s)
    }
  }
  const tower:V=[.37,.726,.638]
  g.turn(gun,tower,[[-.077,0],[-.036,.159],[.251,.14],[.274,.118],[.284,0]],fine?22:9,top)
  g.band(porcelain,tower,.037,.203,.158,.121,.009,fine?24:8,top)
  gauge(a,[.37,.89,.845],nose,.092)
  g.box(porcelain,[0,.843,-.801],[1.163,.159,.403],.037)
  g.box(slate,[0,.853,-1.025],[1.039,.128,.074],.014)
  docket(a,[0,.853,-1.077],back,.531,.092,'BRAKE 4')
  if(fine) {
    g.box(gun,[-.292,.889,-.698],[.39,.126,.149],.012)
    g.box(stopRed,[-.291,.945,-.769],[.323,.028,.025],.004)
    for(const s of pair) {
      g.box(zinc,[.41*s,.932,-.838],[.163,.028,.22],.006)
      dog(a,[.41*s,.946,-.836],top,.016)
    }
  }
}

function grit(a:Yard) {
  const {g,fine,tube}=a,n=fine?24:9
  g.box(umber,[0,.58,-.907],[1.123,.281,.206],.019)
  g.box(steel,[0,.45,.636],[.958,.18,.211],.017)
  for(const s of pair) {
    const x=.321*s,p:V=[x,.591,.389]
    // Replaceable crusher cassettes. Corrugations ahead of the ram
    // fold into the open-ended guide, leaving the rear clean-out clear.
    g.band(steel,p,-1.281,.389,.119,0,.008,n,nose)
    g.band(umber,p,-.666,.526,.192,.104,.009,n,nose)
    for(const u of [-.578,.371,.507])g.band(cast,p,u-.038,u+.038,.213,.171,.006,n,nose)
    g.band(gun,p,.513,.566,.188,.106,.005,n,nose)
    g.band(ochre,p,.536,.583,.119,0,.006,n,nose)
    const count=fine?9:4,interval=.494/count
    for(let j=0;j<count;j++) {
      const z=-1.176+interval*j
      g.turn(j===1?redLead:scale,p,[[z,.105],[z+.331*interval,.162],
        [z+.59*interval,.166],[z+.963*interval,.116]],fine?17:8,nose)
    }
    g.box(gun,[x,.557,-1.063],[.344,.297,.131],.018)
    g.box(seal,[x,.559,-1.152],[.277,.243,.09],.012)
    for(const k of pair)g.box(cast,[x+k*.056,.574,-1.191],[.029,.197,.043],.005)
    if(fine){
      for(const k of pair)dog(a,[x+.056*k,.582,-1.2125],back,.011)
      chip(a,[x,.449,-1.1285],back,.129,.017,509+s)
      bleed(a,[x,.438,-1.1285],back,.017,.084,711+s)
      chip(a,[s*.454,.581,-1.01],back,.059,.151,750+s)
    }
    // Triangular vane behind each pack protects the clean-out fittings
    // from wind-blown spoil. A cage catches fragments from the collar.
    const b=side(s),q:V=[s*.576,.621,.072]
    die(a,s>0?ochre:umber,q,b,[[-.782,-.189],[.688,-.232],[.862,-.154],
      [.687,.174],[-.562,.489],[-.75,.418]],.052,.034,fine?3:1)
    for(const t of pair)g.beam(steel,[s*.321,.388,.562*t],[s*.559,.526,.56*t],.067,.078,.004)
    tube(scale,[[s*.518,.432,-.814],[s*.575,.821,-.69],[s*.588,1.171,.661],[s*.427,.767,.937]],.024,.072)
    if(!fine)continue
    for(let j=0;j<7;j++) {
      const u=(j-3)*.136
      g.box(darkRust,at(q,b,u,.079,.003),[.016,.048,.248-.176*u],.004,b)
      g.box(cast,at(q,b,u,.085,.019),[.022,.019,.247-.171*u],.003,b)
      dog(a,at(q,b,u,-.114,.001),b,.012)
    }
    for(let j=0;j<8;j++){
      const k=clock(nose,tau*j/8)
      dog(a,at(p,k,.144,0,.566),k,.013)
      g.box(j%3===2?brass:darkRust,at(p,k,.191,0,-.127),[.736,.019,.037],.003,k)
    }
    rust(a,at(q,b,-.553,.189),b,.103,.219,285+s)
    chip(a,at(q,b,.119,-.171),b,.39,.039,413+s)
  }
  // Traverse hoop and an offset split stop board.
  tube(cast,[[-.432,.745,.89],[-.381,1.249,.646],[.381,1.249,.646],[.432,.745,.89]],.033,.092)
  g.box(gun,[.058,1.199,.604],[.699,.302,.099],.017)
  g.box(fade,[.054,1.204,.548],[.667,.242,.042],.009)
  docket(a,[.09,1.206,.516],back,.482,.128,'END 3')
  lamp(a,[-.232,1.191,.494],back,.066,stopRed)
}

export const buffer=fleet('drift-sliding-buffer',[1.41,stop,1.63],{
  use:'Sectional rail stop. Present the approach drawhead at the entry face. Leave the clamped run and the space beyond the final pair of shoes free for compression and removal.',
  clearance:[.64,.32,.56,.34],
  sockets:[...railEnds(stop,0,[-1]),{name:'contact-plate',at:[0,drawY,noseZ],normal:[0,0,-1]}],
},a=>{
  panel(a,stop,6)
  slide(a)
  if(a.ice)cold(a)
  else if(a.dust)grit(a)
  else truss(a)
})

