// Twelve input strips and a separate stereo group. All controls live in
// the same tilted basis so that fader caps rest on the engraved scales.
import { type V, type Axes } from '../../../vessel/geometry'
import { type Yard, nose, pair } from '../../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, gun, nickel, screw, side, steel, top } from '../../mobility/machining.ts'
import { docket } from '../../mobility/fleet.ts'
import { bleed, chip, fretting, rand } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { cover, dial, journal, slideWear, winding } from '../../workshop/tooling.ts'
import { amber, basalt, belt, brassplate, cable, hasp, ivory, knob, label, led, lens, oxide, pull, shell, slate, socket, stage, tilt, timber, trim, wire } from './stock.ts'

const rise=.269,run=Math.sqrt(1-rise*rise)
const panel:Axes=[[0,run,rise],[1,0,0],[0,rise,-run]]
const origin:V=[0,.942,.006]
const slot=.181

export function fader(a:Yard,p:V,level:number,tone=ivory,length=slot) {
  const {g,fine}=a
  const c=at(p,nose,0,length*(level-.5))
  g.box(dark,p,[.009,length,.004],fine?.001:0)
  g.box(tone,at(c,nose,0,0,.011),[.033,.023,.022],fine?.004:0)
  if(!fine)return
  g.box(gun,at(c,nose,0,0,.022),[.028,.003,.002])
  for(const s of pair)g.box(cast,at(c,nose,0,s*.008,.021),[.03,.0017,.003])
  for(let i=0;i<=10;i++) {
    const width=i===7?.01:i%2?.003:.006
    g.box(i===7?ivory:label,at(p,nose,-.014,length*(i*.1-.5),.0002),[width,.0011,.0015])
  }
}

function strips(a:Yard) {
  const {g,fine,dust,ice}=a
  cover(a,slate,[0,0,0],nose,.945,.551,.072,.027)
  const variation=rand(471)
  // Bus strips are removable as banks of four. The two output faders
  // have a slightly longer travel and a hand-trimmed gain stop.
  for(let i=0;i<3;i++) {
    const x=-.309+i*.216
    cover(a,i===1?gun:basalt,[x,0,.006],nose,.21,.513,.017,.009)
    if(!fine)continue
    for(const s of pair) {
      screw(a,[x+.093*s,.244,.006],nose,.009)
      screw(a,[x+.093*s,-.244,.006],nose,.009)
    }
  }
  for(let i=0;i<12;i++) {
    const x=-.39+i*.054,c:V=[x,-.094,.006]
    const level=[.56,.46,.81,.72,.29,.14,.6,.47,.031,.805,.48,.65][i]
    fader(a,c,level,i===1||i===8?oxide:i%4===0?label:ivory)
    for(let j=0;j<(fine?4:2);j++){
      const p:V=[x,.056+j*(fine?.043:.117),.006]
      knob(a,p,nose,.015,-1.81+variation()*3.62,j===3?brassplate:j===2?trim(a):belt)
    }
    if(!fine)continue
    const t=clock(nose,(variation()-.5)*.084)
    cover(a,i%4===2?ivory:label,[x,-.222,.009],t,.045,.024,.004,.002)
    stamp(a,[x,-.222,.009],t,String(i+1),.012,gun)
    for(const k of pair)g.box(k===1&&i===8?oxide:cast,[x+k*.011,.017,.008],[.017,.015,.008],.002)
    for(let j=0;j<6;j++)g.box(j>Math.floor(level*7)?dark:j===5?amber:led,[x+.016,-.149+j*.018,.0065],[.004,.009,.002])
    g.box(i===8?oxide:dark,[x,.215,.008],[.025,.013,.008],.002)
  }
  const out:V=[.336,0,.006]
  cover(a,shell(a),out,nose,.188,.513,.014,.012)
  for(const s of pair) {
    const x=.336+.046*s
    fader(a,[x,-.099,.006],s<0?.716:.74,s<0?oxide:ivory,.221)
    knob(a,[x,.061,.006],nose,.026,s<0?.463:-.733,steel)
    if(ice) {
      cover(a,lens,[x,.166,.011],nose,.069,.117,.008,.004)
      for(let j=0;j<10;j++){
        const m=j>7+s?dark:j>6?amber:led
        g.box(m,[x,.121+j*.01,.012],[.034,.005,.003])
      }
    } else dial(a,[x,.163,.017],nose,.043,'VU',s*.523,dust)
  }
  if(!fine)return
  stamp(a,[.339,-.232,.006],nose,'L    R',.019,ivory)
  for(const s of pair) {
    cover(a,trim(a),[s*.453,0,.003],nose,.021,.481,.014,.006)
    for(const d of pair)screw(a,[s*.454,d*.203,.003],nose,.013)
    fretting(a,[s*.451,0,.003],clock(nose,Math.PI/2),.348,.006,14,376+s)
  }
  slideWear(a,[-.093,-.24,.006],nose,.145,.008,751)
}

function wheel(a:Yard,x:number,z:number) {
  const {g,fine}=a,p:V=[x,.071,z],b=side(Math.sign(x)),n=fine?20:8
  g.band(charcoal,p,-.029,.029,.071,.028,fine?.01:0,n,b)
  g.band(nickel,p,-.034,.031,.042,0,.003,n,b)
  for(const s of pair) {
    g.beam(cast,[x+s*.038,.071,z],[x+s*.038,.162,z-.047],.035,.011,.002)
    g.pipe(steel,p,[x+.046*s,.071,z],.017,fine?12:6)
  }
  cover(a,steel,[x,.172,z-.037],top,.116,.106,.029,.014)
  if(!fine)return
  journal(a,at(p,b,0,0,.044),b,.021)
  const lever:V=[x,.113,z+.087]
  g.beam(oxide,[x,.15,z-.027],lever,.014,.046,.002)
  g.box(steel,lever,[.063,.014,.037],.002)
  for(let j=-1;j<=1;j++)g.box(belt,[x,.121,z+.087+j*.009],[.042,.004,.005])
}

function chassis(a:Yard) {
  const {g,fine,tube}=a
  const base:V=[0,.794,-.011]
  g.loft(basalt,[[-.303,.473,.103,.023,0,.108],[-.129,.496,.091,.024,0,.094],
    [.247,.493,.033,.012,0,.038],[.291,.472,.019,.011,0,.028]],base,nose)
  strips(tilt(a,origin,panel))
  for(const s of pair) {
    const x=s*.361
    for(const k of pair)wheel(a,x,k*.235)
    cover(a,steel,[x,.207,-.029],top,.154,.606,.049,.019)
    g.beam(gun,[x,.79,.066],[x,.792,-.273],.068,.097,.007)
    const q=at(origin,panel,s*.449,0,-.047)
    tube(a.dust?brassplate:cast,[at(q,panel,0,-.222),at(q,panel,0,-.284,.035),
      at(q,panel,-.162*s,-.293,.038),at(q,panel,-.212*s,-.227,-.011)],.014,.031)
    if(!fine)continue
    for(const k of pair) {
      screw(a,[x+.052*k,.207,.232],top,.017)
      chip(a,[x+.048*k,.207,-.223],top,.024,.049,281+k+s)
    }
  }
  g.beam(frame(a),[-.416,.18,-.224],[.421,.18,-.224],.042,.068,.005)
  // A recessed rear insert bus, with latching cable ends and relief boots.
  cover(a,frame(a),[0,.901,-.319],back,.814,.141,.046,.014)
  for(let i=0;i<(fine?10:5);i++) {
    const x=-.348+i*(fine?.077:.163)
    socket(a,[x,.896,-.319],back,.021,i===1||i===3)
    if(fine)g.box(i===3?oxide:ivory,[x,.94,-.321],[.027,.007,.005])
  }
  if(!fine)return
  for(const s of pair) {
    hasp(a,[s*.399,.901,-.328],back,.678)
    const x=s*.304
    screw(a,[x,.947,-.319],back,.019)
    bleed(a,[x,.941,-.319],back,.068,.01,481+s)
  }
  cover(a,gun,[-.295,.242,-.32],back,.167,.091,.089,.018)
  for(const i of [1,3]) {
    const x=-.348+.077*i,q=-.365+.036*i
    socket(a,[q,.244,-.32],back,.02,true)
    tube(i===1?wire(a):cable,[[x,.896,-.351],[x,.867,-.389],[x+.012,.689,-.384],
      [q,.476,-.367],[q,.316,-.379],[q,.244,-.352]],.008,.037)
  }
}
const frame=(a:Yard)=>a.ice?slate:a.dust?brassplate:gun

function rolling(a:Yard) {
  const {g,fine,tube}=a
  // Two independent flight cases are pinned to a pair of skids. A short
  // slide drawer is left cracked open beneath the pad for the cue list.
  for(const s of pair){
    const x=.289*s,w=.354
    cover(a,s===1?shell(a):basalt,[x,.797,-.039],top,w,.542,.612,.038)
    for(const y of [.25,.654,.781])g.box(cast,[x,y,-.037],[w+.016,.031,.567],.008)
    for(const k of pair) {
      cover(a,steel,[x+k*.158,.448,.241],nose,.034,.368,.047,.006)
      hasp(a,[x+k*.109,.657,.255],nose,.759)
    }
    pull(a,[x,.428,.232],nose,.186)
    pull(a,[s*.477,.494,0],side(s),.271)
    cover(a,timber,[s*.477,.49,-.018],side(s),.452,.413,.051,.021)
    if(!fine)continue
    for(const k of pair) {
      screw(a,[s*.477,.622,.164*k],side(s),.019)
      bleed(a,[s*.477,.618,.164*k],side(s),.12,.016,s+k+748)
    }
    slideWear(a,[s*.477,.335,.036],side(s),.281,.05,931+s)
    docket(a,[x,.345,.242],nose,.193,.052,s>0?'AUDIO':'STEMS')
  }
  cover(a,slate,[-.29,.742,.326],nose,.29,.067,.173,.009)
  cover(a,label,[-.292,.777,.261],top,.188,.107,.009,.004)
  tube(nickel,[[-.371,.729,.315],[-.371,.731,.368],[-.235,.731,.368],[-.235,.731,.313]],.009,.017)
  cover(a,steel,[-.391,1.042,-.223],top,.094,.092,.133,.017)
  tube(gun,[[-.391,1.023,-.223],[-.436,1.193,-.193],[-.351,1.244,.037],[-.215,1.212,.085]],.011,.062)
  const c:V=[-.208,1.194,.084]
  g.band(shell(a),c,-.043,.02,.059,0,.011,fine?18:8,top)
  g.band(amber,c,-.049,-.029,.053,0,.004,fine?16:8,top)
  if(fine) {
    for(let i=0;i<4;i++)g.box(gun,[-.304,.778,.23+.011*i],[.108+.013*i,.003,.003])
    g.band(cast,c,.01,.048,.028,0,.003,16,top)
  }
}

function insulated(a:Yard) {
  const {g,tube,fine}=a
  // The closed controller has two dry side compartments and an angled
  // metering bridge. The hood follows the readouts, leaving faders clear.
  cover(a,slate,[0,.247,-.042],top,.943,.592,.049,.025)
  g.loft(trim(a),[[.237,.449,.269,.049],[.313,.449,.261,.031],
    [.441,.337,.201,.048,0,.03],[.728,.372,.226,.041],[.814,.463,.28,.044]],[0,0,-.038],top)
  cover(a,shell(a),[0,.544,.192],nose,.611,.337,.117,.039)
  for(let j=0;j<(fine?14:7);j++){
    const x=-.231+j*(fine?.036:.075)
    g.box(j===7?steel:slate,[x,.579,.201],[.018,.166,.029],.004)
  }
  for(const s of pair) {
    const x=.471*s
    tube(cast,[[s*.351,.287,-.183],[x,.676,-.217],[x,1.222,-.193],[x*.71,1.307,-.167]],.032,.057)
    cover(a,shell(a),[s*.513,.524,0],side(s),.359,.331,.204,.039)
    const cheek=clock(side(s),.272*s),q:V=[s*.498,.944,-.026]
    cover(a,trim(a),q,cheek,.551,.137,.049,.024)
    if(fine) {
      for(const d of pair)screw(a,at(q,cheek,.223*d,0),cheek,.018)
      slideWear(a,at(q,cheek,0,.019),cheek,.313,.041,195+s)
      docket(a,at(q,cheek,0,-.023,.008),cheek,.146,.036,'IP 66')
    }
    hasp(a,[s*.411,.489,.192],nose)
    if(!fine)continue
    for(let i=0;i<9;i++)g.box(slate,[s*.517,.431+.023*i,-.017],[.019,.011,.237],.002)
    for(const k of pair)screw(a,[x+.042*s,.641,.12*k],side(s),.019)
  }
  const bridge:V=[0,1.175,-.209]
  cover(a,trim(a),bridge,nose,.838,.233,.119,.021)
  cover(a,lens,[0,1.174,-.197],nose,.756,.164,.024,.015)
  cover(a,slate,[0,1.327,-.19],top,.953,.313,.049,.029)
  g.box(led,[0,1.278,-.083],[.71,.015,.044],.004)
  for(let i=0;i<(fine?12:6);i++) {
    const x=-.313+i*(fine?.057:.124),h=.081+.034*Math.sin(i*2.34)
    g.box(i===3?amber:led,[x,1.111+h/2,-.196],[.014,h,.004])
    if(fine)g.box(label,[x+.017,1.163,-.195],[.003,.069,.007])
  }
  if(!fine)return
  docket(a,[0,.429,.207],nose,.224,.057,'SEAL 12')
  for(const s of pair) {
    socket(a,[s*.193,.43,.192],nose,.022)
    stamp(a,[s*.213,1.16,-.328],back,'C12',.045,slate)
    slideWear(a,[s*.247,1.327,-.206],top,.248,.126,336+s)
  }
}

function skeleton(a:Yard) {
  const {g,fine,tube}=a
  // An open undercarriage leaves space for the loom reel to rotate.
  for(const s of pair){
    for(const k of pair) {
      const x=s*(.401+.026*k)
      g.beam(k<0?shell(a):cast,[x,.18,.218*k],[x,.806,-.219*k],.051,.044,.007)
    }
    const q:V=[s*.473,.495,0]
    g.pipe(steel,[.331*s,.495,0],q,.024,fine?14:7)
    journal(a,q,side(s),.059)
    const x=.519*s
    tube(brassplate,[[s*.368,.184,-.217],[x,.557,-.258],[x,1.119,-.213],
      [x,1.073,.154],[x,.893,.281],[x,.746,.253],[.417*s,.612,.157]],.022,.061)
    g.pipe(cast,[.473*s,.817,.048],[x,.817,.039],.039,fine?14:7)
  }
  g.pipe(steel,[-.43,.495,0],[.429,.495,0],.034,fine?18:7)
  g.beam(frame(a),[-.414,.707,.101],[.42,.707,.101],.041,.052,.006)
  const reel:V=[0,.495,0]
  g.band(slate,reel,-.246,.246,.119,.033,.01,fine?22:10)
  for(const s of pair) {
    g.band(steel,reel,s*.231-.011,s*.231+.011,.179,.079,.004,fine?24:10)
    g.band(gun,reel,s*.252-.042,s*.252+.042,.092,.026,.006,fine?22:8)
  }
  if(fine)winding(a,reel,side(1),-.195,.196,.134,.017,10,wire(a))
  else g.band(cable,reel,-.218,.219,.145,.098,0,12)
  if(fine) {
    for(const s of pair){
      const p:V=[s*.243,.495,0],b=side(s)
      for(let i=0;i<8;i++) {
        const q=clock(b,.212+i*Math.PI/4)
        g.box(charcoal,at(p,q,0,.135),[.007,.02,.061],.002,q)
      }
      journal(a,[s*.293,.495,0],b,.059,brassplate)
    }
    tube(wire(a),[[.196,.495,-.134],[.196,.571,-.134],[.143,.689,-.075],[.112,.739,.092]],.017,.058)
  }
  cover(a,slate,[0,.739,.246],nose,.637,.113,.179,.018)
  for(let j=0;j<6;j++)socket(a,[-.251+j*.1,.741,.246],nose,.022)
  for(const k of pair) {
    const q:V=[.285*k,1.112,-.245]
    tube(nickel,[[.521*k,1.093,-.208],[.469*k,1.111,-.301],[.287*k,1.113,-.296]],.022,.037)
    cover(a,shell(a),q,nose,.211,.144,.094,.026)
    dial(a,[q[0],1.114,-.231],nose,.057,'VU',.511*k)
    if(!fine)continue
    for(const s of pair)screw(a,at(q,nose,s*.079,.042),nose,.014)
    bleed(a,at(q,nose,.079,.038),nose,.076,.018,715+k)
  }
}

export const desk=stage(a=>{
  chassis(a)
  if(a.ice)insulated(a)
  else if(a.dust)skeleton(a)
  else rolling(a)
})
