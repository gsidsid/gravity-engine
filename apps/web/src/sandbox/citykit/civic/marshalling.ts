import { formedTube, metal, milled } from '../../port/metalwork'
import { type V, add, tau, unit, X, Z } from '../../vessel/geometry'
import { yard } from '../mobility/coachwork.ts'
import { at, clock, die, rect, screw, top } from '../mobility/machining.ts'
import { chip, fretting, rust } from '../mobility/yardwear.ts'
import { type Job, forward, place, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, rubber, tint, zinc } from './joinery.ts'
import { apron, drain, tactile } from './hardscape.ts'
import { dial, handwheel, spigot } from './millwork.ts'
import { glassEye, legend, request, serial } from './shiftPlates.ts'
import { noise, scar, stepWear } from './wear.ts'
import { oldCoat, peatStain, saltRime, stains } from './mineral.ts'

const shale=metal.grit(0x474641)
const cast=metal.grit(0x626057)
const oil=metal.grit(0x332f28)
const iron=metal.satin(0x454849)
const steel=metal.satin(0x636767)
const nickel=metal.satin(0x777b72)
const plate=metal.carbon(0x333838)
const roof=metal.satin(0x4a504c)
const copper=metal.satin(0x775544)
const timber=metal.grit(0x534337)
const brown=metal.grit(0x64513c)
const pine=metal.enamel(0x43504a)
const stripe=metal.enamel(0x8d4937)
const oldWhite=metal.grit(0xaca78e)
const caution=metal.enamel(0x9b713e)
const inactive=metal.glass(0x192628)
const red=metal.optic(0xc95a38)
const laminate=metal.grit(0x766a57)

// Raised line-side warning blade on an oil bath shaft. The discoloured
// nose is reinforced around the pin. The short end takes a steel weight
// to keep the raised barrier at rest under a loss of power.
function blade(job:Job,x:number,s:number,z:number) {
  const {g,fine}=job
  const y=yard(job.w,job.theme,fine)
  const a=clock(forward,s>0?.985:Math.PI-.985)
  const p:V=[x*s,1.197,z]
  const q=(u:number,v:number,d:number)=>at(p,a,u,v,d)
  const shape:[number,number][]=[[-.837,-.058],[-.663,-.115],[.133,-.117],[1.399,-.082],[1.469,-.033],
    [1.458,.066],[.292,.114],[-.626,.113],[-.834,.046]]
  die(job,plate,p,a,shape,.103,.033,fine?3:1)
  die(job,pine,q(.612,0,.014),a,rect(1.573,.144),.027,.018,fine?3:1)
  for(let i=0;i<6;i++) {
    const u=.141+.209*i
    const k=clock(a,.24)
    die(job,i%2===0?oldWhite:stripe,q(u,0,.02),k,rect(.188,.119),.011,.007,1)
    if(fine) {
      const t=q(u,-.01,.02)
      fretting(y,t,k,.11,.057,9,9173+i)
      chip(y,q(u,.031,.02),k,.048,.031,12+i)
    }
  }
  die(job,caution,q(1.371,0,.023),a,rect(.079,.108),.044,.011)
  g.pipe(zinc,q(1.393,0,-.103),q(1.396,0,.049),.027,8)
  g.box(iron,q(-.691,-.008,.017),[.148,.303,.27],.026,a)
  g.box(steel,q(-.703,-.011,.091),[.043,.273,.194],.012,a)
  g.pipe(iron,add(p,[0,0,-.431]),add(p,[0,0,.119]),.076,12)
  g.band(pine,p,.019,.124,.177,0,.019,14,forward)
  g.band(copper,p,.097,.153,.117,.054,.012,13,forward)
  g.band(zinc,p,.111,.178,.064,0,.009,8,forward)
  if(fine) {
    for(const s of signs) {
      screw(job,q(-.693,s*.079,.1125),a,.019)
      screw(job,q(.112*s,0,.124),a,.013)
    }
    for(let i=0;i<6;i++) {
      const u=tau*(i+.141)/6
      fastener(g,add(p,[.134*Math.cos(u),.134*Math.sin(u),.124]),.014)
    }
    rust(y,q(-.719,.013,.1125),a,.096,.046,179)
  }
}

// A treadle-operated crossing, rebuilt in places with salvaged rail web.
// The original shunting lights still stand behind the replacement arm.
// Lift chains, stop hinges and the brake box face the service shoulder.
function millGate(job:Job) {
  const {g,fine}=job
  const y=yard(job.w,job.theme,fine)
  apron(job,5.826,3.237,.613)
  // One worn timber infill between the two flange channels. Each board
  // has its own split pins and an irregular oil mark under the wheel path.
  for(let j=0;j<11;j++) {
    const x=(j-5)*.186
    const p:V=[x,.043,.038]
    const finish=tint(j===6?brown:timber,.833+.296*noise(j+4.182))
    g.box(finish,p,[.181,.017,1.067],.004)
    if(fine) {
      for(const d of signs) {
        const u:V=[x+.053*d,.0515,d*.317]
        g.band(iron,u,-.004,.001,.016,0,.002,7,vertical)
        fretting(y,[x,.0515,.301*d],clock(top,Math.PI/2),.254,.103,12,j+61*d)
        scar(job,[x,.0515,d*.329-.104],X,Z,.134,.196,j*d,oil)
      }
      if(j===3||j===7)serial(job,[x,.0515,.039],'F2',.051,top,oldWhite)
    }
  }
  for(const d of signs) {
    const z=.035+d*.589
    g.box(plate,[0,.041,z],[5.149,.018,.151],.004)
    g.box(steel,[0,.048,z+.037*d],[5.102,.011,.057],.003)
    g.box(rubber,[0,.048,z-.038*d],[5.119,.014,.043],.002)
    if(fine)for(let i=0;i<12;i++) {
      const x=(i-5.5)*.399
      g.box(i%4===1?oxide:iron,[x,.049,z],[.064,.017,.129],.003)
      chip(y,[x,.0575,z+.023],top,.043,.036,302+i)
    }
  }
  tactile(job,0,.923,6)
  drain(job,0,-.919,2.091)
  for(const s of signs) {
    const p=(u:number,v:number,z:number):V=>[u*s,v,z]
    const left=s<0
    const toe=p(1.693,.132,-.184)
    slab(g,shale,toe,1.1,.213,1.241,.131)
    slab(g,iron,p(1.654,.263,-.101),.843,.114,.938,.106)
    for(const d of signs) {
      g.box(steel,p(1.482,.317,.173*d),[.451,.091,.129],.018)
      g.pipe(plate,p(1.521,.293,.143*d-.362),p(1.428,2.426,-.417),.058,9)
      if(fine)for(const m of [1.312,1.642])fastener(g,p(m,.3625,.173*d),.016,true)
    }
    // Signal castings have an offset dial, not just two discs glued to
    // the top of a post. Long curved cowls shield the glass from rain.
    g.pipe(iron,p(1.438,.23,-.471),p(1.426,2.26,-.412),.103,11)
    const anchor=p(1.438,2.137,-.133)
    die(job,pine,anchor,forward,[[-.216,-.297],[-.154,-.399],[.141,-.399],[.219,-.329],
      [.237,.259],[.157,.419],[-.137,.428],[-.219,.317]],.312,.071,fine?4:2)
    for(const j of signs) {
      const q=p(1.433,2.158+.19*j,-.131)
      glassEye(job,q,.169,j>0,true)
    }
    milled(g,steel,p(1.443,1.697,-.303),.32,.127,.318,.033,.013)
    legend(job,p(1.44,1.697,-.139),left?'W 04':'E 04',.272,.081)
    if(fine) {
      g.pipe(iron,p(1.441,2.115,-.345),p(1.674,2.116,-.344),.057,7)
      for(const d of signs) {
        const z=-.297+.089*d
        const side=place(job,p(1.642,0,z),s*Math.PI/2)
        g.box(iron,p(1.642,2.166,z),[.091,.481,.096],.011)
        fastener(side.g,[0,2.28,.0455],.011)
      }
      rust(y,p(1.439,1.821,-.133),forward,.127,.065,3+s)
      cord(g,cable,p(1.524,1.888,-.311),p(1.78,1.612,-.433),
        p(1.737,1.394,-.401),p(1.522,1.113,-.341),.018,11)
    }
    // Exposed drive, brake fluid line and hand-operated safety latch.
    g.box(plate,p(1.964,.753,.083),[.434,.986,.494],.061)
    milled(g,pine,p(1.977,.881,.162),.478,.746,.434,.073,.021)
    g.pipe(steel,p(1.954,1.191,-.117),p(1.97,1.197,.298),.154,13)
    blade(job,1.959,s,.519)
    milled(g,iron,p(1.361,.735,.193),.386,.873,.3,.056,.023)
    request(job,p(1.355,1.03,.423),false)
    legend(job,p(1.359,.753,.348),left?'SHUNT':'YARD 4',.294,.079)
    for(let j=0;j<4;j++) {
      const z=.359+.0012*j
      g.box(roof,p(1.387,.403+j*.039,z),[.196,.018,.057],.006)
    }
    formedTube(g,oxide,[p(1.39,1.081,.11),p(1.395,1.313,.096),p(1.741,1.477,.083),p(2.01,1.111,.151)],.029,.092,9)
    g.box(steel,p(1.669,.678,.107),[.436,.136,.107],.016)
    if(fine) {
      stains(job,p(1.376,.566,.343),.226,.231,1.61+s)
      stains(job,p(1.943,.849,.379),.244,.226,1.379+s)
      spigot(job,p(1.967,.692,.386),.073)
      for(const d of signs) {
        const u=1.971+.164*d
        fastener(g,p(u,.604,.379),.021)
        fastener(g,p(u,.901,.379),.014)
      }
    }
    // Wood and cable line-side railing returns to its own footplate.
    const post=p(2.553,.129,-.433)
    slab(g,cast,post,.447,.219,1.27,.098)
    for(const d of signs) {
      const z=-.417+.409*d
      g.box(brown,p(2.539,.631,z),[.158,1.093,.17],.017)
      for(const h of [.247,.643,1.11]) {
        g.box(iron,p(2.539,h,z),[.197,.106,.203],.009)
        if(fine)fastener(g,p(2.539,h,z+.1015),.024)
      }
      if(d>0)for(const h of [.424,.699,.972])g.pipe(cable,p(2.54,h,z),p(2.54,h,-.838),.011,6)
    }
    g.box(timber,p(2.537,1.164,-.417),[.188,.104,1.119],.021)
    g.beam(iron,p(2.512,.351,-.537),p(2.034,.871,-.049),.067,.093,.011)
    if(left) {
      // The alarm clapper hangs in the bell, fed by a salvaged terminal
      // strip at the back of the left motor housing.
      const bell=p(2.421,1.39,-.668)
      g.pipe(iron,p(2.481,.197,-.683),p(2.429,1.563,-.675),.071,11)
      g.turn(copper,bell,[[-.078,.12],[-.078,.159],[-.054,.157],[.009,.123],
        [.078,.103],[.123,.043],[.119,0]],fine?18:10,vertical)
      g.band(plate,bell,.103,.159,.081,0,.019,9,vertical)
      g.pipe(oxide,p(2.402,1.421,-.663),p(2.342,1.225,-.491),.012,6)
      g.pipe(oxide,p(2.323,1.223,-.479),p(2.361,1.232,-.492),.033,8)
      g.box(pine,p(2.411,.809,-.491),[.411,.316,.354],.026)
      g.box(iron,p(2.407,.821,-.307),[.367,.231,.079],.019)
      if(fine) {
        for(let j=0;j<5;j++) {
          const u=2.289+.061*j
          g.pipe(j===1?oxide:plate,p(u,.817,-.315),p(u,.817,-.247),.024,7)
          cord(g,cable,p(u,.82,-.251),p(u,.48,-.21),
            p(2.271,.399-.036*j,-.15),p(2.106,.554,-.051),.012,10)
        }
      }
      g.box(iron,p(2.494,.879,.123),[.361,.319,.171],.019)
      legend(job,p(2.493,.914,.215),'GATE 04',.333,.114)
      serial(job,p(2.493,.792,.2085),'LOCK OUT',.031)
      if(fine)stains(job,p(2.479,.827,.2085),.171,.068,.782)
    }
    // The exposed wheel guard is tied to the motor bed. A yellow
    // undercoat shows beneath the replacement sacrificial face.
    const hoop=[p(1.326,.041,.814),p(1.313,.374,.838),p(1.613,.426,.823),
      p(2.168,.411,.765),p(2.319,.347,.535),p(2.311,.121,.344)]
    formedTube(g,plate,hoop,.047,.127,11)
    g.box(iron,p(1.322,.091,.815),[.243,.136,.219],.021)
    g.box(iron,p(2.307,.117,.361),[.297,.187,.198],.021)
    g.beam(caution,p(1.473,.388,.829),p(1.812,.406,.809),.081,.07,.011)
    if(fine) {
      for(const d of signs) {
        fastener(g,p(1.331+.083*d,.159,.861),.016,true)
        fastener(g,p(2.543,1.216,-.417+.41*d),.021,true)
        stepWear(job,p(2.539,1.216,-.512+.141*d),.107,.171,s*.824+d+.829)
      }
      for(let j=0;j<6;j++) {
        const x=(1.286+j*.157)*s
        const t=x*.377
        const w=.041+.029*noise(t+7.617)
        chip(y,[x,.2385,.365],top,w,.041,117+j)
      }
      serial(job,p(1.429,.04,.978),'HOLD',.144,top,oldWhite)
      g.box(caution,p(1.468,.043,.746),[.554,.009,.048])
      for(let j=0;j<3;j++) {
        g.pipe(iron,p(1.32+.293*j,.417,.83-.021*j),p(1.379+.293*j,.411,.826-.022*j),.052,9)
        fretting(y,p(1.985,.851-.036*j,.379),forward,.271,.027,7,j+s*521)
        chip(y,p(1.451,.861-.06*j,.343),forward,.066,.034,j*661+s)
      }
      stains(job,p(1.326,.131,.9245),.159,.071,.628+s,oldCoat)
      for(const d of signs) {
        const view=place(job,p(1.964,0,.083),d*Math.PI/2)
        const q:V=[0,.46,.221]
        legend(view,q,'04',.137,.074)
        stains(view,[.006,.511,.217],.239,.18,1.813+d)
      }
    }
  }
}

const enamel=metal.enamel(0x4f626c)
const salt=metal.ceramic(0x767f7e)
const chill=metal.satin(0x434f55)
const cold=metal.grit(0x696f6f)
const visor=metal.glass(0x34454c)
const blue=metal.enamel(0x415663)

// Snow-melt strips span the crossing inside an air curtain. The beam
// between the heads provides 2.20 m clear passage above the wearing plates.
// Its lower return is open along the entire central length.
function driftShed(job:Job) {
  const {g,m,fine}=job
  const y=yard(job.w,job.theme,fine)
  slab(g,plate,[0,.014,0],5.341,.028,3.146,.594)
  slab(g,cold,[0,.026,-.028],5.121,.026,2.943,.479)
  for(const s of signs) {
    const z=s*1.271
    tactile(job,0,z,6)
    for(let k=0;k<3;k++) {
      const u=(1.144+.077*k)*s
      g.box(iron,[u,.041,.007],[.037,.014,2.593],.005)
    }
  }
  for(let i=0;i<7;i++) {
    const z=.308*(i-3)
    g.box(plate,[0,.039,z],[2.268,.013,.299],.004)
    for(const s of signs) {
      const x=.565*s
      g.box(i===3?steel:tint(salt,.819+.16*noise(i+s)),[x,.044,z],[1.112,.011,.272],.004)
      if(fine) {
        for(let j=0;j<6;j++) {
          const u=(j-2.5)*.168+x
          for(const d of signs) {
            g.beam(iron,[u,.049,z-.076*d],[u+.067*d,.05,z+.02*d],.004,.021,.001)
          }
        }
        chip(y,[x,.0495,z+.044],top,.144,.079,31+i*s)
        stepWear(job,[x+.11,.0495,z-.11],.602,.127,13+s*i)
        for(const d of signs)screw(job,[x+.49*d,.0495,z],top,.017)
      }
    }
  }
  for(const s of signs) {
    const p=(x:number,v:number,z:number):V=>[x*s,v,z]
    // Fan banks cant away from the person in the lane. Side glazing
    // is retained behind the gasket under an overlapping steel shoe.
    slab(g,iron,p(1.885,.117,-.013),1.328,.183,2.447,.346)
    g.loft(chill,[[.107,1.061,.404,.227],[.289,1.082,.431,.245],[.627,.891,.299,.193],
      [1.012,.733,.266,.179],[1.587,.601,.221,.139],[2.284,.516,.16,.083]],p(1.573,0,-.119),vertical)
    g.loft(enamel,[[.196,.41,.207,.127],[.429,.36,.264,.111],[1.25,.274,.198,.097],
      [2.013,.391,.214,.113],[2.423,.571,.254,.122]],p(1.382,0,.211),vertical)
    g.box(blue,p(1.512,2.373,-.037),[.757,.409,1.051],.096)
    g.box(steel,p(1.547,2.572,-.031),[.677,.071,.826],.024)
    // Stack of stepped signal hoods. The recesses and light guides
    // are horizontal to prevent drifting snow from packing the slot.
    const q=p(1.41,1.768,.592)
    die(job,iron,q,forward,rect(.481,.733),.294,.067,fine?4:2)
    die(job,plate,add(q,[0,0,.027]),forward,rect(.402,.621),.043,.051,fine?3:2)
    for(let j=0;j<3;j++) {
      const v=1.587+.18*j
      const lit=j===2
      const box=p(1.412,v,.683)
      die(job,steel,box,forward,rect(.384,.146),.119,.027,fine?3:1)
      die(job,inactive,p(1.413,v,.696),forward,rect(.321,.099),.021,.015,2)
      for(let k=0;k<4;k++) {
        const u=1.413+(k-1.5)*.073
        g.box(lit?red:j===1?blue:inkGlass,p(u,v,.696),[.064,.069,.017],.006)
      }
      g.box(j===0?blue:enamel,p(1.412,v+.079,.663),[.41,.027,.193],.009)
      if(fine)for(const d of signs)fastener(g,p(1.412+d*.172,v,.683),.009)
    }
    legend(job,p(1.423,2.338,.492),s>0?'BAY 12':'BAY 13',.436,.113)
    milled(g,blue,p(1.453,1.123,.589),.437,.437,.191,.049,.014)
    request(job,p(1.417,1.116,.76),true)
    g.box(plate,p(1.473,.614,.793),[.447,.479,.401],.054)
    g.box(steel,p(1.47,.607,.991),[.384,.333,.041],.017)
    g.box(blue,p(1.47,.618,1.012),[.296,.279,.027],.011)
    for(let k=0;k<6;k++)g.box(blackened,p(1.467,.527+k*.04,1.031),[.217,.021,.019],.004)
    for(const d of signs) {
      g.pipe(oxide,p(1.471+d*.116,.799,.871),p(1.439+d*.114,1.116,.551),.026,9)
      if(fine)for(const v of [.491,.724])fastener(g,p(1.47+.167*d,v,1.0115),.012)
    }
    // Trip the screen and the entire fan cartridge slides outboard.
    const slide=place(job,p(1.891,0,-.128),s*Math.PI/2)
    const u=slide.g
    const f=slide.fine
    u.box(enamel,[0,.555,.209],[1.766,.578,.664],.081)
    u.box(iron,[0,.621,.527],[1.406,.396,.087],.027)
    const n=f?13:7
    for(let i=0;i<n;i++) {
      const a=(i-(n-1)*.5)*1.279/n
      u.beam(plate,[a-.026,.457,.568],[a+.021,.772,.593],.034,.061,.007)
    }
    for(const k of signs) {
      const z=k*.79
      u.beam(iron,[z,.266,.213],[z*.707,1.7,.069],.131,.123,.014)
      u.beam(salt,[z*.842,.814,.098],[z*.697,2.191,-.144],.129,.094,.009)
      u.pipe(copper,[z*.681,.811,.241],[z*.492,1.962,-.037],.067,10)
      if(f)u.pipe(zinc,[z*.519,1.621,.041],[z*.497,1.761,.014],.079,11)
    }
    u.box(plate,[0,.904,.173],[1.524,.104,.173],.021)
    // A single bowed shield carries horizontal wire through the gasket.
    for(let j=0;j<5;j++) {
      const a=(j-2)*.232
      u.beam(j===3?inkGlass:visor,[a,.921,.128],[a*.863,2.016,-.083],.053,.218,.009)
      u.beam(iron,[a-.119,.907,.135],[(a-.119)*.863,2.067,-.076],.063,.023)
    }
    if(f) {
      legend(slide,[.377,.902,.265],'DISCHARGE',.413,.066)
      stains(slide,[.166,.789,.5705],.469,.256,3.148+s,saltRime)
      stains(job,p(1.466,.714,1.0255),.184,.19,.86+s)
      legend(job,p(1.531,.319,.962),'HEAT',.223,.069)
    }
    // The filters draw meltwater from the sloping sole. The east
    // cassette is still in service; the west one has a replacement
    // pump and a longer loop of tube retained behind a bent hoop.
    const x=2.117
    const patch=s<0?blue:salt
    milled(g,iron,p(x,.544,.783),.549,.458,.173,.087,.016)
    milled(g,patch,p(x,.534,.879),.481,.389,.064,.061,.009)
    if(s<0) {
      g.box(plate,p(x,.489,.924),[.327,.192,.087],.026)
      dial(job,p(x,.672,.982),.101)
      for(const d of signs) {
        spigot(job,p(x+.105*d,.479,.967),.053)
        cord(g,oxide,p(x+.101*d,.479,1.007),p(x+.121*d,.356,1.028),
          p(x+.231*d,.225,.977),p(x+.218*d,.348,.773),.017,9)
      }
    } else {
      for(let i=0;i<6;i++) {
        const h=.438+i*.041
        g.box(iron,p(x,h,.916),[.316,.031,.034],.007)
        g.box(i===3?copper:plate,p(x,h+.004,.934),[.247,.016,.009],.003)
      }
      legend(job,p(x,.388,.914),'GLYCOL',.201,.052)
    }
    formedTube(g,steel,[p(1.919,.287,.699),p(1.864,.447,.95),
      p(1.883,.827,.99),p(2.384,.813,.989),p(2.427,.294,.747)],.033,.102,9)
    g.box(plate,p(1.514,.321,.904),[.307,.15,.103],.014)
    g.box(iron,p(1.473,.983,.63),[.399,.092,.187],.014)
    for(let k=0;k<3;k++) {
      const h=.732+.116*k
      g.box(iron,p(1.296,h,.41),[.173,.057,.316],.017)
    }
    const strip=place(job,p(1.339,0,-.117),-s*Math.PI/2)
    strip.g.box(plate,[0,1.316,.026],[.763,1.746,.099],.033)
    for(let k=0;k<9;k++) {
      const h=.623+.171*k
      strip.g.box(k===2?enamel:iron,[.036,h,.071],[.567,.134,.063],.013)
      strip.g.box(blackened,[.034,h,.114],[.433,.066,.037],.007)
      for(const d of signs)strip.g.box(k===5?nickel:steel,[.109*d,h,.133],[.027,.087,.031])
    }
    if(fine) {
      for(const d of signs) {
        for(const k of signs)fastener(g,p(x+.19*d,.534+.119*k,.911),.014)
        g.pipe(plate,p(x+.183*d,.785,.786),p(x+.182*d,.851,.951),.027,9)
        g.pipe(nickel,p(x+.184*d,.786,.81),p(x+.184*d,.837,.922),.033,9)
        const a=p(1.485+d*.173,2.294,.4885)
        fastener(g,a,.016)
        chip(y,p(x+.132*d,.679,.911),forward,.056,.033,713+11*d)
        rust(y,p(1.52+d*.094,.971,.7235),forward,.041,.029,713+d)
      }
      stains(job,p(x,.671,.911),.287,.259,s+.461,saltRime)
      stains(job,p(1.599,2.291,.4885),.294,.086,s*1.763)
      const roofPatch=p(1.557,2.046,-.621)
      g.box(plate,roofPatch,[.216,.296,.131],.016)
      g.box(blue,p(1.558,2.187,-.623),[.169,.043,.124],.011)
    }
    // Back boarding face shares the stack and an independent call strip.
    const rear=place(job,p(1.523,0,-.697),Math.PI)
    rear.g.box(chill,[0,1.484,.058],[.476,1.319,.341],.051)
    rear.g.box(iron,[0,1.713,.231],[.377,.667,.049],.017)
    for(let j=0;j<3;j++) {
      rear.g.box(j===2?red:inkGlass,[0,1.507+.181*j,.261],[.302,.107,.039],.012)
    }
    request(rear,[0,1.118,.274],true)
    if(fine) {
      for(const d of signs) {
        const x=1.742+.223*d
        fastener(g,p(x,.2085,1.096),.028,true)
      }
    }
  }
  // Service access from the ends; the centre is a louvred return.
  g.box(iron,[0,2.422,-.076],[3.146,.274,.741],.029)
  g.box(plate,[0,2.337,-.081],[2.516,.121,.603],.034)
  g.box(blue,[0,2.43,.262],[2.416,.242,.174],.033)
  g.box(steel,[0,2.561,-.142],[2.441,.094,.581],.023)
  g.box(blackened,[0,2.414,.351],[1.706,.181,.069],.021)
  legend(job,[0,2.414,.392],'FREIGHT    HOLD',1.612,.152)
  for(const d of signs) {
    g.box(m.glow,[.996*d,2.427,.352],[.201,.063,.036],.012)
    g.box(m.glow,[0,2.279,.187*d],[2.216,.031,.069],.009)
    g.box(steel,[0,2.56,-.157+.178*d],[2.833,.064,.16],.019)
  }
  const n=fine?41:17
  for(let j=0;j<n;j++) {
    const x=2.216*((j+.5)/n-.5)
    g.beam(j%7?steel:enamel,[x-.018,2.269,-.104],[x+.036,2.278,.104],.029,.024)
  }
  if(fine) {
    for(let j=0;j<9;j++) {
      const x=.257*(j-4)
      g.box(j===4?iron:salt,[x,2.608,-.087],[.229,.013,.416],.004)
      fastener(g,[x,2.6145,.076],.013,true)
      stepWear(job,[x,2.6145,-.129],.147,.124,.617+j)
    }
    for(const d of signs)stains(job,[d*.814,2.483,.349],.296,.121,d+.863,saltRime)
  }
}
const inkGlass=metal.glass(0x233534)

const ore=metal.satin(0x6f4837)
const coal=metal.grit(0x4d4840)
const clinker=metal.enamel(0x754434)
const stone=metal.grit(0x746553)
const ochre=metal.grit(0x936446)
const bronze=metal.satin(0x785e45)
const dust=metal.grit(0x7b654c)

// Pedestrians cross a weigh platform above an ore line. The throat
// narrows into a pair of battered refuges built from worn furnace linings.
// Cables for the rear counterweight run over just one tall A-frame.
function scaleHouse(job:Job) {
  const {g,fine,m}=job
  const y=yard(job.w,job.theme,fine)
  slab(g,coal,[0,.013,-.067],5.291,.026,2.619,.608)
  slab(g,shale,[0,.019,-.009],2.364,.034,3.177,.184)
  // Cellular scale plates sit inside the worn guard channels.
  for(let j=0;j<5;j++) {
    const x=.413*(j-2)
    slab(g,j===3?timber:plate,[x,.037,.011],.406,.017,2.026,.073)
    for(const t of signs) {
      const z=.461*t
      g.box(j===2?iron:tint(stone,.869+.22*noise(j+t)),[x,.044,z],[.372,.011,.871],.003)
      const line:V=[x,.0495,z-.269*t]
      if(j===2)serial(job,line,'14T',.081,top)
      if(j===0||j===4)g.box(caution,[x,.048,z+.246*t],[.227,.009,.106],.002)
      if(!fine)continue
      for(const s of signs) {
        const u=x+.139*s
        screw(job,[u,.0495,z+.347],top,.021)
        screw(job,[u,.0495,z-.347],top,.021)
        fretting(y,[u,.0495,z],clock(top,Math.PI/2),.487,.039,16,241+j*t*s)
      }
      scar(job,[x,.0495,z-.319],X,Z,.141,.413,t*4.37+j,oil,9)
      for(let k=0;k<5;k++) {
        const edge:V=[x,.0495,z+(k-2)*.132]
        chip(y,edge,top,.037+.129*noise(k+j),.039,k*173+j-t)
      }
    }
  }
  drain(job,0,-1.193,2.069)
  tactile(job,0,1.278,6)
  for(const s of signs) {
    const p=(x:number,v:number,z:number):V=>[s*x,v,z]
    // Scuffed concrete rises to ballast depth at the outer edge of the
    // crossing. Side drains run back into the foundation below the socket.
    slab(g,stone,p(1.906,.094,-.121),1.476,.143,2.311,.37)
    g.loft(laminate,[[.149,.954,.541,.187],[.341,.929,.529,.179],[.48,.723,.381,.152],
      [.683,.581,.329,.091]],p(1.764,0,-.086),vertical)
    g.box(plate,p(1.857,.264,.837),[.539,.164,.127],.037)
    spigot(job,p(2.043,.267,.911),.071,false)
    legend(job,p(1.749,.262,.906),'DRAIN',.249,.072)
    // Two push-button heads on the approach, on shielded pipes outside
    // the wheel envelope. The rib on the pull side acts as a hand guard.
    g.pipe(iron,p(1.367,.179,.521),p(1.333,1.352,.464),.081,11)
    g.pipe(steel,p(1.343,.767,.481),p(1.339,1.268,.465),.097,12)
    g.box(ore,p(1.372,.896,.499),[.284,.579,.331],.038)
    request(job,p(1.38,1.031,.741),true)
    legend(job,p(1.373,.733,.669),s>0?'B2':'B1',.197,.089)
    formedTube(g,copper,[p(1.321,.554,.479),p(1.191,.679,.52),
      p(1.186,1.339,.529),p(1.398,1.399,.492),p(1.528,1.136,.19)],.033,.079,8)
    for(const d of signs) {
      g.box(blackened,p(1.292,.357,.241+.363*d),[.196,.371,.398],.043)
      g.box(steel,p(1.273,.354,.241+.363*d),[.209,.167,.307],.019)
      if(fine) {
        const side=place(job,p(1.273,0,.241+.363*d),-s*Math.PI/2)
        for(const k of signs)fastener(side.g,[.103*k,.351,.1045],.022)
        stains(side,[0,.397,.1045],.184,.097,.841+s+d*.473)
      }
    }
    // Oil tank and a counterbalanced lock retain the old capstan.
    const spindle=p(2.207,1.104,-.101)
    // A worn back iron stops the return arm above the call switch.
    g.box(plate,p(1.334,.573,.492),[.149,.137,.211],.026)
    g.beam(ore,p(1.529,1.184,.165),p(1.57,1.458,-.134),.071,.078,.009)
    g.beam(iron,p(1.527,1.091,.247),p(1.719,.563,-.147),.086,.093,.009)
    g.pipe(copper,p(1.317,.541,.491),p(1.413,.512,.267),.019,7)
    g.pipe(iron,p(1.389,.753,.453),p(1.358,.554,.289),.057,8)
    g.box(iron,p(1.779,.557,.539),[.526,.104,.148],.019)
    for(const d of signs) {
      g.pipe(plate,p(1.771+d*.178,.318,.706),p(1.771+d*.177,.554,.539),.041,8)
      if(fine) {
        fastener(g,p(1.771+d*.178,.552,.613),.023)
        g.box(ochre,p(1.775+d*.078,.554,.615),[.114,.046,.013],.003)
      }
    }
    if(fine) {
      const down=unit([0,-.203,.142]),normal=unit([0,.142,.203])
      stains(job,p(1.763,.636,.528),.49,.132,2.418+s,peatStain,X,down,normal)
      const slope=unit([0,-.139,.206]),out=unit([0,.206,.139])
      stains(job,p(1.739,.455,.674),.463,.167,.827+s,dust,X,slope,out)
      stains(job,p(1.876,.276,.9005),.347,.079,3.87+s,peatStain)
      for(let i=0;i<3;i++) {
        const u=1.679+.19*i
        const q=p(u,.121,1.0345)
        chip(y,q,forward,.147,.041,157+i)
        fretting(y,p(u,.079,1.0345),forward,.137,.023,11,137+s+i)
      }
    }
    g.box(brown,p(2.203,.586,-.287),[.514,.984,.692],.066)
    g.box(ore,p(2.193,.728,-.061),[.536,.674,.464],.037)
    g.pipe(iron,p(2.201,.983,-.691),p(2.206,1.084,.183),.186,11)
    g.band(plate,spindle,-.361,.278,.334,0,.038,15,forward)
    g.band(clinker,spindle,.219,.391,.291,.157,.016,16,forward)
    g.band(iron,spindle,.251,.406,.191,0,.019,15,forward)
    g.band(zinc,spindle,.376,.449,.097,0,.014,8,forward)
    for(let j=0;j<10;j++) {
      const a=tau*j/10+.11
      const c=clock(forward,a)
      const v=at(spindle,c,0,.333,.094)
      g.box(j===6?ore:plate,v,[.097,.093,.068],.009,c)
      if(fine)screw(job,at(spindle,c,0,.23,.391),forward,.026)
    }
    if(s<0) {
      // Tall alarm carrier and open hoist pulley; a single broken tooth
      // gave way to the steel coupling on the older handwheel.
      g.beam(iron,p(1.61,.509,-.143),p(1.921,2.403,-.261),.129,.144,.017)
      g.beam(ore,p(2.574,.147,-.431),p(1.901,2.412,-.293),.147,.163,.016)
      for(const h of [1.591,1.902,2.198]) {
        const u=1.906-(2.406-h)*.164
        const v=1.919+(2.411-h)*.29
        g.beam(plate,p(u,h,-.257),p(v,h,-.293),.081,.111,.013)
        g.pipe(oxide,p(u,h,-.297),p(v,h+.263,-.284),.022,7)
      }
      const pivot=p(1.899,2.38,-.293)
      g.band(ore,pivot,-.233,.163,.169,0,.023,13,forward)
      g.band(plate,pivot,.086,.177,.186,.112,.011,14,forward)
      g.band(steel,pivot,.163,.219,.078,0,.014,8,forward)
      g.pipe(cable,p(2.06,2.384,-.281),p(2.491,1.171,-.263),.034,9)
      g.pipe(cable,p(1.751,2.433,-.373),p(1.547,.382,-.264),.031,8)
      handwheel(job,p(2.207,1.104,.441),.214,7)
      g.box(plate,p(2.163,.561,.221),[.474,.157,.171],.017)
      legend(job,p(2.147,.556,.312),'BRAKE',.378,.093,forward,clinker)
      if(fine)cord(g,cable,p(1.411,1.453,-.113),p(1.29,1.678,-.237),
        p(1.811,1.798,-.481),p(1.947,1.996,-.298),.019,14)
    } else {
      // The lower scale reader has a hooded analogue display and a
      // separate weighted detent arm. A worn guard arches over the cable.
      g.beam(steel,p(1.467,.463,-.387),p(1.54,1.871,-.283),.139,.137,.013)
      g.beam(plate,p(1.537,1.827,-.288),p(2.181,1.136,-.368),.113,.107,.011)
      g.box(iron,p(2.161,1.489,-.076),[.558,.438,.353],.043)
      dial(job,p(2.148,1.541,.163),.179)
      g.box(oxide,p(2.159,1.736,.031),[.619,.069,.414],.017)
      legend(job,p(2.204,.633,.178),'LIMIT 14 T',.42,.109)
      formedTube(g,copper,[p(1.567,.816,-.167),p(1.594,1.385,-.547),
        p(2.561,1.382,-.611),p(2.587,.381,-.617)],.041,.119,9)
      if(fine) {
        g.pipe(steel,p(2.224,1.103,.293),p(2.476,.921,.376),.037,8)
        g.pipe(rubber,p(2.47,.921,.36),p(2.488,.901,.536),.044,9)
      }
    }
    // Horizontal louvers keep sun off the red lens; the long-range
    // repeaters are placed at a different height on the smaller tower.
    const h=s<0?1.838:1.792
    const light=p(1.479,h,.068)
    g.pipe(plate,p(1.799,h,-.286),p(1.492,h,.071),.079,10)
    g.box(clinker,p(1.481,h,-.064),[.481,.791,.306],.063)
    die(job,plate,light,forward,rect(.449,.782),.064,.107,fine?4:2)
    for(const j of signs)glassEye(job,add(light,[0,.177*j,.027]),.151,j>0,true)
    for(const j of signs) {
      const v=h+.177*j
      g.pipe(bronze,p(1.287,v,-.029),p(1.29,v,.241),.018,8)
      g.pipe(bronze,p(1.659,v,-.016),p(1.662,v,.236),.019,8)
      if(fine)for(let i=0;i<3;i++) {
        const x=1.319+i*.144
        const end=p(x,v+.154,.111)
        g.pipe(ore,end,p(x+.019,v+.165,.294),.009,7)
        g.pipe(iron,p(x,v+.154,.11),p(x,v+.124,-.116),.012,7)
      }
    }
    formedTube(g,bronze,[p(1.29,h-.199,.193),p(1.287,h+.307,.213),
      p(1.663,h+.333,.228),p(1.661,h-.191,.212)],.017,.076,8)
    g.box(plate,p(1.469,h+.409,.082),[.534,.044,.549],.011)
    g.box(iron,p(1.457,h+.461,.052),[.497,.111,.314],.017)
    legend(job,p(1.453,h+.456,.214),'HOLD',.329,.094)
    if(fine) {
      stains(job,p(2.337,.784,.171),.159,.339,3.144+s,oldCoat)
      stains(job,p(1.363,.766,.6645),.19,.134,.87*s,peatStain)
      for(let j=0;j<4;j++) {
        const x=1.54+.213*j
        stepWear(job,p(x,.1655,.861),.17,.096,s*1.937+j)
      }
      for(const t of signs) {
        const end=p(2.197+.208*t,.494,.171)
        fastener(g,end,.023)
        rust(y,p(2.173+.153*t,.744,.171),forward,.069,.027,37+t*7+s)
      }
      g.box(m.glow,p(2.203,.462,.173),[.136,.037,.013])
    }
  }
}

export function freightCrossing(job:Job) {
  if(job.ice)driftShed(job)
  else if(job.dry)scaleHouse(job)
  else millGate(job)
}
