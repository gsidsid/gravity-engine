// Keep the passenger passage clear at grade. Operation is legible from
// either side. The two feed shoes belong to the surrounding lift lobby.
import { type V,type Coating,add,tau } from '../../vessel/geometry'
import { metal,formedTube } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { legend } from './shiftPlates.ts'
import { cord } from './joinery.ts'
import { stains,patina } from './mineral.ts'
import { handwheel } from './millwork.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,back,brass,cast,charcoal,clock,dark,die,gun,nickel,
  rect,rivet,screw,shade,side,steel,top } from '../mobility/machining.ts'
import { gauge,stamp } from '../mobility/waybill.ts'
import { coil,spool } from '../mobility/reel.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed,chip,fretting,rust } from '../mobility/yardwear.ts'

const bloom=metal.enamel(0x324644),iron=metal.satin(0x414945),pale=metal.enamel(0x70776b)
const bitumen=metal.grit(0x43433f),cordage=metal.cord(0x403a36)
const milk=metal.ceramic(0xbdb7aa),amber=metal.optic(0xe2a45d),haze=metal.glass(0x1b282c)
const frost=metal.enamel(0x56666b),weld=metal.satin(0x6b7778),glaze=metal.ceramic(0x8a958e)
const fog=metal.optic(0xa5c2bc),baffle=metal.satin(0x4f463e),ember=metal.enamel(0x744231)
const reef=metal.grit(0x624b3b),phosphor=metal.optic(0xe1956b),trans=metal.carbon(0x202525)

export function liftApproach(job:Job){
  if(job.ice)curtain(job)
  else if(job.dry)balance(job)
  else hydro(job)
}

// Two-stage hydraulic dock lock. Large ram heads, equalizer roller and
// the hand-release wheel remain accessible from the public side.
function hydro(job:Job){
  const {g,w,fine}=job,y=yard(job.w,job.theme,fine),n=fine?24:10
  for(const s of signs){
    const x=s*1.896,b=side(s)
    const v=(dx:number,h:number,z:number):V=>[x+s*dx,h,z]
    slab(g,bitumen,v(0,.101,0),.648,.202,.964,.119)
    slab(g,lead,v(0,.209,-.03),.593,.106,.81,.074)
    // The two ribs of each rolled channel face into the shadow gap
    // between brickwork and lift track.
    g.box(bloom,v(.069,1.848,-.194),[.143,3.214,.457],.028)
    for(const k of signs)g.box(iron,v(.068,1.916,-.193+k*.199),[.305,3.351,.087],.017)
    g.pipe(nickel,v(-.157,.212,-.114),v(-.157,3.296,-.114),.071,n)
    g.pipe(cast,v(-.157,.19,-.114),v(-.157,1.986,-.114),.114,n)
    g.band(steel,v(-.157,0,-.114),1.93,2.036,.152,0,.012,n,vertical)
    g.pipe(lead,v(-.157,.863,-.09),v(-.157,.863,.159),.084,10)
    for(const h of [.471,1.815,2.717,3.239]){
      g.box(lead,v(-.073,h,-.211),[.479,.122,.357],.021)
      g.band(h>2?bloom:iron,v(-.157,0,-.114),h-.078,h+.073,.141,.061,.011,n,vertical)
      if(fine){
        for(const k of signs)screw(job,v(.167,h,-.211+.099*k),b,.034)
      }
    }
    // The exposed pair of lines ends individually at the pump block.
    for(const k of signs){
      const dx=.169+.049*k
      formedTube(g,k===1?steel:brass,[v(dx,.237,-.052),v(dx,2.38,-.052),
        v(dx-.037,2.582,.089),v(dx-.037,3.327,.089)],.029,.084,fine?11:7)
      g.band(iron,v(dx,0,-.052),.194,.343,.047,0,.004,9,vertical)
    }
    const block=v(.017,1.112,.269)
    die(y,bloom,block,forward,[[-.226,-.501],[.146,-.501],[.231,-.424],
      [.231,.419],[.147,.511],[-.214,.511]],.278,.041,4,iron)
    die(y,lead,add(block,[0,.173,.026]),forward,rect(.386,.586),.084,.04,3)
    const bell=v(.019,1.378,.321)
    g.band(iron,bell,-.041,.016,.149,0,.009,n,forward)
    g.band(brass,bell,.011,.029,.128,.101,.005,n,forward)
    g.band(shade,bell,-.027,.025,.109,0,.011,n,forward)
    stamp(y,add(bell,[0,0,.025]),forward,s>0?'B':'A',.127,milk)
    const key=v(.009,1.052,.302)
    g.band(steel,key,-.074,.026,.084,0,.009,n,forward)
    g.band(charcoal,key,.013,.039,.071,.055,.006,n,forward)
    g.band(s<0?amber:milk,key,.026,.047,.054,0,.008,n,forward)
    if(s<0) {
      const p=v(.009,.759,.291)
      g.band(iron,p,-.081,.112,.092,0,.006,10,forward)
      handwheel(job,add(p,[0,0,.11]),.133)
    }else{
      die(y,cast,v(.012,.769,.291),forward,rect(.328,.172),.072,.015,3)
      for(let j=0;j<4;j++)g.box(shade,v(.012,.72+j*.033,.292),[.28,.016,.019],.006)
    }
    const ram=v(-.054,2.35,.161)
    die(y,iron,ram,forward,rect(.382,.384),.29,.044,3)
    gauge(y,add(ram,[0,0,.091]),forward,.146)
    g.beam(lead,v(-.002,2.636,-.264),v(-.692,3.263,-.251),.114,.152,.017)
    if(fine) {
      for(const k of signs)for(const t of signs){
        screw(job,v(k*.211,.262,-.034+t*.269),top,.033)
        screw(job,v(k*.132,1.283+.222*t,.2945),forward,.024)
        g.pipe(steel,v(k*.183,.267,.093*t),v(k*.183,.273,.193*t),.013,7)
      }
      legend(job,v(-.129,1.086,.297),'UP',.086,.044)
      rust(y,v(-.055,.689,.269),forward,.148,.026,s+132)
      stains(job,v(.003,.164,.482),.326,.13,193+s)
      for(let k=0;k<11;k++)rivet(job,v(.22,.643+k*.237,-.394),b,.021)
      patina(job,v(-.157,0,-.114),1.733,.114,1.491,.114,n,1.081,.86,69)
    }
    // Axle sockets span the fascia support. The overrun spring sits
    // above the roller, with its stop ring keyed against a steel cheek.
    const guide=v(-.201,3.618,.069)
    g.box(lead,v(-.168,3.601,-.167),[.737,.623,.294],.06)
    g.band(iron,guide,-.186,.161,.297,0,.013,n,forward)
    g.band(cast,guide,.107,.198,.314,.228,.012,n,forward)
    g.band(steel,guide,.176,.224,.294,.264,.007,n,forward)
    g.band(bloom,guide,.154,.241,.098,0,.012,n,forward)
    g.band(nickel,guide,.218,.267,.047,0,.007,8,forward)
    for(let j=0;j<8;j++){
      const q=clock(forward,j*tau/8)
      g.beam(iron,at(guide,q,0,.066,.19),at(guide,q,.068,.257,.175),.062,.063,.008)
      if(fine)rivet(job,at(guide,q,0,.278,.224),forward,.014)
    }
    const axle=v(-.17,4.054,-.139)
    g.band(cast,axle,-.336,.267,.042,0,.004,12,b)
    coil(y,axle,b,.071,.014,9,-.209,.198,steel)
    for(const t of signs) {
      g.box(lead,at(axle,b,0,-.071,.237*t),[.063,.161,.314],.012,b)
    }
    if(s<0) {
      // The original clamshell is still bolted over the driven end.
      // A small hinged strip exposes the lower witness mark.
      const p=v(-.179,3.69,.419)
      die(y,iron,p,forward,[[-.386,-.331],[.243,-.331],[.437,-.202],[.437,.168],
        [.281,.286],[-.377,.287]],.345,.061,5,pale)
      const q=add(p,[-.028,.027,.019])
      die(y,bloom,q,forward,rect(.571,.439),.053,.056,3)
      for(let j=0;j<6;j++){
        g.box(lead,add(q,[.007,-.131+j*.051,.011]),[.42,.027,.044],.006)
        if(fine)g.box(steel,add(q,[.007,-.144+j*.051,.022]),[.409,.009,.028],.003)
      }
      const tap=v(.118,1.916,.139)
      g.band(bloom,tap,-.511,.551,.121,0,.027,n,vertical)
      g.band(cast,tap,.498,.571,.131,0,.017,n,vertical)
      g.band(lead,tap,-.521,-.409,.134,0,.016,n,vertical)
      formedTube(g,brass,[add(tap,[0,.541,0]),v(.118,2.626,.139),v(.177,2.684,-.091)],.024,.043,fine?10:6)
      if(fine){
        for(const t of signs){
          screw(job,add(p,[.357,.126*t,0]),forward,.031)
          screw(job,add(p,[-.318,.216*t,0]),forward,.031)
        }
        legend(job,add(p,[.038,-.26,.006]),'RELEASE',.389,.096)
        bleed(y,add(p,[-.331,.19,0]),forward,.291,.043,26)
      }
    }
    w.lamp(v(-.576,2.983,.171),amber[0],.81,-.561)
  }
  for(const k of signs) {
    const z=.139+k*.048
    // Clamped line from the enclosure to the free equalising wheel.
    cord(g,cordage,[-1.737,3.905,z],[-.823,3.891,z-.028],[.844,3.768,z+.051],[1.698,3.91,z],.022,fine?19:9)
  }
  for(const x of [-.934,.062,.954])g.box(lead,[x,3.808,.141],[.068,.141,.182],.008)
  // Return light and suspended direction plate viewed from the lobby.
  g.box(lead,[0,3.469,-.17],[3.869,.474,.401],.043)
  g.box(bloom,[0,3.681,-.18],[3.641,.159,.514],.041)
  g.box(iron,[0,3.224,-.213],[3.486,.117,.424],.016)
  die(y,bloom,[0,3.407,.268],forward,[[-1.237,-.207],[-1.111,-.344],[1.074,-.344],
    [1.222,-.227],[1.222,.374],[-1.237,.374]],.318,.033,3,lead)
  die(y,trans,[0,3.433,.29],forward,rect(2.269,.521),.047,.031,3)
  stamp(y,[-.347,3.463,.29],forward,'LIFT',.283,milk)
  stamp(y,[.741,3.454,.29],forward,'B2',.308,amber)
  for(const s of signs) {
    const x=s*1.194
    g.box(iron,[x,3.091,.031],[.51,.156,.317],.022)
    g.box(amber,[x,3.022,.083],[.432,.047,.162],.016)
    for(const q of signs)g.box(steel,[x+.157*q,3.008,.076],[.023,.041,.193],.004)
    const p:V=[.847*s,3.424,-.39]
    die(y,iron,p,back,rect(1.321,.352),.132,.022,3)
    stamp(y,p,back,'EXIT',.192,milk)
  }
  if(fine) {
    for(let j=0;j<10;j++)g.box(j===6?amber:steel,[-1.03+.053*j,3.241,.292],[.031,.021,.012],.003)
    for(const s of signs)for(const k of signs)
      screw(job,[s*1.181,3.456+k*.222,.268],forward,.034)
    chip(y,[.182,3.12,.268],forward,.249,.053,163)
    fretting(y,[-.381,3.728,.268],forward,.619,.04,19,811)
  }
}
const lead=metal.satin(0x4c5655)
// Paired air knives supply the dry curtain between street and elevator.
// A bank of canted plenum sectors handles the return. There is no moving
// door across the clear passenger path.
const spring=2.417
function curtain(job:Job){
  const {g,w,fine}=job,y=yard(job.w,job.theme,fine),n=fine?21:10
  const centre:V=[0,spring,0]
  const darkRim=metal.elastic(0x222b2d),body=metal.enamel(0x454f54)
  const circle=(r:number,t:number,d:number)=>at(centre,clock(forward,t),r,0,d)
  const arch=(m:Coating,lo:number,hi:number,from:number,to:number,a:number,b:number,k=48)=>
    sector(y,m,centre,forward,[[from,lo],[from,hi-.024],[from+.016,hi],
      [to-.02,hi],[to,hi-.013],[to,lo+.012],[to-.016,lo]],a,b,k)
  const half=tau/2
  arch(body,1.557,1.904,-.357,.276,-.003,half+.003)
  arch(iron,1.516,1.642,-.371,.124,-.007,half+.008)
  arch(nickel,1.533,1.649,.041,.301,-.009,half+.009)
  arch(darkRim,1.851,1.934,-.212,-.028,-.002,half+.002)
  // Recessed injection slot on the rear, two concentric rounded
  // returns and independently removable front cassettes.
  arch(steel,1.717,1.788,-.399,-.314,.002,half-.002)
  arch(glaze,1.828,1.891,-.406,-.325,.009,half-.004)
  const spacing=half/13
  for(let j=0;j<13;j++){
    const u=spacing*j,t=u+spacing/2
    const b=clock(forward,t)
    arch(j===7||j===11?glaze:frost,1.609,1.911,.231,.399,u+.005,u+spacing-.005,8)
    arch(j===1||j===12?fog:steel,1.54,1.605,.219,.334,u+.006,u+spacing-.008,8)
    if(fine){
      for(const s of signs)for(const r of [1.656,1.863]){
        const p=at(circle(r,t,.399),b,0,.144*s)
        screw(job,p,b,.024)
      }
      if(j%5===0||j===8){
        const v=circle(1.753,t,.419)
        die(y,body,v,b,rect(.14,.266),.039,.024,3)
        for(let k=0;k<5;k++){
          const f=at(v,b,0,(k-2)*.037)
          g.box(steel,add(f,[0,0,.004]),[.023,.093,.017],.004,b)
        }
      }else if(j%2===0)chip(y,circle(1.713,t,.399),b,.123,.059,36+j)
    }
  }
  for(const s of signs) {
    const x=1.896*s,foot:V=[x,0,0]
    const v=(dx:number,h:number,z:number):V=>[x+s*dx,h,z]
    const b=side(s),face=side(-s)
    const returnPoint=(h:number,z:number)=>v(-.364,h,z)
    slab(g,bitumen,v(-.013,.088,0),.688,.176,.958,.162)
    slab(g,weld,v(-.022,.181,0),.642,.129,.902,.121)
    g.loft(frost,[[.147,.393,.281,.083,0,-.033*s],[.716,.371,.237,.071,0,-.062*s],
      [1.918,.317,.192,.049,-.034,-.112*s],[2.348,.356,.249,.059,0,-.123*s],
      [2.491,.341,.195,.051,0,-.174*s]],foot,vertical)
    // Return air recirculates through the two separate service ducts.
    g.box(iron,v(-.277,1.279,0),[.134,2.349,.717],.048)
    g.box(steel,v(-.326,1.322,.097),[.077,2.281,.423],.014)
    g.box(trans,v(-.358,1.381,.092),[.029,1.939,.386],.011)
    for(let j=0;j<21;j++){
      const h=.476+j*.091
      g.box(j===10?nickel:body,returnPoint(h,.103),[.037,.041,.347],.009)
      if(fine)g.pipe(weld,returnPoint(h-.022,-.053),returnPoint(h-.019,.259),.012,7)
    }
    for(const r of [-.254,.281]) {
      g.pipe(lead,v(.074,.194,r),v(.079,2.36,r),.078,n)
      for(let j=0;j<4;j++)
        g.band(weld,v(.078,0,r),.293+j*.641,.381+j*.641,.091,0,.007,n,vertical)
    }
    // Elbow and cloth expansion bellows carry return air to the arch.
    const loop=[v(.203,.301,.163),v(.203,2.388,.163),v(.094,2.653,.163),v(-.269,2.698,.163)]
    formedTube(g,body,loop,.098,.136,n)
    for(const h of [.572,1.744]) {
      g.band(weld,v(.203,0,.163),h-.099,h+.096,.112,0,.023,n,vertical)
      for(let k=0;k<(fine?6:3);k++){
        const a=h-.079+k*(fine?.028:.054)
        g.band(darkRim,v(.203,0,.163),a,a+.019,.121,.072,.005,n,vertical)
      }
      g.beam(frost,v(.171,h,.136),v(-.047,h,.097),.141,.149,.011)
    }
    const recess=v(-.07,1.307,.401)
    die(y,body,recess,forward,rect(.481,.974),.19,.064,5,nickel)
    die(y,glaze,add(recess,[0,.007,.034]),forward,rect(.398,.883),.061,.041,4)
    const key=v(-.07,1.139,.453)
    die(y,steel,key,forward,rect(.288,.267),.093,.051,3)
    die(y,darkRim,add(key,[0,0,.026]),forward,rect(.261,.217),.039,.033,3)
    die(y,s<0?milk:fog,add(key,[0,0,.037]),forward,rect(.216,.161),.032,.023,3)
    stamp(y,add(key,[0,0,.037]),forward,s<0?'UP':'DN',.07,dark)
    const p=v(-.07,1.536,.444)
    die(y,trans,p,forward,rect(.323,.249),.043,.026,3)
    stamp(y,p,forward,s<0?'A':'B',.139,fog)
    if(fine){
      const q=v(-.07,1.361,.435)
      for(let k=0;k<5;k++)g.band(k===3?amber:gun,add(q,[.043*(k-2),0,0]),-.011,.006,.012,0,.002,9,forward)
      for(const h of [.945,1.703])for(const t of signs)screw(job,v(-.07+.124*t,h,.435),forward,.025)
      chip(y,v(-.101,.981,.435),forward,.073,.032,8+s)
      bleed(y,v(.099,1.61,.435),forward,.112,.021,43+s)
      for(const h of [.295,2.278]){
        die(y,body,returnPoint(h,-.083),face,rect(.479,.111),.183,.02,3)
        for(const k of signs)screw(job,returnPoint(h,-.083+k*.19),face,.022)
      }
      for(const k of signs)for(const d of signs){
        screw(job,v(.212*d,.245,.323*k),top,.029)
      }
    }
    const cap=v(.162,2.445,-.143)
    die(y,weld,cap,b,rect(.413,.346),.342,.05,3)
    g.band(iron,cap,-.074,.019,.154,0,.016,n,b)
    g.band(haze,cap,.013,.049,.128,0,.007,n,b)
    for(let k=0;k<7;k++)g.box(frost,at(cap,b,0,.033*(k-3),.044),[.024,.202,.017],.003,b)
    w.lamp(v(-.611,3.316,0),fog[0],.93,-.619)
  }
  // A compact descending floor display. Staggered metal lamellae form
  // the undertag and the pressure grille below the insulated cap.
  g.box(body,[0,3.558,-.061],[2.368,.494,.423],.091)
  for(const s of signs){
    g.beam(lead,[.791*s,3.309,-.131],[1.374*s,3.117,-.131],.121,.287,.02)
    g.box(frost,[.672*s,3.621,.128],[.119,.579,.214],.024)
    die(y,iron,[.671*s,3.411,.229],forward,rect(.134,.181),.112,.023,3)
    g.pipe(steel,[.682*s,3.389,.059],[.682*s,3.197,.086],.043,9)
  }
  die(y,blackened,[0,3.325,.304],forward,rect(1.954,.514),.563,.072,4,weld)
  die(y,haze,[0,3.327,.326],forward,rect(1.811,.406),.071,.042,4)
  stamp(y,[-.294,3.338,.326],forward,'LIFT',.215,milk)
  stamp(y,[.529,3.339,.326],forward,'B2',.241,fog)
  die(y,iron,[0,3.325,-.292],back,rect(1.812,.387),.089,.039,3)
  stamp(y,[0,3.325,-.292],back,'WAY OUT',.161,milk)
  for(let j=0;j<19;j++){
    const x=(j-9)*.092
    g.box(j%4===0?nickel:body,[x,3.058,-.021],[.044,.077,.242],.009)
  }
}
const blackened=metal.satin(0x333b3d)
// An old quarry headframe, shortened to clear the civic mezzanine.
// The lifting cables now carry the dust baffle and maintenance sign.
// A braced drive tower reacts against a much narrower raked tail post.
function balance(job:Job) {
  const {g,w,fine}=job,y=yard(job.w,job.theme,fine),n=fine?20:10
  const left=-1.896,right=1.896
  const arm=metal.satin(0x554d40),shadePlate=metal.grit(0x45423a)
  for(const s of signs){
    const x=1.896*s,p:V=[x,0,0]
    slab(g,reef,add(p,[0,.129,0]),.684,.258,.961,.087)
    slab(g,iron,add(p,[0,.283,0]),.612,.126,.873,.084)
    const pole=(z:number):V=>s<0?[left,3.896,z]:[right-.139,3.183,z]
    for(const t of signs){
      const a:V=[x+.019*s,.269,.293*t],c=pole(.22*t)
      g.beam(arm,a,c,.148,.126,.019)
      g.beam(s>0?baffle:iron,add(a,[.087*s,0,.034*t]),add(c,[.082*s,.061,.028*t]),.061,.071,.007)
      g.band(steel,a,-.08,.27,.147,0,.023,9,vertical)
      if(fine)for(const k of signs)screw(job,add(a,[.119*k,.077,0]),top,.033)
    }
    const total=s<0?3.831:3.115,count=s<0?6:4
    const node=(i:number,t:number):V=>[x-(s>0?.139:0)*i/count,.416+(total-.416)*i/count,
      t*(.293-.073*i/count)]
    for(let j=0;j<count;j++){
      const k=j%2?1:-1
      g.beam(steel,node(j,k),node(j+1,-k),.094,.089+k*.006,.009)
      g.beam(iron,node(j,-1),node(j,1),.064,.077,.005)
      const end=add(node(j,k),[.128*s,0,0])
      const b=side(s)
      g.band(baffle,end,-.141,.009,.109,0,.009,10,b)
      if(fine){
        g.band(steel,end,.003,.021,.059,0,.003,10,b)
        screw(job,add(end,[.021*s,0,0]),b,.044)
        bleed(y,at(end,b,.078,.026,.009),b,.079,.024,283+j)
      }
    }
    // A deep face plate catches glancing impacts at knuckle height.
    const base:V=[x-s*.038,1.271,.403]
    die(y,iron,base,forward,[[-.216,-.414],[.139,-.414],[.222,-.306],
      [.222,.336],[.143,.427],[-.216,.427]],.249,.023,3,arm)
    die(y,ember,add(base,[0,0,.022]),forward,rect(.337,.699),.063,.031,3)
    const p0=add(base,[0,.188,.042])
    die(y,trans,p0,forward,rect(.243,.218),.049,.016,3)
    stamp(y,p0,forward,s<0?'A':'B',.134,phosphor)
    const level=add(base,[0,-.077,.031])
    // Lever and a captive pin flanked by two raised guards.
    g.band(iron,level,-.039,.037,.076,0,.012,12,forward)
    g.band(nickel,level,.023,.051,.048,0,.009,9,forward)
    for(const k of signs)g.box(iron,add(level,[k*.106,-.067,.009]),[.039,.284,.134],.014)
    g.beam(arm,add(level,[0,0,.033]),add(level,[0,-.139,.059]),.052,.044,.009)
    g.pipe(dark,add(level,[-.083,-.131,.051]),add(level,[.083,-.131,.051]),.034,10)
    if(fine){
      for(const t of signs)for(const k of signs){
        screw(job,add(base,[t*.13,k*.318,.022]),forward,.024)
      }
      chip(y,add(base,[.065,.038,.022]),forward,.072,.025,432+s)
      rust(y,add(base,[-.073,-.381,0]),forward,.113,.027,71+s)
      for(let i=0;i<4;i++)g.box(steel,[x,.208-i*.038,.48],[.341,.009,.012],.003)
    }
  }
  const drive:V=[left,3.989,.127]
  // Full axle and tapered bearing behind the wire drum. The free end
  // of the continuous winding leaves tangentially at the inboard post.
  die(y,arm,[left,3.69,-.066],forward,rect(.611,.998),.341,.062,4,iron)
  g.band(steel,drive,-.44,.313,.054,0,.006,12,forward)
  const wire=spool(y,drive,forward,.287,.172,.019,cordage,cast,1.363)
  const returnPin:V=[1.758,3.297,.171]
  g.band(baffle,returnPin,-.46,.137,.259,0,.029,n,forward)
  g.band(lead,returnPin,.091,.189,.267,.194,.011,n,forward)
  g.band(steel,returnPin,.126,.192,.091,0,.011,n,forward)
  for(let j=0;j<7;j++){
    const a=clock(forward,(j+.3)*tau/7)
    g.beam(arm,at(returnPin,a,.066,0,.169),at(returnPin,a,.216,.041,.157),.031,.053,.006)
    if(fine)rivet(job,at(returnPin,a,.233,0,.189),forward,.019)
  }
  g.pipe(cordage,wire,add(returnPin,[.043,.214,.118]),.019,9)
  g.pipe(charcoal,[-1.921,3.788,.212],[1.742,3.083,.316],.017,8)
  // Triangulated twin chords carry the suspended outer grille.
  const station=(t:number,h:number,z:number):V=>[-1.897+t*3.681,3.927-.734*t+h,z]
  for(const z of [-.278,-.101]){
    for(const h of [-.226,.317])
      g.beam(h>0?baffle:iron,station(0,h,z),station(1,h,z),.109,.091,.013)
    for(let j=0;j<9;j++){
      const k=j%2?1:0
      const a=station(j/9,k?.298:-.213,z),b=station((j+1)/9,k?-.213:.297,z)
      g.beam(j===2?ember:arm,a,b,.063,k?.057:.048,.007)
      if(fine&&z<-.2){
        die(y,cast,add(a,[0,0,-.061]),back,rect(.201,.139),.101,.023,3)
        for(const s of signs)screw(job,add(a,[.061*s,0,-.061]),back,.031)
      }
    }
  }
  // Offset downhill board and the dust vanes, locked in the service
  // position by individual stops. The opposed side carries the exit.
  const p:V=[-.346,2.93,.23]
  for(const s of signs){
    const x=p[0]+s*.838
    const cap=3.902-.199*(x+1.897)
    g.pipe(steel,[x,3.039,.092],[x,cap,-.169],.033,10)
    g.pipe(iron,[x,3.011,-.157],[x,cap,-.172],.022,8)
    g.box(iron,[x,3.133,-.12],[.134,.091,.452],.016)
    w.lamp([x,2.639,.177],phosphor[0],.744,-.613)
  }
  die(y,iron,p,forward,[[-1.056,-.287],[.934,-.287],[1.041,-.187],[1.041,.289],[-1.056,.289]],.431,.037,4,baffle)
  die(y,trans,add(p,[0,0,.017]),forward,rect(1.933,.424),.061,.026,3)
  stamp(y,add(p,[-.303,.029,.017]),forward,'LIFT',.224,milk)
  stamp(y,add(p,[.614,.027,.017]),forward,'B2',.251,phosphor)
  die(y,shade,[p[0],p[1],-.243],back,rect(1.867,.437),.112,.023,3)
  stamp(y,[p[0],p[1],-.243],back,'EXIT',.204,milk)
  for(let i=0;i<8;i++){
    const z=1.094+(i-3.5)*.083
    g.beam(i===1?arm:shadePlate,[z,2.592,.051],[z+.133,3.171,-.149],.092,.057,.006)
  }
  g.box(iron,[1.114,2.621,.033],[.764,.082,.137],.013)
  g.box(steel,[1.174,3.137,-.15],[.853,.123,.119],.014)
  g.beam(iron,[1.413,2.618,.034],[1.803,2.517,.154],.059,.093,.004)
  for(const s of signs) {
    const z=-.343+s*.087
    g.pipe(steel,[left+.174,1.614,z],[left+.174,3.856,z],.023,8)
  }
  const weight:V=[left+.171,2.173,-.321]
  g.box(iron,weight,[.244,.969,.234],.03)
  for(let j=0;j<7;j++)g.box(j===4?steel:baffle,add(weight,[0,(j-3)*.103,0]),[.323,.093,.297],.021)
  if(fine){
    legend(job,add(weight,[0,.103,-.153]),'190',.174,.073,back)
    for(let j=0;j<17;j++)g.box(j===7?phosphor:cladding,
      add(p,[-.844+j*.054,-.151,.018]),[.039,.021,.011],.003)
    for(const k of signs)screw(job,add(p,[k*.901,.247,0]),forward,.026)
    bleed(y,add(p,[.943,.251,0]),forward,.043,.027,41)
    chip(y,add(p,[.313,-.251,0]),forward,.266,.043,531)
  }
}
const cladding=metal.enamel(0x5c574d)
