import { strike, seep, rust } from './wear.ts'
import { percussion, recorder, stops } from './forumInstruments.ts'
import { formedTube, metal } from '../../port/metalwork'
import { add, along, type Axes, type V, unit, X, Y } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import {
  ash, blackened, bolt, cable, chalk, cord, fastener, felt, oxide, rubber, safety, stamp, zinc,
} from './joinery.ts'
import { flask, satchel, sheets } from './belongings.ts'

const deck=.3205
const shell=metal.enamel(0x403e3a)
const lead=metal.cord(0x252629)
const red=metal.enamel(0x894937)
const display=metal.glass(0x142831)
const chrome=metal.turned(0xc7c4b9)
const diaphragm=metal.grit(0x414044)
const strap=metal.elastic(0x35353a)

// A 61-key stage instrument. Chromatic groups reset at C and F, and the
// pitch wheels sit outside the playable width. The low boom of its frame
// carries the sustaining pedal cable back to the amplifier on the left.
export function keys(job:Job) {
  const {g,m,fine}=job
  const x=-1.43,z=-2.068
  const at=(a:number,b:number,c:number):V=>[x+a,deck+b,z+c]
  for(const s of signs) {
    g.beam(blackened,at(.367*s,.04,-.243),at(.367*s,.04,.27),.049,.053)
    for(const d of signs)g.pipe(rubber,at(.367*s,.04,d*.212),at(.367*s,.04,d*.274),.041,8)
    g.beam(zinc,at(.367*s,.041,s*.032),at(-.337*s,.743,s*.032),.044,.049)
    g.beam(blackened,at(.337*s,.738,-.126),at(.337*s,.738,.151),.034,.037)
  }
  g.pipe(m.trim,at(0,.403,-.076),at(0,.403,.081),.059,10)
  g.loft(red,[[-.177,.562,.038,.011],[.043,.562,.057,.019,.017],[.179,.562,.069,.011,.029]],
    at(0,.786,0),forward)
  g.box(shell,at(0,.846,.048),[1.037,.069,.191],.017)
  for(const s of signs) {
    g.box(ash,at(s*.548,.831,-.013),[.056,.116,.361],.012)
    g.box(zinc,at(s*.43,.813,.181),[.206,.068,.016],.006)
  }
  // A removable, low-profile heel switch sits under the keys.
  g.box(felt,at(.11,.021,-.241),[.114,.044,.194],.011)
  g.beam(zinc,at(.11,.034,-.319),at(.11,.069,-.17),.023,.085)
  if(fine) {
    const pitch=.0234
    for(let i=0;i<36;i++) {
      const xkey=(i-17.5)*pitch
      g.box(i===19?metal.grit(0xbeb8a3):chalk,at(xkey,.848,-.115),[pitch-.0017,.062,.159],.003)
      if([0,1,3,4,5].includes(i%7)&&i!==35)
        g.box(blackened,at(xkey+pitch*.5,.881,-.083),[.014,.029,.099],.002)
    }
    for(const u of [-.487,-.454])
      g.pipe(felt,at(u-.011,.846,-.116),at(u+.011,.846,-.116),.039,11)
    g.box(display,at(0,.882,.05),[.221,.017,.124],.005)
    for(let j=0;j<12;j++) {
      const x=-.088+j*.016,h=.061+.021*Math.sin(j*1.4)
      g.box(j===9?m.glow:m.signal,at(x,.892,.013+h*.5),[.006,.004,h])
    }
    for(let j=0;j<8;j++) {
      const u=-.454+j*.041
      g.box(rubber,at(u,.881,.037),[.011,.007,.114])
      g.box(j===1?safety:zinc,at(u,.894,.027+.026*Math.cos(j*3.1)),[.026,.024,.021])
      for(const v of [.016,.087])
        g.pipe(v<.04?blackened:oxide,at(-u,.877,v),at(-u,.916,v),.016,9)
    }
    for(const s of signs)for(const u of [.376,.429,.479])
      g.pipe(rubber,at(s*u,.817,.181),at(s*u,.817,.196),.017,7)
    stamp(g,'A12',at(-.024,.815,.178),.037,chalk,X,Y,.004)
    cord(g,cable,at(.112,.032,-.158),at(.274,.013,-.071),at(.357,.019,.003),at(.342,.087,.036),.005)
    cord(g,cable,at(-.429,.817,.19),at(-.622,.706,.364),at(-.651,.297,.423),at(-.793,.294,-.253),.009)
    g.box(lead,at(.332,.094,.036),[.064,.043,.081])
  } else {
    g.box(chalk,at(0,.848,-.115),[.847,.051,.156])
    for(let i=0;i<10;i++)g.box(rubber,at((i-4.5)*.08,.873,-.086),[.038,.026,.09])
  }
}

function stool({g,m,fine}:Job) {
  // Gas-lift stool behind the instrument. Feet land outside the stand.
  const foot:V=[-1.419,deck,-2.689]
  g.pipe(zinc,foot,add(foot,[0,.531,0]),.034,9)
  for(let i=0;i<3;i++) {
    const point=add(foot,[Math.sin(i*2.094)*.216,.017,Math.cos(i*2.094)*.216])
    g.beam(blackened,point,add(foot,[0,.248,0]),.044,.031)
    g.pipe(rubber,point,add(point,[0,.023,0]),.035,7)
  }
  g.band(zinc,foot,.439,.512,.171,0,.018,12,vertical)
  g.band(felt,foot,.487,.559,.192,0,.021,fine?22:10,vertical)
  if(fine)g.band(m.trim,foot,.503,.517,.194,.187,0,20,vertical)
}

// Speaker cone, dust cover and protective grille. The rolled suspension
// is seen through the diagonal openings of the receiver's finger guard.
export function amplifier({g,m,fine}:Job) {
  const x=-2.271,z=-2.556
  const at=(a:number,b:number,c:number):V=>[x+a,deck+b,z+c]
  g.box(rubber,at(0,.332,0),[.516,.592,.409],.028)
  for(const s of signs)for(const d of signs)
    g.pipe(blackened,at(s*.204,-.003,d*.152),at(s*.204,.071,d*.152),.032,7)
  g.box(diaphragm,at(0,.304,.199),[.449,.467,.041],.018)
  g.box(zinc,at(0,.573,.202),[.434,.069,.022])
  const speaker=at(0,.303,0)
  g.band(blackened,speaker,.208,.242,.201,.158,0,fine?18:8,forward)
  g.turn(felt,speaker,[[.219,.177],[.243,.156],[.224,.082],[.233,.057],[.257,0]],fine?16:8,forward)
  if(fine) {
    for(let i=-6;i<=6;i++) {
      const v=i*.032
      g.box(blackened,at(v,.304,.261),[.009,.414,.008])
    }
    for(const s of signs) {
      g.box(m.trim,at(0,.303+.207*s,.24),[.416,.014,.051])
      g.box(blackened,at(s*.237,.33,.207),[.035,.52,.041])
      fastener(g,at(s*.199,.099,.261),.011)
    }
    for(let j=0;j<7;j++) {
      const u=.047*j-.157
      g.pipe(j===6?m.glow:rubber,at(u,.577,.207),at(u,.577,.237),.016,8)
    }
    formedTube(g,strap,[at(-.084,.616,0),at(-.084,.675,0),at(.084,.675,0),at(.084,.616,0)],.016,.036,7)
    g.pipe(zinc,at(.134,.301,.195),at(.134,.301,.271),.023,9)
  }
}

export function stand({g,m,fine}:Job) {
  const x=-.271,z=-1.383
  const at=(a:number,b:number,c:number):V=>[x+a,deck+b,z+c]
  for(let i=0;i<3;i++) {
    const angle=2.094*i+.21
    const end=at(.267*Math.sin(angle),.022,.267*Math.cos(angle))
    g.pipe(blackened,at(0,.189,0),end,.014,7)
    g.pipe(rubber,end,add(end,[0,-.023,0]),.027,7)
  }
  g.pipe(blackened,at(0,.057,0),at(0,.939,0),.022,8)
  g.pipe(chrome,at(0,.881,0),at(0,1.427,0),.014,8)
  for(const y of [.167,.911,1.39])g.band(rubber,at(0,y,0),-.046,.029,.036,0,.007,10,vertical)
  g.pipe(blackened,at(.079,1.292,.178),at(-.124,1.576,-.239),.014,7)
  g.pipe(felt,at(.072,1.301,.169),at(.119,1.245,.243),.032,8)
  const foot=at(-.131,1.551,-.147),tip=at(-.108,1.618,-.296)
  g.pipe(zinc,foot,tip,.019,10,.024)
  g.turn(rubber,tip,[[-.044,.019],[-.026,.034],[.009,.037],[.032,.028],[.046,0]],fine?14:8,along(foot,tip))
  g.pipe(m.trim,at(-.145,1.567,-.219),at(-.093,1.567,-.219),.029,8)
  if(!fine)return
  g.pipe(zinc,at(-.041,1.407,0),at(.069,1.407,0),.017,8)
  g.pipe(m.trim,at(.054,1.407,0),at(.081,1.407,0),.031,8)
  cord(g,lead,foot,at(-.198,1.493,.249),at(.191,1.297,.061),at(.017,.993,.007),.005)
  cord(g,lead,at(.017,.993,.007),at(.012,.721,.023),at(.171,.046,-.011),at(-.179,.007,.004),.005)
  for(const h of [.408,.742,.988])g.band(rubber,at(0,h,0),0,.022,.027,0,0,7,vertical)
}

export function wedge({g,m,fine}:Job,x:number) {
  // Low end faces the public, raised cone looks up toward the performer.
  const body:V=[x,deck,-.835]
  const at=(u:number,y:number,z:number)=>add(body,[u,y,z])
  const axes:Axes=[X,unit([0,.769,-.639]),unit([0,.639,.769])]
  g.loft(rubber,[[-.194,.229,.059,.017,0,.047],[.104,.241,.151,.019,0,.143],
    [.191,.219,.151,.018,0,.143]],body,forward)
  g.box(felt,at(0,.183,-.037),[.432,.037,.376],0,axes)
  g.box(blackened,at(0,.158,.196),[.379,.186,.027],fine?.01:0)
  g.box(rubber,at(-.064,.157,.212),[.177,.089,.012])
  for(const s of signs)g.pipe(m.trim,at(-.071+s*.045,.162,.211),at(-.071+s*.045,.162,.232),.019,7)
  if(!fine)return
  for(let i=-8;i<=8;i++)
    g.box(zinc,at(.022*i,.191,-.047),[.004,.029,.337],0,axes)
  for(const s of signs) {
    g.box(m.frame,at(s*.205,.194,-.052),[.03,.042,.369],0,axes)
    fastener(g,at(s*.157,.228,.209),.012)
  }
  stamp(g,x>0?'B2':'A1',at(.091,.145,.209),.043,chalk)
}

export function consoleCase(job:Job) {
  const {g,m,fine}=job
  const x=1.914,z=-2.443
  const point=(u:number,y:number,v:number):V=>[x+u,deck+y,z+v]
  // Four rubber castors are inset from aluminium shell extrusions.
  for(const s of signs)for(const d of signs) {
    const u=.361*s,v=.235*d
    g.pipe(rubber,point(u-.028,.066,v),point(u+.028,.066,v),.067,fine?12:8)
    g.box(zinc,point(u,.126,v),[.101,.074,.118])
    if(fine)g.pipe(bolt,point(u-.049,.066,v),point(u+.049,.066,v),.026,7)
  }
  g.box(blackened,point(0,.495,0),[.957,.716,.665],.018)
  for(const h of [.166,.686,.831]) {
    g.box(zinc,point(0,h,0),[.976,.031,.682])
    if(fine)g.box(blackened,point(0,h,.341),[.89,.008,.014])
  }
  for(const s of signs) for(const d of signs)
    g.box(zinc,point(s*.461,.512,d*.306),[.061,.692,.069])
  g.box(m.panel,point(.149,.451,.334),[.52,.246,.027],.012)
  g.box(felt,point(-.239,.451,.342),[.177,.144,.031],.009)
  if (fine) {
    strike(job,point(-.199,.453,.3575),.061,.073,1.938)
    seep(job,point(.227,.33,.3325),.358,.131,1.907,rust)
    stamp(g,'C12',point(.153,.456,.347),.144,chalk,X,Y,.004)
    formedTube(g,zinc,[point(-.302,.475,.342),point(-.3,.413,.384),point(-.186,.413,.384),point(-.185,.475,.342)],.012,.034,7)
    for(const s of signs) {
      const a=.324*s
      g.box(blackened,point(a,.68,.348),[.102,.172,.021])
      g.box(zinc,point(a,.67,.366),[.058,.081,.029])
      for(const h of [.633,.719])fastener(g,point(a,.67+h-.673,.375),.011)
    }
  }
  // Resting sound desk. The display and faders face the stage technician.
  g.loft(shell,[[-.252,.416,.107,.016,0,.09],[.237,.416,.041,.016,0,.034]],point(0,.854,0),forward)
  const y=(v:number)=>.98813-.24949*v
  g.box(display,point(-.263,1.024,-.102),[.207,.063,.172],.012)
  const channels=fine?9:5
  for(let j=0;j<channels;j++) {
    const u=-.086+j*.48/channels
    const a=.087+.082*Math.sin(j*1.618)
    g.beam(blackened,point(u,y(.021),.021),point(u,y(.208),.208),.017,.011)
    g.box(j===1?m.accent:chalk,point(u,y(a)+.014,a),[.032,.024,.031])
    for(let i=0;i<(fine?3:1);i++) {
      const z=-.051-i*.054
      g.pipe(i===2?safety:rubber,point(u,y(z)-.017,z),point(u,y(z)+.019,z),.016,7)
    }
  }
  if(fine) {
    g.band(rubber,point(-.274,0,.152),.934,.981,.067,0,.006,12,vertical)
    flask(job,point(-.274,.981,.152))
    for(let j=0;j<7;j++)
      g.box(j===1?m.glow:m.signal,point(-.327+j*.022,1.056,-.09),[.009,.006,.076+.039*Math.sin(j*2.1)])
  }
}

// Patch snakes terminate under the amplifier, the two floor boxes and the
// mixer. Keep all of them within the stage edge, away from the ramp.
function loom(job: Job) {
  const {g,m}=job
  const at=(x:number,z:number,h=.006):V=>[x,deck+h,z]
  for(const s of signs) {
    const start=at(1.119*s-.116,-.606,.161)
    const lower=at(1.431*s,-.528)
    cord(g,cable,start,add(start,[0,0,.086]),at(1.209*s,-.433),lower,.007)
    cord(g,cable,lower,at(1.801*s,-.454),at(1.391*s,-.977),at(1.568*s,-1.364),.007)
    cord(g,cable,at(1.568*s,-1.364),at(1.677*s,-1.591),at(2.315*s,-1.557),at(2.236*s,-2.29,.294),.007)
    const u=s*1.569
    g.box(m.tread,at(u,-1.365,.008),[.147,.016,.043])
  }
  cord(g,lead,at(-.45,-1.379,.007),at(-.891,-1.4),at(-.701,-1.777),at(-.923,-1.703),.006)
  cord(g,lead,at(-.923,-1.703),at(-1.267,-1.578),at(-2.127,-1.743),at(-2.117,-2.297,.294),.006)
  for(const s of signs)g.box(m.trim,at(.013*s,-2.414,.004),[.023,.009,.197])
}

export function backline(job:Job) {
  if(job.dry)percussion(job)
  else {
    keys(job)
    if(job.ice)stops(job)
    else recorder(job)
  }
  stool(job)
  amplifier(job)
  stand(job)
  for(const s of signs)wedge(job,s*1.119)
  consoleCase(job)
  if(job.fine) {
    loom(job)
    sheets(job,[.372,deck+.003,-1.417])
  }
  // One bag on the aisle-side seat, left by the act during sound check.
  if(job.ice)satchel(job,[.55,.526,1.421])
  else if(job.dry)satchel(job,[-.966,.493,2.041])
  else satchel(job,[.706,job.fine?.482:.49,1.583])
}
