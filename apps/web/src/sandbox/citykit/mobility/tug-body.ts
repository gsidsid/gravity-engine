// Common drawbar, charging head and inner chassis of the service fleet.
// The lower spine stays inside the rotating assemblies. Outboard brackets
// pick up the deck above the swept tyre and track envelopes.
import { type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,tail,wire } from './coachwork.ts'
import { at,back,cast,charcoal,clock,dark,die,gun,rect,rivet,screw,shade,side,steel,top } from './machining.ts'
import { amber,chalk,docket,primer,scale,tar,tin } from './fleet.ts'
import { coupler,linkHeight } from './connector.ts'
import { bleed,fretting,rust } from './yardwear.ts'
import { stamp } from './waybill.ts'

export const bed=(a:Yard)=>a.dust?.803:a.ice?.688:.667
const field=metal.grit(0x535350),steelBlue=metal.satin(0x506065)
function feed(a:Yard){
  const {g,fine,dust,ice,m,tube}=a
  const p:V=[0,linkHeight,-1.47]
  const stock=dust?scale:ice?steelBlue:field
  g.box(gun,[0,.612,-1.083],[.721,.368,.293],.043)
  die(a,stock,[0,.633,-1.297],back,[[-.344,-.219],[-.254,-.302],[.232,-.302],
    [.355,-.245],[.366,.199],[.18,.322],[-.198,.308],[-.351,.183]],.193,.042,fine?4:2)
  coupler(a,p,back,false)
  for(const s of pair){
    const x=s*.499
    g.box(gun,[x,.523,dust?-1.265:-1.257],[.371,.322,.134],fine?.027:.009)
    const v:V=[x,.504,-1.349]
    die(a,stock,v,back,rect(.344,.248),.066,.031,fine?4:1)
    g.box(shade,at(v,back,0,.023,.009),[.254,.111,.038],.013)
    g.box(tail,at(v,back,0,.041,.033),[.219,.032,.028],.007)
    if(!fine)continue
    for(let i=-3;i<=3;i++){
      const q=at(v,back,.034*i,-.018,.027)
      g.box(i===3?m.glow:tin,q,[.022,.026,.018],.002)
    }
    for(const k of pair) {
      const c=at(v,back,.143*k,0)
      screw(a,c,back,.023)
      bleed(a,c,back,.091,.027,s+k+914)
    }
    fretting(a,at(v,back,0,-.082),back,.252,.018,8,774+s)
    tube(wire,[[s*.541,.521,-1.292],[s*.393,.472,-1.211],[s*.232,.294,-1.073],[s*.278,.391,-.831]],.023,.061)
    tube(cast,[[s*.251,.486,-1.238],[s*.35,.356,-1.406],
      [s*.582,.329,-1.407],[s*.611,.448,-1.233]],.026,.068)
  }
  if(!fine)return
  docket(a,[.004,.427,-1.31],back,.409,.098,dust?'PV 21':ice?'HBR 4':'CUT 7',tar)
  stamp(a,[.011,.521,-1.297],back,'DC',.042,chalk)
  rust(a,[-.224,.511,-1.297],back,.082,.154,262)
  tube(m.trim,[[.118,.704,-1.244],[.259,.884,-1.239],[.103,.911,-1.079],[.131,.635,-.873]],.027,.092)
  g.box(dark,[.217,.881,-1.238],[.078,.054,.093],.012)
}

function tow(a:Yard){
  const {g,m,dust,fine,ice}=a
  g.box(tar,[0,.479,1.128],[.658,.261,.225],.023)
  g.box(ice?steelBlue:scale,[0,.511,1.241],[1.27,.213,.138],.024)
  for(const s of pair){
    const x=s*.523
    g.box(charcoal,[x,.522,1.303],[.302,.219,.132],.015)
    const o:V=[x,.516,1.388]
    die(a,gun,o,nose,rect(.244,.122),.066,.012,fine?3:1)
    if(fine){
      for(const k of pair)screw(a,at(o,nose,k*.091,0),nose,.024)
      rust(a,at(o,nose,0,-.017),nose,.127,.063,573+s)
    }
    g.box(dust?amber:m.trim,[s*.213,.583,1.301],[.152,.046,.039],.003)
    const p:V=[0,.497+.063*s,1.337]
    g.box(gun,p,[.231,.044,.175],.009)
    g.band(steel,p,-.025,.031,.112,.031,.006,fine?20:8,top)
  }
  const pin:V=[0,.496,1.337]
  g.band(cast,pin,-.123,.146,.043,0,.008,fine?19:7,top)
  g.band(primer,pin,.121,.156,.064,.029,.005,fine?16:6,top)
  if(!fine)return
  g.band(steel,pin,.144,.182,.042,.018,.004,16,top)
  g.pipe(steel,[-.068,.661,1.339],[.121,.663,1.338],.013,14)
  a.tube(wire,[[.112,.66,1.338],[.231,.62,1.396],[.342,.389,1.411],[.417,.429,1.327]],.011,.058)
  for(const s of pair)g.box(amber,[s*.338,.531,1.312],[.011,.031,.118],0,clock(nose,s*.329))
}

export function spine(a:Yard) {
  const {g,m,fine,dust,ice}=a,y=bed(a)
  g.loft(gun,[[-1.199,.339,.081,.037,0,.526],[-.805,.368,.121,.036,0,.483],
    [.747,.368,.127,.052,0,.469],[1.161,.306,.079,.024,0,.527]],[0,0,0],nose)
  g.box(m.frame,[0,y-.144,0],[.734,.224,2.12],.036)
  // Under-deck batteries are withdrawn sideways at the workshop.
  for(const s of pair) {
    const x=(ice?.358:.373)*s
    g.box(ice?steelBlue:dust?scale:field,[x,.486,-.048],[.057,.23,1.506],.012)
    const b=side(s)
    if(fine) {
      for(let j=-2;j<=2;j++) {
        const c:V=[s*(ice?.388:.403),.521,.271*j]
        die(a,tar,c,b,rect(.241,.113),.036,.012,2)
        for(const k of pair)rivet(a,at(c,b,k*.079,0),b,.012)
      }
      a.tube(steel,[[s*.334,.387,-.686],[s*.368,.321,-.633],
        [s*.354,.276,.51],[s*.338,.457,.687]],.022,.067)
    }
  }
  g.box(m.frame,[0,y-.041,-.013],[dust?1.514:1.394,.082,2.398],.022)
  for(const z of [-1.078,-.414,.21,.952])
    g.beam(cast,[-.693,y-.049,z],[.689,y-.049,z],.097,.127,.009)
  feed(a)
  tow(a)
}
