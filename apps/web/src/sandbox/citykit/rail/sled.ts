import { type V, type Axes, Y, along } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, charcoal, dark, die, gun, meter, nickel, rect, screw,
  side, steel, top } from '../mobility/machining.ts'
import { docket, tar } from '../mobility/fleet.ts'
import { chip, bleed, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { dog, zinc, brass, rime, safety, sand } from './track.ts'
import { slate, lamp, handle, cotton, stopRed, porcelain } from './stock.ts'

// Twin ceramic ploughs trail outwards, leaving the central draft gear
// accessible. The cutting edges ride 32 mm above the rail heads. Each
// shoe has its own sprung linkage back to the bearing frame.
function blade(a:Yard,s:number) {
  const {g,fine}=a
  const mid:V=[.353*s,0,1.017]
  const b=along([0,0,0],[1,0,-s*.286])
  const B:Axes=[b[2],b[0],b[1]]
  const u=(x:number,y:number,z:number)=>at(mid,B,x,y,z)
  // Cross section of the canted scoop, curved at the bottom. Carry the
  // rubber backing and wear strip along separate lands of the extrusion.
  g.loft(slate,[[.242,.223,.018,.004,0,-.047],[.291,.228,.025,.005,0,.023],
    [.391,.225,.026,.005,0,.069],[.495,.207,.032,.006,0,.067],
    [.53,.184,.031,.006,0,.045]],mid,[Y,b[0],[-b[2][0],0,-b[2][2]]])
  g.box(cast,u(0,.248,.041),[.038,.472,.048],.006,B)
  for(const k of pair) {
    g.beam(steel,[s*.352+.087*k,.457,.913],u(.097*k,.317,-.041),.038,.041,.004)
    if(fine) {
      g.beam(zinc,u(.146*k,.249,.017),u(.134*k,.395,-.055),.026,.019,.003)
      dog(a,u(k*.189,.248,.06),B,.009)
      dog(a,u(k*.112,.248,.06),B,.009)
    }
  }
  if(fine){
    g.box(safety,u(0,.53,-.043),[.042,.385,.015],.003,B)
    fretting(a,u(0,.248,.06),B,.4,.013,12,431+s)
  }
}

function fairing(a:Yard,s:number) {
  const {g,fine}=a,b=side(s)
  const p:V=[s*.592,.587,0],q=(x:number,y:number,z=0)=>at(p,b,x*s,y,z)
  die(a,slate,p,b,[[-.96,-.059],[-.833,-.233],[.868,-.233],[.934,-.128],
    [.9,.084],[.74,.12],[-.755,.12],[-.914,.071]],.118,.032,fine?3:1)
  // The two warm shells separate on the stationary reinforcing rib. They
  // can be removed without detaching the board or the electrical tray.
  for(const k of pair){
    const m=k<0?porcelain:metal.ceramic(0x87999c)
    const c=q(.526*k,-.038,.024)
    die(a,m,c,b,[[-.349,-.077],[-.276,-.154],[.289,-.154],[.344,-.113],
      [.344,.091],[.273,.13],[-.316,.13],[-.349,.084]],.046,.018,fine?3:1)
    g.box(gun,q(.535*k,-.168,.025),[.008,.436,.027],.003,b)
    g.box(k>0?nickel:safety,q(.548*k,-.168,.029),[.004,.293,.01],0,b)
    if(!fine)continue
    for(const t of pair){
      screw(a,at(c,b,.291*t,.082),b,.017)
      screw(a,at(c,b,.25*t,-.089),b,.014)
    }
    chip(a,q(.389*k,-.104,.024),b,.115,.026,735+s+k)
    bleed(a,at(c,b,.291,.069),b,.11,.024,218+s)
    fretting(a,at(c,b,.034,.112),b,.412,.009,16,498+k)
    for(let j=0;j<5;j++){
      const r=at(c,b,-.215+j*.033,.002)
      g.box(cast,r,[.009,.013,.096],.002,b)
      g.box(gun,at(r,b,.006,0,.004),[.004,.007,.081],0,b)
    }
    stamp(a,at(c,b,.113,-.003),b,k<0?'THAW':'K 04',.063,slate)
  }
  g.box(steel,q(0,-.04,.025),[.068,.207,.304],.015,b)
  g.box(charcoal,q(0,-.053,.063),[.024,.168,.158],.007,b)
  g.band(cast,q(0,-.05),.066,.093,.068,.018,.005,fine?20:8,b)
  if(fine){
    g.box(safety,q(.002,-.051,.094),[.018,.083,.026],.004,b)
    for(const i of pair)dog(a,q(.072*i,.072,.059),b,.011)
    g.box(rime,q(-.168,.122,-.005),[.054,.513,.011],.003,b)
  }
}

export function sled(a:Yard) {
  const {g,m,fine,tube}=a
  // Rear push hoop, brake bail, breakover hinges and defrost console.
  g.box(slate,[0,.599,0],[1.037,.119,1.888],.031)
  for(let k=0;k<(fine?7:3);k++){
    const d=fine?.122:.281
    g.box(tar,[0,.665,-.859+d*(k+.5)],[.871,.019,d-.006],.004)
    if(fine)for(let i=-3;i<=3;i++)g.box(i%2?cast:charcoal,[.113*i,.676,-.859+d*(k+.5)],[.09,.007,.028],.001)
  }
  for(const s of pair) {
    fairing(a,s)
    blade(a,s)
    g.box(cast,[s*.416,.697,-.568],[.111,.084,.199],.009)
    tube(zinc,[[s*.415,.696,-.556],[s*.415,1.325,-.839],[s*.367,1.571,-.921],
      [s*.181,1.571,-.921]],.027,.084)
    g.beam(slate,[s*.419,.707,-.249],[s*.413,1.198,-.775],.038,.049,.005)
    g.band(steel,[s*.441,.722,-.566],-.076,.063,.057,0,.004,fine?20:8)
    lamp(a,[s*.373,.622,-.995],back,.048,stopRed)
    handle(a,[s*.189,1.572,-.921],[s*.329,1.572,-.921],charcoal)
    if(fine){
      g.box(safety,[s*.414,1.183,-.77],[.076,.057,.078],.007)
      g.pipe(steel,[s*.309,1.547,-.921],[s*.234,1.49,-.93],.009,8)
      tube(cotton,[[s*.31,1.534,-.921],[s*.351,1.366,-.777],[s*.336,.959,-.552],[s*.311,.656,-.349]],.009,.069)
    }
  }
  g.pipe(gun,[-.216,1.571,-.921],[.215,1.571,-.921],.017,fine?14:8)
  g.pipe(steel,[-.421,1.314,-.828],[.421,1.314,-.828],.021,fine?13:7)
  g.box(slate,[0,1.341,-.829],[.459,.254,.095],.021)
  g.box(dark,[0,1.348,-.88],[.416,.198,.036],.014)
  g.box(meter,[0,1.367,-.901],[.385,.128,.012],.005)
  if(fine) {
    stamp(a,[0,1.387,-.907],back,'R 602',.049,m.signal)
    for(let i=0;i<17;i++)g.box(i<12?m.glow:cast,[.141-i*.018,1.332,-.908],[.009,i%3?.013:.025,.003])
    for(let i=-3;i<=3;i++)g.box(i===3?safety:gun,[i*.052,1.278,-.904],[.039,.029,.024],.004)
    docket(a,[0,1.35,-.77],nose,.337,.082,'TEST 24V')
  }

  // Forward scan housing on two recessed shock mounts. The canted
  // optical window is shielded from blowing snow by a deep brow.
  g.loft(porcelain,[[.022,.356,.087,.037,0,.748],[.156,.457,.194,.067,0,.822],
    [.606,.456,.191,.071,0,.823],[.858,.362,.11,.058,0,.726],
    [.926,.311,.079,.035,0,.722]],[0,0,0],nose)
  g.box(slate,[0,.997,.375],[.652,.083,.507],.025)
  die(a,gun,[0,.914,.963],nose,rect(.524,.298),.297,.051,fine?3:1)
  g.box(meter,[0,.918,.964],[.459,.226,.019],.008)
  g.box(slate,[0,1.065,.807],[.547,.039,.423],.013)
  const p:V=[-.097,.94,1.005]
  g.band(steel,p,-.079,.031,.113,.079,.007,fine?28:9,nose)
  g.band(m.glass,p,-.069,.016,.086,0,.01,fine?28:9,nose)
  g.band(m.signal,p,.015,.022,.063,.053,.002,fine?26:10,nose)
  for(const s of pair) {
    if(s<0)lamp(a,[-.343,.751,.957],nose,.064)
    else {
      g.box(slate,[.343,.759,.902],[.164,.119,.127],.011)
      for(const t of pair) {
        g.box(gun,[.343,.76+.022*t,.97],[.13,.033,.027],.005)
        g.box(t<0?safety:m.glow,[.343,.76+.022*t,.984],[.104,.016,.005],.002)
      }
    }
    g.box(safety,[s*.434,.849,.373],[.084,.069,.421],.01)
    if(fine){
      for(let k=0;k<5;k++){
        g.box(gun,[.45*s,.773,.197+k*.081],[.02,.046,.056],.005)
        g.box(steel,[.46*s,.787,.197+k*.081],[.009,.01,.046],.002)
      }
      g.box(nickel,[.295*s,1.041,.359],[.026,.024,.392],.005)
      for(const k of pair)screw(a,[.295*s,1.053,.359+.146*k],top,.015)
    }
  }
  if(!fine)return
  // The release ring hangs on the left side so it cannot pass across
  // the scanner. A tether keeps the cotter with the plough in service.
  for(let j=-1;j<=1;j++){
    const x=.343+.044*j
    tube(steel,[[x,.706,.958],[x,.712,.995],[x,.809,.995],[x,.815,.958]],.005,.011)
  }
  g.box(zinc,[-.425,.763,.862],[.058,.15,.091],.009)
  g.band(brass,[-.425,.717,.913],-.016,.025,.025,0,.004,14,nose)
  g.band(safety,[-.425,.681,.943],-.009,.007,.045,.035,.002,18,nose)
  tube(cotton,[[-.434,.717,.934],[-.513,.63,.931],[-.49,.526,.961],[-.421,.495,.939]],.006,.034)
  chip(a,[-.417,.806,.9075],nose,.023,.038,861)
  fretting(a,[-.08,1.065,1.0185],nose,.287,.007,17,131)
  stamp(a,[.127,.95,.9735],nose,'SCN',.058,sand)
  for(let k=0;k<5;k++)g.box(k===0?safety:steel,[.052+k*.037,.885,.974],[.027,.016,.003])
  g.box(zinc,[.115,.842,.975],[.183,.011,.014],.003)
  for(let k=0;k<7;k++){
    g.box(gun,[0,1.038,.168+k*.052],[.483,.011,.032],.003)
    g.box(zinc,[0,1.045,.174+k*.052],[.473,.008,.009],.002)
  }
  g.band(brass,p,.014,.02,.026,.013,.001,16,nose)
  chip(a,[0,.714,.926],nose,.184,.043,224)
  fretting(a,[0,1.065,1.0185],nose,.401,.017,12,304)
}

