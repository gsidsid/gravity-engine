// Hire point at an exposed walkway. A captive link stays attached to
// each return cable. Short-term loans use inspection tags on the lock.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, forward, upright, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, plate, scuffs } from './fabrication.ts'
import { harness, haze, linen, mill, oxide, patch, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { arch } from './architecture.ts'
import { flaps, push, shoe } from './machinery.ts'
import { cubic, strand } from './tailor.ts'
import { letters } from './signs.ts'
import { reel } from './radio.ts'

function snap(b:Bench,[x,y,z]:V,stamp:string){
  const {g,m,tube,fine,n}=b
  const p=(u:number,v:number):V=>[x+u,y+v,z]
  // Forged offset spine, closed gate, threaded keeper and peened pin.
  tube(aged(nickel,.826),[
    p(.079,-.066),p(.094,.018),p(-.039,.04),p(-.075,-.028),
    p(-.061,-.229),p(.031,-.218),p(.053,-.174),
  ],.016,.035)
  g.pipe(iron,p(.046,-.198),p(.088,-.042),.013,9)
  g.pipe(brass,p(.055,-.163),p(.071,-.091),.021,n)
  for(const [u,v] of [[.077,-.061],[.052,-.177]]){
    g.pipe(pewter,[x+u,y+v,z-.022],[x+u,y+v,z+.022],.015,7)
    bolt(b,[x+u,y+v,z+.022],.016)
  }
  g.box(aged(m.inlay,.69),[x-.077,y-.122,z+.006],[.061,.092,.048],.007)
  if(fine){
    label(b,[x-.077,y-.129,z+.03],.054,.052,stamp,linen,tar)
    for(let i=0;i<4;i++)g.pipe(ash,p(.057+i*.0035,-.154+i*.016),p(.058+i*.0035,-.149+i*.016),.022,n)
  }
}

function bank(b:Bench){
  const {g,m,fine,n}=b
  shoe(b,0,-.089,1.144,.681,.13,aged(ash,.794))
  for(const s of sides){
    const x=s*.467
    g.box(aged(m.frame,.651),[x,1.075,-.111],[.13,2.039,.212],.016)
    g.box(aged(m.inlay,.768),[x,1.267,.001],[.089,1.297,.066],.008)
    web(b,iron,x,.093,.051,[[1.977,-.131],[2.156,-.173],[2.066,.304]])
    g.beam(iron,[x,.119,.187],[x,.715,-.083],.051,.069,.007)
    for(const y of [.344,.964,1.727])bolt(b,[x,y,y<.5?-.005:.034],.027)
  }
  g.box(ash,[0,1.302,-.123],[.91,1.193,.158],.014)
  g.box(aged(m.panel,.747),[0,.718,-.057],[.883,.461,.349],.012)
  g.box(blueing,[0,1.876,-.043],[.971,.143,.46],.021)
  g.box(nickel,[0,1.843,.188],[.771,.049,.041],.007)
  web(b,m.frame,0,1.178,.031,[[2.071,-.374],[2.186,-.19],[2.089,.337],[2.051,.361]])
  g.box(iron,[0,2.041,-.109],[.95,.197,.177],.011)
  plate(b,[0,1.982,.098],.732,.184,.27,mill,.017)
  letters(b,'LINE 4',[0,1.997,.2345],.081,linen)
  for(let i=-1;i<=1;i++){
    const x=i*.267
    g.box(aged(m.inlay,.576),[x,1.615,.024],[.221,.361,.203],.019)
    g.pipe(mill,[x,1.685,.107],[x,1.685,.228],.069,n)
    g.pipe(aged(m.trim,.767),[x,1.686,.216],[x,1.686,.253],.083,n)
    g.box(ash,[x,1.504,.131],[.093,.116,.067],.009)
    if(i!==0){
      const y=i>0?1.28:1.183
      const path=cubic([x,1.511,.146],[x,1.394,.179],[x-.046,y+.071,.184],[x,y+.009,.224],12)
      strand(b,webbing,path,.016,7)
      g.band(brass,[x,y+.034,.228],-.023,.021,.049,.033,.004,n,forward)
      snap(b,[x,y,.213],i>0?'C':'A')
    }else label(b,[x,1.301,-.044],.205,.118,'OUT',linen,tar,true)
    push(b,[x,.734,.1175],.058,i===0?haze:aged(m.accent,.694))
    label(b,[x,.594,.1175],.136,.062,String(2+i),linen,tar)
  }
  if(fine){
    patch(b,[0,1.398,-.202],[0,0,-1],.588,.382,aged(m.panel,.711))
    harness(b,[-.44,.621,-.122],[.423,.692,-.184],.336,tar,2,.012)
    runoff(b,[.239,.903,.1175],Z,.161,.233,aged(m.panel,.412),5,12)
  }
}

function rescue(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.113,.991,.796,.151,blueing)
  g.loft(aged(m.inlay,.791),[[.109,.273,.397,.087,-.151],[.326,.261,.373,.051,-.141],[.589,.167,.168,.058,-.168],[1.227,.137,.191,.036,-.191]],undefined,upright)
  for(const s of sides){
    g.beam(iron,[s*.32,.239,-.122],[s*.371,1.527,-.141],.091,.099,.013)
    g.box(aged(m.panel,.737),[s*.339,.883,-.109],[.137,.437,.219],.026)
    if(fine)patch(b,[s*.4075,.874,-.097],[s,0,0],.157,.281,aged(m.inlay,.584))
  }
  g.box(aged(m.frame,.713),[0,.815,-.046],[.641,.432,.319],.061)
  g.box(m.glass,[0,.819,.121],[.454,.171,.059],.017)
  letters(b,'8 M',[0,.824,.152],.087,m.signal)
  const c:V=[0,1.451,-.179]
  g.band(m.inlay,c,-.241,.226,.432,0,.073,n*2,forward)
  g.band(aged(m.panel,.781),c,.177,.326,.411,.253,.042,n*2,forward)
  g.band(aged(m.trim,.874),c,.215,.357,.269,.227,.011,n*2,forward)
  g.band(blueing,c,.159,.294,.243,0,.019,n,forward)
  g.band(pewter,c,.258,.344,.136,0,.016,n,forward)
  push(b,[0,1.451,.165],.069,aged(m.accent,.861))
  for(const s of sides){
    const x=.418*s
    g.box(m.frame,[x,1.497,-.032],[.148,.513,.466],.047)
    g.box(aged(m.panel,.787),[x,1.397,.189],[.126,.212,.143],.026)
    g.pipe(mill,[x,1.318,.221],[x,1.127,.223],.023,n)
    g.band(nickel,[x,1.109,.219],-.012,.013,.043,.025,.006,n,forward)
    snap(b,[x,1.078,.218],s<0?'L':'R')
    if(fine)bolt(b,[x,1.41,.2605],.023)
  }
  if(fine){
    g.box(iron,[0,1.378,-.427],[.416,.313,.103],.024)
    patch(b,[0,1.382,-.4785],[0,0,-1],.321,.227,pewter)
    label(b,[.003,.694,.1135],.206,.049,'A14',linen,tar,true)
  }
}

function hoist(b:Bench){
  const {g,m,n,fine}=b
  shoe(b,0,-.074,1.313,.754,.121,aged(oxide,.789))
  g.box(aged(m.panel,.589),[-.25,.459,-.142],[.735,.723,.483],.029)
  g.box(blueing,[-.251,.477,.089],[.636,.621,.132],.023)
  reel(b,-.253,.467,.239,.291,webbing)
  arch(b,aged(m.frame,.683),[[.386,.069],[.47,.818],[.402,1.974],[-.449,1.893],[-.527,.655]],-.143,.117,.159)
  g.box(aged(m.inlay,.742),[.347,.743,-.101],[.321,1.277,.273],.016)
  for(const y of [.223,.461,.747])g.box(ash,[.349,y,-.042],[.366,.123,.223],.012)
  g.box(mill,[.347,1.145,.052],[.372,.394,.176],.023)
  flaps(b,[.347,1.183,.14],.109,'09')
  label(b,[.347,1.027,.14],.24,.065,'METRES',linen,tar,true)
  const p:V=[-.217,1.849,.167]
  g.pipe(iron,[-.218,1.847,-.127],p,.051,n)
  g.band(aged(m.trim,.787),p,-.11,.041,.156,0,.017,n*2,forward)
  g.band(iron,p,.029,.071,.105,0,.011,n,forward)
  bolt(b,[-.217,1.849,.238],.039)
  g.pipe(iron,[-.49,.492,.227],[-.371,1.842,.169],.017,9)
  g.pipe(ash,[-.444,.827,.044],[-.444,.827,.257],.051,n)
  g.pipe(pewter,[-.444,.827,.227],[-.444,.827,.269],.063,n)
  bolt(b,[-.444,.827,.269],.039)
  g.pipe(iron,[-.074,1.873,.151],[-.086,1.347,.169],.017,9)
  g.band(brass,[-.086,1.34,.179],-.012,.009,.046,.032,.004,n,forward)
  snap(b,[-.083,1.303,.184],'9')
  g.box(aged(m.panel,.667),[-.203,1.547,-.129],[.723,.076,.251],.008)
  g.pipe(pewter,[.415,1.573,-.13],[.257,1.931,-.147],.034,9)
  if(fine){
    boltSet(b,[.347,1.145,.14],.318,.324,.019)
    scuffs(b,[.237,1.304,.14],X,Z,.198,.015,73,scale,13)
    patch(b,[-.6175,.46,-.137],[-1,0,0],.312,.416,mill)
  }
}

export function safety(b:Bench){
  if(b.theme==='alpine')bank(b)
  else if(b.theme==='ice')rescue(b)
  else hoist(b)
}
