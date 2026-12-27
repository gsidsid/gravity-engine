import { formedTube, metal, milled } from '../../port/metalwork'
import { add, type V, mul, unit, X, Y, Z, tau } from '../../vessel/geometry'
import { type Job, forward, signs, vertical } from './fabrication.ts'
import { blackened, bolt, cable, cord, fold, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { rust, scar, seep } from './wear.ts'

const verdigris=metal.enamel(0x34615a)
const copper=metal.turned(0xa76b40)
const patina=metal.grit(0x426050)
const coral=metal.optic(0xff805b)
const navy=metal.glass(0x19282e)
const elbow=metal.satin(0x5b5247)

// The old canopy carries a shallow bowstring truss. Its two rolled chords
// have independent webs and flanges. The centreboard lifts out to the rear.
function marquee(job:Job) {
  const {g,m,fine}=job
  const count=fine?24:12
  const p=(t:number,d=0,z=0):V=>[3.672*t,5.066-1.434*t*t+d,-.267+z]
  const rail=(offset:number,z:number,w:number,h:number,paint:typeof copper)=>{
    const rows=Array.from({length:count+1},(_,i)=>{
      const t=i*2/count-1
      return {a:p(t,offset,z-w),b:p(t,offset,z+w),n:unit([t*.781,1,0])}
    })
    fold(g,paint,elbow,rows,h)
  }
  rail(.016,0,.189,.147,verdigris)
  rail(.019,.176,.044,.189,copper)
  rail(-.097,.226,.023,.037,m.glow)
  if(fine) {
    rail(.047,-.171,.042,.124,zinc)
    rail(-.031,.223,.022,.041,patina)
  }
  for(const s of signs) {
    g.box(blackened,[3.507*s,3.657,-.293],[.517,.187,.392],.026)
    g.beam(m.frame,p(.759*s,-.052,-.084),[s*3.284,3.59,-1.973],.106,.121)
    g.beam(copper,p(.317*s,-.129,0),[s*1.124,3.643,-.351],.133,.119)
    g.beam(zinc,p(.379*s,-.076,-.083),[s*1.912,3.641,-1.543],.053)
    const n=fine?6:3
    for(let j=0;j<n;j++) {
      const a=s*(.357+.579*j/n),b=a+s*.2895/n
      const foot:V=[3.672*b,3.608,-.272]
      g.beam(oxide,p(a,-.076),foot,.051,.063)
      g.beam(blackened,p(2*b-a,-.086),foot,.059,.043)
      if(fine)g.pipe(bolt,add(foot,[0,0,-.073]),add(foot,[0,0,.132]),.032,6)
    }
    for(const [j,w] of [1.251,.987,.574].entries()) {
      const u=1.42+w*.5
      const y=3.761+j*.158
      g.box(blackened,[s*u,y,-.147],[w,.102,.113])
      g.box(j===1?m.signal:m.glow,[s*u,y,-.091],[w-.069,.057,.041])
    }
  }

  const c:V=[0,4.182,-.123]
  if(fine)milled(g,verdigris,c,2.979,1.026,.241,.231,.059,4)
  else g.box(verdigris,c,[2.969,1.013,.243],.073)
  g.box(navy,add(c,[0,0,.117]),[2.827,.924,.102],.039)
  g.box(blackened,add(c,[0,.496,.017]),[2.586,.126,.427],.037)
  stamp(g,'ARC',add(c,[0,.031,.167]),.691,m.glow,X,Y,.047)
  for(const s of signs) {
    const u=1.188*s
    g.band(copper,add(c,[u,0,.154]),-.014,.083,.164,.112,.008,fine?18:9,forward)
    g.band(s<0?coral:m.signal,add(c,[u,0,.153]),.004,.069,.131,0,.026,fine?14:7,forward)
    if(fine) {
      for(let i=0;i<11;i++) {
        const x=s*(1.286-i*.122),y=4.182-.401
        g.pipe(i===4&&s===1?rubber:coral,[x,y,.037],[x,y,.064],.027,7,.021)
      }
      seep(job,[u,4.578,.045],.208,.249,u+2,rust)
      const plug:V=[s*1.287,4.352,-.221]
      cord(g,cable,plug,[s*2.324,4.201,-.749],[s*1.823,3.684,-.736],[s*2.696,3.678,-.427],.026)
    }
  }
  if(!fine)return
  // The exterior telltale row follows every other web intersection. The
  // bulb at the line junction was removed, leaving its ceramic socket.
  for(let i=-14;i<=14;i++) {
    const t=i/15
    const q=p(t,-.008,.205)
    g.pipe(blackened,q,add(q,[0,0,.072]),.042,7)
    g.pipe(i===8?rubber:i%5?m.glow:coral,add(q,[0,0,.064]),add(q,[0,0,.104]),.031,7,.023)
  }
}

// Low twin extractors pull amplifier heat up through flexible roof boots.
// The radial shutters sit inside splash rings. Independent arrestor pipes
// connect the outlets and the gutter spoons on each side.
function blowers(job:Job) {
  const {g,m,fine}=job
  for(const [i,x] of [-3.14,-2.026].entries()) {
    const c:V=[x,3.929,-1.658]
    const point=(r:number,a:number,h:number):V=>add(c,[Math.sin(a)*r,h,Math.cos(a)*r])
    const n=fine?18:9
    g.box(rubber,add(c,[0,-.197,0]),[1.029,.237,1.028],.043)
    g.turn(m.frame,c,[[-.146,0],[-.146,.42],[.012,.469],[.216,.437],[.227,.363],[.096,.347],[.087,0]],n,vertical)
    g.band(copper,c,.177,.267,.453,.367,.014,n,vertical)
    g.band(blackened,c,.092,.158,.362,0,0,n,vertical)
    g.band(i===1?m.accent:verdigris,c,.119,.284,.128,0,.027,n,vertical)
    for(let j=0;j<8;j++) {
      const a=tau*j/8
      g.beam(j===3&&i===0?copper:zinc,point(.097,a,.188),point(.339,a+.341,.179),.043,.107)
    }
    if(!fine)continue
    for(const r of [.189,.263,.329])g.band(zinc,c,.242,.257,r,r-.008,0,19,vertical)
    for(let j=0;j<3;j++) {
      const a=Math.PI*j/3
      g.pipe(blackened,point(.395,a,.26),point(.395,a+Math.PI,.26),.017,6)
    }
    for(const s of signs) {
      const u=x+.431*s
      g.box(copper,[u,3.813,-1.656],[.046,.131,1.022])
      for(const z of [-1.264,-2.098])g.pipe(bolt,[u,3.841,z],[u,3.912,z],.021,6)
    }
    scar(job,[x,3.85,-2.053],X,Z,.517,.102,1.374+i,patina)
  }
  const joints:V[]=[[-3.14,3.956,-1.919],[-3.14,3.966,-2.669],[-1.117,3.993,-2.668],[-1.116,3.497,-3.312]]
  if(fine)formedTube(g,oxide,joints,.061,.186,9)
  else for(let i=1;i<joints.length;i++)g.pipe(elbow,joints[i-1],joints[i],.059,6)
  for(const x of [-2.823,-2.139,-1.411])
    g.beam(blackened,[x,3.672,-2.669],[x,4.044,-2.669],.062,.137)
}

// The hinged wings can close over the gear at night. One carries a rain
// baffle and the other holds the electric lifting winch and spare line.
function sideReturns(job:Job) {
  const {g,m,fine}=job
  for(const s of signs) {
    const p=(x:number,y:number,z:number):V=>[s*(3.713+x),y,z]
    const c=p(0,1.386,-2.819)
    g.beam(blackened,p(-.328,.61,-3.161),p(.031,1.424,-2.812),.137,.132)
    g.beam(zinc,p(.028,1.394,-2.774),p(-.041,3.639,-.482),.139,.122)
    g.beam(copper,p(-.392,3.121,-3.131),p(0,1.352,-2.84),.167,.111)
    g.pipe(blackened,add(c,[-.138,0,0]),add(c,[.162,0,0]),.267,fine?14:8)
    g.pipe(oxide,c,p(.188,1.386,-2.819),.212,10)
    for(let i=0;i<4;i++) {
      const z=-3.577+i*.599
      const top=3.484+.067*i,low=1.046+.427*i
      const panel=p(-.049,(low+top)*.5,z)
      g.box(i===1&&s<0?m.accent:tint(verdigris,.893+.066*i),panel,[.084,top-low,.561],.029)
      g.beam(oxide,p(-.083,low+.041,z),p(-.083,top+.094,z),.059,.067)
      if(!fine)continue
      for(let j=0;j<5;j++) {
        const y=top-.202-j*.093
        g.box(blackened,p(-.006,y,z),[.021,.069,.422])
        g.box(m.trim,p(.014,y+.032,z),[.049,.019,.437])
      }
      scar(job,p(-.007,low+.267,z),mul(Z,-s),mul(Y,-1),.459,.237,z*s,rust,13)
    }
    if(!fine)continue
    g.pipe(m.accent,p(.184,1.386,-2.819),p(.211,1.386,-2.819),.131,10)
    g.pipe(bolt,p(.207,1.386,-2.819),p(.237,1.386,-2.819),.058,6)
    cord(g,cable,p(.024,1.557,-2.677),p(.079,2.654,-1.967),p(.101,2.197,-1.395),p(-.043,3.449,-.625),.023)
    for(const z of [-3.67,-2.12])g.beam(m.frame,p(-.431,2.993,-3.151),p(-.084,3.234,z),.1,.078)
  }
}

export function rainStage(job:Job) {
  marquee(job)
  blowers(job)
  sideReturns(job)
}
