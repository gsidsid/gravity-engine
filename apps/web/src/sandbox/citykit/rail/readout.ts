import { type V, type Axes } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, dark, die, gun, meter, nickel, rect,
  side, steel, top } from '../mobility/machining.ts'
import { ash, docket, scale, tar } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { skin } from '../mobility/sectors.ts'
import { zinc, dog, brass, safety, sand, rime } from './track.ts'
import { slate, porcelain, umber, ochre, cotton, stopRed, lamp, grate } from './stock.ts'

const charcoalInk=metal.enamel(0x364040)

// Printed manifest strip at the scale. The reverse roll enters a guarded
// nip in the lower lip. Keep the free end off the keyboard and the floor.
function ticket(a:Yard,p:V,b:Axes) {
  const {g,fine,ice,m}=a
  const v=(x:number,y:number,d=0)=>at(p,b,x,y,d)
  die(a,gun,v(0,0,-.017),b,rect(.591,.814),.183,.034,fine?3:1)
  die(a,ice?slate:scale,p,b,rect(.547,.791),.042,.023,fine?3:1)
  g.box(dark,v(0,.179,.022),[.067,.471,.274],.017,b)
  g.box(meter,v(0,.181,.057),[.022,.43,.227],.007,b)
  g.box(cast,v(0,.338,.043),[.136,.52,.043],.007,b)
  g.box(gun,v(.134,-.127,.019),[.042,.198,.234],.007,b)
  g.box(dark,v(-.121,-.091,.041),[.114,.207,.114],.009,b)
  g.box(zinc,v(-.121,-.109,.092),[.06,.211,.023],.003,b)
  if(!fine)return
  stamp(a,v(.004,.228,.068),b,'0000 KG',.054,m.signal)
  stamp(a,v(.005,.125,.068),b,'READY',.033,m.glow)
  for(let j=0;j<4;j++)for(let k=0;k<3;k++) {
    const key=v(.077+.056*k,-.046-.052*j,.052)
    g.box(j===3&&k===2?safety:steel,key,[.033,.046,.041],.003,b)
    g.box(nickel,at(key,b,0,0,.017),[.003,.021,.007],0,b)
  }
  g.box(steel,v(-.126,-.089,.093),[.028,.157,.021],.002,b)
  const page=(u:number,t:number)=>v(-.13+(u-.5)*.132,-.113-.163*t,.11+.125*Math.sin(t*1.68))
  skin(a,sand,ash,page,3,9,.003)
  for(let j=0;j<5;j++){
    const u=.114+.121*j
    skin(a,charcoalInk,cast,(s,t)=>at(page(.108+s*(j===0?.35:.731),u+.022*t),b,0,0,.0013),1,2,.004)
  }
  for(const k of pair) {
    dog(a,v(k*.226,-.333),b,.012)
    bleed(a,v(k*.226,-.343),b,.037,.024,178+k)
  }
  fretting(a,v(.018,.338,.111),b,.39,.021,13,71)
  docket(a,v(.033,-.309,.018),b,.288,.071,ice?'PRINT':'LOAD')
}

export function annex(a:Yard) {
  const {g,fine,tube}=a
  // Insulated run-through cabinets. The service side has a printer and
  // a folding hood, opposite the two temperature compensation probes.
  for(const s of pair) {
    const x=1.293*s
    const b=side(s)
    g.box(tar,[x,.049,0],[.583,.098,2.91],.019)
    g.box(gun,[x,.147,0],[.617,.121,2.953],.013)
    g.box(slate,[x,.308,0],[.546,.274,2.995],.028)
    g.box(porcelain,[x,.647,0],[.581,.466,2.881],.038)
    g.box(gun,[x,.874,0],[.609,.052,2.766],.007)
    for(const k of pair) {
      const p:V=[x,.571,1.426*k],e=k>0?nose:back
      die(a,slate,at(p,e,0,0,.105),e,rect(.627,.642),.227,.047,fine?3:1)
      g.box(gun,at(p,e,0,.121,.117),[.058,.51,.153],.013,e)
      g.box(k<0?stopRed:a.m.signal,at(p,e,0,.122,.15),[.019,.347,.048],.005,e)
      docket(a,at(p,e,0,-.107,.12),e,.394,.103,s<0?'NET 2':'W 016')
      if(fine)for(const t of pair)dog(a,at(p,e,.257*t,-.251,.105),e,.016)
    }
    for(let j=-1;j<=1;j++){
      const z=j*.811
      die(a,slate,[1.622*s,.617,z],b,rect(.723,.426),.069,.027,fine?3:1)
      die(a,porcelain,[1.642*s,.617,z],b,rect(.646,.364),.037,.021,fine?3:1)
      g.box(gun,[x,.942,z],[.618,.096,.782],.014)
      g.box(porcelain,[x,1.004,z],[.641,.057,.759],.012)
      if(!fine)continue
      for(const t of pair) {
        dog(a,[s*1.642,.753,z+.254*t],b,.014)
        dog(a,[s*1.642,.474,z+.254*t],b,.014)
        g.box(cast,[x,1.039,z+.271*t],[.563,.033,.059],.005)
      }
      for(let k=0;k<5;k++)g.box(j===1?rime:steel,[s*1.644,.548+.036*k,z],[.015,.014,.383],.002)
      chip(a,[s*1.642,.726,z-.157],b,.106,.041,173+s+j)
      g.box(safety,[1.569*s,.312,z],[.025,.053,.322],.004)
    }
    tube(zinc,[[1.559*s,.419,-1.389],[1.682*s,.321,-1.456],[1.699*s,.331,1.425],[1.512*s,.291,1.454]],.028,.049)
  }
  for(const k of pair) {
    const q:V=[1.358,1.022,k*.71]
    g.band(gun,q,-.079,.111,.127,0,.008,fine?20:8,top)
    g.band(cast,q,.102,.426,.065,0,.003,fine?16:8,top)
    g.box(slate,[1.337,1.445,k*.71],[.331,.217,.259],.023)
    g.box(dark,[1.134,1.456,k*.709],[.107,.161,.204],.012)
    g.box(meter,[1.074,1.456,k*.709],[.018,.133,.165],.006)
    g.box(a.m.signal,[1.063,1.458,k*.704],[.009,.013,.11],.002)
    if(fine) {
      g.band(safety,q,.211,.241,.073,.061,.002,15,top)
      g.box(cast,[1.214,1.55,k*.714],[.332,.027,.247],.005)
    }
  }
  for(const s of pair) {
    // Plug-in service chase along the rail side, clear of the widest
    // tip body. Clips stand proud over an abraded lower rub strip.
    const guide:V=[s*1.002,.558,.094]
    g.box(slate,guide,[.066,.163,2.511],.009)
    g.box(steel,[s*.967,.578,.082],[.023,.058,2.319],.007)
    for(let j=-2;j<=2;j++){
      g.box(gun,[.993*s,.557,j*.491],[.099,.216,.063],.005)
      if(fine)dog(a,[s*.9435,.564,j*.491],side(-s),.015)
    }
    if(fine){
      fretting(a,[.9555*s,.587,.012],side(-s),1.884,.011,22,687+s)
      chip(a,[1.0025*s,.746,.286],side(-s),.231,.067,581+s)
    }
  }
  g.box(gun,[-1.348,1.577,.161],[.476,1.158,1.063],.031)
  die(a,porcelain,[-1.611,1.633,.161],side(-1),[[-.614,-.513],[.559,-.513],
    [.638,-.431],[.61,.407],[.484,.64],[-.521,.633],[-.628,.422]],.133,.038,fine?3:1)
  g.box(slate,[-1.428,2.272,.154],[.878,.119,1.093],.028)
  g.box(gun,[-1.602,2.206,.153],[.398,.061,1.037],.012)
  g.box(a.m.glow,[-1.731,2.168,.157],[.073,.019,.772],.004)
  ticket(a,[-1.717,1.689,.083],side(-1))
  g.box(slate,[-1.34,1.654,-.405],[.487,.799,.141],.018)
  docket(a,[-1.329,1.811,-.489],back,.409,.127,'ZERO')
  lamp(a,[-1.303,1.521,-.521],back,.106,stopRed)
  tube(zinc,[[-1.489,1.261,.718],[-1.402,1.235,.929],[-1.362,1.028,.923]],.041,.067)
  if(!fine)return
  for(let i=0;i<4;i++){
    g.box(gun,[-1.618,1.372+i*.189,.587],[.024,.134,.029],.004)
    g.box(i===2?safety:cast,[-1.631,1.372+i*.189,.588],[.014,.097,.019],.002)
  }
  g.box(gun,[-1.381,2.334,.153],[.446,.041,.665],.008)
  for(let k=0;k<9;k++)g.box(k===5?rime:cast,[-1.379,2.357,-.087+.06*k],[.412,.024,.033],.004)
  stamp(a,[-1.11,1.71,.199],side(1),'W 016',.116,sand)
  for(const s of pair) {
    g.box(cast,[-1.085,1.356,.172+s*.294],[.065,.341,.051],.005)
    dog(a,[-1.0525,1.447,.172+s*.294],side(1),.014)
    dog(a,[-1.0525,1.247,.172+s*.294],side(1),.014)
  }
  g.box(slate,[-1.083,1.413,.179],[.069,.088,.452],.009)
  g.box(a.m.glow,[-1.045,1.415,.139],[.021,.044,.219],.005)
  bleed(a,[-1.11,1.569,.412],side(1),.246,.062,383)
  fretting(a,[-1.867,2.275,.168],side(-1),.898,.044,22,531)
}

// Unpowered sliding-bob indicator. The main weight and trim bob run on
// separate blades. The rear beam carries the calibration notches.
function beamScale(a:Yard) {
  const {g,fine}=a
  const b=side(1),p:V=[1.481,1.33,0]
  const v=(x:number,y:number,z=0)=>at(p,b,x,y,z)
  g.box(scale,[1.395,.078,0],[.726,.156,2.618],.023)
  g.box(gun,[1.391,.209,0],[.681,.131,2.684],.011)
  for(const k of pair){
    g.beam(umber,v(.573*k,-1.086,-.081),v(.201*k,-.138,-.081),.14,.162,.018)
    g.beam(zinc,v(.313*k,-1.086,-.047),v(.065*k,-.244,-.047),.071,.073,.009)
    g.box(steel,v(.589*k,-1.022,-.048),[.338,.287,.118],.009,b)
    g.box(ochre,v(.038,-.008,.131*k),[.071,1.979,.087],.006,b)
    g.box(gun,v(.931*k,.062),[.439,.094,.226],.009,b)
  }
  g.box(umber,v(0,-.166),[.417,.636,.246],.023,b)
  g.band(cast,p,-.249,.23,.176,0,.007,fine?24:9,b)
  g.band(brass,p,.172,.269,.086,0,.006,fine?18:8,b)
  const q=v(.868,-.273)
  g.pipe(zinc,v(.869,.049),v(.867,-.827),.027,fine?11:8)
  for(let i=0;i<5;i++)g.band(i===2?ochre:cast,q,-.457+.087*i,-.382+.087*i,.143,0,.006,fine?18:9,top)
  g.box(gun,v(-.375,-.021,.157),[.135,.199,.233],.016,b)
  g.box(zinc,v(-.375,.049,.227),[.032,.163,.046],.004,b)
  docket(a,v(-.375,-.059,.24),b,.161,.069,'50')
  g.box(steel,v(-.231,.153),[.154,1.389,.064],.007,b)
  g.box(orangeBob,v(.219,.151),[.187,.144,.127],.009,b)
  if(!fine)return
  dog(a,v(0,0,.269),b,.027)
  g.band(ochre,p,-.259,-.211,.143,.062,.006,22,b)
  dog(a,v(0,0,-.249),side(-1),.031)
  g.box(gun,v(.073,-.217,-.193),[.048,.327,.119],.007,b)
  docket(a,v(.073,-.217,-.229),side(-1),.296,.087,'ZERO')
  for(const k of pair){
    g.box(steel,v(k*.836,-1.09,-.034),[.47,.091,.124],.007,b)
    dog(a,v(k*.835,-1.044,-.147),top,.017)
    dog(a,v(k*.835,-1.044,.117),top,.017)
  }
  for(let k=0;k<49;k++){
    const x=-.883+k*.027
    g.box(k%4?gun:safety,v(x,.158,.077),[.006,.006,k%4?.022:.048],0,b)
  }
  fretting(a,v(-.331,.167,-.077),side(-1),.905,.012,21,445)
}
const orangeBob=metal.enamel(0x923521)
export function windScale(a:Yard) {
  const {g,fine,tube}=a
  beamScale(a)
  g.box(gun,[-1.459,.079,0],[1.003,.158,3.114],.016)
  grate(a,[-1.468,.191,0],.984,3.015,scale)
  for(const k of pair) {
    const z=1.223*k
    g.box(steel,[-1.237,.226,z],[.337,.096,.259],.009)
    g.beam(umber,[-1.227,.244,z],[-1.083,2.42,z],.109,.116,.011)
    g.beam(cast,[-1.083,2.392,z],[-2.077,2.247,z],.081,.064,.007)
    g.beam(zinc,[-1.117,1.751,z],[-1.818,2.282,z],.049,.061,.008)
    g.box(ochre,[-1.134,1.778,z],[.169,.192,.188],.018)
    if(fine)for(const s of pair)dog(a,[-1.227+s*.123,.274,z],top,.015)
  }
  tube(steel,[[-2.069,2.211,-1.199],[-2.034,2.349,0],[-2.068,2.217,1.249]],.022,.054)
  const canvas=metal.grit(0x81694e),edge=metal.cord(0x42392b)
  const sail=(u:number,v:number):V=>[-1.038-1.092*u,
    2.478-.203*u-.101*Math.sin(Math.PI*v)+.073*Math.sin(Math.PI*u)+.013*Math.cos(22*v)*u,
    (2*v-1)*(1.307+.114*u)]
  skin(a,canvas,edge,sail,12,18,.016)
  for(const d of pair) {
    const v=d*.324+.497
    skin(a,edge,canvas,(u,t)=>at(sail(u,v+.031*t),top,0,0,.008),12,2,.016)
    g.pipe(steel,[-1.053,2.423,d*1.238],[-1.122,2.352,0],.019,fine?11:7)
    if(fine){
      for(let j=0;j<8;j++){
        const x=j/8
        g.pipe(umber,sail(x,(d+1)/2),sail(x+.125,(d+1)/2),.011+.001*(j%2),8)
      }
    }
  }
  // Slatted ledger screen and the two loose deadweights for zeroing
  // the beam. A watch lamp clips to the inboard edge of the awning.
  g.box(scale,[-1.179,.868,-.133],[.161,1.377,1.539],.017)
  for(let j=0;j<8;j++){
    const y=.438+.176*j
    g.box(j===2?ochre:umber,[-1.099,y,-.103],[.089,.132,2.162],.008)
  }
  g.box(gun,[-1.014,1.229,-.174],[.147,.436,1.246],.024)
  g.box(scale,[-.932,1.221,-.166],[.041,.385,1.15],.012)
  g.box(dark,[-.906,1.296,-.172],[.026,.151,.906],.007)
  g.box(steel,[-.932,1.455,-.186],[.152,.038,1.169],.005)
  if(fine) {
    stamp(a,[-.893,1.295,-.177],side(1),'0000 KG',.114,a.m.glow)
    stamp(a,[-.9115,1.112,-.175],side(1),'PAN 16',.057,sand)
    for(const k of pair)dog(a,[-.9115,1.119,-.166+.507*k],side(1),.016)
  }
  g.box(gun,[-1.356,2.269,-1.231],[.279,.089,.152],.013)
  g.box(a.m.glow,[-1.367,2.214,-1.219],[.19,.027,.107],.007)
  g.box(umber,[-1.459,.534,-.406],[.556,.739,.829],.021)
  g.box(gun,[-1.551,.936,-.415],[.78,.121,.872],.011)
  ticket(a,[-1.443,1.364,-.473],side(-1))
  g.box(steel,[-1.375,1.725,-.461],[.44,.108,.733],.008)
  docket(a,[-1.365,1.731,-.838],back,.351,.076,'NET')
  for(const s of pair){
    const p:V=[-1.562,.236,.627+.262*s]
    g.band(gun,p,-.071,.479,.207,0,.007,fine?18:9,top)
    g.band(ochre,p,.128,.311,.221,.192,.005,fine?20:8,top)
    tube(steel,[[p[0]-.121,.697,p[2]],[p[0]-.117,.801,p[2]],
      [p[0]+.121,.798,p[2]],[p[0]+.127,.693,p[2]]],.024,.036)
  }
  if(!fine)return
  for(const s of pair) {
    g.box(scale,[-1.738,.521,-.403+.249*s],[.033,.487,.053],.006)
    g.box(zinc,[-1.763,.586,-.403+.247*s],[.028,.08,.079],.005)
    dog(a,[-1.777,.586,-.403+.247*s],side(-1),.014)
  }
  docket(a,[-1.749,.659,-.433],side(-1),.372,.119,'W 016')
  tube(cotton,[[-1.611,.891,-.493],[-1.716,.678,-.243],[-1.716,.369,.184],[-1.279,.241,.786]],.021,.049)
  rust(a,[-1.737,.426,-.249],side(-1),.289,.139,562)
  chip(a,[-1.737,.671,-.538],side(-1),.228,.102,719)
  for(const s of pair)dog(a,[-1.737,.781,-.414+s*.319],side(-1),.018)
}

