// A bankside drive hauls the cut ferry across. Every variant carries a
// paired traction train on a flexible bed. Guards, drive layout and service
// access reflect three different generations of civil engineering.
import { type V,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,clock,dark,die,gun,nickel,ram,rect,rivet,screw,side,steel,top } from './machining.ts'
import { induction,pinch,rail,rope,towSockets } from './tramline.ts'
import { amber,ash,chalk,docket,flake,fleet,primer,scale,tar,tin } from './fleet.ts'
import { fretting,bleed,rust } from './yardwear.ts'
import { gauge,stamp } from './waybill.ts'
import { sector } from './sectors.ts'
const water=metal.enamel(0x3f5652)
const hard=metal.turned(0x757775),blue=metal.enamel(0x3b5159),oxide=metal.grit(0x714530)

function waterDrive(a:Yard){
  const {g,fine,tube}=a
  for(const s of pair){
    const z=.232*s
    rail(a,z,2.351,.919)
    for(const x of [-.681,-.062,.595])pinch(a,x,.198,s,.632)
    // Cast web over the rollers, coupled directly to the helical reduction.
    g.box(water,[.014,.532,z],[2.026,.159,.356],.028)
    for(const x of [-.898,.903]){
      g.box(gun,[x,.349,s*.316],[.15,.448,.169],.012)
      if(fine) {
        const p:V=[x,.35,s*.427],b=s>0?nose:back
        die(a,cast,p,b,rect(.109,.29),.047,.008)
        for(const k of pair)screw(a,at(p,b,0,.096*k),b,.024)
      }
    }
    for(const x of [-.681,-.062,.595]) {
      const p:V=[x,.604,z]
      g.band(steel,p,-.012,.055,.132,.035,.009,fine?22:7,top)
      g.band(tar,p,.029,.072,.077,0,.01,fine?18:6,top)
      if(fine)for(let i=0;i<6;i++)screw(a,at(p,clock(top,tau*i/6),.099,0,.055),top,.021)
    }
    const sign=s>0?nose:back
    g.beam(scale,[-1.021,.446,s*.406],[.951,.446,s*.406],.081,.068,fine?.009:0)
    if(fine)for(let j=0;j<9;j++) {
      const x=-.791+.193*j
      g.box(j===5?amber:gun,[x,.44,s*.449],[.044,.123,.038],.005,sign)
    }
  }
  for(const d of pair){
    const b=d===1?nose:back
    rust(a,[-.725,.544,d*.41],b,.182,.071,499+d)
    rust(a,[.78,.521,d*.41],b,.14,.048,311+d)
  }
  const p:V=[-.62,.823,.015]
  g.turn(gun,p,[[-.35,.134],[-.249,.238],[.085,.298],[.249,.268],[.296,.2],[.296,0]],fine?30:9,nose)
  g.band(water,p,.244,.355,.234,0,.019,fine?28:8,nose)
  g.band(cast,p,.32,.373,.17,.059,.011,fine?22:8,nose)
  g.pipe(hard,[-.455,.809,.055],[.332,.809,.055],.091,fine?16:7)
  induction(a,[-.242,.817,.055],side(1),.212,1.104,water)
  g.box(gun,[.686,.665,.039],[.314,.206,.543],.018)
  g.box(tar,[.744,.93,-.173],[.296,.232,.219],.022)
  if(!fine)return
  for(let j=0;j<10;j++) {
    const q=clock(nose,tau*j/10)
    screw(a,at(p,q,.197,0,.355),q,.026)
  }
  gauge(a,at(p,nose,0,0,.408),nose,.111)
  tube(steel,[[-.672,.917,-.192],[-.645,1.162,-.127],[-.441,1.244,-.131],
    [.624,1.239,-.182],[.724,.941,-.2]],.023,.072)
  tube(wire,[[.762,.912,-.171],[1.021,.967,-.254],[1.061,.518,-.311],
    [.941,.304,-.322]],.028,.108)
  docket(a,[.248,.534,.422],nose,.611,.127,'CANAL 6')
  fretting(a,[.118,.578,.41],nose,1.012,.019,14,618)
  bleed(a,[.503,.557,.41],nose,.086,.059,31)
  g.box(steel,[.252,.793,.254],[.491,.154,.067],.009)
  docket(a,[.251,.796,.302],nose,.448,.102,'620 RPM',tar)
}

function brineDrive(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair){
    const z=.258*s,b=s>0?nose:back
    rail(a,z,2.376,.892)
    for(const x of [-.311,.311])pinch(a,x,.224,s,.58)
    // The line passes between the two halves of the glycol bath.
    g.box(blue,[0,.384,s*.492],[1.94,.487,.132],.019)
    g.box(m.frame,[0,.545,z],[2.097,.198,.509],.037)
    const c:V=[.008,.409,s*.584]
    die(a,m.inlay,c,b,rect(1.829,.389),.061,.037,fine?4:1)
    for(let i=-3;i<=3;i++){
      const p=at(c,b,i*.236,0,.015)
      g.box(i===2?tin:cast,p,[.071,.191,.31],.012,b)
      if(fine){
        for(let j=-2;j<=2;j++)
          g.box(j===2?blue:gun,at(p,b,.006,.04*j,.033),[.024,.142,.018],.004,b)
        screw(a,at(p,b,0,.127,.0355),b,.018)
      }
    }
    rust(a,at(c,b,.617,.159),b,.294,.019,32+s)
    const x=s*.94
    g.band(steel,[x,.317,0],-.159,.159,.151,.074,.017,fine?24:8)
    g.band(gun,[x,.317,0],-.099,.099,.183,.148,.015,fine?22:7)
    g.pipe(steel,[x,.415,.126],[x,.651,.238],.066,fine?12:6)
    if(!fine)continue
    for(const d of pair) {
      const p:V=[x+d*.163,.317,0]
      g.band(ash,p,-.062,.047,.127,.051,.009,18)
      g.band(amber,p,.015,.028,.131,.119,.003,18)
    }
    tube(m.trim,[[s*.945,.381,.153],[s*1.127,.433,.252],[s*1.085,.708,.376],
      [s*.683,.746,.376],[s*.647,.567,.428]],.025,.078)
  }
  // The vertical jacket is opened from above, with a fluid separator to
  // one side of the motor and the service breaker on the opposite face.
  const p:V=[-.267,.625,.038],n=fine?30:9
  induction(a,p,top,.33,.693,blue)
  g.band(m.panel,p,.164,.591,.342,.307,.019,n,top)
  g.band(cast,p,.259,.309,.349,.327,.005,n,top)
  const drum:V=[.473,.596,-.094]
  g.turn(m.panel,drum,[[-.047,0],[.004,.246],[.074,.274],[.501,.269],
    [.597,.242],[.665,.112],[.676,0]],n,top)
  g.band(m.frame,drum,.149,.238,.288,.23,.009,n,top)
  g.band(ash,drum,.48,.531,.282,.232,.007,n,top)
  g.box(blue,[.478,.826,.228],[.438,.456,.285],.027)
  gauge(a,[.475,.921,.404],nose,.102)
  if(!fine)return
  docket(a,[.477,.721,.383],nose,.351,.104,'TRACE',gun)
  tube(nickel,[[.51,1.227,-.083],[.499,1.429,-.092],
    [-.106,1.426,-.151],[-.136,1.22,-.131]],.039,.104)
  tube(dark,[[.312,.737,.315],[.027,.683,.43],[-.493,.719,.45],[-.577,1.042,.27],
    [-.377,1.16,.144]],.026,.093)
  g.box(m.frame,[-.262,1.076,.368],[.408,.163,.202],.013)
  docket(a,[-.266,1.087,.484],nose,.36,.103,'COLD',blue)
  for(const s of pair) {
    const c:V=[s*.811,.683,-.183]
    g.box(m.trim,c,[.172,.146,.377],.018)
    for(const d of pair)rivet(a,at(c,top,0,.126*d,.073),top,.021)
    g.pipe(hard,c,[s*.611,.946,-.088],.039,12)
  }
}
function gritDrive(a:Yard) {
  const {g,fine,m,tube}=a
  const axle:V=[-.444,.824,.149]
  const n=fine?30:9
  for(const s of pair){
    const z=.299*s
    rail(a,z,2.342,.926)
    for(const x of [-.48,.401]){
      pinch(a,x,.265,s,.717)
      const p:V=[x,.586,z]
      g.band(flake,p,-.128,.003,.242,.051,.011,n,top)
      g.band(gun,p,-.047,.034,.171,.054,.009,n,top)
      if(fine) {
        for(let j=0;j<11;j++){
          const q=clock(top,j*tau/11)
          screw(a,at(p,q,.204,0,.003),top,.025)
        }
        const guard=s===1?nose:back
        const p2:V=[x,.29,.599*s]
        die(a,gun,p2,guard,rect(.478,.202),.067,.013)
        for(let j=0;j<6;j++){
          const k=j*.063-.161
          g.box(j===1?amber:m.frame,at(p2,guard,k,0,.008),[.024,.039,.161],.003,guard)
        }
      }
    }
    g.beam(scale,[-.906,.63,z],[.914,.63,z],.108,.202,.017)
    for(const d of pair){
      g.box(gun,[.89*d,.372,z],[.159,.554,.238],.014)
      g.beam(tin,[.924*d,.136,z],[.592*d,.649,z],.062,.083,.008)
    }
  }
  // Open driven sheave, countershaft and labyrinth cover. A belt tensioner
  // carries the lower return run away from the bearing oil feed.
  g.box(oxide,[-.478,.791,-.018],[.624,.468,.611],.026)
  induction(a,[.48,.728,.199],back,.204,.713,primer)
  g.box(gun,[.502,.734,.214],[.473,.38,.27],.036)
  const other:V=[.503,.764,.149]
  for(const [p,r] of [[axle,.306],[other,.155]] as const) {
    g.pipe(steel,p,at(p,nose,0,0,.501),.063,n)
    g.band(tar,p,.349,.466,r,r*.723,.007,n,nose)
    g.band(ash,p,.364,.499,r*.32,0,.007,n,nose)
    for(let j=0;j<(fine?9:5);j++){
      const q=clock(nose,tau*j/(fine?9:5))
      g.beam(oxide,at(p,q,.027,0,.439),at(p,q,r*.842,.043,.401),.042,.043,fine?.005:0)
      if(fine)rivet(a,at(p,q,r*.869,0,.466),q,r*.044)
    }
    if(fine)g.band(tin,p,.45,.518,.042,0,.004,6,nose)
  }
  g.beam(dark,[-.431,1.114,.551],[.521,.906,.551],.041,.074,.004)
  g.beam(dark,[-.442,.531,.551],[.516,.625,.551],.04,.074,.004)
  const wall=metal.enamel(0x76503c)
  sector(a,wall,axle,nose,[[.282,.327],[.282,.361],[.521,.366],[.527,.347]],1.192,3.727,28)
  g.beam(steel,[-.906,.64,.3],[-.783,.971,.519],.072,.063,.005)
  g.beam(gun,[-.456,1.134,.51],[-.551,.765,.08],.049,.091,fine?.003:0)
  if(!fine)return
  for(const s of pair) {
    const c:V=[s*.965,.361,.276],q=side(s)
    die(a,flake,c,q,rect(.196,.377),.058,.011)
    for(const d of pair)screw(a,at(c,q,0,d*.142),q,.022)
    bleed(a,at(c,q,0,.137),q,.215,.099,s+156)
  }
  ram(a,[-.085,.641,.287],[.239,.884,.237],.049,scale,4)
  tube(wire,[[.559,.754,-.311],[.764,.837,-.362],[.972,.91,-.437],
    [1.068,.378,-.423],[.886,.176,-.321]],.022,.095)
  const c:V=[-.445,.908,-.363]
  die(a,tar,c,back,rect(.512,.183),.071,.012)
  stamp(a,c,back,'PULL 7',.076,chalk)
  rust(a,[-.446,1.025,.134],top,.336,.133,714)
  rust(a,[-.482,.678,.2875],nose,.34,.068,416)
  fretting(a,at(c,back,0,-.063),back,.437,.014,13,381)
}

export const tractor=fleet('rope-tractor',[2.56,1.42,1.513],{
  use:'Drive the transverse ferry line. Seat on a reinforced bed at the keel datum and leave a service bay ahead of the motor.',
  clearance:[.26,.4,1.09,.81],
  sockets:[...towSockets(2.56),{name:'bed',at:[0,0,0],normal:[0,-1,0]}],
},a=>{
  rope(a,2.56)
  if(a.dust)gritDrive(a)
  else if(a.ice)brineDrive(a)
  else waterDrive(a)
})
