import { type V,type Axes,add } from '../../../vessel/geometry.ts'
import { metal } from '../../../port/metalwork.ts'
import { type Stock, signs, front, across, upright, down, socket, gasket, line, clampRing } from '../stock.ts'
import {
  bearing,bezel,bolt,braid,bronzePatina,clip,cubic,iron,number,
  scuff,side,spot,stamp,table,tag,vents,zinc,chevrons,hinge,pinhead,
} from '../precision.ts'
import { bitumen,bleed,bluing,carbon,copperOxide,patch,rust,salt,tangent } from '../aging.ts'
import { barrel,keeper,isolator,manometer } from '../overhead/pressure.ts'
import { motor } from '../yard/fittings.ts'
import { breaker } from './heat.ts'
import { curbs,roof,supports } from './curbs.ts'

/** A 216 mm district pressure main sits on saddles above the roof deck.
 * Both the pump and the expansion vessel use the same joint plane. */
const wetPorts=(x:number)=>[
  ...supports(x,.403),
  ...signs.map(s=>socket(s===1?'pressure-out':'pressure-in',[1.417*s,.524,.361],[s,0,0])),
]
function bed(a:Stock,x:number){
  const {g,m,cut,frost,dust,fine}=a
  curbs(a,x,.403,.246)
  barrel(a,.524,.361,1.417,.108,frost?m.inlay:dust?copperOxide:zinc)
  for(const s of signs) {
    const p:V=[x*s,.524,.361]
    g.box(iron,[x*s,.347,.364],[.212,.147,.253],cut)
    keeper(a,p,.108,.124,m.frame)
    if(fine) {
      g.box(bluing,[x*s,.348,.491],[.157,.107,.047],.008)
      bolt(a,[x*s,.348,.5145],front,.024)
    }
  }
  g.box(iron,[0,.314,-.137],[2*x+.144,.121,.831],cut)
}

/** Parallel booster works. Inlet and outlet headers on separate sides of
 * a check-valve bypass split the incoming and boosted flows. */
function booster(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?20:14
  const pump=fine?28:20, drive=fine?24:16
  bed(a,1.11)
  for(const s of signs){
    isolator(a,[.826*s,.534,.361],table,dust?.129:.146,dust?rust:frost?m.panel:s<0?m.trim:vermilion)
    g.band(iron,[.828*s,.524,.361],-.053,.046,.133,.086,fine?.009:0,n,across)
  }
  g.band(m.inlay,[0,.524,.361],-.222,.174,.167,.094,fine?.011:0,n,across)
  g.band(m.frame,[0,.524,.361],-.124,.091,.176,.119,fine?.017:0,n,across)
  g.pipe(iron,[0,.522,.424],[0,.643,.563],.081,n)
  manometer(a,[0,.669,.631],front,.117)
  for(const s of signs) {
    const x=.56*s
    if(frost||dust)line(a,dust?rust:m.panel,[[x,.524,.361],[x,.529,-.171],[x,.791,-.181]],.092,.163)
    g.band(iron,[x,.524,.361],-.081,.073,.136,.104,fine?.009:0,n,across)
    if(fine&&(s<0||frost||dust))g.band(m.trim,[x,.526,.132],-.041,.033,.129,.079,.009,n,front)
  }
  if(frost){
    g.loft(m.panel,[[.366,.349,.938,.106],[.532,.397,1.021,.107],[1.102,.428,.982,.117],[1.36,.351,.703,.088]],[0,0,-.177],upright)
    // A heated return plenum sits behind the main. The insulated
    // jacket can lift off without disturbing the cylinder end closures.
    g.box(m.inlay,[0,1.359,-.171],[1.201,.113,.737],cut)
    g.box(m.frame,[0,1.329,-.351],[1.439,.287,.398],cut)
    for(const s of signs){
      const x=.481*s
      g.beam(m.inlay,[x,.549,-.113],[x,1.423,-.177],.477,.311,cut)
      line(a,zinc,[[x,1.173,.121],[x,1.489,.019],[x,1.506,-.442],[x,1.269,-.56]],.046,.096)
    }
    g.box(m.panel,[0,1.194,.167],[.447,.459,.193],cut)
    const cover:V=[0,1.243,.287]
    stamp(a,m.inlay,cover,front,clip(.378,.291,.052),.082,.013)
    for(const s of signs){
      const p:V=[.412*s,.904,.246]
      bezel(a,p,front,.689,.41,.047,.093,.042,m.frame,m.inlay)
      if(fine){
        vents(a,[.412*s,.9,.244],front,.492,.244,6,zinc)
        for(const j of signs)bolt(a,[.412*s+.279*j,1.062,.246],front,.021)
      }
      const q:V=[1.057*s,.816,-.166],b=side(s)
      stamp(a,iron,q,b,clip(.621,.526,.104),.102,.012)
      g.band(m.inlay,q,-.021,.084,.214,0,fine?.016:0,n,b)
      if(fine) {
        bearing(a,add(q,[.081*s,0,0]),b,.149,m.trim)
        line(a,gasket,[[1.07*s,.591,-.269],[.87*s,.449,-.574],[.27*s,.463,-.527]],.029,.108)
      }
    }
    if(fine){
      for(let k=0;k<7;k++)g.box(k===2?m.trim:m.inlay,[0,1.467,-.486+k*.049],[.788,.079,.037],.009)
      bezel(a,add(cover,[0,.029,.014]),front,.25,.104,.023,.029,.012,iron,m.glass)
      number(a,'21',add(cover,[0,.029,.00848]),front,.051)
      for(const s of signs){
        bolt(a,add(cover,[s*.133,-.093,0]),front,.018)
        const x=s*.829
        g.box(m.inlay,[x,.901,.216],[.107,.481,.114],.013)
        g.box(m.trim,[x,.92,.272],[.069,.153,.067],.009)
        bolt(a,[x,.918,.3055],front,.02)
        line(a,m.trim,[[.884*s,.836,.167],[.878*s,1.094,.184],[.624*s,1.368,.093],[.571*s,1.412,-.039]],.023,.086)
      }
      bleed(a,[.163,1.169,.2635],front,.051,.121,m.panel,salt)
      tag(a,[0,1.024,.269],front,.212,'warning')
    }
  }else if(dust) {
    // Crank throws actuate opposite diaphragms on one pressure body.
    const q:V=[0,.913,-.168]
    g.band(iron,q,-.816,.831,.153,0,fine?.009:0,n,across)
    g.box(m.inlay,[0,.598,-.133],[1.396,.473,.473],cut)
    for(const s of signs) {
      const x=.546*s,p:V=[x,.909,-.139]
      g.band(m.tread,p,-.186,.171,.333,0,fine?.016:0,pump,across)
      for(const j of signs)clampRing(a,m.trim,p,.083,.131,.367,.288,.009,pump,side(j))
      g.band(bluing,p,.157,.211,.219,0,fine?.013:0,pump,side(s))
      const v:V=[x+.211*s,1.046,-.167]
      g.pipe(zinc,p,v,.09,n)
      g.beam(m.trim,v,[x+.182*s,1.311,.081],.083,.091,cut)
      g.box(iron,[x,1.306,-.043],[.211,.136,.378],cut)
      g.beam(rust,[x,1.313,.061],[x+.193*s,1.313,.081],.106,.092,cut*.61)
      if(fine) {
        bearing(a,add(v,[.05*s,0,0]),side(s),.078,iron)
        for(let j=0;j<10;j++){
          const t=j*.2*Math.PI
          bolt(a,spot(p,side(s),.313*Math.cos(t),.313*Math.sin(t),.171),side(s),.021)
        }
      }
    }
    motor(a,[-.872,.926,-.164],side(-1),.234,.396,m.inlay,drive)
    g.band(iron,q,-.923,-.751,.256,0,fine?.016:0,drive,across)
    // A split flywheel with mud guard on the exposed return side.
    g.band(m.trim,q,.889,1.084,.428,.348,fine?.021:0,pump,across)
    g.band(m.inlay,q,.786,1.129,.135,0,fine?.014:0,pump,across)
    const slices=fine?20:10
    g.turn(m.panel,q,[[.819,.469],[.819,.493],[.857,.51],[1.089,.51],[1.115,.487],[1.115,.469]],slices,across,-1.226,1.31)
    const guard=(i:number,x:number):V=>{
      const t=-1.226+2.536*i/slices
      return add(q,[x,.469*Math.cos(t),.469*Math.sin(t)])
    }
    for(let i=0;i<slices;i++)g.face([guard(i,.819),guard(i+1,.819),guard(i+1,1.115),guard(i,1.115)],bitumen,
      [0,-Math.cos(-1.226+2.536*(i+.5)/slices),-Math.sin(-1.226+2.536*(i+.5)/slices)])
    for(const j of signs){
      g.beam(iron,[.611,1.286,.148*j-.115],[.841,1.173,.412*j-.168],.057,.061,cut*.31)
    }
    for(let j=0;j<7;j++){
      const t=j*Math.PI*2/7
      g.beam(bluing,spot(q,side(1),.099*Math.cos(t),.099*Math.sin(t),1.016),spot(q,side(1),.374*Math.cos(t),.374*Math.sin(t),1.016),.077,.056,cut*.43)
    }
    // Reed blocks discharge into a single air bottle. Short copper
    // capillaries return the pilot pressure to both diaphragm heads.
    const bottle:V=[0,.828,.126]
    g.turn(m.panel,bottle,[[-.166,.1],[-.087,.177],[.016,.188],[.452,.171],[.527,.101],[.543,0]],drive,upright)
    for(const h of [-.04,.393])g.band(bluing,bottle,h,h+.073,.191,.147,fine?.009:0,drive,upright)
    g.pipe(iron,[0,.81,.133],[0,.548,.291],.068,n)
    line(a,zinc,[[-.531,1.161,-.096],[-.531,1.179,.222],[.536,1.177,.223],[.536,1.153,.013]],.063,.086)
    if(fine){
      bearing(a,[1.125,.913,-.168],side(1),.114,zinc)
      for(const s of signs){
        g.band(iron,[.536*s,1.181,.028],.008,.083,.084,.046,.008,12,front)
        g.band(bronzePatina,[.309*s,1.178,.223],-.056,.038,.081,.054,.006,12,across)
      }
      g.band(m.trim,bottle,.511,.573,.054,0,.008,6,upright)
      const p:V=[0,1.018,.324]
      stamp(a,m.frame,p,front,clip(.188,.153,.024),.076,.008)
      tag(a,add(p,[0,0,.004]),front,.139,'pressure')
      braid(a,cubic([-.513,.812,.109],[-.817,.622,.38],[-1.043,.773,.218],[-1.056,.876,.027]),.018,gasket)
    }
    line(a,copperOxide,[[-.538,1.311,.092],[-.336,1.463,.164],[.395,1.459,.176],[.533,1.311,.094]],.051,.073)
  }else{
    for(const s of signs){
      const x=.54*s,p:V=[x,.812,-.149]
      g.pipe(m.panel,[x,.881,.033],[x,.887,.309],.069,n)
      g.band(iron,[x,.887,.204],-.022,.059,.118,.059,fine?.007:0,n,front)
      g.band(iron,p,-.439,-.116,.217,0,fine?.013:0,pump,upright)
      g.turn(m.inlay,p,[[-.227,.178],[-.188,.322],[-.061,.343],[.112,.301],[.164,.198],[.197,.164]],pump,upright)
      motor(a,[x,.973,-.149],upright,.253,.611,m.panel,drive)
      for(const k of signs)clampRing(a,zinc,p,.069*k-.011,.069*k+.024,.351,.261,.008,pump,upright)
      if(fine){
        line(a,bronzePatina,[[x+.081*s,1.17,.067],[x+.182*s,1.039,.168],[x+.198*s,.874,.224],[x,.884,.228]],.021,.086)
        for(const j of signs)bolt(a,[x+.082*j,.898,.263],front,.018)
        const q:V=[x-.104*s,1.283,.122]
        stamp(a,m.inlay,q,front,clip(.183,.164,.016),.097,.008)
        number(a,s<0?'A1':'A2',q,front,.063)
      }
    }
    line(a,m.trim,[[-.56,.524,.361],[-.56,.523,-.149],[.546,.524,-.149]],.089,.122)
    line(a,m.panel,[[-.565,.884,.311],[.56,.886,.311],[.56,.524,.35]],.073,.091)
    for(const s of signs){
      const x=.312*s
      g.band(m.frame,[x,.885,.311],-.062,.036,.109,.066,fine?.009:0,n,across)
      if(fine){
        g.band(zinc,[x,.885,.311],-.053,-.023,.117,.084,.005,12,across)
        bolt(a,[x,.885,.418],front,.019)
      }
    }
    g.box(iron,[0,.827,-.271],[.188,.968,.131],cut)
    g.box(m.inlay,[0,1.247,-.199],[.401,.488,.277],cut)
    breaker(a,[0,1.224,.01],front,.391,.419)
    if(fine)for(const s of signs)braid(a,cubic([0,1.293,-.263],[.163*s,1.62,-.441],[.39*s,.933,-.537],[.544*s,1.153,-.337]),.031,bitumen)
  }
}

/** Register the membrane seam, saddle clamps, stamp lands and cold
 * tracing bands to the same meridians as the rolled pressure body. */
function vessel(a:Stock,p:V,b:Axes,r:number,l:number,n:number) {
  const {g,m,fine,frost,dust}=a
  g.turn(dust?bluing:frost?m.panel:m.inlay,p,[
    [-l-.374*r,0],[-l-.318*r,.458*r],[-l-.194*r,.793*r],[-l-.068*r,.954*r],[-l,r],[l,r],[l+.109*r,.946*r],[l+.282*r,.684*r],[l+.359*r,.377*r],[l+.386*r,0],
  ],n,b)
  clampRing(a,iron,p,-.061,.057,r+.046,.94*r,.009,n,b)
  for(const s of signs){
    clampRing(a,m.trim,p,-.033+s*.081,.035+s*.081,r+.061,.96*r,.008,n,b)
    if(fine) {
      clampRing(a,zinc,p,l*s-.017,l*s+.009,r+.016,.939*r,.003,n,b)
      const f=tangent(p,b,r,n,s===1?0:1,l*.52*s)
      bleed(a,f.c,f.axes,f.w*.63,.147,m.inlay,dust?rust:frost?salt:carbon)
    }
  }
  const studs=dust?8:14
  if(fine)for(let j=0;j<studs;j++) {
    const t=j*2*Math.PI/studs+.084
    const at=(z:number)=>spot(p,b,(r+.034)*Math.cos(t),(r+.034)*Math.sin(t),z)
    g.pipe(scuff,at(-.126),at(.13),.014,8)
    bolt(a,at(.128),b,.018,iron)
  }
}

function expansion(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?16:8
  const shell=dust?(fine?24:16):(fine?36:24),portSteps=fine?20:14
  bed(a,.982)
  const p:V=[0,.52,.359]
  // The long insulated body overhangs the main. Move its wheel beyond
  // the rounded end so the handle is accessible all the way around.
  isolator(a,[frost?1.166:.534,.536,.361],table,.146,frost?m.panel:m.inlay)
  keeper(a,p,.109,.112,iron)
  g.pipe(iron,p,[0,.524,-.161],.078,n)
  g.band(m.trim,[0,.524,.172],-.044,.028,.109,.063,fine?.011:0,portSteps,front)
  if(frost) {
    const c:V=[0,1.033,-.163]
    vessel(a,c,across,.518,.837,shell)
    for(const s of signs){
      const x=.604*s
      g.box(iron,[x,.509,-.154],[.231,.314,.549],cut)
      clampRing(a,m.inlay,[x,1.033,-.163],-.066,.048,.554,.498,.009,shell,across)
      g.box(m.inlay,[x,.817,.266],[.138,.327,.226],cut)
      if(fine){
        g.box(zinc,[x,1.157,.364],[.149,.494,.134],.027)
        for(const j of signs)bolt(a,[x,1.157+.18*j,.431],front,.028)
      }
    }
    g.band(iron,c,.971,1.183,.163,0,fine?.019:0,portSteps,across)
    g.band(m.inlay,c,.962,1.037,.341,.151,fine?.013:0,fine?28:20,across)
    manometer(a,[1.234,1.033,-.163],side(1),.147)
    // Charging boot and trace return. The top guard is high enough
    // to remove either clamp without crossing the gauge face.
    g.band(m.inlay,c,.875,.97,.397,.261,fine?.009:0,fine?28:20,side(-1))
    g.band(m.trim,c,.982,1.121,.18,0,fine?.012:0,portSteps,side(-1))
    g.box(m.frame,[-1.141,1.028,-.163],[.19,.257,.248],cut)
    line(a,m.trim,[[-.841,1.391,-.189],[-.817,1.686,-.221],[.649,1.684,-.221],[.617,1.483,-.183]],.036,.113)
    for(const s of signs){
      const x=.612*s
      g.box(m.inlay,[x,1.505,-.184],[.134,.187,.252],cut)
      g.beam(m.frame,[x,.756,-.574],[x,.414,-.422],.088,.097,cut*.31)
      clampRing(a,iron,[x,1.034,-.161],-.106,-.081,.529,.488,.006,shell,across)
      if(fine){
        g.box(m.trim,[x,1.555,-.172],[.164,.077,.261],.01)
        for(const j of signs)bolt(a,[x,1.5935,-.167+.081*j],table,.021)
      }
    }
    if(fine) {
      const p:V=[-.286,1.076,.4]
      stamp(a,m.inlay,p,front,clip(.271,.316,.032),.117,.013)
      tag(a,add(p,[0,.042,.004]),front,.233,'pressure')
      number(a,'12',add(p,[0,-.074,0]),front,.059)
      const panel:V=[.305,1.094,.391]
      stamp(a,m.frame,panel,front,clip(.263,.349,.047),.114,.013)
      vents(a,add(panel,[0,-.053,.014]),front,.166,.144,4,zinc)
      tag(a,add(panel,[0,.093,.004]),front,.174,'warning')
      line(a,bitumen,[[.277,1.225,.338],[.331,1.493,.221],[.417,1.603,-.144],[.574,1.562,-.201]],.022,.067)
      line(a,gasket,[[-1.112,1.094,-.101],[-1.21,.867,.053],[-1.145,.487,.121],[-.831,.435,-.038]],.034,.103)
      const q:V=[-1.246,1.036,-.161]
      stamp(a,m.panel,q,side(-1),clip(.216,.221,.041),.051,.008)
      for(const j of signs)bolt(a,spot(q,side(-1),.063*j,0),side(-1),.022)
      const window=add(c,[1.037,0,0])
      for(let j=0;j<9;j++){
        const t=j*Math.PI*2/9
        const seat=spot(window,side(1),.272*Math.sin(t),.272*Math.cos(t))
        bolt(a,seat,side(1),.026)
      }
    }
  }else if(dust){
    g.band(iron,[0,.617,-.162],-.977,.989,.114,0,fine?.014:0,portSteps,across)
    for(const j of [-1,0,1]){
      const x=.642*j,l=j? .478 : .663,h=l+.747
      vessel(a,[x,h,-.172],upright,.244,l,shell)
      g.band(m.trim,[x,.417,-.172],-.057,.438,.146,0,fine?.009:0,portSteps,upright)
      g.band(iron,[x,h+l,-.172],.051,.183,.077,0,.012,n,upright)
      g.pipe(m.trim,[x,h+l+.137,-.193],[x,h+l+.149,.012],.029,n)
      // The top isolators lead to an external charging rail, behind the
      // removable bottles. Their short flex tails take up pump vibration.
      const port:V=[x,h+l+.137,-.211]
      g.pipe(iron,port,[x,h+l+.136,-.382],.034,n)
      line(a,j===0?bronzePatina:copperOxide,[[x,h+l+.137,-.317],[x,h+l+.134,-.568],[x,1.484,-.583],[x,1.477,-.404]],.028,.079)
      g.band(m.tread,[x,h+l+.057,-.172],-.022,.026,.127,.066,fine?.007:0,portSteps,upright)
      if(fine){
        g.band(m.trim,[x,h+l+.149,0],-.041,.009,.047,.023,.004,n,front)
        manometer(a,[x,h+l+.148,.072],front,.082)
        clampRing(a,gasket,[x,h,-.172],-.23,-.147,.26,.19,.008,shell,upright)
        const f=tangent([x,h,-.172],upright,.244,shell,1,.149)
        bleed(a,f.c,f.axes,f.w*.67,.169,bluing,rust)
        g.band(iron,[x,h+l+.131,-.424],-.053,.034,.057,.027,.008,8,front)
        g.beam(m.accent,[x,h+l+.167,-.444],[x+.136,h+l+.172,-.437],.028,.034,.006)
        const q:V=[x,h-.274,.094]
        stamp(a,j===0?m.inlay:m.tread,q,front,clip(.204,.157,.027),.069,.011)
        number(a,'B'+(j+2),q,front,.073)
        for(const s of signs)pinhead(a,add(q,[.079*s,0,0]),front,.013)
        g.band(m.trim,[x,.572,-.173],-.049,.041,.161,.131,.008,portSteps,upright)
      }
    }
    for(const s of signs){
      g.pipe(iron,[.916*s,.39,-.422],[.916*s,1.531,-.35],.053,n)
      g.beam(m.tread,[.913*s,1.467,-.337],[.68*s,1.438,-.109],.091,.078,cut*.47)
    }
    g.box(m.frame,[0,1.474,-.373],[1.89,.131,.104],cut)
    g.pipe(copperOxide,[-.964,1.474,-.567],[.913,1.474,-.567],.048,n)
    for(const s of signs){
      g.box(m.tread,[.894*s,1.479,-.474],[.124,.211,.313],cut)
      g.beam(bluing,[.914*s,.389,.084],[.892*s,1.462,-.329],.061,.059,cut*.44)
      if(fine)bolt(a,[.956*s,1.491,-.508],side(s),.029)
    }
    if(fine){
      g.band(iron,[-.954,1.474,-.567],-.099,.044,.087,0,.009,12,across)
      line(a,bitumen,[[-1.017,1.477,-.568],[-1.068,.882,-.624],[-.981,.473,-.448],[-.787,.512,-.263]],.036,.126)
    }
  }else{
    const c:V=[0,1.522,-.116]
    vessel(a,c,upright,.58,.627,shell)
    for(const s of signs){
      const x=.439*s
      g.box(m.inlay,[x,.658,-.139],[.21,.634,.312],cut)
      for(const j of signs)g.beam(iron,[x,.826,-.119],[.741*s,.389,.224*j-.103],.116,.104,cut)
      if(fine) {
        bolt(a,[x,.571,.017],front,.024)
        g.box(iron,[x,.416,-.105],[.382,.081,.454],.009)
      }
    }
    g.band(iron,c,-1.037,-.741,.166,0,fine?.011:0,portSteps,upright)
    g.band(m.trim,c,.781,.996,.109,0,fine?.011:0,portSteps,upright)
    manometer(a,[0,2.481,.029],front,.121)
    // The gauge must remain readable above the service side. A rolled
    // guard bridges the charge valve on the opposite side of the head.
    line(a,iron,[[-.461,1.612,-.438],[-.451,2.462,-.373],[-.324,2.55,-.312],[.337,2.55,-.319],[.449,2.453,-.376],[.461,1.606,-.44]],.041,.138)
    const port:V=[-.329,1.038,.421]
    g.box(iron,[-.327,1.043,.332],[.271,.291,.212],cut)
    g.band(bluing,port,-.076,.073,.146,0,fine?.012:0,portSteps,front)
    g.band(m.trim,port,.059,.094,.118,.061,fine?.008:0,portSteps,front)
    g.band(iron,port,.047,.118,.061,0,.009,6,front)
    const f=tangent(c,upright,.58,shell,0,.348)
    stamp(a,zinc,spot(f.c,f.axes,0,0,.015),f.axes,clip(.101,.366,.023),.044,.006)
    if(fine) {
      for(let k=0;k<10;k++)g.pipe(iron,spot(f.c,f.axes,-.043,.137-k*.031,.015),spot(f.c,f.axes,k%3===0?.037:.013,.137-k*.031,.015),.005,6)
      line(a,bronzePatina,[[.316,2.189,.173],[.699,2.279,.269],[.814,1.298,.276],[.823,.807,.319],[.811,.524,.356]],.031,.121)
      for(const y of [.929,1.583]){
        const x=y<1?.818:.778
        g.beam(zinc,[.371,y,.127],[x,y,.281],.052,.058,.008)
        g.box(iron,[x,y,.287],[.121,.143,.092],.011)
        bolt(a,[x,y,.333],front,.024)
      }
      for(const j of signs){
        g.pipe(m.trim,[.382*j,2.016,-.392],[.451*j,2.017,-.409],.077,n)
        g.band(zinc,[.449*j,2.124,-.403],-.026,.031,.061,.017,.006,12,upright)
        bolt(a,add(port,[.082*j,0,.094]),front,.019)
      }
      g.pipe(iron,[.081,2.424,-.11],[.231,2.424,-.099],.039,n)
      g.band(bronzePatina,[.201,2.423,-.101],-.018,.063,.062,0,.007,12,across)
      const tagFace:V=[-.27,1.858,.439]
      stamp(a,m.tread,tagFace,front,clip(.263,.159,.023),.134,.009)
      tag(a,add(tagFace,[0,0,.004]),front,.211,'pressure')
      const stampLand=tangent(c,upright,.58,shell,0,-.266)
      patch(a,stampLand.c,stampLand.axes,.099,.198)
    }
  }
}

const vermilion=metal.enamel(0x9e4632)
const brick=metal.enamel(0x74362c)

/** Removable cap on a Storz coupling. The two opposing dogs turn with
 * the plug. A separate swaged tether is retained on the fixed shoulder. */
function cap(a:Stock,q:V,r:number,s:number){
  const {g,m,frost,dust,fine,cut}=a,n=fine?18:8
  const p=(x:number,y:number,z:number)=>spot(q,front,x*r,y*r,z*r)
  g.turn(iron,q,[[-1.82*r,.58*r],[-1.47*r,.73*r],[-1.23*r,.829*r],
    [-.29*r,.832*r],[-.14*r,.731*r],[-.14*r,0]],n,front)
  g.band(dust?bronzePatina:zinc,q,-.76*r,-.391*r,.995*r,.711*r,.052*r,n,front)
  g.band(gasket,q,-.362*r,-.167*r,.857*r,.76*r,.009*r,n,front)
  g.turn(frost?m.panel:dust?m.tread:brick,q,[[-.256*r,.672*r],[-.187*r,.786*r],
    [.069*r,.766*r],[.159*r,.653*r],[.187*r,.338*r],[.187*r,0]],n,front)
  for(const j of signs)g.box(frost?m.accent:scuff,p(.824*j,0,-.173),[.358*r,.473*r,.596*r],cut*.39)
  g.band(dust?bronzePatina:m.trim,q,.107*r,.347*r,.369*r,0,.022*r,6,front)
  if(!fine)return
  g.band(bluing,q,.316*r,.379*r,.249*r,0,.013*r,6,front)
  for(let i=0;i<6;i++){
    const t=Math.PI/3*i+.51
    g.pipe(dust?rust:zinc,p(.621*Math.cos(t),.621*Math.sin(t),.14),p(.35*Math.cos(t),.35*Math.sin(t),.199),.043*r,6)
  }
  const start=p(.923*s,0,-.039),end=p(.87*s,-.397,-.633)
  braid(a,cubic(start,p(1.313*s,frost?-1.53:-1.891,.531),p(.636*s,frost?-1.779:-3.112,-.828),end),.067*r,bluing)
  pinhead(a,p(.858*s,0,.125),front,.18*r,bronzePatina)
}

function fire(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?20:9,p:V=[0,0,-.133]
  g.band(m.frame,p,0,.107,.343,0,.011,n,upright)
  g.band(iron,p,.063,.173,.253,.107,.013,n,upright)
  g.band(dust?rust:frost?m.inlay:brick,p,.061,.984,.163,0,.009,n,upright)
  g.band(zinc,p,.831,1.007,.196,0,.013,n,upright)
  if(fine)for(let i=0;i<10;i++) {
    const t=i*Math.PI*.2
    bolt(a,[.296*Math.cos(t),.107,-.133+.296*Math.sin(t)],table,.024)
  }
  if(frost){
    // A common insulated valve chest houses the dry drain and trace heat.
    // Double discharge lives under a projecting hood, above the drain lip.
    g.loft(m.inlay,[[.102,.201,.183,.057],[.287,.224,.226,.041],[.493,.342,.511,.099],
      [1.105,.363,.546,.081],[1.273,.272,.436,.059]],[0,0,-.095],upright)
    g.loft(m.panel,[[1.089,.437,.605,.089],[1.182,.452,.616,.077],[1.345,.316,.458,.071],
      [1.388,.142,.41,.058]],[0,0,-.069],upright)
    g.box(iron,[0,1.118,.353],[1.149,.073,.086],cut*.41)
    g.box(m.panel,[0,.482,.259],[.973,.172,.236],cut)
    for(const s of signs){
      const q:V=[.57*s,.808,-.096],b=side(s)
      stamp(a,m.panel,q,b,clip(.528,.545,.063),.091,.013)
      g.band(m.inlay,[.233*s,.824,.227],-.119,.124,.221,0,.014,n,front)
      cap(a,[.233*s,.824,.443],.169,s)
      if(!fine)continue
      vents(a,spot(q,b,.019,-.076,.013),b,.277,.147,4,m.frame)
      tag(a,spot(q,b,.015,.073,.004),b,.246,'warning')
      for(const j of signs)hinge(a,spot(q,b,-.232,.136*j),b,.119)
      bleed(a,spot(q,b,-.181,.143),b,.081,.373,m.panel,salt)
      line(a,gasket,[[.235*s,.471,.153],[.331*s,.337,.127],[.21*s,.192,-.169],[.109*s,.187,-.121]],.022,.066)
    }
    if(fine){
      chevrons(a,[.217,.474,.381],front,.401,.079,7,vermilion)
      tag(a,[-.186,.477,.381],front,.278,'pressure')
      for(const s of signs){
        const q:V=[.319*s,1.189,.393]
        stamp(a,brick,q,front,clip(.173,.162,.022),.131,.009)
        bolt(a,q,front,.029)
        g.box(m.trim,[.348*s,1.346,-.061],[.071,.112,.437],.009)
      }
      bezel(a,[0,1.211,.383],front,.341,.173,.039,.116,.018,m.inlay,m.glass)
      number(a,'12',[0,1.211,.37472],front,.071)
    }
  }else if(dust){
    // A single high-volume pumper inlet between impact rails. The bleeds
    // are above the cap so grit cannot accumulate in the valve seats.
    g.band(bitumen,p,.247,.467,.189,.127,.016,n,upright)
    g.band(m.panel,p,.462,1.118,.205,0,.018,n,upright)
    g.band(iron,p,1.041,1.191,.223,.146,.017,n,upright)
    isolator(a,[0,1.169,-.133],table,.179,vermilion)
    g.band(rust,[0,.655,-.114],-.154,.438,.189,0,.016,n,front)
    cap(a,[0,.655,.413],.231,1)
    line(a,bluing,[[-.613,.174,.143],[-.617,1.137,.144],[-.452,1.286,-.343],[.467,1.286,-.343],[.613,1.127,.137],[.613,.162,.139]],.058,.166)
    for(const s of signs){
      g.box(iron,[.612*s,.128,.138],[.169,.256,.175],cut)
      g.beam(m.frame,[.612*s,.204,.137],[.206*s,.086,-.038],.113,.116,cut)
      g.band(bluing,[0,.97,-.118],.054,.423,.095,0,.012,n,side(s))
      g.band(bronzePatina,[0,.97,-.118],.319,.451,.123,.062,.012,n,side(s))
      g.band(iron,[0,.97,-.118],.401,.501,.066,0,.009,6,side(s))
      g.beam(iron,[.613*s,.212,.128],[.493*s,1.232,-.304],.063,.069,cut*.32)
      if(fine){
        for(const y of [.365,1.059])g.band(m.trim,[.613*s,y,.142],-.043,.039,.074,.053,.007,12,upright)
        g.box(m.tread,[.489*s,.245,.193],[.351,.119,.086],.009)
        chevrons(a,[.491*s,.245,.24],front,.274,.071,4)
        bolt(a,[.612*s,.256,.091],table,.026)
      }
    }
    if(fine){
      const q:V=[-.316,.98,.066]
      g.pipe(bronzePatina,[-.316,.97,-.09],q,.043,n)
      manometer(a,q,front,.118)
      line(a,copperOxide,[[.147,.343,-.113],[.282,.447,-.16],[.329,.899,-.129],[.287,.977,-.117]],.022,.069)
    }
  }else{
    g.turn(vermilion,p,[[.912,.193],[1.177,.211],[1.253,.157],[1.287,.091],[1.296,0]],n,upright)
    g.band(iron,p,1.183,1.232,.241,.132,.011,n,upright)
    g.band(zinc,p,1.244,1.359,.083,0,.009,6,upright)
    manometer(a,[0,1.106,.111],front,.122)
    for(const s of signs){
      const x=.316*s,b=side(s)
      line(a,brick,[[.061*s,.913,-.131],[x,.913,-.131],[x,.913,.297]],.096,.128)
      cap(a,[x,.913,.411],.168,s)
      g.band(iron,[x,.913,-.088],-.083,.123,.143,0,.016,n,b)
      isolator(a,[.412*s,.913,-.089],b,.131,m.trim)
    }
    g.band(m.frame,p,.401,.582,.198,.139,.011,n,upright)
    if(fine){
      for(let j=0;j<8;j++){
        const t=j*.25*Math.PI
        bolt(a,[.21*Math.cos(t),1.232,-.133+.21*Math.sin(t)],table,.021)
      }
      line(a,bronzePatina,[[-.151,.611,-.133],[-.241,.403,-.192],[.141,.342,-.276],[.125,.232,-.149]],.023,.058)
      g.band(zinc,p,.419,.464,.203,.157,.006,n,upright)
      g.band(zinc,p,.663,.698,.176,.132,.004,n,upright)
      const q:V=[0,.518,.079]
      stamp(a,m.tread,q,front,clip(.271,.151,.021),.081,.006)
      tag(a,add(q,[0,0,.004]),front,.211,'pressure')
      for(const d of [-2,0,2,7,10]){
        const f=tangent(p,upright,.163,n,d,.397)
        bleed(a,f.c,f.axes,f.w*.83,d===0?.186:.113,brick,carbon)
      }
    }
  }
}

export const water=[
  roof('pressure-booster',[2.834,1.35,1.64],'Pair with the expansion vessel along the pressure main. Leave the check valve facing the access aisle.',[0,.713,.976,.882],booster,wetPorts(1.11)),
  roof('expansion-vessel',[2.834,1.53,2.63],'Set downstream of a booster and reserve clear access to the charge valves and membrane clamps.',[0,.672,.921,.716],expansion,wetPorts(.982)),
  roof('fire-riser',[1.44,1.1,1.46],'Carry the dry pipe through the roof flashing and provide a clear hose run to the front.',[.642,.471,1.477,.611],fire,[socket('supply',[0,0,-.133],down)]),
]
