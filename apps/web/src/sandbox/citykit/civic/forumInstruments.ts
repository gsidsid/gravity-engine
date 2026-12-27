import { metal } from '../../port/metalwork'
import { add, type Axes, type V, mul, tau, unit } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import { blackened, bolt, cable, chalk, cord, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { rust, seep, strike } from './wear.ts'

const pewter=metal.satin(0x4e514f)
const brass=metal.turned(0xc3914e)
const lacquer=metal.enamel(0x804239)
const hide=metal.grit(0xb9ab8e)
const indigo=metal.enamel(0x285064)
const orange=metal.optic(0xff9245)
const amber=metal.glass(0x462e17)
const deck=.3205

// Two independently driven reels and a central head block on a rack of
// short drawers. The left reel still carries most of the recording tape.
export function recorder(job:Job) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>[.947+x,y+deck,z-2.455]
  g.box(blackened,p(0,.448,0),[.681,.82,.489],.029)
  for(const s of signs) {
    g.box(oxide,p(s*.328,.433,0),[.041,.847,.512])
    g.box(rubber,p(s*.246,.027,0),[.098,.059,.439])
    g.box(zinc,p(s*.31,.676,.251),[.041,.358,.042])
  }
  for(let j=0;j<3;j++) {
    const y=.151+j*.113
    g.box(tint(pewter,.871+.083*j),p(0,y,.237),[.594,.106,.083])
    g.box(rubber,p(0,y,.28),[.207,.049,.023])
    if(fine)g.box(bolt,p(0,y+.016,.294),[.153,.023,.016])
  }
  g.box(m.frame,p(0,1.026,.004),[.673,.561,.398],.014)
  g.box(pewter,p(0,1.061,.209),[.636,.441,.043],.019)
  g.box(blackened,p(0,.769,.228),[.592,.144,.099])
  g.box(zinc,p(0,.873,.242),[.156,.059,.094])
  for(const s of signs) {
    const c=p(s*.156,1.101,.207),n=fine?18:9
    const radius=s<0?.119:.078
    const polar=(r:number,a:number,z:number):V=>add(c,[r*Math.cos(a),r*Math.sin(a),z])
    g.band(amber,c,.013,.078,radius,0,0,n,forward)
    g.band(zinc,c,.022,.096,.139,.123,0,n,forward)
    g.band(m.trim,c,.011,.087,.048,0,0,10,forward)
    g.pipe(rubber,add(c,[0,0,.078]),add(c,[0,0,.111]),.019,6)
    for(let i=0;i<3;i++) {
      const a=tau*i/3+.443*s
      g.beam(zinc,polar(.031,a,.082),polar(.132,a,.082),.037,.019)
    }
    const wheel=p(.209*s,.887,.229)
    g.band(brass,wheel,-.011,.056,.028,0,0,8,forward)
    g.beam(rubber,add(c,[radius*s,-.008,.047]),add(wheel,[.026*s,0,.024]),.009,.021)
    g.beam(rubber,add(wheel,[.018*s,-.021,.023]),p(.059*s,.859,.26),.006,.019)
    g.box(m.glow,p(.133*s,.77,.277),[.161,.078,.018])
    if(!fine)continue
    g.beam(rubber,p(.133*s,.743,.287),p(.133*s+.037,.797,.287),.008,.009)
    for(const h of [.537,.638]) {
      const at=p(.175*s,h,.244)
      g.pipe(blackened,at,add(at,[0,0,.036]),.041,9)
      g.pipe(bolt,add(at,[0,0,.032]),add(at,[0,0,.047]),.022,8)
    }
  }
  if(fine) {
    for(let j=0;j<6;j++)g.box(j===1?orange:zinc,p(-.089+j*.036,.516,.253),[.024,.038,.054])
    stamp(g,'B2',p(-.011,.619,.244),.051,chalk)
    cord(g,cable,p(.31,.763,-.082),p(.732,.611,-.101),p(.416,.977,.041),p(.764,.996,.103),.013,9)
    seep(job,p(-.254,.411,.2785),.086,.074,4.96,rust)
  }
}

// The pressure stop console has its own upper manual, chromatic toe
// pedals and a visible row of electrically actuated pilot valves. The
// pedals and lower manual are played from the rear side of the stage.
export function stops(job:Job) {
  const {g,fine,m}=job
  const p=(x:number,y:number,z:number):V=>[-1.43+x,deck+y,-2.068+z]
  g.box(indigo,p(0,.426,.103),[1.012,.613,.182],.031)
  g.box(blackened,p(0,.438,.194),[.906,.396,.069])
  g.box(m.panel,p(0,.948,.071),[1.163,.157,.329],.032)
  g.box(blackened,p(0,1.069,.14),[1.093,.158,.163])
  g.box(indigo,p(0,.089,-.237),[.791,.104,.294],.014)
  const count=fine?29:13
  for(let j=0;j<count;j++) {
    const x=(j-(count-1)*.5)*.839/count
    g.box(chalk,p(x,1.031,-.045),[.786/count,.036,.163])
    if(fine&&[0,1,3,4,5].includes(j%7)&&j!==28)
      g.box(blackened,p(x+.013,1.051,-.011),[.016,.027,.113])
  }
  for(let j=0;j<13;j++) {
    const x=.061*(j-6)
    g.box(j%4===0?pewter:oxide,p(x,.139,-.233),[.042,.049,.291])
    g.pipe(j===3?m.accent:zinc,p(x,.238,.251),p(x,.634,.251),.024,7)
    if(fine) {
      g.pipe(m.trim,p(x,.28,.251),p(x,.338,.251),.029,7)
      const pilot=p(x,.437,.254)
      g.band(j%4===0?orange:indigo,pilot,.013,.053,.027,0,0,7,forward)
    }
  }
  for(const y of [.243,.64])g.pipe(m.frame,p(-.427,y,.247),p(.438,y,.247),.051,9)
  for(const s of signs) {
    g.box(m.frame,p(.521*s,.421,.019),[.079,.807,.352],.023)
    g.box(blackened,p(.521*s,.047,-.039),[.133,.102,.528])
    g.box(m.panel,p(.503*s,1.027,-.037),[.104,.221,.181],.019)
    for(let j=0;j<4;j++) {
      const v=p((.071+.121*j)*s,1.076,.075)
      g.pipe(j===1?m.accent:chalk,v,add(v,[0,.037,-.076]),.029,7)
    }
    if(fine)cord(g,cable,p(.42*s,.257,.253),p(.67*s,.112,.486),p(.391*s,.076,.219),p(.466*s,.017,-.052),.027,7)
  }
  g.box(m.signal,p(0,1.089,.218),[.961,.029,.024])
  if(fine) {
    g.box(m.frame,p(0,1.201,.127),[.664,.221,.073],.019)
    stamp(g,'C12',p(0,1.202,.163),.102,m.glow)
    cord(g,cable,p(.402,.233,.236),p(.669,.122,.372),p(.864,-.033,.102),p(.808,.039,-.459),.023)
    cord(g,cable,p(.808,.039,-.459),p(.742,.027,-1.209),p(.301,.012,-1.114),p(.337,.126,-1.426),.024)
  }
}

// The bass drum rests on two rubber spurs. Toms share the centre post
// while the floor drum and cymbal stands can move independently.
function drum({g,fine}:Job,c:V,axes:Axes,r:number,d:number,paint:typeof lacquer) {
  const at=(a:number,t:number,u:number)=>add(c,add(mul(axes[0],u),add(mul(axes[1],r*t*Math.cos(a)),mul(axes[2],r*t*Math.sin(a)))))
  const n=fine?18:9
  g.band(paint,c,-d,d,r,0,0,n,axes)
  for(const s of signs) {
    const z=s*d
    g.band(hide,c,z-.007,z+.007,r*.979,0,0,n,axes)
    g.band(zinc,c,z-.019,z+.021,r*1.046,r*.934,0,n,axes)
  }
  if(!fine)return
  for(let j=0;j<8;j++) {
    const a=tau*j/8
    g.pipe(brass,at(a,1.012,-d-.012),at(a,1.012,d+.013),.008,6)
    g.pipe(blackened,at(a,1.015,-.035),at(a,1.015,.044),.016,6)
  }
}

export function percussion(job:Job) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number):V=>[-1.414+x,deck+y,-2.038+z]
  drum(job,p(0,.34,.057),forward,.307,.209,lacquer)
  g.pipe(blackened,p(0,.529,.018),p(0,.862,.018),.029,8)
  g.pipe(brass,p(-.26,.768,.017),p(.26,.768,.017),.033,8)
  for(const s of signs) {
    drum(job,p(.179*s,.811,.014),vertical,.158,.103,s<0?indigo:lacquer)
    g.beam(zinc,p(.379*s,.022,.229),p(.273*s,.366,.112),.034)
    g.box(rubber,p(.383*s,.023,.228),[.082,.047,.063])
    const foot=p(.533*s,0,.196)
    const top=add(foot,[0,s<0?1.226:1.113,0])
    g.pipe(zinc,foot,top,.016,8)
    for(let k=0;k<3;k++) {
      const a=k*tau/3+.826*s
      const u=add(foot,[.184*Math.sin(a),.021,.171*Math.cos(a)])
      g.beam(zinc,add(foot,[0,.276,0]),u,.021)
      if(fine)g.pipe(rubber,add(u,[0,-.023,0]),add(u,[0,.017,0]),.019,6)
    }
    const axis:Axes=[unit([.147*s,1,0]),[0,0,1],unit([1,-.147*s,0])]
    const r=s===1?.217:.236
    g.turn(brass,top,[[-.063,.021],[-.097,r],[-.084,r],[-.056,.096],[-.027,.047],[-.021,.011]],fine?24:11,axis)
    g.band(blackened,top,-.037,.012,.022,0,0,8,vertical)
    g.band(m.trim,foot,.728,.813,.028,0,0,7,vertical)
  }
  const tom=p(.561,.586,-.274)
  drum(job,tom,vertical,.204,.221,indigo)
  for(let i=0;i<3;i++) {
    const a=i*tau/3
    g.pipe(zinc,add(tom,[.197*Math.cos(a),0,.197*Math.sin(a)]),
      p(.561+.243*Math.cos(a),-.002,-.274+.239*Math.sin(a)),.013,7)
  }
  if(!fine)return
  g.box(blackened,p(.118,.293,.269),[.12,.059,.019])
  stamp(g,'ARC',p(0,.409,.273),.109,soot)
  const u=p(.139,.299,.283)
  cord(g,cable,u,p(.479,.228,.307),p(.226,.018,.531),p(.688,.006,.378),.007)
  for(let j=0;j<2;j++) {
    const v=.083*j
    g.pipe(oxide,p(.404+v,.812,-.431),p(.628+v,.821,-.102),.011,7,.006)
  }
  strike(job,p(.122,.289,.278),.095,.028,1.741)
}
const soot=metal.grit(0x473928)
