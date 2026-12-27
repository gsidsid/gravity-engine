import {add,Y,Z,tau,type V} from '../../../vessel/geometry'
import {front,vertical,lateral,steel,sides,bezier,strand,socketHead} from '../form.ts'
import {cast,basalt,slag} from '../mineral.ts'
import {scuff,weep} from '../wear.ts'
import {iron,gum,bronze,black,gland,louvre,vernier,sector,type Bench} from '../kiosk/fixtures.ts'
import {lead,nickel,arc,tag,handwheel,coil,bellows} from './hardware.ts'
import {optic,iris,way,benchMeter,gunblue,oxide,cloth} from './optical.ts'

// The slit is a turned window in a housing. The optical axis travels through
// the open cut between two opposed, indexed drive jaws.
function slit(b:Bench,p:V,width:number){
  const {g,n,fine}=b
  for(const s of sides){
    const q=add(p,[s*(width*.5+.037),0,0])
    g.box(lead,q,[.078,.331,.286],.019)
    g.box(black,add(q,[-s*.007,0,.143]),[.059,.263,.021],.005)
    g.box(arc,add(q,[-s*.024,0,.158]),[.006,.227,.011],.001)
    g.band(nickel,q,s<0?-.119:.017,s<0?-.017:.119,.071,0,.004,n,lateral)
    if(fine)for(let i=0;i<6;i++)
      g.box(iron,add(q,[0,-.09+i*.036,.154]),[.016,.004,.004])
  }
  g.box(black,add(p,[0,-.16,0]),[.289,.061,.194],.009)
  g.box(iron,add(p,[0,.16,0]),[.239,.047,.196],.008)
  g.box(cloth,add(p,[0,0,-.111]),[width+.021,.283,.037],.006)
  tag(b,add(p,[0,-.16,.097]),.163,.038,'APERTURE')
}

// Industrial try-out bench. The return mirror is on a short cross slide
// for comparing witness blanks against the collimated beam.
function benchRig(b:Bench){
  const {g,m,n,fine}=b
  g.box(gum,[0,.036,0],[1.267,.072,.792],.023)
  cast(g,basalt,[0,.257,.427],front,1.541,.409,.842,fine,{ties:[4,1],batter:[.131,.077],lot:109})
  for(const s of sides){
    const x=s*.486
    g.loft(m.frame,[[.41,.139,.249,.036],[.658,.078,.167,.026,-.119*s,.034],
      [.883,.094,.156,.029,-.104*s,.043],[.993,.14,.202,.028,-.051*s,.051]],[x,0,0],vertical)
    g.beam(iron,[x,.436,.064],[s*.391,.983,.123],.097,.073,.008)
    b.tube(black,[[x,.387,-.289],[s*.673,.558,-.301],[s*.673,.865,-.323],[x,.936,-.193]],.026,.068)
  }
  g.box(m.panel,[0,1.001,-.044],[1.529,.141,.643],.036)
  g.box(lead,[0,1.081,-.044],[1.506,.036,.622],.007)
  way(b,[0,1.127,-.064],1.402)
  const p:V=[0,1.434,-.067]
  // The left source has a perimeter of axial cooling fingers.
  g.box(lead,[-.483,1.246,-.061],[.324,.213,.246],.022)
  g.turn(iron,p,[[-.711,0],[-.711,.133],[-.637,.173],[-.411,.159],
    [-.384,.129],[-.296,.102],[-.294,0]],2*n,lateral)
  g.band(m.inlay,p,-.613,-.463,.18,0,.012,n*2,lateral)
  g.band(black,p,-.436,-.39,.171,0,.009,n*2,lateral)
  optic(b,add(p,[-.297,0,0]),lateral,.112,.092)
  for(let i=0;i<12;i++){
    const a=tau*i/12,v:V=add(p,[0,.178*Math.cos(a),.178*Math.sin(a)])
    g.band(lead,v,-.646,-.487,.017,0,.002,8,lateral)
  }
  g.box(gunblue,[-.042,1.236,-.071],[.244,.177,.164],.016)
  slit(b,add(p,[-.041,0,0]),.031)
  g.loft(lead,[[1.135,.113,.097,.018],[1.304,.091,.081,.029],
    [1.518,.073,.061,.013]],[.478,0,-.122],vertical)
  g.band(black,p,.263,.618,.139,0,.01,n*2,lateral)
  g.band(nickel,p,.249,.284,.126,0,.008,n*2,lateral)
  g.band(bronze,p,.52,.569,.161,0,.009,n*2,lateral)
  g.band(iron,[.371,1.434,.087],-.13,.083,.124,0,.014,n*2,front)
  iris(b,[.371,1.434,.166],front,.124,.313)
  g.band(steel,p,.604,.696,.047,0,.004,n,lateral)
  handwheel(b,add(p,[.716,0,0]),lateral,.114,.624,black,false)
  benchMeter(b,[-.208,1.01,.286],.422,'AXIS')
  vernier(b,[.344,.987,.286],.053,.819)
  g.band(iron,[-.602,0,-.294],1.024,1.794,.026,0,.003,n,vertical)
  b.tube(lead,[[-.602,1.681,-.294],[-.602,1.877,-.294],[-.168,1.848,-.296],[-.144,1.77,-.295]],.022,.073)
  g.box(black,[-.14,1.768,-.291],[.618,.196,.108],.017)
  benchMeter(b,[-.14,1.768,-.223],.526,'GAIN')
  for(const x of [-.619,.588]){
    g.box(lead,[x,.558,.034],[.118,.205,.103],.009)
    g.box(black,[x,.571,.091],[.097,.159,.031],.004)
    g.box(iron,[x,.579,.112],[.061,.087,.017],.004)
    if(fine)for(const y of [.514,.624])socketHead(g,[x,y,.1065],Z,.006)
  }
  g.band(black,p,-.721,-.705,.107,0,.006,n*2,lateral)
  g.band(lead,p,-.742,-.714,.081,0,.004,n*2,lateral)
  g.band(iron,p,-.761,-.73,.043,0,.003,6,lateral)
  g.box(black,[-.283,.192,.429],[.482,.129,.026],.006)
  tag(b,[-.283,.192,.442],.427,.094,'OPTICS  7')
  g.box(lead,[.339,.217,.425],[.382,.195,.018],.009)
  louvre(b,[.339,.217,.437],.312,.137,5)
  b.tube(gum,[[-.441,1.024,-.363],[-.461,.735,-.407],[.15,.713,-.416],[.111,1.026,-.356]],.016,.089)
  if(fine){
    for(const s of sides){
      weep(g,[s*.366,.358,.427],[.007,-.26,0],Z,.029)
      for(let i=0;i<3;i++)socketHead(g,[s*.655,1.099,-.214+i*.183],Y,.008)
    }
    scuff(g,[-.38,1.099,.192],[-.135,1.099,.155],Y,.017)
    coil(b,[0,1.206,.179],lateral,.016,.124,.267,16,.0034)
    g.band(steel,[0,1.206,.179],-.205,.547,.015,0,.002,n,lateral)
    g.box(lead,[.451,1.142,.174],[.089,.154,.061],.006)
    g.box(lead,[-.169,1.142,.174],[.083,.154,.061],.006)
  }
}

// Vacuum-jacketed vertical chamber. A folded path carries the return through
// a cold trap to the screen above the featureless precision aperture.
function cold(b:Bench){
  const {g,m,n,fine}=b,p:V=[-.079,0,-.074]
  g.band(gum,p,0,.065,.437,0,.013,2*n,vertical)
  g.turn(m.frame,p,[[.046,0],[.046,.411],[.121,.486],[.255,.476],[.314,.389],
    [.387,.292],[.777,.237],[.881,.296],[1.312,.286],[1.463,.183],[1.734,.136],[1.744,0]],3*n,vertical)
  for(const y of [.347,.826,1.283]){
    g.band(lead,p,y-.037,y+.052,.316,.199,.007,n*2,vertical)
    g.band(steel,p,y+.013,y+.033,.323,.303,.003,n*2,vertical)
  }
  coil(b,p,vertical,.296,.464,.747,6,.021,nickel)
  g.box(black,[.197,.611,-.071],[.124,.364,.123],.018)
  for(const t of [.449,.754])
    g.band(lead,[.246,t,-.073],-.083,.023,.048,0,.003,6,lateral)
  tag(b,[-.093,.175,.395],.236,.051,'VACUUM')
  for(const t of [.145,.235])g.band(lead,p,t-.011,t+.01,.49,.432,.003,n*2,vertical)
  g.box(black,[-.071,1.047,.137],[.331,.378,.212],.032)
  slit(b,[-.071,1.057,.304],.022)
  const o:V=[-.083,1.602,.029]
  g.band(iron,o,-.276,.183,.227,0,.017,n*2,front)
  g.band(m.panel,o,-.118,.097,.254,0,.017,n*2,front)
  g.band(lead,o,.141,.204,.237,.168,.009,n*2,front)
  iris(b,add(o,[0,0,.211]),front,.19,.514)
  for(const s of sides){
    const x=p[0]+s*.302
    g.band(lead,[x,0,-.237],.125,1.758,.049,0,.007,n,vertical)
    g.band(nickel,[x,0,-.237],.339,.795,.053,0,.003,n,vertical)
    b.tube(iron,[[x,.928,-.239],[x,1.425,.05],[x,1.758,.05],[x,1.765,-.239]],.036,.094)
    g.band(m.inlay,[x,1.633,-.201],-.135,.157,.081,0,.013,n,front)
    g.box(iron,[x,1.842,-.242],[.118,.209,.132],.018)
  }
  g.box(m.inlay,[-.077,1.913,-.215],[.757,.232,.26],.026)
  benchMeter(b,[-.084,1.917,-.067],.588,'FOCUS')
  g.box(lead,[.332,.817,-.21],[.166,.437,.343],.019)
  louvre(b,[.336,.841,-.041],.126,.197,7)
  bellows(b,[[.349,.844,-.27],[.501,.841,-.27],[.508,.361,-.266],[.284,.166,-.207]],.032,.101)
  if(fine){
    for(let j=0;j<14;j++){
      const a=tau*j/14
      socketHead(g,add(p,[.414*Math.cos(a),.294,.414*Math.sin(a)]),Y,.012)
    }
    gland(b,[.41,.841,-.27],[1,0,0],.029)
    for(const s of sides){
      g.box(black,[-.071+s*.148,1.046,.251],[.033,.317,.031],.006)
    }
  }
}

// Refractory field stand. The matt black baffled well shields a vertical
// return path. Sun-facing edges are cloth wrapped under the dust seal.
function hood(b:Bench){
  const {g,m,n,fine}=b
  cast(g,slag,[.013,.107,.454],front,1.329,.214,.91,fine,{ties:[4,1],batter:[.163,.213],lot:201})
  const c:V=[.208,0,-.019]
  g.turn(iron,c,[[.192,0],[.192,.356],[.261,.379],[.309,.341],
    [.441,.161],[.863,.124],[.913,.271],[.947,.279],[.949,0]],n*2,vertical)
  g.band(black,c,.547,.777,.162,0,.006,n,vertical)
  g.band(bronze,c,.571,.613,.169,0,.003,n,vertical)
  g.band(m.inlay,c,.914,.979,.324,0,.017,n*3,vertical)
  iris(b,add(c,[0,.987,0]),vertical,.197,.668)
  sector(g,oxide,c,[[.929,.297],[.958,.326],[1.194,.369],[1.288,.329],[1.319,.297]],n*2,vertical,-.073,3.274)
  for(const s of sides){
    const x=c[0]+.38*s
    b.tube(iron,[[x-.153*s,.264,-.072],[x,.467,-.217],[x,1.378,-.213],[x,1.568,.119],[x,.927,.113],[x-.117*s,.907,.122]],.029,.084)
    g.box(black,[x,1.364,-.179],[.079,.44,.127],.013)
    g.band(nickel,[x,1.434,-.072],-.067,.231,.071,0,.008,n,front)
    if(fine)socketHead(g,[x,1.434,.159],Z,.026)
  }
  g.box(lead,[.211,1.579,-.073],[.971,.149,.679],.038)
  g.box(cloth,[.214,1.634,-.071],[1.119,.157,.779],.048)
  g.box(m.panel,[.202,1.673,-.072],[1.047,.119,.749],.032)
  g.band(lead,c,1.291,1.587,.113,0,.007,n*2,vertical)
  g.band(black,c,1.248,1.396,.149,0,.017,n*2,vertical)
  g.band(steel,c,1.217,1.277,.129,0,.003,n*2,vertical)
  g.box(iron,[-.452,.639,-.114],[.246,.869,.291],.027)
  g.box(black,[-.455,1.108,-.078],[.324,.299,.401],.031)
  optic(b,[-.457,1.122,.113],front,.117,.169)
  vernier(b,[-.451,.867,.045],.093,.391)
  louvre(b,[-.453,.488,.039],.217,.284,9)
  const a:V=[-.469,1.233,-.184],e:V=[-.198,1.654,-.327]
  strand(g,gum,bezier(a,[-.765,1.556,-.411],[-.563,1.683,-.371],e,fine?29:13),.023,8)
  gland(b,a,Y,.023)
  g.box(lead,[.192,1.659,.314],[.497,.092,.024],.004)
  tag(b,[.192,1.659,.326],.476,.079,'DARK FIELD')
  tag(b,[.037,.113,.454],.316,.067,'CHECK 3')
  for(const j of sides){
    const x=.209+j*.147
    b.tube(black,[[x,.278,.013],[x,.543,.046],[x,.792,.039],[x,.959,.049]],.011,.049)
    g.band(steel,[x,.613,.044],-.049,.052,.021,0,.004,n,vertical)
    g.band(bronze,[x,.611,.044],-.019,.017,.027,0,.003,6,vertical)
  }
  handwheel(b,[-.211,.488,.174],front,.134,.383,iron)
  b.tube(lead,[[-.452,.491,-.018],[-.202,.487,-.012],[-.209,.488,.169]],.036,.088)
  if(fine){
    for(let j=0;j<4;j++){
      const z=-.327+.179*j
      g.beam(lead,[-.267,1.733,z],[.687,1.733,z],.021,.017,.003)
    }
    for(let i=0;i<12;i++){
      const a=i*tau/12
      socketHead(g,add(c,[.249*Math.cos(a),.979,.249*Math.sin(a)]),Y,.011)
    }
  }
}

export function collimator(b:Bench){
  if(b.theme==='alpine')benchRig(b)
  else if(b.theme==='ice')cold(b)
  else hood(b)
}
