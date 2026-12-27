import { scar, seep, noise, rust } from './wear.ts'
import { dustStation } from './forumDust.ts'
import { thawStation } from './forumThaw.ts'
import { rainStation } from './forumRain.ts'
import { formedTube, metal, milled, press } from '../../port/metalwork'
import { type V, type Coating, add, mul, roll, tau, X, Z } from '../../vessel/geometry'
import { type Job, signs, place, slab, vertical } from './fabrication.ts'
import {
  ash, blackened, cable, chalk, cord, fastener, felt, oxide, quartz, rubber, stamp, tint, zinc,
} from './joinery.ts'
import { bench } from './bench.ts'
import { level, shelter, laminate } from './shelter.ts'
import { approach, grade } from './hardscape.ts'
import { flask, satchel, sheets } from './belongings.ts'

const pewter=metal.satin(0x747a77)
const garnet=metal.enamel(0xa75242)
const chestnut=metal.grit(0x846349)
const centreline=metal.optic(0x86cace)
const heat=metal.optic(0xf7772b)
const terminal=metal.glass(0x18343d)

function cassette(job:Job,x:number,y:number,z:number,width:number,h:number) {
  const {g,m,fine}=job
  const origin:V=[x,y,z]
  if(fine) {
    milled(g,blackened,origin,width,h,.183,.067,.016,3)
    press(g,zinc,origin,[
      [.077,width-.037,h-.037,.063],[.099,width-.059,h-.059,.053],
      [.101,width-.094,h-.094,.043],[.094,width-.116,h-.116,.038,m.frame],
    ],3)
    milled(g,terminal,add(origin,[0,0,.087]),width-.104,h-.104,.017,.043,.004,3)
  } else {
    g.box(blackened,origin,[width,h,.181],.031)
    g.box(terminal,[x,y,z+.087],[width-.113,h-.098,.017])
  }
}

function route(job:Job) {
  const {g,m,fine}=job
  const centre:V=[0,2.612,1.387]
  cassette(job,...centre,3.447,.614)
  const ink=(x:number,y:number):V=>[x,2.612+y,1.482]
  const stroke=(a:number,b:number,c:number,d:number,stock:Coating=m.glow) =>
    g.beam(stock,ink(a,b),ink(c,d),.016,b===d?.014:.02)
  // Raised stop codes stay available over a loss of the light insert.
  g.box(m.inlay,[-1.319,2.612,1.486],[.61,.417,.019],.006)
  stamp(g,'R1',[-1.32,2.612,1.495],.297,quartz)
  stamp(g,'RAIL',ink(1.108,.061),.187,chalk)
  stamp(g,'LIFT',ink(1.107,-.147),.102,m.signal)
  stroke(-.872,-.042,.681,-.042)
  stroke(-.198,-.031,.102,.121,m.signal)
  stroke(.099,.123,.663,.123,m.signal)
  for(const x of [-.83,-.527,-.224,.192,.419,.646]) {
    g.pipe(zinc,ink(x,-.042),[x,2.57,1.503],.048,fine?16:7)
    g.pipe(x===-.224?m.accent:terminal,[x,2.57,1.501],[x,2.57,1.511],.027,8)
  }
  if(fine) {
    for(const [i,x] of [-.828,-.542,-.209,.368,.611].entries())
      stamp(g,['A1','A2','B1','B2','C1'][i],ink(x,-.155),.064,i===2?m.glow:chalk)
    for(const x of [.181,.376,.604])g.pipe(m.signal,ink(x,.121),[x,2.733,1.503],.029,9)
    g.pipe(pewter,[1.537,2.548,1.48],[1.537,2.548,1.499],.063,14)
    for(const s of signs) {
      for(const h of [2.347,2.877])fastener(g,[s*1.591,h,1.486],.017)
      if(s>0)g.box(m.glow,[s*1.531,2.538,1.499],[.013,.048,.027])
    }
  }
}

function warmBar(job:Job,x:number) {
  const {g,m,ice,fine,w}=job
  const axis=roll(ice?.406:.089)
  // The fitting points down and back towards the boarding seats. Rails on
  // the long sides protect the lamp when the weather cassette is lowered.
  const point=(u:number,v:number,t:number):V=>add([x,2.532,1.111],add([u,0,0],add(mul(axis[1],v),mul(axis[2],t))))
  const lenses=ice?3:2
  g.box(pewter,point(0,.059,0),[1.289,.126,.296],.023,axis)
  g.box(blackened,point(0,-.017,0),[1.217,.052,.258],.017,axis)
  for(let i=0;i<lenses;i++) {
    const d=.073*(i-(lenses-1)/2)
    g.pipe(ice?heat:quartz,point(-.569,-.057,d),point(.569,-.057,d),.024,fine?10:6)
    for(const s of signs)
      g.pipe(m.trim,point(.543*s,-.051,d),point(.591*s,-.051,d),.033,8)
  }
  if (fine) {
    for(const s of signs) {
      g.pipe(zinc,point(-.589,-.097,.113*s),point(.589,-.097,.113*s),.011,7)
      g.box(m.panel,point(s*.593,-.042,0),[.079,.158,.285],.023,axis)
    }
    // Narrow guards are raised clear of the hot tubes.
    for(let i=-9;i<=9;i++)
      g.pipe(pewter,point(i*.054,-.101,-.116),point(i*.054,-.101,.116),ice?.004:.003,5)
    cord(g,cable,point(.571,.036,-.043),[x+.777,2.559,.853],[x+.613,2.749,.982],[x+.409,2.703,1.09],.012)
  }
  w.lamp(point(0,-.132,0),ice?heat[0]:m.glow[0],1.283,-.77)
}

function fan(job:Job,x:number) {
  const {g,m,fine}=job
  const at:V=[x,2.517,1.093]
  const n=fine?24:12
  const radial=(a:number,r:number,y:number):V=>add(at,[Math.sin(a)*r,y,Math.cos(a)*r])
  g.band(m.frame,at,-.126,.09,.34,.301,.009,n,vertical)
  g.band(m.trim,at,-.151,-.102,.345,.279,0,n,vertical)
  g.band(m.panel,at,-.107,.097,.091,0,.016,n,vertical)
  for(let j=0;j<7;j++) {
    const a=j*tau/7
    g.beam(pewter,radial(a,.056,0),radial(a+.38,.294,-.057),.021,.083)
  }
  for(const d of signs) {
    g.box(blackened,add(at,[.237*d,.074,0]),[.049,.068,.54])
    if(d<0)g.pipe(zinc,radial(0,.32,-.134),radial(Math.PI,.32,-.134),.012,7)
    if(fine)g.pipe(m.frame,radial(d*.763,.322,-.129),radial(d*.763+Math.PI,.322,-.129),.009,6)
  }
  if(fine)for(const r of [.087,.16,.226])
    g.band(zinc,at,-.138,-.124,r,r-.008,0,n,vertical)
}

function lighting(job:Job) {
  const {g,m,dry,fine}=job
  if(dry||job.ice) {
    for(const d of signs) {
      if(dry)fan(job,d*2.491)
      else warmBar(job,d*2.491)
    }
    return
  }
  const girder=(t:number)=>level(t)-.192
  g.box(m.frame,[0,2.696,1.109],[6.681,.198,.203],.023)
  g.box(zinc,[0,2.772,1.213],[6.636,.052,.053])
  for(const s of signs) {
    const x=3.319*s
    g.beam(pewter,[x,2.694,1.109],[x,girder(.795),1.183],.09,.092)
    g.box(m.panel,[x,2.737,1.128],[.201,.234,.251],.021)
    g.box(m.trim,[s*1.324,2.681,1.247],[.101,.116,.258])
    g.box(m.accent,[s*3.318,2.731,1.261],[.089,.076,.023])
    if(fine) {
      g.beam(m.trim,[s*1.277,2.685,1.219],[s*1.277,girder(.293)+.176,1.301],.052,.061)
      for(const y of [2.629,2.767])fastener(g,[s*1.324,y,1.284],.021)
      g.box(blackened,[s*2.521,2.683,1.21],[1.219,.097,.041])
      g.box(m.glow,[s*2.521,2.685,1.234],[1.08,.019,.016])
    }
    if(dry)fan(job,s*2.491)
    else warmBar(job,s*2.491)
  }
  if(fine) {
    g.pipe(cable,[-3.361,2.737,.991],[3.361,2.737,.991],.03,8)
    for(let j=-4;j<=4;j++)g.box(zinc,[j*.733,2.734,1.006],[.041,.083,.128])
  }
  route(job)
}

export function ticketBoard(job:Job) {
  const {g,m,fine}=job
  const x=-2.144
  const p=(u:number,h:number,z=-.4635):V=>[x+u,h,z]
  slab(g,blackened,p(0,.081,-.618),.748,.096,.412,.079)
  slab(g,m.panel,p(0,.158,-.612),.659,.082,.334,.059)
  for(const s of signs) {
    g.beam(m.frame,p(s*.216,.135,-.639),p(s*.326,1.481,-.642),.086,.129)
    if(fine)fastener(g,p(s*.302,.129,-.512),.023,true)
  }
  cassette(job,x,1.44,-.558,.868,1.543)
  g.box(m.frame,p(0,2.203,-.532),[.946,.069,.429],.017)
  g.box(m.glow,p(0,2.167,-.406),[.731,.023,.083])
  stamp(g,'RAIL',p(-.097,1.992),.117,chalk)
  stamp(g,'R1',p(.249,1.992),.097,m.accent)
  g.box(m.inlay,p(0,1.865,-.459),[.666,.024,.016])
  for(let i=0;i<3;i++) {
    const y=1.737-i*.187,c=[m.glow,m.signal,centreline][i]
    const code=['A1','B2','C1'][i]
    g.box(c,p(-.316,y,-.457),[.031,.124,.014])
    stamp(g,code,p(-.206,y),.077,c)
    stamp(g,['01','03','12'][i],p(.251,y),.076,c)
    if(fine) {
      for(let k=0;k<3;k++)
        g.box(k===0?zinc:c,p(.03,y+.028-.026*k,-.459),[.17+.033*Math.cos(k*3+i),.01,.011])
    } else g.box(c,p(.023,y,-.46),[.184,.021,.011])
  }
  g.box(m.frame,p(0,1.052,-.439),[.586,.294,.07],.027)
  g.box(m.panel,p(0,1.087,-.398),[.524,.171,.039],.009)
  g.box(rubber,p(-.038,1.092,-.371),[.332,.044,.018])
  g.box(m.signal,p(.192,1.103,-.376),[.041,.05,.018])
  if(fine) {
    seep(job,p(.208,1.151,-.3785),.105,.107,.23,rust)
    seep(job,p(-.198,1.021,-.404),.169,.079,.916,pewter)
    // One just-printed route stub curling over the lower ledge.
    g.beam(chalk,p(-.073,1.084,-.372),p(-.074,1.031,-.247),.011,.121)
    g.beam(chalk,p(-.074,1.039,-.248),p(-.074,.934,-.237),.009,.119)
    for(let j=-2;j<=2;j++)
      g.box(rubber,p(-.074+j*.017,.964,-.237),[.009,.029,.013])
    for(const s of signs) {
      g.box(zinc,p(s*.306,.994,-.437),[.041,.176,.052])
      for(const y of [.797,1.874])fastener(g,p(s*.39,y,-.458),.013)
    }
    g.box(zinc,p(0,1.306,-.668),[.529,.732,.055],.014)
    for(let i=0;i<6;i++)
      g.box(felt,p(0,1.386+i*.046,-.686),[.388,.021,.053])
    formedTube(g,cable,[p(-.181,.176,-.638),p(-.181,.529,-.683),p(-.113,.627,-.659),p(-.117,.828,-.589)],.018,.059,8)
  }
}

export function shelf(job:Job) {
  const {g,m,fine,dry,ice}=job
  const x=2.193
  for(const z of [-.821,.234]) {
    g.band(blackened,[x,0,z],.033,.118,.159,0,.016,10,vertical)
    g.band(zinc,[x,0,z],.106,.191,.088,0,.011,10,vertical)
    g.pipe(m.frame,[x,.127,z],[x,1.071,z],.061,8,.046)
    for(const s of signs)g.beam(m.trim,[x+.031*s,.788,z],[x+.197*s,1.074,z],.043,.046)
    if(fine)for(const s of signs)fastener(g,[x+.117*s,.117,z],.021,true)
  }
  slab(g,m.frame,[x,1.064,-.293],.603,.089,1.678,.136)
  const boards=ice?2:dry?3:4
  for(let i=0;i<boards;i++) {
    const u=x+.53*((i+.5)/boards-.5)
    slab(g,tint(ice?m.panel:dry?laminate:ash,.954+.056*Math.sin(i*1.461)),
      [u,1.125,-.293],.53/boards-.009,.053,1.627,.041)
  }
  g.pipe(zinc,[x+.279,1.152,-.978],[x+.279,1.152,.406],.024,8)
  for(const z of [-.914,.313])g.pipe(m.trim,[x+.269,1.077,z],[x+.269,1.152,z],.023,8)
  if(fine) {
    sheets(job,[x-.036,1.155,.091])
    flask(job,[x+.076,1.151,-.267])
    formedTube(g,zinc,[[x,.459,-.827],[x,.296,-.687],[x,.296,.131],[x,.467,.237]],.026,.091,9)
    for(const d of signs)g.box(blackened,[x+.18*d,1.117,-.983],[.117,.091,.111],.016)
    g.box(m.signal,[x,1.055,.545],[.293,.027,.013])
  }
}

// A hard travel trunk waits upright next to the reading shelf. Each axle
// carries two tyres, and the pull handle nests into passages behind the case.
export function travelCase({g,fine}:Job) {
  const point=(u:number,y:number,d:number):V=>[1.447+u,y,-.731+d]
  const paint=metal.enamel(0x80503e)
  for(const s of signs) {
    for(const d of signs) {
      g.pipe(rubber,point(.132*s,.077,.089*d),point(.181*s,.077,.089*d),.045,9)
      g.pipe(zinc,point(.099*s,.093,.089*d),point(.171*s,.093,.089*d),.017,7)
    }
    g.pipe(zinc,point(.071*s,.681,-.131),point(.071*s,1.066,-.131),.013,8)
  }
  g.box(rubber,point(0,1.06,-.132),[.191,.042,.043],.009)
  g.box(felt,point(0,.41,0),[.407,.637,.262],.043)
  if(fine) {
    for(const s of signs) {
      milled(g,paint,point(0,.417,s*.086),.402,.609,.132,.066,.024,3)
      for(const u of [-.121,-.071,.071,.121])
        g.box(chestnut,point(u,.394,s*.149),[.021,.476,.022],.007)
    }
    g.box(garnet,point(0,.553,.163),[.391,.053,.022],.008)
    g.box(chalk,point(-.123,.598,.177),[.093,.151,.013],.005)
    stamp(g,'A1',point(-.123,.617,.183),.036,blackened)
    for(let i=0;i<5;i++)g.box(i===3?oxide:rubber,point(-.153+i*.014,.563,.183),[.006,.028,.006])
    formedTube(g,strapStock,[point(.192,.367,0),point(.243,.371,0),point(.243,.568,0),point(.187,.566,0)],.012,.034,7)
  } else g.box(paint,point(0,.411,.116),[.399,.601,.072],.016)
}
const strapStock=metal.cord(0x493f3a)

export function pavilion(job:Job) {
  approach(job,false)
  if(job.fine)boardingWear(job)
  shelter(job)
  bench(job,-.863,grade-.003)
  lighting(job)
  if(job.dry) {
    ticketBoard(place(job,[4.353,0,.13]))
    dustStation(job)
    // A waystation desk pulled into the shade beside the cool screen.
    shelf(place(job,[-4.322,0,.077]))
    satchel(job,[-.677,.49,-.818])
    if(job.fine)flask(job,[-.886,.04,-.318])
  } else if(job.ice) {
    ticketBoard(job)
    shelf(job)
    travelCase(place(job,[.022,0,.579]))
    thawStation(job)
    satchel(job,[.557,.527,-.844])
  } else {
    ticketBoard(job)
    shelf(job)
    travelCase(job)
    rainStation(job)
    satchel(job,[-.677,.49,-.818])
  }
}

// A repainted queue arrow on a single paver. Older paint shows through
// breaks between strokes. Keep the tactile surface and the drains bare.
function boardingWear(job:Job) {
  const {g,m,dry,ice}=job
  const width=8.004/(dry?9:ice?7:6)
  const y=grade+.0008
  const faded=metal.grit(ice?0xc0905f:dry?0x5c5140:0xaea388)
  for(const s of signs) {
    const x=s*(dry||ice?2:1.5)*width
    const u=x+s*.138
    g.box(faded,[u,y,1.32],[.241,.0032,.077])
    for(const d of signs)
      g.beam(d<0?faded:m.tread,[u-.088*s,y+.0007,1.32+d*.022],[u-.184*s,y+.0007,1.32+d*.136],.004,.063)
    scar(job,[u,grade+.0024,1.28],X,Z,.241,.082,u,m.tread,9)
  }
  for(let i=-2;i<=2;i++) {
    const x=width*(i+(dry||ice?0:.5))
    const dust=ice?chalk:dry?chestnut:rust
    for(let k=0;k<3;k++) {
      const u=x+width*(noise(i+k*3.41)-.5)*.45
      scar(job,[u,grade,1.401+.057*k],X,Z,.248,.076,x*3+k,dust,7)
    }
    const rear=x+width*(ice||dry?.5:-.5)
    scar(job,[rear,grade,.921],X,Z,width*.73,.105,i+.534,dust,17)
  }
}
