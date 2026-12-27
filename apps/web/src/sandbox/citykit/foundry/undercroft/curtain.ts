// A clean air threshold on an old pin-bearing ceiling plate. Hot and
// dusty districts use entirely different mechanisms to move the sheet of
// air across the full width of the public lane.
import { add, mul, X, Y, Z, type Axes, type Coating, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { alloy, carbon, lateral, seal, shade, sides, socketHead, steel, tau, vertical } from '../form.ts'
import { scuff, weep } from '../wear.ts'
import {
  aft, amber, anchor, bearing, black, bronze, chalk, down, fire, front, iron, ivory, lead, left,
  mark, right,
} from './site.ts'

const rubber=metal.elastic(0x212122)
const moss=metal.enamel(0x354b40)
const blue=metal.enamel(0x435259)
const terracotta=metal.ceramic(0x805039)
const worn=metal.satin(0x746d61)
const stone=metal.ceramic(0xa6a49a)
const tin=metal.turned(0x8e9293)
const shoe:V=[0,bearing,0]

function bracket(b:Bench){
  const {g,fine}=b
  g.box(iron,add(shoe,[0,-.026,0]),[.668,.052,.363],.009)
  g.box(seal,add(shoe,[0,-.063,0]),[.451,.026,.307],.005)
  if(fine)for(const s of sides)for(const t of sides){
    const c=add(shoe,[s*.277,-.052,t*.117])
    socketHead(g,c,down[0],.023)
    scuff(g,add(c,[s*.023,0,.017]),add(c,[s*.033,0,-.081]),down[0],.014,23+s,lead)
  }
}

// Alpine air knife. The centrifugal wheel discharges into a tangential
// scroll before a staged diffuser equalises flow along the split nozzle.
function alpine(b:Bench){
  const {g,fine}=b
  const body:V=[-.037,3.641,0]
  const zEnd=.872
  g.loft(moss,[
    [-zEnd,.167,.148,.037],[-.743,.197,.165,.061],[-.141,.218,.202,.049],
    [.112,.231,.214,.057],[.732,.189,.166,.053],[zEnd,.163,.146,.042],
  ],body,front)
  for(const s of sides){
    const cap=add(body,[0,0,s*.871])
    g.box(black,cap,[.351,.322,.072],.029)
    g.box(lead,add(cap,[0,.003,s*.036]),[.283,.279,.031],.018)
    if(fine){
      for(const t of sides)for(const q of sides){
        const a=add(cap,[t*.103,.003+.106*q,.0515*s])
        socketHead(g,a,[0,0,s],.012)
      }
      const port=add(cap,[0,-.01,.051*s])
      g.band(iron,port,-.018,.038,.069,0,.006,19,s<0?aft:front)
      g.band(bronze,port,.026,.045,.049,0,.006,6,s<0?aft:front)
    }
  }
  const centre=add(body,[0,-.208,0])
  g.box(black,centre,[.245,.112,1.812],.013)
  for(const s of sides){
    const line=add(centre,[s*.099,-.029,0])
    g.loft(worn,[[-.872,.043,.042,.009],[.872,.043,.042,.009]],line,front)
    if(fine){
      g.box(alloy,add(line,[-s*.042,-.031,0]),[.013,.026,1.711],.004)
      for(let j=0;j<7;j++)anchor(b,add(line,[0,-.042,-.761+.254*j]),down[0],.012)
    }
  }
  const vanes=fine?19:8
  for(let j=0;j<vanes;j++){
    const z=1.648*((j+.5)/vanes-.5)
    const p=add(centre,[0,-.046,z])
    g.beam(j===1?fire:lead,add(p,[-.071,0,-.016]),add(p,[.071,-.039,.028]),.018,.011,.003)
  }
  // The wide wheel is seen through its guard, on the right-hand side.
  const wheel:V=[.253,3.594,.292]
  const n=fine?28:10
  g.band(iron,wheel,-.183,.218,.227,0,.007,n,right)
  g.band(moss,wheel,.069,.203,.241,.196,.011,n,right)
  g.band(black,wheel,.187,.241,.217,0,.008,n,right)
  g.band(bronze,wheel,.213,.278,.072,0,.011,n,right)
  g.band(tin,wheel,.264,.294,.045,0,.005,8,right)
  g.band(steel,wheel,.223,.293,.211,.191,.004,n,right)
  const q=(d:number,r:number,t:number)=>add(wheel,[d,r*Math.cos(t),r*Math.sin(t)])
  for(let k=0;k<9;k++){
    const t=tau*k/9
    g.beam(shade(worn,1.108-.31*(k%2)),q(.252,.069,t),q(.25,.202,t+.273),.02,.051,.004)
    if(fine){
      g.pipe(carbon,q(.306,.023,t),q(.284,.206,t),.006,6)
      g.band(lead,q(.287,.201,t),-.009,.019,.014,0,.003,8,right)
    }
  }
  if(fine)for(let i=0;i<7;i++){
    const r=.047+i*.021
    g.band(alloy,wheel,.292,.301,r+.003,r-.003,.001,27,right)
  }
  // Side-mounted starter box with sight and rain shield. The cable home
  // run shares the back of the pressure casing and ducks under the shoe.
  const q0:V=[-.391,3.63,-.353]
  g.box(iron,q0,[.346,.223,.624],.025)
  g.box(moss,add(q0,[-.113,-.004,0]),[.186,.29,.521],.02)
  g.box(black,add(q0,[-.204,.008,.007]),[.053,.236,.437],.009)
  const p=(x:number,y:number,z:number)=>add(q0,[x,y,z])
  g.box(lead,p(-.226,0,.008),[.036,.177,.374],.011)
  g.box(amber,p(-.244,-.013,.099),[.013,.069,.062],.004)
  if(fine){
    for(let i=0;i<6;i++)g.box(black,p(-.246,-.008,-.121+.023*i),[.013,.064,.014],.002)
    for(const s of sides)for(const t of sides)socketHead(g,p(-.244,.064*s,.008+.158*t),left[0],.009)
  }
  formedTube(g,seal,[p(-.106,.01,.184),p(-.106,.01,.483),
    [-.494,3.669,.391],[-.188,3.669,.391]],.033,.093,fine?15:7)
  if(fine){
    gland(g,p(-.106,.01,.348),Z,.033,17)
    weep(g,p(.091,.067,.312),[.007,-.124,0],Z,.037,27)
  }
  alpineService(b)
}
export function curtain(b:Bench){
  bracket(b)
  if(b.theme==='alpine')alpine(b)
  else if(b.theme==='ice')polar(b)
  else desert(b)
  sampling(b)
}

function alpineService(b:Bench){
  const {g,fine}=b
  // Split the casing just ahead of each clamp band. These straps are
  // screwed onto the nozzle lips from underneath, clear of the vanes.
  for(const s of sides){
    const c:V=[-.039,3.611,s*.673]
    g.box(black,c,[.419,.411,.073],.026)
    g.box(worn,add(c,[0,.003,0]),[.438,.426,.052],.021)
    g.box(bronze,add(c,[.213,-.017,.006]),[.062,.127,.083],.009)
    const q=add(c,[.244,-.017,.006])
    if(fine){
      for(const t of sides)socketHead(g,add(q,[0,.035*t,0]),X,.012)
      scuff(g,add(c,[.019,-.21,.011]),add(c,[.132,-.21,-.007]),down[0],.006,51+s)
    }
    if(s===1){
      const p=add(c,[.061,.036,.101])
      g.box(carbon,p,[.136,.106,.079],.011)
      g.box(amber,add(p,[0,0,.046]),[.092,.067,.036],.006)
      if(fine)for(let j=0;j<3;j++){
        const pos=add(p,[-.041+.041*j,0,.066])
        g.beam(lead,add(pos,[0,-.054,-.026]),add(pos,[0,.054,.013]),.009,.011)
      }
    }
  }
  const port:V=[.193,3.653,-.363]
  const q=(a:number,z:number)=>add(port,[a,0,z])
  g.box(black,port,[.123,.297,.491],.016)
  g.box(worn,q(.062,0),[.074,.234,.426],.013)
  g.box(carbon,q(.091,0),[.032,.183,.354],.009)
  const count=fine?9:5
  for(let j=0;j<count;j++){
    const a=q(.108,.29*((j+.5)/count-.5))
    g.beam(j===4?moss:steel,add(a,[-.002,-.065,.011]),add(a,[.006,.065,-.011]),.026,.013,.002)
  }
  if(fine){
    for(const s of sides)for(const t of sides)socketHead(g,add(port,[.099,.096*s,.189*t]),X,.009)
    const p:V=[-.39,3.63,-.665]
    g.box(fire,p,[.236,.128,.019],.004)
    for(const t of sides)anchor(b,add(p,[.092*t,0,-.0095]),aft[0],.01)
    const lug=add(port,[-.08,-.02,.24])
    formedTube(g,bronze,[lug,add(lug,[.233,0,0]),add(lug,[.233,-.088,0]),
      add(lug,[.233,-.088,.239])],.017,.039,11)
    gland(g,add(lug,[.233,-.088,.086]),Z,.017,12)
  }
}

// Ice. A shallow, load-bearing spine divides a closed heater loop. Warm
// air passes through the replaceable ceramic throats on either side of
// a chilled drip tray. Recessed tubes warm the floors at the threshold.
function polar(b:Bench){
  const {g,fine}=b
  const p:V=[0,3.682,-.109]
  const n=fine?21:8
  g.loft(blue,[
    [-.361,.104,.097,.019,0,-.044],[-.159,.157,.131,.033],
    [.174,.189,.118,.046],[.416,.111,.088,.026],
  ],p,front)
  for(const s of sides){
    const u=.389*s
    const casePos:V=[u,3.628,.027*s]
    const aim:Axes=s<0?left:right
    g.loft(blade,[
      [-.894,.089,.071,.033,-.129*s,.069],
      [-.657,.126,.104,.047,-.017*s,.016],
      [.595,.134,.112,.046,.011*s,-.011],
      [.879,.083,.068,.024,-.168*s,.069],
    ],casePos,front)
    for(const t of sides){
      const w:V=[.236*s,3.677,t*.78+.027*s]
      g.box(blue,w,[.371,.184,.179],.017)
      const c=add(w,[-.206*s,.026,-t*.152])
      g.beam(steel,add(c,[0,.068,-.544*t]),add(w,[-.147*s,.026,.027*t]),.079,.066,.006)
      g.box(carbon,add(w,[.186*s,.018,.009*t]),[.148,.163,.126],.011)
      const button=add(w,[.247*s,.016,.007*t])
      g.band(lead,button,-.024,.061,.069,0,.008,n,aim)
      g.band(bronze,button,.041,.078,.038,.011,.005,8,aim)
      if(fine){
        anchor(b,add(w,[.003,-.092,-.024*t]),down[0],.019)
        anchor(b,add(w,[-.13*s,-.092,-.024*t]),down[0],.019)
      }
    }
    const dish:V=[u,3.512,.027*s]
    const arc=add(dish,[.141*s,.052,0])
    g.band(iron,arc,-.726,.736,.057,0,.006,n,front)
    g.band(ivory,arc,-.567,.567,.063,.044,.003,n,front)
    g.box(black,add(dish,[-.044*s,.034,0]),[.171,.187,1.391],.029)
    // Staggered ribs bridge the ceramic nozzle on a dovetail, exposing
    // the hot tubes between the feet of their ceramic guards.
    const count=fine?11:7
    for(let i=0;i<count;i++){
      const z=1.237*((i+.5)/count-.5)
      const q=add(dish,[-.049*s,-.011,z])
      const m=s>0&&i===4?lead:shade(stone,.853+.15*Math.cos(i*4.223))
      g.loft(m,[
        [-.102,.067,.029,.008,.033*s,-.029],
        [.041,.133,.039,.007],[.128,.126,.036,.006,-.016*s,.013],
      ],q,vertical)
      g.box(black,add(q,[s*.042,-.105,.029]),[.059,.009,.031],.003)
      if(fine){
        const c=add(arc,[0,0,z])
        g.band(i%5===1?bronze:tin,c,-.018,.018,.088,.071,.003,17,front)
        g.beam(iron,add(q,[.039*s,-.033,0]),add(c,[.024*s,.064,0]),.024,.037,.002)
      }
    }
  }
  // Pinch rollers close a thermal curtain over each end of the catch pan.
  const drum:V=[0,3.554,.693]
  g.band(rubber,drum,-.278,.279,.102,0,.008,n,lateral)
  g.band(lead,drum,-.119,.107,.116,.098,.004,n,lateral)
  for(const s of sides)g.band(steel,drum,s*.18-.039,s*.18+.039,.107,.084,.003,n,lateral)
  const collector:V=[0,3.524,-.261]
  g.loft(black,[
    [-.606,.071,.053,.034,0,.029],[-.451,.134,.091,.032,0,-.014],
    [.561,.114,.132,.037,0,-.018],[.769,.093,.069,.034],
  ],collector,front)
  const pan=add(collector,[0,-.095,.061])
  g.box(iron,pan,[.224,.087,1.314],.018)
  const grille=fine?23:7
  for(let j=0;j<grille;j++){
    const c=add(pan,[0,-.049,1.139*((j+.5)/grille-.5)])
    g.box(j===5?fire:blue,c,[.172,.034,.024],.003)
  }
  const bell:V=[0,3.625,-.823]
  g.band(blue,bell,-.119,.071,.159,0,.012,n,aft)
  g.band(steel,bell,.054,.114,.14,.071,.011,n,aft)
  g.band(black,bell,.061,.13,.099,0,.006,n,aft)
  g.band(amber,bell,.119,.152,.063,0,.007,n,aft)
  if(fine){
    for(let i=0;i<6;i++){
      const t=tau*i/6
      socketHead(g,add(bell,[.118*Math.cos(t),.118*Math.sin(t),-.114]),aft[0],.012)
    }
  }
  for(const s of sides){
    const y=3.667+.038*s
    const line:V[]=[[.357*s,y,-.462],[.631*s,y,-.462],[.631*s,y,.512],[.389*s,y,.512]]
    formedTube(g,s===1?tin:bronze,line,.026,.084,n)
    for(const j of [-.326,.217]){
      const pos:V=[s*.631,y,j]
      g.band(iron,pos,-.039,.039,.044,.022,.003,n,front)
      g.box(blue,add(pos,[-.085*s,.014,0]),[.159,.066,.046],.004)
      if(fine){
        g.band(black,pos,-.019,.019,.048,.04,.002,n,front)
        anchor(b,add(pos,[-.09*s,-.019,0]),down[0],.012)
      }
    }
    if(fine)gland(g,[.631*s,y,-.128],Z,.026,13)
  }
}
const blade=metal.satin(0x505859)

// Badlands. The ceiling spine supplies a bank of ceramic ejectors.
// Recessed ceramic rings let secondary air entrain through a genuine
// open centre bore. Relieved seats isolate each throat from expansion.
function ejector(b:Bench,c:V,r:number,stock:Coating,index:number) {
  const {g,fine}=b
  const n=fine?28:10
  const revolve=(m:Coating,profile:[number,number][])=>{
    g.turn(m,c,profile.map(([x,q])=>[x,r*q]),n,vertical)
  }
  revolve(stock,[
    [-.144,.559],[-.144,.731],[-.129,.783],[-.082,.817],[-.018,.997],
    [.094,.998],[.139,.961],[.152,.729],[.141,.665],[.104,.604],[-.03,.571],[-.144,.559],
  ])
  g.band(iron,c,-.014,.078,r*1.041,r*.974,.009,n,vertical)
  g.band(bronze,c,-.123,-.081,r*.877,r*.746,.006,n,vertical)
  g.band(black,c,-.104,-.062,r*.606,r*.511,.006,n,vertical)
  g.band(fire,c,.039,.061,r*1.07,r*1.033,.004,n,vertical)
  const at=(a:number,q:number,y:number):V=>add(c,[r*q*Math.cos(a),y,r*q*Math.sin(a)])
  // Three radial webs and a wear-resistant injector cap.
  for(let i=0;i<3;i++){
    const t=i*tau/3+.449*index
    g.beam(blade,at(t,.077,-.012),at(t+.238,.641,.063),.03,.027,.006)
    g.box(lead,at(t,1.01,.004),[.049,.122,.044],.004)
  }
  g.band(black,c,-.067,.022,r*.206,0,.007,n,vertical)
  g.band(bronze,c,-.076,-.056,r*.144,r*.071,.003,9,vertical)
  if(fine){
    for(let j=0;j<12;j++){
      const t=j*tau/12+.449*index
      g.beam(j===3?zinc:steel,at(t,.83,.141),at(t,.941,.164),.009,.014,.002)
      if(j%2===0)socketHead(g,at(t,.66,-.144),down[0],.01)
    }
    const a=at(.76,1.073,.017)
    g.band(lead,a,-.014,.038,.027,.007,.004,9,vertical)
  }
}
const zinc=metal.satin(0x5b605c)

function desert(b:Bench){
  const {g,fine}=b
  const spine:V=[0,3.741,-.041]
  g.loft(black,[
    [-.803,.041,.021,.005,-.316],[.051,.164,.087,.026],
    [.377,.079,.047,.009,.146],[.819,.041,.03,.007,.401],
  ],spine,front)
  const jets:V[]=[[-.348,3.568,-.613],[-.27,3.541,-.094],[.248,3.591,.183],[.414,3.576,.69]]
  for(const [i,c] of jets.entries()){
    const r=[.242,.219,.279,.184][i]
    ejector(b,c,r,i===1?stone:i===2?lead:terracotta,i)
    const q=add(c,[0,.184,0])
    g.box(iron,q,[r*1.961,.086,r*.713],.011)
    for(const s of sides){
      const saddle=add(c,[s*r*.883,.073,0])
      g.box(black,saddle,[.077,.261,.083],.012)
      if(fine){
        anchor(b,add(saddle,[0,-.03,.0415]),Z,.011)
        anchor(b,add(q,[s*r*.782,.043,0]),Y,.017)
      }
    }
  }
  const tank:V=[.397,3.641,-.544]
  g.turn(blue,tank,[[-.321,0],[-.321,.047],[-.277,.12],[-.221,.152],
    [.231,.152],[.269,.127],[.299,.058],[.299,0]],fine?27:9,front)
  g.box(blade,add(tank,[-.309,.078,.13]),[.531,.092,.271],.016)
  for(const s of sides){
    const c=add(tank,[0,0,.161*s])
    g.band(iron,c,-.047,.047,.173,.147,.006,fine?28:9,front)
    const lug=add(c,[-.071,.119,0])
    g.box(zinc,lug,[.261,.111,.062],.008)
    if(fine){
      g.band(black,c,-.029,.029,.178,.172,.003,27,front)
      socketHead(g,add(lug,[-.087,.0555,0]),Y,.012)
    }
  }
  const route:V[]=[[.397,3.641,-.294],[.397,3.641,-.183],[.656,3.641,-.183],
    [.656,3.641,.171],[.456,3.641,.171]]
  formedTube(g,bronze,route,.039,.087,fine?18:7)
  if(fine)gland(g,[.656,3.641,-.011],Z,.039,17)
  const arm:V=[-.386,3.619,.509]
  g.loft(terracotta,[
    [-.251,.091,.121,.013,.093],[-.131,.163,.163,.021],
    [.142,.152,.137,.037,-.057],[.244,.087,.107,.016,-.111],
  ],arm,front)
  g.box(black,add(arm,[.239,.083,-.091]),[.547,.103,.173],.014)
  g.box(iron,add(arm,[-.016,-.138,-.011]),[.196,.079,.261],.009)
  g.box(black,add(arm,[-.016,-.16,-.011]),[.171,.071,.223],.014)
  const len=fine?6:3
  for(let j=0;j<len;j++){
    const c=add(arm,[-.016,-.198,((j+.5)/len-.5)*.191-.011])
    g.box(j===1?amber:worn,c,[.134,.022,.023],.004)
  }
  formedTube(g,iron,[add(arm,[-.088,0,0]),[-.66,3.619,.509],
    [-.66,3.619,-.094],[-.426,3.619,-.094]],.037,.119,fine?17:7)
  if(fine){
    gland(g,[-.66,3.619,.167],Z,.037,15)
    const side=add(arm,[-.111,0,.241])
    g.box(black,side,[.159,.152,.036],.009)
    mark(b,add(side,[0,.017,.018]),'04',.052)
    for(const s of sides)socketHead(g,add(side,[s*.042,-.044,.018]),Z,.009)
  }
}

// The low-pressure pilot equipment reports conditions under the walk,
// where the current changes direction with the wind. Three different
// measurements are useful here — fog, frost and airborne grit.
function sampling(b:Bench){
  const {g,fine,theme}=b
  const glass=metal.glass(0x25414a)
  const optic=metal.optic(0x7cb9ab)
  const n=fine?23:8
  const aperture=(p:V,ax:Axes,r:number)=>{
    g.band(rubber,p,-.42*r,.21*r,r,0,.07*r,n,ax)
    g.band(bronze,p,.172*r,.41*r,.847*r,.662*r,.057*r,n,ax)
    g.band(glass,p,.148*r,.363*r,.685*r,0,.034*r,n,ax)
    const q=add(p,mul(ax[0],r*.36))
    g.band(optic,q,-.045*r,.072*r,.286*r,0,.014*r,n,ax)
    if(fine)for(let k=0;k<7;k++){
      const t=tau*k/7
      const centre=add(add(p,mul(ax[1],r*.928*Math.cos(t))),mul(ax[2],r*.928*Math.sin(t)))
      socketHead(g,add(centre,mul(ax[0],r*.194)),ax[0],r*.052)
    }
  }
  if(theme==='alpine'){
    // Paired photocells look across the throats of two mist collectors.
    const c:V=[-.294,3.521,.488]
    g.box(iron,c,[.343,.111,.203],.016)
    for(const s of sides){
      const p=add(c,[s*.081,-.043,.019])
      g.box(moss,p,[.156,.107,.159],.013)
      aperture(add(p,[0,-.0535,0]),down,.058)
    }
    const sign=add(c,[.013,-.002,.096])
    g.box(black,sign,[.203,.083,.033],.009)
    mark(b,add(sign,[0,0,.0165]),'MIST',.041,chalk)
    if(fine){
      for(let j=0;j<5;j++){
        const q=add(c,[-.164,.026,.031*j-.067])
        g.box(bronze,q,[.036,.037,.017],.002)
      }
    }
  }else if(theme==='ice'){
    // The probe bridges the warm and cold portions of the pan.
    const c:V=[.083,3.544,.854]
    g.box(blade,c,[.221,.202,.129],.016)
    aperture(add(c,[0,.011,.0645]),front,.08)
    g.box(iron,add(c,[.129,.044,-.004]),[.149,.092,.076],.009)
    const fin=add(c,[-.021,-.099,.009])
    for(let i=0;i<(fine?7:4);i++){
      const u=.147*((i+.5)/(fine?7:4)-.5)
      g.box(i===3?bronze:lead,add(fin,[u,0,0]),[.012,.083,.056],.003)
    }
    if(fine){
      scuff(g,add(c,[.012,-.071,.0645]),add(c,[.089,-.064,.0645]),Z,.006,33)
      for(const s of sides)anchor(b,add(c,[.082*s,-.07,.0645]),Z,.012)
    }
  }else{
    // Dust pitot shield. Slot opens towards the windward side and is
    // inset in a stepped, abrasion-resistant ceramic plug.
    const c:V=[.344,3.486,-.597]
    g.box(blade,c,[.184,.102,.337],.016)
    g.band(terracotta,c,-.065,.072,.123,0,.012,n,down)
    aperture(add(c,[0,-.072,0]),down,.082)
    const x=add(c,[.131,-.017,.03])
    g.box(iron,x,[.219,.063,.102],.008)
    g.band(black,x,.104,.169,.043,.017,.006,n,right)
    g.band(bronze,x,.156,.179,.04,.021,.004,n,right)
    if(fine){
      g.band(lead,x,.057,.109,.047,.039,.002,14,right)
      for(const t of sides)anchor(b,add(c,[0,-.051,.144*t]),down[0],.011)
    }
  }
}
