import { type Axes, type V, X, Y, Z, tau, cross, unit, sub, mul, add } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, cast, charcoal, clock, dark, die, gun, nickel, rivet,
  side, steel, top } from '../mobility/machining.ts'
import { ash, docket, fleet, scale } from '../mobility/fleet.ts'
import { bleed, chip, fretting, rand, rust } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'
import { stamp } from '../mobility/waybill.ts'
import { haulRope } from '../mobility/haul.ts'
import { freight, carriage, panel, dog, zinc, brass, blacking, darkRust, safety, sand } from './track.ts'
import { underframe, jacket, jade, milk } from './stock.ts'
import { insulated, splitTubs } from './tubs.ts'

const tow=.319, copper=metal.satin(0x916146)
const lining=metal.grit(0x58463b),pine=metal.enamel(0x384f48)

// An interrupted line. The haulage cable terminates in an underframe
// wedge grip. Its tail is turned back and clamped against the running end.
function haul(a:Yard) {
  const {g,fine,ice,dust}=a,n=fine?16:8
  const m=ice?zinc:dust?scale:cast
  haulRope(a,[0,tow,.749],nose,freight/2-.749,.013)
  g.box(gun,[0,.372,.63],[.814,.089,.099],.011)
  g.box(m,[0,tow+.04,.727],[.241,.109,.237],.016)
  g.box(gun,[0,tow-.022,.768],[.153,.072,.283],.009)
  g.box(cast,[0,tow+.018,.844],[.119,.044,.156],.005)
  g.pipe(steel,[0,tow,.844],[0,tow,1.003],.023,n,.018)
  for(const s of pair) {
    g.beam(gun,[s*.398,.476,.987],[s*.06,.378,.627],.069,.076,.009)
    g.beam(steel,[s*.415,.491,1.26],[s*.097,tow+.004,1.296],.055,.064,.005)
    g.box(m,[s*.094,tow+.02,1.304],[.041,.207,.13],.007)
    const p:V=[0,tow+s*.058,1.305]
    // Rollers define a true 26 mm throat without touching the rail shoes.
    g.turn(charcoal,p,[[-.081,0],[-.081,.053],[-.046,.055],[-.022,.045],
      [.022,.045],[.047,.055],[.079,.051],[.079,0]],n)
    g.pipe(nickel,[-.13,p[1],1.305],[.129,p[1],1.305],.018,n)
    if(fine) {
      for(const t of pair){
        dog(a,[.058*s,tow-.058,.786+t*.084],[[0,-1,0],X,Z],.014)
        g.pipe(steel,[.057*s,tow-.065,.786+t*.084],[.057*s,tow+.044,.786+t*.084],.008,9)
        dog(a,[s*(s<0?.13:.129),tow+t*.058,1.305],side(s),.013)
      }
    }
  }
  if(!fine)return
  g.band(copper,[0,tow,.996],-.014,.022,.026,.013,.002,16,nose)
  g.band(steel,[0,tow,.996],.02,.036,.019,.012,.001,12,nose)
  g.beam(safety,[-.116,tow+.037,.756],[-.292,.446,.888],.022,.028,.004)
}

// Pivot stand and ratchet segment. A pawl catches the cut teeth on the
// outer rim, and the offset trip rod releases it from beside the rail.
function cradle(a:Yard,s:number) {
  const {g,fine,dust}=a,n=fine?26:10,b=s>0?nose:back
  const z=s*1.177,p:V=[0,1.163,z],m=jacket(a)
  const v=(x:number,y:number,d=0)=>at(p,b,x,y,d)
  g.box(gun,[0,.623,z],[1.026,.093,.154],.008)
  for(const t of pair) {
    g.beam(m,v(t*.408,-.532),v(t*.046,0),.116,.095,.012)
    g.box(cast,v(t*.407,-.495),[.14,.15,.116],.009)
    if(fine){
      g.beam(zinc,v(t*.364,-.469,.044),v(t*.079,-.035,.043),.019,.024,.003)
      for(const k of pair)dog(a,v(t*.407+k*.041,-.492,.058),b,.014)
    }
  }
  g.band(gun,p,-.141,.087,.093,0,.007,n,b)
  g.band(steel,p,-.044,.064,.13,.082,.009,n,b)
  g.band(m,p,.047,.079,.116,.087,.004,n,b)
  g.band(brass,p,.078,.099,.079,.049,.003,n,b)
  g.band(dust?ash:jade,p,.091,.117,.065,0,.004,n,b)
  if(fine)for(let i=0;i<8;i++)dog(a,at(p,clock(b,i*tau/8),.101,0,.079),b,.0095)
  if(s<0||dust)return
  const lo=.204,hi=2.921
  sector(a,gun,p,b,[[.109,.328],[.11,.38],[.138,.382],[.147,.377],[.147,.323],[.116,.322]],lo,hi,36)
  for(let j=0;j<5;j++){
    const q=clock(b,.268+j*.649)
    g.beam(cast,at(p,q,.067,0,.109),at(p,q,.339,0,.129),.046,.042,.004)
    if(fine)dog(a,at(p,q,.354,0,.147),b,.011)
  }
  const count=fine?27:13
  for(let i=0;i<count;i++){
    const q=clock(b,lo+(hi-lo)*(i+.5)/count)
    g.box(i===1?safety:steel,at(p,q,.388,0,.128),[.036,.027,fine?.016:.033],fine?.002:0,q)
  }
  // Pawl, bell crank and trip handle.
  g.beam(steel,v(.252,-.296),v(.442,.069,.141),.053,.041,.006)
  g.band(gun,v(.434,.061),.046,.175,.054,0,.004,n,b)
  g.beam(safety,v(.425,.07,.148),v(.389,.119,.136),.036,.029,.003)
  g.beam(steel,v(.427,.053,.166),v(.629,.045,.175),.027,.026,.003)
  g.pipe(dark,v(.583,.045,.176),v(.68,.045,.178),.021,fine?14:7)
  if(fine)dog(a,v(.434,.061,.175),b,.022,brass)
}

function trough(a:Yard) {
  const {g,fine}=a
  g.box(gun,[0,.751,0],[.28,.074,2.115],.008)
  g.box(cast,[0,.799,0],[.315,.039,2.081],.006)
  for(const s of pair) {
    const bottom:V=[.124*s,.762,0],lip:V=[.707*s,1.628,0]
    const up=unit(sub(lip,bottom)),right:V=[0,0,-s]
    const b:Axes=[cross(right,up),right,up],p=mul(add(bottom,lip),.5)
    const v=(x:number,y:number,z=0)=>at(p,b,x,y,z)
    const span=Math.hypot(...sub(lip,bottom))
    g.box(s<0?jade:pine,p,[.047,2.08,span],.007,b)
    g.box(lining,v(0,-.013,-.028),[.018,2.06,span-.029],.004,b)
    // Replaceable wear angle, capped top wale, seams of the plating.
    g.box(cast,v(0,span/2,.008),[.096,2.17,.073],.008,b)
    g.box(gun,v(0,-.432,.029),[.057,2.119,.054],.005,b)
    for(const i of [-1,0,1]) {
      const u=.918*i
      g.box(i<0?jade:pine,v(u,.026,.043),[.071,.064,.941],.007,b)
      if(fine) {
        g.box(i===0?cast:zinc,v(u,.03,.082),[.012,.037,.918],.003,b)
        for(let j=0;j<6;j++)rivet(a,v(u,-.367+.156*j,.088),b,.009)
        if(i!==0)chip(a,v(u+.072*i,.391,.0235),b,.071,.129,91+s+i)
      }
    }
    for(const i of pair) {
      g.box(s===i?pine:jade,v(i*.455,-.152,.007),[.051,.709,.13],.007,b)
      if(!fine)continue
      const u=i*.458
      fretting(a,v(u,.516,.056),b,.835,.023,15,97+s+i)
      rust(a,v(u+.015,.361,.0235),b,.276,.124,491+s+i)
      chip(a,v(u+.117,.214,.0235),b,.123,.083,144+i)
      bleed(a,v(u-.175,.409,.0235),b,.382,.083,231+s+i)
      const inner:Axes=[mul(b[0],-1),mul(right,-1),up]
      const scars=rand(477+7*s+i)
      for(let j=0;j<11;j++){
        const x=u-.34+j*.067+.012*scars()
        const h=.064+.471*scars()
        chip(a,v(x,.411-.24*scars()-.5*h,-.037),clock(inner,.31*(scars()-.5)),.024+.032*scars(),h,444+j+s+i)
        if(j%3===1)bleed(a,v(x,-.167,-.037),inner,.233,.044,597+j)
      }
      fretting(a,v(u,.449,-.037),inner,.82,.026,14,31+i+s)
      fretting(a,v(u,-.317,-.037),inner,.831,.043,16,119+i+s)
    }
    if(fine) {
      const m=v(.452,.088,.0235)
      stamp(a,m,b,'WA 61',.159,milk)
      stamp(a,v(-.46,.041,.0235),b,'1 6 T',.096,sand)
      for(let k=0;k<11;k++) {
        const x=-.767+.061*k
        g.box(k%4?zinc:safety,v(x,.143,.0235),[.005,.013,k%4?.027:.061],0,b)
      }
    }
    const end=s>0?nose:back,z=s*1.067
    die(a,s>0?pine:jade,[0,0,z],end,[[-.137,.741],[.137,.741],[.743,1.657],[-.743,1.657]],
      .051,.031,fine?3:1)
    g.box(cast,[0,1.645,1.059*s],[1.451,.064,.062],.005)
    for(const i of pair) {
      g.beam(gun,[i*.147,.773,z],[i*.681,1.616,z],.059,.064,.005)
      if(fine){
        g.box(steel,[i*.517,1.65,1.087*s],[.134,.083,.044],.004)
        dog(a,[i*.517,1.651,1.109*s],end,.012)
        bleed(a,[i*.382,1.581,z],end,.194,.053,13+i+s)
        chip(a,[i*.208,1.395,z],end,.134,.082,110+i+s)
      }
    }
    docket(a,[0,1.54,1.082*s],end,.47,.111,s>0?'17 CUT':'SIDE TIP')
    cradle(a,s)
  }
  // Mechanical parking brake. Its separate column stays clear of the
  // rocking tub and carries a direct pull rod to the leading axle.
  const foot:V=[-.538,.597,-.918],brake:V=[-.641,1.098,-.874]
  g.box(gun,[-.481,.594,-.921],[.221,.083,.191],.009)
  g.beam(cast,foot,brake,.068,.093,.005)
  g.band(gun,brake,-.054,.074,.086,0,.009,fine?18:9,side(-1))
  g.band(copper,brake,.069,.108,.052,0,.004,fine?15:8,side(-1))
  g.beam(steel,[-.697,1.095,-.868],[-.691,1.019,-.174],.039,.034,.004)
  g.pipe(dark,[-.691,1.041,-.352],[-.693,1.015,-.133],.026,fine?16:8)
  g.beam(nickel,[-.621,1.068,-.876],[-.498,.404,-.602],.028,.022,.003)
  if(!fine)return
  dog(a,[-.749,1.098,-.874],side(-1),.023)
  for(const d of pair)dog(a,[-.552,.635,-.92+d*.062],top,.01)
  g.box(safety,[-.69,1.043,-.359],[.053,.059,.033],.004)
  g.box(cast,[.41,.584,.046],[.129,.08,.53],.006)
  docket(a,[.485,.574,.031],side(1),.334,.073,'GV 2180')
  // Residue settles deep in the keel. A shallow layer keeps the worn
  // lining visible above it, including inside the shielded end cheeks.
  g.box(blacking,[0,.845,0],[.276,.083,2.033],.018)
  const roll=rand(233)
  for(let j=0;j<29;j++) {
    const x=(roll()-.5)*.22,h=.026+roll()*.08
    g.box(j%2?darkRust:scale,[x,.885,-.932+1.86*roll()],[.055+roll()*.124,h,.091],.018,clock([X,Y,Z],roll()-.5))
  }
}

export const skip=fleet('drift-cable-tip-wagon',[1.72,freight,2.27],{
  use:'Side-tipping works wagon with a 26 mm haul line under the leading drawhead. Lock the ratchet and isolate the cable before unloading. Keep both sides clear for the tipping envelope.',
  clearance:[1.04,.21,.28,.62],
  sockets:[...carriage(freight),{name:'haul-eye',at:[0,tow,freight*.5],normal:Z}],
},a=>{
  panel(a,freight,6)
  underframe(a,freight,.861,.192)
  haul(a)
  if(a.ice)insulated(a)
  else if(a.dust){
    for(const s of pair)cradle(a,s)
    splitTubs(a)
  } else trough(a)
})

