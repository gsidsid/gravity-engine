// Passenger baggage equipment. The nesting toe points down the -Z axis,
// with the centre of the push grip always at y=1068 and its lip at z=655.
import { metal } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, cast, charcoal, clock, dark, die, gun, mix, nickel, rivet, screw, shade, side, steel, top,
} from '../mobility/machining.ts'
import { sector, skin } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { type Job } from './fabrication.ts'
import { cord } from './joinery.ts'
import {
  ash, bearing, copper, cover, cylinder, kelp, ochre, oldRed, pitch, plate, salt, slate,
  vents, verdigris, zinc,
} from './passengerHardware.ts'

const pine=metal.grit(0x67503d), fibre=metal.cord(0x47392f), cam=metal.satin(0x454946)
const leather=metal.grit(0x624639), blue=metal.satin(0x53646a)
const grip:V=[0,1.068,.624]

function handle(a:Yard) {
  const {g,fine,n,ice,dust}=a
  g.band(steel,grip,-.327,.326,.019,0,.004,n)
  g.band(dust?leather:charcoal,grip,-.25,.25,.031,0,.003,n)
  for(const s of pair) {
    g.band(ice?salt:zinc,[.251*s,1.068,.624],-.012,.014,.034,0,.004,n)
    if(fine)for(let i=0;i<10;i++)g.band(dust?fibre:dark,[s*(.085+.015*i),1.068,.624],-.002,.003,
      .032,.029,0,12)
  }
  if(!dust) {
    g.pipe(gun,[-.243,1.012,.588],[.24,1.012,.588],.012,n)
    for(const s of pair)g.beam(cast,[.229*s,1.009,.588],[.263*s,1.068,.621],.023,.016,.003)
  }
}

// Caster bearing above an open fork. The offset between axle and pivot
// lets the steering wheel weathercock as it enters the trolley stack.
function caster(a:Yard,x:number,z:number,r:number,brake:boolean) {
  const {g,fine,n}=a
  const p:V=[x,r,z],count=fine?24:12
  g.turn(charcoal,p,[[-.029,r*.663],[-.029,r*.879],[-.018,r],[.017,r],[.029,r*.879],[.029,r*.663],[-.029,r*.663]],count)
  g.band(cast,p,-.026,.026,r*.711,0,.004,n)
  g.band(zinc,p,-.053,.053,.019,0,.003,n)
  for(const s of pair) {
    const b=side(s)
    const swivel=brake?.028:.068
    die(a,gun,[x+s*.044,r,z],b,[[-.026*s,-.02],[.024*s,-.023],[(swivel+.036)*s,.094],[(swivel-.024)*s,.103]],
      .013,.009,2)
    bearing(a,[x+s*.049,r,z],b,.022)
    if(fine) {
      for(let j=0;j<7;j++) {
        const t=clock(b,tau*j/7)
        g.band(shade,at(p,t,0,r*.521,.026),-.002,.002,.007,0,0,7,t)
      }
    }
  }
  const spindle:V=[x,0,z-(brake?.028:.068)]
  g.band(steel,spindle,r+.081,r+.113,.059,0,.008,n,top)
  g.band(gun,spindle,r+.101,.238,.048,0,.006,n,top)
  if(!brake)return
  g.beam(gun,[x,r+.095,z-.013],[x,r+.043,z+.108],.041,.022,.003)
  g.box(oldRed,[x,r+.057,z+.109],[.103,.023,.067],.007)
  if(fine)for(let j=0;j<4;j++)g.box(steel,[x,r+.069,z+.087+j*.014],[.087,.006,.006])
}

function nesting(a:Yard) {
  const {g,n,fine,tube}=a
  caster(a,0,-.426,.081,false)
  g.box(gun,[0,.241,-.486],[.354,.036,.139],.013)
  for(const s of pair) {
    const x=.293*s
    caster(a,x,.406,.097,true)
    // Each side of the bed tapers to fit beneath the previous truck.
    g.beam(verdigris,[.13*s,.226,-.541],[x,.253,.469],.057,.073,.013)
    g.box(gun,[x,.247,.334],[.11,.066,.244],.014)
    tube(cast,[[x,.208,.371],[x,.604,.321],[x,1.008,.445],[x,1.068,.544],[x,1.068,.637]],.022,.057)
    tube(verdigris,[[x,.244,.467],[x,.464,.471],[x,.692,.345]],.024,.047)
    tube(zinc,[[.176*s,.228,-.511],[.196*s,.349,-.557],[x,.467,.166],[x,.656,.342]],.015,.054)
    g.pipe(nickel,[x,.606,.346],[x,.151,.491],.009,n)
    for(const y of [.321,.514])g.band(steel,[x,y,.472-(y-.321)*.111],-.025,.03,.033,0,.003,n,top)
    g.box(steel,[x,.773,.386],[.073,.193,.087],.009)
    if(fine) {
      for(const y of [.717,.829])screw(a,[x,y,.4295],nose,.019)
      g.box(ochre,[x,.278,.454],[.073,.013,.016])
    }
  }
  for(const z of [-.509,-.031,.319])g.box(steel,[0,.246,z],[.373+(z+.506)*.327,.041,.054],.007)
  // A separate centre rail takes the dragging load as the bed tilts up.
  for(let i=-4;i<=4;i++) {
    const u=i/4
    const front:V=[u*.153,.273,-.536],rear:V=[u*.251,.275,.373]
    g.pipe(i===0?cast:nickel,front,rear,i===0?.016:.011,n)
    if(fine)g.pipe(charcoal,add(front,[u*.005,0,.068]),add(front,[u*.018,0,.186]),i===0?.018:.013,n)
  }
  tube(gun,[[-.207,.229,-.421],[-.179,.252,-.613],[.179,.252,-.613],[.207,.229,-.421]],.028,.067)
  // Rim stock is heavier than the basket wires; the lower grid is separate.
  for(const y of [.665,.855])tube(steel,[[.289,y,.372],[.283,y,-.039],[-.283,y,-.039],[-.289,y,.372]],.012,.039)
  for(let i=0;i<13;i++) {
    const x=(i-6)*.04
    tube(cast,[[x,.85,-.039],[x,.665,-.039],[x,.665,.341],[x,.856,.37]],.0045,.026)
  }
  for(let i=0;i<6;i++) {
    const z=.014+i*.057
    tube(cam,[[-.284,.855,z],[-.284,.664,z],[.284,.664,z],[.284,.855,z]],.004,.029)
  }
  g.box(verdigris,[0,.762,.368],[.574,.193,.045],.016)
  plate(a,[.036,.777,.3905],nose,.312,'C12',121)
  // Deposit lock and a loose retaining chain.
  cover(a,gun,[-.288,1.04,.644],nose,.138,.141,.216,.017)
  cover(a,verdigris,[-.288,1.041,.655],nose,.112,.119,.028)
  cylinder(a,[-.291,1.017,.655],nose,.027)
  g.box(dark,[-.288,1.067,.657],[.077,.012,.011])
  cord(g,pitch,[-.356,1.012,.526],[-.402,.741,.604],[-.292,.711,.434],[-.312,.918,.398],.007,fine?14:8)
  if(fine) {
    cover(a,zinc,[-.286,1.118,.54],top,.103,.152,.021,.008)
    plate(a,[-.286,1.118,.54],top,.086,'2',437)
    g.box(cast,[-.313,.923,.417],[.061,.096,.061],.009)
    for(const s of pair)for(const j of pair)rivet(a,[s*.256,.763+j*.059,.3905],nose,.009)
    bleed(a,[.256,.798,.3905],nose,.063,.029,381)
    fretting(a,[.003,.691,.3905],nose,.434,.014,17,185)
  }
}

// An ice cart on a pair of independently braked, studded track units.
// The top and bottom runs share tangents with the two semicircular ends.
function track(a:Yard,s:number) {
  const {g,fine,n}=a
  const x=.304*s
  const d=side(s),c:V=[x,.116,-.037]
  const point=(u:number,v:number,z=0)=>at(c,d,u,v,z)
  const run=.341
  for(const j of pair) {
    const hub=point(j*run,0)
    sector(a,dark,hub,d,[[-.068,.09],[.068,.09],[.067,.111],[-.066,.111]],j>0?-Math.PI/2:Math.PI/2,j>0?Math.PI/2:Math.PI*1.5,19)
    g.band(cam,hub,-.06,.061,.096,0,.007,n,d)
    bearing(a,at(hub,d,0,0,.063),d,.064)
    g.box(charcoal,point(0,.1*j),[.131,.023,run*2],.002)
    for(let i=-7;i<=7;i++)g.box(i%3===0?cast:gun,point(.045*i,.111*j),[.137,.01,.024],.002)
  }
  for(let i=-2;i<=2;i++) {
    const p=point(i*.115,-.042)
    g.band(steel,p,-.052,.052,.054,0,.005,n,d)
    g.band(gun,p,.048,.069,.026,0,.003,n,d)
  }
  die(a,slate,point(0,.087,.054),d,[[-.293,.008],[-.179,-.123],[.198,-.123],[.298,.02],[.262,.101],[-.254,.102]],
    .117,.019,2)
  cover(a,blue,point(0,.067,.067),d,.416,.119,.041)
  if(fine)for(const j of pair) {
    for(let k=0;k<6;k++) {
      const b=clock(d,j<0?Math.PI/2+k*.534+.233:-Math.PI/2+k*.534+.233)
      g.box(steel,at(point(j*run,0),b,.11,0,.002),[.127,.01,.023],.001,b)
    }
    for(const k of pair)screw(a,point(j*.166,.067+.032*k,.067),d,.016)
  }
}

function crawler(a:Yard) {
  const {g,tube,n,fine}=a
  cover(a,gun,[0,.291,-.057],top,.743,1.174,.084,.086)
  cover(a,blue,[0,.314,-.058],top,.694,1.109,.037,.067)
  for(const s of pair) {
    track(a,s)
    const x=.284*s
    die(a,slate,[x+s*.056,0,0],side(s),[[-.473*s,.263],[.576*s,.287],[.37*s,.417],[-.257*s,.711],[-.442*s,.604]],
      .106,.031,3)
    die(a,salt,[x+s*.069,0,0],side(s),[[-.392*s,.358],[.231*s,.365],[.123*s,.466],[-.269*s,.641],[-.395*s,.566]],
      .027,.021,3)
    tube(zinc,[[x,.317,-.419],[x,.451,-.361],[x,.773,.339],[x,.669,.414]],.015,.066)
    g.pipe(blue,[x,.459,.411],[x,1.021,.531],.036,n)
    g.pipe(zinc,[x,.614,.431],[x,.922,.497],.039,n)
    g.box(gun,[x,1.043,.572],[.085,.095,.195],.022)
    bearing(a,[x+s*.071,.491,.338],side(s),.053)
    if(fine) {
      const b=side(s)
      for(const z of [-.091,.031,.153]) {
        cover(a,gun,[x+s*.074,.424,z],b,.063,.049,.019,.008)
        screw(a,[x+s*.074,.424,z],b,.019)
      }
      for(const z of [-.064,.074,.167,.319])rivet(a,[x+s*.069,.387,z],b,.008)
      bleed(a,[x+s*.069,.569,.305],b,.043,.029,361+s)
    }
    g.box(steel,[x,.303,.481],[.155,.094,.19],.014)
    if(fine) {
      plate(a,[x+s*.069,.472,.229],side(s),.176,'ICE',718+s)
      fretting(a,[x+s*.069,.394,.127],side(s),.287,.016,12,982+s)
    }
  }
  for(let i=0;i<11;i++)g.box(i===4?blue:charcoal,[0,.32,-.534+i*.091],[.481,.041,.079],.009)
  // Battery removes rearwards. Folded lift grip, safety key and charge contacts.
  cover(a,slate,[0,.617,.536],nose,.526,.587,.287,.051)
  cover(a,cam,[0,.621,.557],nose,.437,.494,.041,.033)
  cover(a,blue,[0,.622,.571],nose,.397,.454,.027,.022)
  vents(a,[0,.538,.571],nose,.314,.106,4)
  plate(a,[-.059,.66,.571],nose,.199,'T03',904)
  cylinder(a,[.101,.655,.571],nose,.037,-.733)
  tube(nickel,[[-.119,.77,.562],[-.119,.77,.632],[.119,.77,.632],[.119,.77,.563]],.012,.026)
  cover(a,gun,[0,.901,.547],nose,.329,.085,.193,.019)
  for(let i=-3;i<4;i++)g.box(i<0?ochre:steel,[i*.031,.904,.549],[.021,.024,.008],.002)
  if(fine) {
    for(const s of pair)for(const h of [.436,.804])screw(a,[s*.149,h,.571],nose,.021)
    cord(g,pitch,[.261,1.046,.509],[.213,.968,.639],[.164,.917,.513],[.106,.876,.45],.009)
    chip(a,[.029,.419,.571],nose,.122,.019,334)
  }
}

// The dry shed still uses two tall wheels and retractable prop legs.
// A canvas sling catches straps that could foul a rear spoke.
function barrow(a:Yard) {
  const {g,n,fine,tube}=a
  const p:V=[0,.268,-.218],count=fine?36:16
  g.pipe(steel,[-.387,.268,-.218],[.387,.268,-.218],.027,n)
  for(const s of pair) {
    const x=s*.31,r=side(s),q=add(p,[x,0,0])
    g.turn(charcoal,q,[[-.045,.224],[-.045,.249],[-.028,.268],[.028,.268],[.045,.249],[.045,.224],[-.045,.224]],count,r)
    g.band(oiled,q,-.031,.031,.233,.209,.006,count,r)
    g.band(steel,q,-.08,.056,.047,0,.009,n,r)
    bearing(a,at(q,r,0,0,.059),r,.053)
    const k=fine?18:9
    for(let j=0;j<k;j++) {
      const t=clock(r,j*tau/k),u=at(q,t,.037,.012,.023*(j%2?-1:1))
      g.pipe(cast,u,at(q,t,.205,.078),.006,7)
      if(fine)g.pipe(nickel,at(q,t,.185,.072),at(q,t,.21,.081),.008,6)
    }
    sector(a,copper,q,r,[[-.052,.282],[.052,.282],[.049,.297],[-.049,.297]],.44,2.902,26)
    for(const z of [-.444,-.018])g.beam(cast,[x*.73,.318,z],[x*.876,.472,z],.029,.033,.004)
    const u=.228*s
    g.box(oiled,[u,.306,-.042],[.071,.094,1.176],.011)
    g.beam(copper,[u,.291,.036],[u,.982,.522],.064,.037,.009)
    g.beam(gun,[u,.312,.439],[u,1.031,.539],.048,.063,.009)
    tube(oiled,[[u,.838,.411],[u,1.063,.553],[u,1.068,.631]],.021,.046)
    g.beam(steel,[u,.351,.384],[u,.043,.517],.057,.039,.009)
    g.box(gun,[u,.029,.516],[.093,.058,.136],.013)
    if(fine) {
      sector(a,oiled,q,r,[[-.057,.293],[-.042,.293],[-.042,.303],[-.057,.303]],.453,2.896,22)
      sector(a,copper,q,r,[[.039,.291],[.056,.291],[.056,.303],[.039,.303]],.453,2.895,22)
      for(let t=0;t<17;t++) {
        const b=clock(r,(t+.5)*tau/17)
        g.box(cam,at(q,b,.255,0,.043),[.008,.017,.026],0,b)
      }
      for(const d of pair) {
        const z=-.21+d*.215
        g.pipe(zinc,[s*.299,.262,-.224],[s*.331,.463,z],.008,7)
      }
      g.box(cam,[u,.346,.391],[.074,.077,.094],.009)
      rivet(a,[u,.3845,.391],top,.012)
      bearing(a,[s*.269,.304,.389],r,.037,copper)
      for(const z of [-.448,-.015])rivet(a,[s*.361,.466,z],r,.009)
    }
  }
  for(let j=0;j<8;j++) {
    const z=-.548+.131*j
    g.box(mix(pine,ash,.081*(j%4)),[0,.371,z],[.491,.049,.123],.008)
    if(fine) {
      for(const s of pair)screw(a,[s*.207,.3955,z],top,.021)
      fretting(a,[.016,.3955,z],top,.341,.028,8,842+j)
    }
  }
  tube(cast,[[-.213,.308,-.55],[-.213,.48,-.618],[.213,.48,-.618],[.213,.306,-.551]],.019,.069)
  g.box(oiled,[0,.812,.465],[.49,.151,.043],.016)
  g.pipe(copper,[-.263,.53,.45],[.258,.53,.45],.022,n)
  const fabric=(u:number,v:number):V=>[.468*(u-.5),.786-.285*v+.017*Math.sin(6*u),
    .472+.087*Math.sin(v*3.1416)*Math.sin(3.1416*u)]
  skin(a,kelp,pitch,fabric,13,12,.009)
  cover(a,copper,[0,.802,.503],nose,.446,.139,.059,.014)
  plate(a,[0,.81,.503],nose,.264,'C12',101)
  for(const s of pair) {
    g.box(fibre,[s*.149,.659,.533],[.046,.267,.068],.008)
    g.box(oiled,[s*.148,.677,.571],[.06,.054,.021],.007)
    if(fine) {
      g.box(pitch,[s*.148,.677,.583],[.042,.027,.009])
      rivet(a,[s*.148,.649,.567],nose,.008)
    }
  }
  if(fine)rust(a,[.176,.825,.503],nose,.023,.041,484)
}
const oiled=metal.satin(0x624939)

export function trolley(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  handle(a)
  if(a.ice)crawler(a)
  else if(a.dust)barrow(a)
  else nesting(a)
}
