// End-of-shift allotment hatch. The same service point dispenses
// punched tabs at the rain arcades, sealed charge disks on the ice and
// weighed metal scrip at the desert foundries.
import { add, X, Y, Z, type Coating, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import type { Bench } from '../../market/craft.ts'
import { alloy, carbon, front, lateral, seal, shade, sides, skin, socketHead, steel, tau, vertical } from '../form.ts'
import { cast, basalt, marl, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import { louvre, boltSet, sector, vernier } from '../kiosk/fixtures.ts'
import {
  aft, amber, anchor, asphalt, black, bronze, chalk, cool, down, fire,
  iron, ivory, lead, left, mark, ochre, right, slab,
} from './site.ts'

const rear=-.4405
const ink=metal.enamel(0x2e3a34)
const blackened=metal.satin(0x2e2f2d)
const glass=metal.glass(0x1f3230)
const stained=metal.grit(0x8c8368)
const tab=metal.cord(0xb8ac8d)
const edge=metal.turned(0xaba390)

/** The latch registers on a continuous plate. Ribs on the unoccupied
 * side bear on two frame rails. */
function back(b:Bench){
  const {g,fine,theme}=b
  const c:V=[0,1.3005,rear+.041]
  g.box(blackened,c,[.569,.714,.082],.012)
  for(const t of sides){
    const q=add(c,[0,t*.238,.079])
    g.box(theme==='alpine'?ink:theme==='ice'?lead:bronze,q,[.84,.078,.123],.009)
    if(fine)for(const s of sides){
      socketHead(g,add(q,[.357*s,0,-.0615]),aft[0],.016)
      weep(g,add(q,[.357*s,0,-.0615]),[0,-.034,0],aft[0],.024,11+s)
    }
  }
}

// The clock counts physical shifts. Split-flap digits sit behind the
// retainer, with the gap under the flap clear of the printing plane.
function shift(b:Bench,c:V,code:string,paint:Coating=chalk) {
  const {g,fine}=b
  const step=.091
  g.box(lead,c,[step*code.length+.083,.153,.071],.011)
  g.box(black,add(c,[0,0,.031]),[step*code.length+.026,.123,.051],.004)
  for(let i=0;i<code.length;i++){
    const p=add(c,[(i-(code.length-1)/2)*step,0,.057])
    for(const sign of sides){
      g.box(i===0?ink:blackened,add(p,[0,.027*sign,.001]),[.077,.049,.016],.001)
    }
    if(fine){
      mark(b,add(p,[0,0,.009]),code[i],.074,paint)
      for(const s of sides)g.box(bronze,add(p,[s*.037,0,.004]),[.007,.024,.012],.002)
    }else g.box(paint,add(p,[0,0,.009]),[i===1?.019:.033,.057,.005])
  }
  if(fine)for(const s of sides)socketHead(g,add(c,[s*(code.length*step*.5+.027),0,.0355]),Z,.008)
}

function alpine(b:Bench){
  const {g,fine}=b
  // Cast outer wall and a deep diagonal reveal. The heavy return carries
  // a rolling steel shutter over a narrow employee window.
  cast(g,slag,[-.834,1.322,.181],front,.53,2.532,.544,fine,
    {batter:[.061,.145],lot:6,pitch:.095,ties:[2,7]})
  cast(g,basalt,[.888,1.164,.298],front,.41,2.229,.691,fine,
    {batter:[.099,-.027],lot:35,pitch:.081,ties:[1,6]})
  cast(g,marl,[.076,.391,.042],front,1.473,.682,.392,fine,
    {batter:[.038,.094],lot:72,pitch:.103,ties:[4,2]})
  g.loft(basalt,[
    [-1.048,.123,.283,.032,0,-.071],[-.771,.233,.343,.017,-.081,0],
    [.773,.148,.267,.016,-.03,.048],[1.041,.13,.242,.022,-.04,.047],
  ],[0,2.363,-.024])
  g.box(blackened,[0,1.568,-.308],[1.784,1.812,.138],.018)
  g.box(ink,[0,1.606,-.187],[1.583,1.59,.168],.017)
  const bar:V=[.026,1.803,-.047]
  g.box(black,bar,[1.423,.753,.12],.015)
  g.box(glass,add(bar,[0,.016,.071]),[1.386,.692,.056],.011)
  // Worn wire reinforcement inside the pay window.
  if(fine){
    for(let j=0;j<9;j++){
      const x=-.591+.145*j
      g.beam(blackened,[x,1.487,.053],[x+.068,2.134,.053],.007,.008)
    }
    for(let j=0;j<4;j++){
      const y=1.529+.127*j
      g.beam(iron,[-.643,y,.057],[.703,y+.016,.057],.009,.004)
    }
  }
  const c:V=[.036,2.225,.276]
  g.box(ink,c,[1.694,.277,.208],.025)
  g.box(blackened,add(c,[0,-.023,.104]),[1.582,.182,.062],.008)
  const panel=add(c,[.257,-.023,.135])
  mark(b,panel,'ISSUE',.116)
  const card=add(c,[-.493,-.019,.134])
  g.box(fire,card,[.423,.168,.031],.005)
  mark(b,add(card,[0,0,.0155]),'7',.119)
  g.box(lead,add(c,[.041,.131,.026]),[1.692,.056,.231],.009)
  const n=fine?9:5
  for(let i=0;i<n;i++){
    const y=1.814+.311*(i+.5)/n
    const q:V=[.019,y,.118]
    g.loft(i===3?lead:iron,[
      [-.709,.148/n,.034,.004],[.707,.148/n,.034,.004],
    ],q)
    if(fine)g.box(worn,add(q,[0,-.124/n,.033]),[1.408,.008,.016],.002)
  }
  g.box(blackened,[.019,1.813,.132],[1.409,.044,.143],.008)
  for(const s of sides){
    const u=.028+.719*s
    g.box(ink,[u,1.582,.134],[.105,1.151,.168],.014)
    g.box(steel,[u,1.69,.21],[.061,.864,.039],.005)
    if(fine)for(let j=0;j<5;j++){
      const p:V=[u,1.349+j*.159,.2295]
      socketHead(g,p,Z,.009)
      if(j===2)weep(g,p,[.004,-.117,0],Z,.024,s)
    }
  }
  g.box(iron,[.019,1.229,.048],[1.499,.357,.344],.016)
  g.box(ink,[.024,1.271,.199],[1.338,.279,.087],.011)
  shift(b,[-.317,1.291,.235],'0371')
  mark(b,[.287,1.327,.2425],'END OF SHIFT',.049,stained)
  mark(b,[.287,1.222,.2425],'TABS',.034,stained)
  g.box(blackened,[0,1.02,.241],[1.473,.121,.224],.011)
  g.box(ivory,[0,.959,.28],[1.053,.017,.066],.003)
  feed(b)
  const drawer:V=[.014,.683,.132]
  g.box(ink,drawer,[1.37,.153,.523],.022)
  g.box(lead,add(drawer,[0,.083,.007]),[1.436,.058,.533],.008)
  g.box(black,add(drawer,[0,.113,.098]),[1.006,.014,.278],.004)
  for(const sign of sides){
    const u=.018+.571*sign
    g.loft(ink,[
      [.015,.043,.16,.009],[.327,.043,.108,.009],
      [.429,.043,.069,.011],
    ],[u,.909,0],front)
    if(fine)socketHead(g,[u,.909,.429],Z,.011)
  }
  // Offset lower register bay with its pressure gauge.
  const cubby:V=[-.245,.351,.117]
  g.box(black,cubby,[.728,.554,.186],.019)
  g.box(iron,add(cubby,[0,0,.093]),[.657,.481,.051],.013)
  g.box(ink,add(cubby,[0,.005,.114]),[.594,.394,.042],.009)
  louvre(b,add(cubby,[0,.071,.139]),.489,.187,6,worn)
  g.box(blackened,add(cubby,[0,-.103,.143]),[.258,.053,.038],.006)
  const returnBox:V=[.384,.427,.142]
  g.box(ink,returnBox,[.396,.437,.391],.014)
  g.box(black,add(returnBox,[0,-.022,.197]),[.328,.293,.046],.009)
  vernier(b,add(returnBox,[0,-.022,.217]),.121,.831)
  if(fine){
    boltSet(g,add(cubby,[0,.005,.135]),.546,.351,.009)
    for(const t of sides){
      const a=add(c,[.744*t,-.018,.135])
      socketHead(g,a,Z,.012)
      weep(g,a,[.011,-.053,0],Z,.04,t)
      scuff(g,add(drawer,[.338*t,.112,.146]),add(drawer,[.559*t,.112,.211]),Y,.018,17+t)
    }
  }
}
const worn=metal.satin(0x514b44)

export function wage(b:Bench){
  back(b)
  if(b.theme==='alpine')alpine(b)
  else if(b.theme==='ice')polar(b)
  else desert(b)
}

// A freshly punched strip arches over the rubber platen. The strip
// changes section under compression. A tarred braid leaves strain relief
// on the exterior push button; the old enamel is gone under the hand.
function feed(b:Bench){
  const {g,fine}=b
  const centre:V=[.019,.887,.092]
  const n=fine?20:8
  const c=(x:number,y:number,z:number)=>add(centre,[x,y,z])
  g.box(black,centre,[1.229,.239,.182],.011)
  for(const s of sides){
    const u=.283*s
    g.box(iron,c(u,.031,.1),[.379,.126,.046],.011)
    g.box(blackened,c(u,.021,.126),[.284,.083,.026],.009)
    g.band(bronze,c(u,.057,.129),-.169,.166,.026,0,.004,n,lateral)
    g.band(seal,c(u,-.006,.131),-.12,.121,.027,0,.004,n,lateral)
    if(fine)for(const sign of sides){
      const p=c(u+.163*sign,.041,.126)
      socketHead(g,p,Z,.009)
    }
    // Individual stamped metal tokens and the rejects below the feed.
    if(s<0){
      const discs:V[]=[c(u-.073,-.078,.192),c(u+.024,-.078,.172),c(u-.019,-.066,.216)]
      for(const [i,p] of discs.entries()){
        g.band(i===1?bronze:alloy,p,-.006,.006,.039,.008,.0015,n,vertical)
        if(!fine)continue
        g.band(lead,p,.005,.007,.026,.017,.0005,n,vertical)
        for(let k=0;k<8;k++){
          const a=tau*k/8
          g.box(blackened,add(p,[.032*Math.cos(a),.006,.032*Math.sin(a)]),[.004,.001,.004])
        }
      }
      continue
    }
    const paper=(u:number,v:number,d:number):V=>{
      const sag=.044*(1-Math.cos(v*Math.PI))
      return c(.285+.136*u+.009*Math.sin(v*.992),
        .028-sag+.0031*Math.sin(6.5*u+.473*v)+d,.121+.166*v+.006*Math.sin(7*u)*v**4)
    }
    const nx=fine?14:5,ny=fine?27:9
    const parts=[]
    for(const side of sides){
      const rows=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>paper(i/nx-.5,j/ny,.0013*side)))
      skin(g,rows,(j,i)=>{
        const stripe=j>=6&&j<=19&&i>=2&&i<12
        return stripe&&(j%4===1||j%4===2)?shade(tab,.528+.093*Math.cos(i*4+j)):tab
      },false,side===1)
      parts.push(rows)
    }
    for(const t of [0,1]){
      skin(g,parts.map(r=>r[t*ny]),stained,false,t===1)
      skin(g,parts.map(r=>r.map(row=>row[t*nx])),stained,false,t===0)
    }
    if(fine)for(let j=0;j<6;j++){
      const pos=paper(-.411,.207+.124*j,.0017)
      g.band(blackened,pos,-.003,.001,.005,0,.0006,8,vertical)
    }
  }
  const box:V=[-.884,1.31,.212]
  g.box(blackened,box,[.264,.568,.147],.019)
  const q=(x:number,y:number,z:number)=>add(box,[x,y,z])
  g.box(ink,q(0,.024,.069),[.236,.455,.06],.014)
  g.box(black,q(0,.092,.106),[.172,.191,.043],.008)
  g.box(glass,q(0,.093,.127),[.131,.132,.016],.009)
  g.box(amber,q(0,.102,.137),[.114,.023,.006],.002)
  const pos=q(0,-.088,.107)
  g.band(steel,pos,-.013,.038,.063,0,.009,n,front)
  g.band(fire,pos,.028,.054,.049,0,.008,n,front)
  mark(b,q(0,.217,.099),'TAG',.038)
  formedTube(g,seal,[q(-.036,-.242,-.021),q(-.036,-.547,-.021),
    q(-.036,-.547,.139),q(.248,-.547,.139)],.018,.054,fine?13:6)
  if(fine){
    gland(g,q(-.036,-.389,-.021),Y,.018,13)
    for(const t of sides){
      socketHead(g,q(.078*t,-.147,.099),Z,.01)
      scuff(g,q(.085*t,-.104,.099),q(.091*t,-.035,.099),Z,.01,21+t,alloy)
    }
    const p=q(0,-.252,.0735)
    weep(g,p,[.011,-.024,0],Z,.024,17)
  }
  // A separate power isolator high on the right reveal.
  const r:V=[.936,1.806,.317]
  g.box(iron,r,[.219,.546,.071],.007)
  g.box(ink,add(r,[0,-.026,.038]),[.176,.416,.025],.005)
  for(let j=0;j<5;j++){
    const h=add(r,[0,.096-.067*j,.051])
    g.box(black,h,[.118,.049,.018],.004)
    g.box(j===3?fire:edge,add(h,[.026,0,.011]),[.042,.031,.019],.006)
    if(fine)g.box(j===3?stained:amber,add(h,[-.029,.001,.009]),[.017,.012,.006])
  }
  // Four terminal ceramics and a steel strain rail on the building face.
  for(const s of sides){
    const rail:V=[.538*s,1.555,-.389]
    g.box(iron,rail,[.147,1.791,.082],.009)
    for(const t of sides){
      const q=add(rail,[0,.638*t,-.022])
      g.band(slab,q,-.031,.016,.077,0,.005,n,aft)
      if(fine)socketHead(g,add(q,[0,0,-.016]),aft[0],.014)
    }
  }
}

// The ice station stores sealed heat account disks on the rim of a
// drum. Friction drives index the frozen pockets to a heated pick-up shoe.
const painted=metal.enamel(0x465358)
const pale=metal.ceramic(0xa1a9a7)
const coldglass=metal.glass(0x243639)
function polar(b:Bench){
  const {g,fine}=b
  const n=fine?24:9
  const housing:V=[-.166,1.527,-.089]
  const p=(x:number,y:number,z:number)=>add(housing,[x,y,z])
  // The service trunk starts on a stepped lower bearer.
  g.loft(painted,[
    [.066,.441,.226,.046,.127],
    [.351,.541,.266,.039,.146],
    [.838,.547,.251,.029,.162],
    [1.399,.294,.187,.024,.261],
    [2.279,.216,.184,.038,.199],
    [2.466,.151,.139,.021,.144],
  ],[-.062,0,-.108],vertical)
  const v:V=[-.119,.364,.201]
  g.box(iron,v,[.681,.443,.211],.033)
  g.box(seal,add(v,[0,.012,.077]),[.612,.371,.099],.019)
  const lower=add(v,[0,.014,.131])
  g.box(pale,lower,[.533,.257,.066],.016)
  louvre(b,add(lower,[0,.021,.034]),.447,.136,7,painted)
  // Protective guide and the inner plate. Leave the dark slots between
  // the stainless pocket shuttles open, with a second roller behind.
  g.band(blackened,housing,-.263,.097,.811,0,.053,fine?54:18,front)
  g.band(iron,housing,-.229,-.074,.853,.688,.018,fine?56:20,front)
  g.band(edge,housing,.018,.13,.787,.735,.006,fine?56:20,front)
  g.band(painted,housing,.038,.162,.471,.194,.014,fine?48:20,front)
  g.band(carbon,housing,.131,.224,.359,.135,.023,n,front)
  g.band(lead,housing,.151,.255,.246,0,.012,n,front)
  g.band(black,housing,.209,.283,.212,0,.016,n,front)
  g.band(coldglass,housing,.243,.296,.174,0,.009,n,front)
  g.band(edge,housing,.293,.309,.117,.091,.003,n,front)
  g.band(lead,housing,.294,.305,.066,0,.004,n,front)
  const pt=(r:number,a:number,z:number)=>p(Math.cos(a)*r,Math.sin(a)*r,z)
  const sectors=14
  for(let i=0;i<sectors;i++){
    const a=tau*i/sectors-tau/4
    const q=pt(.611,a,.141)
    const c=(r:number,t:number,z:number)=>pt(r,a+t,z)
    // Each pocket has an upper keeper and a breech mark. The empty
    // detent under the drum is the only through chute.
    if(i!==0){
      const empty=i===8||i===6||i===5||i===12
      g.band(empty?lead:steel,q,-.057,.043,.107,0,.012,n,front)
      g.band(black,q,.032,.073,.088,0,.005,n,front)
      if(!empty){
        g.band(i===2?fire:pale,q,.059,.086,.072,0,.007,n,front)
        g.band(ink,q,.081,.091,.057,.041,.004,n,front)
        if(fine){
          for(let j=0;j<3;j++){
            const pin=add(q,[.021*Math.cos(tau*j/3),.021*Math.sin(tau*j/3),.083])
            g.band(lead,pin,0,.009,.008,0,.001,8,front)
          }
        }
      }
    }
    g.beam(carbon,c(.474,.218,.131),c(.756,.218,.131),.031,.083,.005)
    if(fine){
      socketHead(g,c(.436,0,.162),Z,.016)
      socketHead(g,c(.688,.218,.1725),Z,.009)
      g.beam(i===7?fire:edge,c(.251,-.014,.224),c(.317,-.014,.224),.012,.007)
      if(i!==3)g.beam(iron,c(.884,-.127,-.129),c(.884,.127,-.129),.119,.081,.008)
    }
  }
  // An asymmetric cast wrap follows the path from the heater to the
  // sealed store. An upper access cut breaks the run at eleven o'clock.
  for(const [i,[a1,a2]] of [[.267,.939],[1.027,1.517],[1.622,2.579],[2.658,3.682]].entries()){
    const m=i===1?painted:i===3?lead:pale
    const arc=fine?17:5
    sector(g,m,housing,[[-.168,.747],[-.143,.872],[-.087,.917],
      [.134,.907],[.179,.881],[.199,.788],[.183,.747]],
    arc,front,a1,a2)
    for(const a of [a1,a2]){
      const u:V=[Math.cos(a),Math.sin(a),0]
      const t:V=[-Math.sin(a),Math.cos(a),0]
      g.box(iron,pt(.834,a,.012),[.394,.166,.046],.011,[Z,u,t])
      if(fine){
        const q=pt(.84,a,.209)
        socketHead(g,q,Z,.023)
        scuff(g,pt(.784,a,.209),pt(.813,a+.004,.209),Z,.012,21+i)
      }
    }
  }
  // The issue receiver. An open lower half lets a gloved hand sweep a
  // disk out of the warm shoe. Stops are limited to the far corners.
  const shoe:V=[-.154,.761,.184]
  g.loft(blackened,[[-.13,.309,.232,.023],[.084,.298,.141,.037],[.132,.281,.093,.017]],
    shoe,front)
  g.box(iron,add(shoe,[0,-.124,.107]),[.551,.179,.221],.021)
  const slot=add(shoe,[0,.027,.141])
  g.box(black,slot,[.414,.087,.053],.014)
  g.box(amber,add(slot,[0,.023,.028]),[.351,.017,.009],.003)
  const tab=add(shoe,[0,-.021,.176])
  g.band(steel,tab,-.021,.007,.079,0,.009,n,vertical)
  g.band(pale,tab,.003,.016,.068,0,.004,n,vertical)
  g.band(ink,tab,.011,.02,.052,.033,.002,n,vertical)
  if(fine)for(const s of sides){
    const lug=add(shoe,[.246*s,-.013,.157])
    g.box(lead,lug,[.044,.111,.091],.007)
    anchor(b,add(lug,[0,0,.0455]),Z,.01)
    weep(g,add(lug,[0,0,.0455]),[.006,-.037,0],Z,.02,1+s)
  }
  iceEscrow(b)
  // Offset insulated reservation rail and card interlock.
  const rail:V=[.814,1.263,-.063]
  g.loft(iron,[
    [-.964,.131,.171,.039,-.085],[-.571,.242,.276,.046],
    [.383,.229,.283,.051],[.756,.151,.209,.034,-.091],
  ],rail,vertical)
  const panel=add(rail,[.016,.012,.236])
  g.box(blackened,panel,[.375,.973,.149],.021)
  g.box(pale,add(panel,[0,.078,.067]),[.327,.751,.087],.016)
  const card=add(panel,[0,.209,.113])
  g.box(black,card,[.284,.259,.074],.017)
  g.box(coldglass,add(card,[0,.021,.038]),[.247,.189,.029],.011)
  mark(b,add(card,[0,.041,.0525]),'206',.072,cool)
  g.box(lead,add(panel,[0,-.389,.069]),[.317,.127,.088],.013)
  const interlock=add(panel,[0,-.129,.111])
  g.band(black,interlock,-.026,.057,.123,0,.009,n,front)
  g.band(steel,interlock,.044,.092,.094,.061,.005,n,front)
  g.band(fire,interlock,.036,.096,.067,0,.005,n,front)
  if(fine){
    boltSet(g,add(panel,[0,.078,.1105]),.261,.691,.009)
    mark(b,add(panel,[0,-.389,.113]),'ISSUE',.051)
    g.box(ink,add(card,[0,-.039,.056]),[.147,.016,.011],.002)
    g.box(cool,add(card,[-.028,-.039,.062]),[.082,.012,.003])
    for(const s of sides)scuff(g,add(v,[.235*s,-.097,.164]),add(v,[.026*s,-.103,.164]),Z,.007,23+s)
  }
}

// Frost shield and the removable plate over the belt drive. A heated
// capillary runs the full length of the chute back to the motor core.
function iceEscrow(b:Bench) {
  const {g,fine}=b
  const casing=metal.enamel(0x343b3c)
  const n=fine?19:8
  const c:V=[.312,1.428,.171]
  g.loft(casing,[
    [-.668,.189,.119,.031,-.083,.032],
    [-.316,.317,.129,.046,.019,0],
    [.007,.379,.14,.041,.014,-.017],
    [.266,.28,.137,.029,.053,.012],
    [.827,.207,.112,.015,.143,.034],
  ],c,vertical)
  g.loft(lead,[
    [-.528,.148,.039,.014,-.083,.012],
    [-.264,.209,.041,.011,-.023,.003],[.11,.196,.042,.012,-.019,0],
    [.397,.117,.027,.011,.084,.039],
  ],add(c,[0,0,.13]),vertical)
  // Flat drive drum with keyed hub at the centre of the belt.
  const gear:V=[-.164,1.528,.254]
  g.band(casing,gear,-.087,.049,.181,0,.017,n,front)
  g.band(worn,gear,.038,.077,.134,0,.007,n,front)
  g.band(steel,gear,.063,.111,.077,0,.007,8,front)
  const brace=add(c,[-.039,.043,.133])
  g.beam(blackened,add(gear,[.082,.026,0]),brace,.182,.072,.016)
  g.box(iron,brace,[.313,.228,.089],.019)
  g.box(blackened,add(brace,[0,.019,.043]),[.271,.166,.019],.006)
  mark(b,add(brace,[.004,.037,.0525]),'LOCK',.048)
  g.box(amber,add(brace,[-.006,-.019,.052]),[.116,.014,.011],.002)
  if(fine){
    for(let j=0;j<7;j++){
      const t=tau*j/7+.019
      socketHead(g,add(gear,[.11*Math.cos(t),.11*Math.sin(t),.077]),Z,.012)
    }
    boltSet(g,add(brace,[0,.019,.0525]),.226,.118,.009)
  }
  const trunk:V=[.316,2.245,.019]
  g.loft(blackened,[
    [-.184,.192,.093,.036,-.021,.018],[-.078,.212,.182,.029,-.03,.016],
    [.177,.641,.238,.045,-.243,0],[.273,.576,.213,.031,-.306,.014],
  ],trunk,vertical)
  const sign:V=[-.039,2.346,.216]
  g.box(lead,sign,[1.141,.317,.131],.023)
  g.box(casing,add(sign,[0,.011,.07]),[1.053,.21,.042],.014)
  g.box(fire,add(sign,[-.371,.019,.089]),[.197,.172,.018],.004)
  mark(b,add(sign,[.106,.009,.091]),'RESERVE',.089)
  mark(b,add(sign,[-.364,.019,.098]),'2',.117)
  g.box(amber,add(sign,[.061,-.146,.029]),[.591,.044,.042],.007)
  formedTube(g,bronze,[[-.031,1.511,.284],[.107,1.511,.284],[.107,1.159,.284],
    [-.057,.954,.284],[-.057,.847,.284]],.029,.086,n)
  formedTube(g,seal,[[.38,1.854,.111],[.721,1.854,.111],[.721,2.298,.111],[.387,2.298,.111]],.049,.114,n)
  if(fine){
    gland(g,[.107,1.324,.284],Y,.029,n)
    gland(g,[.721,2.067,.111],Y,.049,n)
    for(const s of sides){
      const pos=add(sign,[s*.482,.007,.091])
      socketHead(g,pos,Z,.016)
      if(s<0)scuff(g,pos,add(pos,[.059,-.057,0]),Z,.012,27,steel)
    }
    const hub=add(gear,[.003,-.006,.111])
    g.box(black,hub,[.051,.019,.008],.001)
  }
  const rail:V=[.667,1.16,-.35]
  g.box(black,rail,[.312,1.177,.136],.023)
  for(const t of sides){
    const foot=add(rail,[0,.449*t,-.059])
    g.box(steel,foot,[.401,.112,.031],.005)
    if(fine)for(const s of sides)socketHead(g,add(foot,[.154*s,0,-.0155]),aft[0],.014)
  }
  const connector:V=[-.112,.616,-.316]
  g.box(painted,connector,[.561,.491,.127],.047)
  g.band(blackened,connector,.028,.107,.193,0,.023,n,aft)
  g.band(bronze,connector,.072,.119,.121,.063,.008,n,aft)
  g.band(iron,connector,.078,.117,.051,0,.009,7,aft)
  if(fine)for(let j=0;j<6;j++){
    const t=tau*j/6
    socketHead(g,add(connector,[.15*Math.cos(t),.15*Math.sin(t),-.107]),aft[0],.013)
  }
}

// Badlands. No exposed readers. Tokens from a gravity-fed escrow are
// released only when the counterpoise rests on the stamped detent. The
// worn face and the change pan are separate so grit can fall between.
const rust=metal.enamel(0x6a4431)
const manganese=metal.satin(0x524136)
const sand=metal.grit(0x94816a)
const brick=metal.ceramic(0x7d5542)

function desert(b:Bench){
  const {g,fine}=b
  const n=fine?24:9
  // Rear support and load path for the balance knife.
  const post:V=[-.184,0,-.209]
  g.loft(asphalt,[
    [.046,.393,.203,.039,.112],[.243,.419,.23,.024,.098],
    [.99,.243,.154,.019],[1.984,.134,.114,.021,-.016,-.034],
    [2.331,.229,.146,.018,-.041],
  ],post,vertical)
  for(const s of sides){
    const pos:V=[-.18+.266*s,1.411,-.207]
    g.beam(iron,add(pos,[.318*s,-.807,.011]),add(pos,[-.163*s,.679,.016]),.121,.106,.013)
    if(fine){
      const y=.998
      const p:V=[-.179+.41*s,y,-.128]
      g.box(blackened,p,[.171,.173,.197],.009)
      socketHead(g,add(p,[0,0,.0985]),Z,.023)
    }
  }
  const sill:V=[-.044,.517,-.008]
  g.loft(rust,[
    [-.922,.089,.309,.024,.028],[-.486,.179,.322,.029,.011],
    [.372,.132,.274,.036],[.936,.203,.314,.022,.022],
  ],sill,lateral)
  // Clay ballast in a steel shroud below the weigh beam.
  cast(g,sand,[.416,.311,.278],front,.966,.611,.581,fine,
    {batter:[.129,.044],lot:39,ties:[3,2],pitch:.054})
  g.box(manganese,[.427,.612,.059],[.919,.072,.572],.011)
  g.box(iron,[.38,.287,.291],[.478,.233,.073],.021)
  g.box(ink,[.38,.291,.329],[.396,.185,.023],.004)
  mark(b,[.38,.302,.3405],'TARE',.063)
  if(fine)for(const t of sides)anchor(b,[.38+.162*t,.272,.3405],Z,.013)
  const upper:V=[-.171,2.293,-.066]
  g.loft(manganese,[
    [-.876,.067,.191,.027,-.071,0],[-.642,.141,.277,.041,-.039,.031],
    [.236,.198,.317,.037,.091,.054],[1.102,.104,.199,.018,.009,.026],
  ],upper,lateral)
  // Sintered sunshade with a chipped replacement fin.
  for(let i=0;i<8;i++){
    const x=-.894+.234*i
    const slope=i>5?-.063:-.119
    const h=2.428+.084*Math.sin(.571*i)
    g.loft(i===4?ink:shade(brick,.79+.24*Math.cos(3.849*i)),[
      [-.324,.111,.027,.006,0,h],[-.186,.107,.037,.011,0,h+.017],
      [.181,.113,.034,.011,-.021,h+slope*.66],[.37,.097,.024,.006,-.029,h+slope],
    ],[x,0,0],front)
    if(fine){
      const q:V=[x-.029,h+slope,.348]
      g.box(blackened,q,[.059,.091,.057],.004)
      anchor(b,add(q,[0,0,.0285]),Z,.009)
    }
  }
  const fulcrum:V=[-.146,1.889,.052]
  g.box(ink,add(fulcrum,[0,.046,-.121]),[.389,.54,.443],.043)
  g.band(lead,fulcrum,-.093,.221,.197,0,.018,n,front)
  g.band(blackened,fulcrum,.202,.267,.153,0,.014,n,front)
  g.band(bronze,fulcrum,.227,.316,.089,0,.009,8,front)
  // Hand-indexed graduated arcs mark the full and empty stops.
  sector(g,iron,fulcrum,[[.123,.219],[.173,.267],[.191,.263],[.191,.219]],
    fine?31:12,front,.664,2.558)
  const arc=(a:number,r:number,d:number)=>add(fulcrum,[r*Math.cos(a),r*Math.sin(a),d])
  g.beam(fire,arc(1.237,.092,.284),arc(1.23,.278,.202),.036,.021,.005)
  if(fine){
    for(let i=0;i<21;i++){
      const a=.702+.089*i
      g.beam(i===6?ochre:chalk,arc(a,i%4?.24:.226,.192),arc(a,.26,.192),.004,.006)
    }
    for(let j=0;j<5;j++){
      const a=tau*j/5+.166
      socketHead(g,arc(a,.124,.267),Z,.013)
    }
  }
  // Slightly raised towards the supply side under the weight of the pan.
  g.beam(iron,[-.953,1.822,.208],[.663,1.956,.208],.106,.069,.013)
  g.beam(blackened,[-.882,1.767,.207],[.592,1.889,.207],.024,.106,.003)
  for(const [x,y] of [[-.697,1.841],[.371,1.932]]){
    const c:V=[x,y,.204]
    g.band(black,c,-.097,.078,.124,0,.012,n,front)
    g.band(bronze,c,.056,.117,.088,.031,.008,n,front)
    g.band(lead,c,.073,.134,.046,0,.005,8,front)
  }
  // The sliding weight sits forward of its graduated beam.
  const mass:V=[.331,1.414,.057]
  g.loft(sand,[
    [-.298,.163,.131,.027],[-.094,.201,.156,.046],[.262,.14,.116,.026],
  ],mass,vertical)
  for(const t of sides){
    const strap=add(mass,[0,.163*t,0])
    g.box(blackened,strap,[.39,.068,.344],.013)
    g.pipe(iron,add(strap,[.161*t,.023,.122]),[.371,1.927,.208],.019,n)
    if(fine)for(const s of sides)socketHead(g,add(strap,[.143*s,0,.172]),Z,.013)
  }
  const pan:V=[-.672,.793,.132]
  g.loft(iron,[
    [-.127,.213,.139,.033],[-.059,.274,.206,.014],[.038,.281,.27,.019],
  ],pan,vertical)
  g.box(blackened,add(pan,[0,.043,0]),[.484,.03,.439],.016)
  for(const s of sides){
    const grip=add(pan,[.272*s,.041,.072])
    g.box(bronze,grip,[.076,.162,.114],.011)
    g.pipe(manganese,add(grip,[0,.059,0]),[-.697+.031*s,1.83,.204],.019,n)
    if(fine){
      socketHead(g,add(grip,[0,0,.057]),Z,.016)
      g.band(lead,grip,.037,.144,.031,.014,.006,10,vertical)
    }
  }
  for(let j=0;j<5;j++){
    const r=j===4?.052:.029
    const p=add(pan,[(j%3-1)*.086,.063,.102-.122*Math.floor(j/3)])
    g.band(j===3?edge:bronze,p,-.006,.01,r,.007,.003,8,vertical)
    if(fine)g.band(casingColor,p,.009,.013,r*.776,r*.619,.001,11,vertical)
  }
  hopper(b)
  dashpot(b)
}
const casingColor=metal.satin(0x544a39)

// The old weigh beam was enclosed for dust control. Its guarded end
// drives a sliding cut-off in the scrip magazine on the right. The short
// arm can still be inspected through the front access opening.
function hopper(b:Bench){
  const {g,fine}=b,n=fine?19:8
  const paint=metal.enamel(0x3f4240)
  const pit:V=[.839,1.278,.021]
  g.loft(paint,[
    [-.736,.209,.227,.023],[-.482,.158,.187,.029],
    [-.165,.183,.229,.048],[.119,.184,.229,.046],
    [.418,.229,.253,.022],[.792,.204,.263,.023],
  ],pit,vertical)
  const c=(x:number,y:number,z:number)=>add(pit,[x,y,z])
  g.box(blackened,c(.019,.703,0),[.457,.111,.583],.014)
  g.box(iron,c(.067,.271,.205),[.303,.646,.142],.013)
  g.box(black,c(.083,.301,.281),[.226,.513,.049],.019)
  const pockets=fine?8:5
  for(let j=0;j<pockets;j++){
    const q=c(.083,.113+j*.379/(pockets-1),.303)
    g.box(j===4?ochre:worn,q,[.163,.033,.061],.005)
    if(fine){
      g.box(blackened,add(q,[-.029,0,.031]),[.052,.011,.008])
      socketHead(g,add(q,[.052,0,.0305]),Z,.008)
    }
  }
  const gate=c(-.074,-.211,.187)
  g.box(lead,gate,[.293,.307,.196],.019)
  g.box(ink,add(gate,[-.008,-.031,.093]),[.211,.178,.084],.013)
  g.band(black,add(gate,[0,-.028,.117]),0,.042,.064,0,.006,n,front)
  g.band(bronze,add(gate,[0,-.028,.147]),0,.047,.042,0,.007,6,front)
  if(fine){
    g.box(chalk,add(gate,[-.013,.095,.099]),[.173,.027,.006],.001)
    for(const s of sides){
      const p=add(gate,[s*.119,-.071,.098])
      socketHead(g,p,Z,.012)
      weep(g,p,[-.004,-.049,0],Z,.021,s)
    }
  }
  // Embossed dust covers are pressed around the moving follower.
  const casing:V=[.444,1.705,.314]
  g.loft(blackened,[
    [-.608,.109,.047,.017,.068,0],[-.451,.213,.066,.017,.028],
    [.081,.222,.078,.014,.009],[.221,.283,.067,.011,.027,-.018],
    [.562,.181,.049,.012,.064,.017],
  ],casing,vertical)
  const pin=add(casing,[.011,-.127,.074])
  g.band(bronze,pin,-.022,.013,.118,0,.007,n,front)
  g.band(iron,pin,.007,.026,.089,0,.004,n,front)
  g.band(edge,pin,.021,.041,.041,0,.006,6,front)
  shift(b,add(casing,[.023,.229,.055]),'14',stained)
  const bar:V=[-.02,1.17,.097]
  g.box(iron,bar,[.343,.566,.222],.022)
  g.box(rust,add(bar,[.008,.037,.101]),[.286,.397,.082],.009)
  g.box(black,add(bar,[0,.106,.149]),[.192,.173,.044],.011)
  mark(b,add(bar,[0,.123,.171]),'MIN',.047)
  g.box(amber,add(bar,[.009,.063,.171]),[.101,.017,.008])
  const trim=add(bar,[0,-.077,.141])
  g.band(blackened,trim,-.031,.076,.066,0,.009,n,front)
  g.box(steel,add(trim,[0,0,.077]),[.066,.031,.033],.005)
  // Gravity escapement under the scale. The trough can be exchanged
  // from the rear, without detaching the knife bearings.
  const tube:V=[-.048,.553,.302]
  g.box(blackened,tube,[1.367,.16,.087],.013)
  g.box(lead,add(tube,[.142,-.003,.041]),[.997,.102,.067],.009)
  for(const t of sides){
    const p=add(tube,[.622*t,.028,.051])
    g.band(casingColor,p,-.027,.032,.071,0,.008,n,front)
    g.band(bronze,p,.019,.058,.037,0,.004,7,front)
    if(fine){
      const q=add(tube,[.402*t,.061,.004])
      g.box(worn,q,[.059,.047,.163],.008)
      socketHead(g,add(q,[0,.0235,0]),Y,.014)
    }
  }
  g.box(black,add(tube,[.073,.003,.071]),[.466,.077,.029],.003)
  mark(b,add(tube,[.073,.003,.0855]),'SHIFT 6',.043)
  const sign:V=[.386,2.155,.279]
  g.box(ink,sign,[1.259,.289,.154],.018)
  g.box(iron,add(sign,[.011,.013,.066]),[1.214,.24,.061],.009)
  g.box(blackened,add(sign,[0,.021,.092]),[1.128,.173,.027],.008)
  mark(b,add(sign,[0,.027,.1055]),'PAY OFFICE',.086)
  if(fine){
    for(const t of sides){
      const p=add(sign,[.524*t,.021,.1055])
      socketHead(g,p,Z,.012)
      weep(g,p,[.003,-.066,0],Z,.017,9-t)
    }
    // Off-centre grease point and the soldered upper service return.
    const point=add(sign,[.104,.172,-.172])
    g.box(iron,point,[.239,.231,.208],.011)
    const q=add(point,[.021,.061,.102])
    g.band(edge,q,-.023,.058,.044,0,.004,7,front)
    g.band(ink,q,.047,.071,.029,0,.003,10,front)
    weld(g,add(tube,[-.561,.056,.0435]),add(tube,[-.44,.056,.0435]),Z,.005,71)
    for(const s of sides)for(const t of sides){
      const pos=add(bar,[.122*s,.037+.168*t,.142])
      socketHead(g,pos,Z,.011)
    }
  }
  // Separate cover plates on the wall side join at the mounting frame.
  for(const s of sides){
    const p:V=[s*.517,1.153,-.277]
    g.box(worn,p,[.097,1.256,.169],.009)
    g.box(blackened,add(p,[0,.113,-.101]),[.069,.764,.053],.007)
    if(fine)for(const t of sides){
      const q=add(p,[0,t*.315+.117,-.1275])
      socketHead(g,q,aft[0],.013)
    }
  }
}

// Damped payout. The end of the bleed pipe is rigid for the first
// length, flexible where it crosses the eye of the oscillating rocker.
function dashpot(b:Bench){
  const {g,fine}=b,n=fine?18:8
  const c:V=[-.726,1.96,-.054]
  const p=(x:number,y:number,z:number)=>add(c,[x,y,z])
  g.box(casingColor,c,[.196,.329,.253],.017)
  g.box(blackened,p(0,.162,.009),[.328,.114,.294],.009)
  g.band(iron,p(.004,-.072,.04),-.209,.209,.096,0,.009,n,lateral)
  for(const t of sides){
    const at=p(.192*t,-.072,.04),ax=t<0?left:right
    g.band(bronze,at,-.019,.041,.11,0,.008,n,ax)
    g.band(blackened,at,.039,.071,.063,0,.005,7,ax)
    if(fine)for(let i=0;i<5;i++){
      const a=tau*i/5
      socketHead(g,add(at,[.041*t,.078*Math.sin(a),.078*Math.cos(a)]),ax[0],.012)
    }
  }
  g.pipe(worn,p(-.209,-.184,.04),p(-.209,-.027,.04),.028,n)
  const cylinder=p(-.209,-.398,.04)
  g.band(black,cylinder,-.137,.283,.073,0,.008,n,vertical)
  g.band(lead,cylinder,-.259,.089,.031,0,.009,n,vertical)
  g.band(iron,cylinder,-.158,-.076,.091,.063,.008,n,vertical)
  g.band(rust,cylinder,.016,.134,.076,.064,.005,n,vertical)
  g.box(ink,add(cylinder,[0,-.274,0]),[.151,.105,.153],.011)
  g.beam(lead,add(cylinder,[0,-.281,-.066]),[-.368,1.291,-.164],.075,.063,.006)
  formedTube(g,bronze,[p(-.107,.128,-.068),p(-.311,.128,-.068),
    p(-.311,-.184,-.068),p(-.311,-.184,.038),p(-.196,-.184,.038)],.015,.046,n)
  const wire:V[]=[[.916,.898,-.114],[1.069,.898,-.114],[1.069,.691,-.114],[.913,.691,-.114]]
  formedTube(g,iron,wire,.031,.071,n)
  g.box(blackened,[1.018,.796,-.14],[.084,.294,.119],.011)
  if(fine){
    gland(g,p(-.311,-.091,-.068),Y,.015,16)
    for(const s of sides){
      anchor(b,p(.117*s,.155,.156),Z,.013)
      const q=add(cylinder,[s*.059,-.3265,.017])
      anchor(b,q,down[0],.012)
      const top=add(cylinder,[s*.314,-.776,-.163])
      if(s>0)g.pipe(bronze,top,add(top,[.082,.3,0]),.029,n)
    }
    gland(g,[1.069,.787,-.114],Y,.031,n)
    const anchorPoint:V=[1.06,.799,-.181]
    socketHead(g,anchorPoint,X,.013)
    const bead:V=[-.338,1.481,-.122]
    g.box(iron,bead,[.109,.124,.242],.007)
    socketHead(g,add(bead,[0,0,.121]),Z,.018)
  }
}
