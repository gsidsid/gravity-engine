// All three retain the same 923 mm bay centres and 70 mm wheel datum.
// A raised resistive insert puts the snow tyre 129 mm higher. The near
// wheel and the padlock on the first rail belong to the enclosing court.
import { metal } from '../../port/metalwork'
import { type V, add } from '../../vessel/geometry'
import { type Yard, nose, pair, yard } from '../mobility/coachwork.ts'
import {
  at, back, cast, charcoal, clock, dark, die, gun, mix, nickel, rect, rivet, screw, shade, side, steel, top,
} from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting, rust } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, place } from './fabrication.ts'
import { cord } from './joinery.ts'
import {
  ash, bearing, chalk, copper, cover, cylinder, fired, ochre, oldRed, pitch, plate, salt,
  slate, vents, verdigris, zinc,
} from './passengerHardware.ts'

const tar=metal.grit(0x333734), felt=metal.cord(0x493c34)
const position=.157

function runway(a:Yard,i:number) {
  const {g,fine,ice,dust}=a
  const y=ice?.199:.07, deck=ice?slate:dust?copper:cast
  // Separate through-fixings leave open drains between the bays.
  const keel=ice?.34:dust?.27:.298
  die(a,dust?fired:ice?gun:ash,[.043,.038,0],top,
    [[-keel,-.563],[-keel+.089,-.653],[.208,-.653],[.298,-.536],[.299,.508],[.182,.614],[-keel,.614]],
    .038,.022,fine?3:1)
  if(ice) {
    g.loft(slate,[[.031,.578,.231,.042],[.093,.553,.202,.04],[.182,.442,.134,.021,.038]],
      [0,0,-.037],aTop)
    g.beam(cast,[0,.175,.358],[0,.047,.621],.035,.197,.008)
    for(let k=0;k<3;k++)g.box(charcoal,[0,.134-.025*k,.467+.051*k],[.123,.013,.036],.004)
    for(const s of pair)g.pipe(steel,[s*.146,.149,-.525],[s*.146,.13,.36],.024,a.n)
  }
  const w=ice?.112:.101
  cover(a,deck,[0,y-.008,0],top,.237,ice?.749:1.148,.035,.038)
  cover(a,tar,[0,y,.026],top,w,ice?.681:1.038,.013)
  for(const s of pair) {
    const x=s*.08
    // Throat flares out where the tyre rolls in. The rear tip is the
    // uphill chock. Keep the lock spindle outside the 50 mm fork reveal.
    die(a,s===1?deck:steel,[x+.021,y,0],side(1),
      [[-.546,ice?-.134:-.021],[.473,ice?-.117:-.023],[.525,.117],[.417,.179],[-.221,.087],[-.469,.036]],
      .042,.014,fine?3:1)
    g.pipe(nickel,[x,y+.168,-.424],[x,y+.081,.218],.012,a.n)
    g.pipe(charcoal,[x,y+.163,-.408],[x,y+.136,-.201],.021,a.n)
    if(!fine)continue
    screw(a,[x+.021*s,y+.114,-.314],side(s),.024)
    for(const z of [-.493,.49])screw(a,[s*.16,.038,z],top,.034)
    for(let j=0;j<5;j++) {
      const z=-.28+j*.143
      g.box(dark,[s*(ice?.252:.206),.0385,z],[.057,.004,.088],.001)
    }
    const v=clock(top,1.446)
    fretting(a,[.019*s,y,.28],v,.169,.012,9,22+i+s)
  }
  if(fine) {
    chip(a,[-.127,.038,.589],top,.133,.058,800+i)
    stamp(a,[.036,.038,.601],top,'A'+(i+1),.042,chalk)
    if(i===2)rust(a,[-.149,.038,-.277],top,.044,.072,511)
  }
}
const aTop:typeof top=[top[0],[0,0,1],[1,0,0]]

// Alpine. A rack hung off the rear rain trough. Curved, right-hand
// keepers carry replaceable friction pads behind the retaining cords.
function trough(a:Yard) {
  const {g,fine,tube}=a
  for(const s of pair) {
    const x=s*1.372
    cover(a,ash,[x,.078,-.477],top,.227,.411,.078,.052)
    die(a,verdigris,[x+.059,0,0],side(1),[[.315,.073],[.633,.073],[.642,.721],[.529,.673]],
      .118,.028,fine?4:1)
    for(const t of pair) {
      const b=side(t),u=x+t*.059
      die(a,gun,[u+t*.008,0,0],b,[[.395*t,.119],[.579*t,.122],[.589*t,.534],[.534*t,.474]],.015,.018,2)
      if(fine) {
        screw(a,[x+t*.088,.078,-.392],top,.027)
        plate(a,[u+t*.008,.19,-.499],b,.11,'R1',218+t)
        rivet(a,[u+t*.008,.385,-.548],b,.014)
        bleed(a,[u+t*.008,.369,-.548],b,.102,.025,24+t)
      }
    }
  }
  g.loft(verdigris,[[-1.382,.068,.071,.021],[-1.29,.11,.087,.039],[1.316,.11,.087,.039],
    [1.409,.074,.061,.017]],[0,.619,-.578])
  g.pipe(nickel,[-1.344,.714,-.489],[1.366,.714,-.489],.016,a.n)
  g.pipe(steel,[-1.294,.464,-.608],[1.391,.464,-.608],.032,a.n)
  for(const x of [-1.196,-.421,.478,1.179]) {
    g.box(gun,[x,.554,-.605],[.061,.249,.157],.013)
    tube(cast,[[x,.66,-.54],[x,.601,-.446],[x,.397,-.463],[x,.396,-.628],[x,.496,-.632]],.014,.038)
  }
  for(const x of [-.471,.452]) {
    cover(a,shade,[x,.621,-.486],nose,.271,.107,.03)
    if(fine)vents(a,[x,.615,-.486],nose,.202,.068,3)
  }
  if(fine) {
    fretting(a,[-.401,.729,-.591],top,.48,.033,13,294)
    plate(a,[1.15,.641,-.665],back,.2,'R21',349)
    bleed(a,[-.472,.61,-.665],back,.093,.078,314)
  }
}

function keeper(a:Yard,i:number) {
  const {g,tube,fine}=a,x=position
  const coating=i===1?mix(verdigris,ash,.53):verdigris
  tube(coating,[[x,.062,.447],[x,.297,.447],[x,.813,.317],[x,1.065,.046],
    [x,1.065,-.239],[x,.696,-.541],[x,.137,-.529]],.039,.138)
  tube(steel,[[x,.104,-.518],[x,.359,-.459],[x,.767,-.287],[x,.99,-.076]],.019,.091)
  die(a,gun,[x+.035,0,0],side(1),[[-.455,.081],[-.251,.086],[-.394,.413],[-.486,.314]],.07,.029,2)
  g.box(cast,[x,.098,.436],[.167,.123,.235],.022)
  g.pipe(nickel,[x,.139,.448],[x,.248,.448],.052,a.n)
  // One worn length of hose has been slit around the crossbar.
  tube(i===1?felt:charcoal,[[x,.942,.177],[x,1.065,.046],[x,1.065,-.239],[x,.886,-.384]],.051,.138)
  for(const z of [-.177,-.079,.023])g.band(steel,[x,1.065,z],-.009,.009,.055,.032,.003,a.n,nose)
  g.beam(cast,[x,.463,.391],[x,.671,.006],.033,.051,.008)
  g.beam(gun,[x,.67,.016],[x,.591,-.529],.071,.046,.008)
  g.box(coating,[x,.602,-.501],[.14,.25,.175],.019)
  if(!fine)return
  bearing(a,[x+.069,.592,-.464],side(1),.052)
  for(const s of pair)screw(a,[x+s*.055,.1595,.493],top,.019)
  plate(a,[x,.603,-.411],nose,.118,'C'+(i+1),926+i)
  chip(a,[x+.035,.197,.431],side(1),.044,.052,370+i)
}

// Ice. Branches from a heated trunk climb the exterior of insulated
// fins. A cantilevered beak keeps snow out of the solenoid and pawl.
function heater(a:Yard) {
  const {g,fine}=a
  die(a,gun,[0,.158,-.513],top,rect(2.936,.291),.14,.052,2)
  for(const s of pair) {
    const x=1.355*s
    cover(a,cast,[x,.113,-.517],top,.217,.346,.105,.024)
    cover(a,slate,[x,.349,-.372],nose,.199,.488,.279,.039)
    vents(a,[x,.309,-.372],nose,.151,.136,5)
    if(fine)plate(a,[x,.491,-.372],nose,.159,'24V',94+s)
  }
  for(const y of [.233,.339]) {
    g.pipe(dark,[-1.376,y,-.535],[1.362,y,-.535],.042,a.n)
    for(let k=-3;k<=3;k++)g.band(steel,[k*.358,y,-.535],-.017,.017,.053,0,.005,a.n)
  }
}

function fin(a:Yard,i:number) {
  const {g,fine,tube}=a,x=position+.048
  const d=side(1)
  die(a,slate,[x+.08,0,0],d,[[.073,.086],[.589,.092],[.564,.681],[.269,1.118],[.011,1.014]],
    .162,.048,fine?4:1)
  die(a,salt,[x+.103,0,0],d,[[.147,.379],[.472,.231],[.479,.646],[.26,1.017],[.122,.937]],
    .04,.035,fine?4:1)
  die(a,gun,[x+.076,0,0],d,[[-.397,.55],[.078,.355],[.138,.951],[-.223,.929],[-.421,.824]],
    .134,.04,2)
  die(a,i===2?cast:salt,[x+.095,0,0],d,[[-.383,.772],[.041,.873],[.049,.964],[-.269,.979],[-.397,.873]],
    .186,.02,2)
  g.beam(slate,[x,.17,.452],[x,.663,.348],.102,.088,.014)
  g.box(cast,[x,.149,.449],[.195,.214,.223],.022)
  cover(a,slate,[x,.73,.395],nose,.139,.202,.171,.019)
  tube(steel,[[x+.134,.223,-.542],[x+.134,.549,-.419],[x+.134,.74,-.255],[x+.041,.746,-.221]],.021,.071)
  const inner=x-.089
  die(a,gun,[inner,0,0],side(-1),[[-.524,.229],[-.162,.318],[-.11,.861],[-.264,.984],[-.533,.631]],
    .013,.023,2)
  for(const z of [-.383,-.305])g.box(steel,[inner,.464,z],[.018,.312,.028],.004)
  if(!fine)return
  for(const z of [-.447,-.211])for(const h of [.379,.586])screw(a,[inner,h,z],side(-1),.018)
  plate(a,[inner,.723,-.282],side(-1),.136,'ICE',617+i)
  bleed(a,[inner,.696,-.321],side(-1),.066,.025,718+i)
  vents(a,[x+.103,.52,-.298],d,.177,.176,5,zinc,128+i)
  stamp(a,[x+.103,.807,-.279],d,'0'+(i+1),.075,slate)
  for(const z of [-.393,-.201])screw(a,[x+.103,.646,z],d,.022)
  for(const s of pair)screw(a,[x+s*.071,.256,.484],top,.022)
  chip(a,[x+.103,.694,-.348],d,.067,.023,334+i)
  fretting(a,[x,.725,.395],nose,.086,.011,7,97+i)
}

// Badlands. Rust-jammed electrics were removed. Exposed sprung quadrants
// close over the wheel when it bears on the trip plank. A cut-out sector
// and its pivot stay clear of the spokes on the left.
function rocker(a:Yard,i:number) {
  const {g,n,fine}=a
  const x=position+.069,p:V=[x,.248,.043],b=side(1)
  const m=i===0?oldRed:copper
  die(a,gun,[x+.042,0,0],b,[[-.492,.042],[.511,.041],[.361,.209],[-.022,.327],[-.313,.193]],
    .093,.023,2)
  g.box(cast,[x,.065,.469],[.173,.087,.201],.017)
  for(const s of pair) {
    const r=add(p,[.084*s,0,0])
    sector(a,m,r,b,[[-.021,.339],[.021,.339],[.023,.409],[-.028,.424]],-.543,2.039,26)
    sector(a,steel,r,b,[[-.028,.405],[.029,.407],[.027,.421],[-.028,.437]],-.504,2.041,26)
    for(const t of [-.376,.613,1.394,1.958])g.beam(gun,r,at(r,b,.379*Math.cos(t),.379*Math.sin(t)),.042,.032+.002*t,.004)
    if(fine)for(let j=0;j<10;j++) {
      const t=.049+j*.166
      rivet(a,at(r,b,.38*Math.cos(t),.38*Math.sin(t),.019),b,.014)
    }
  }
  g.band(steel,p,-.118,.136,.066,0,.011,n)
  bearing(a,add(p,[.131,0,0]),b,.081,m)
  g.beam(copper,[x,.111,.472],[x,.833,.286],.062,.071,.011)
  g.pipe(steel,add(p,[0,.019,-.012]),[x,.812,.293],.022,n)
  g.pipe(felt,[x,.694,.32],[x,.823,.29],.042,n)
  g.band(cast,[x,.837,.29],-.065,.075,.047,0,.008,n)
  // A toe release at the outside edge pulls the linkage under the channel.
  g.beam(steel,[-.171,.104,.234],[-.179,.073,.522],.036,.021,.005)
  g.box(gun,[-.173,.078,.241],[.119,.089,.126],.012)
  g.box(felt,[-.177,.089,.476],[.121,.037,.139],.012)
  g.pipe(cast,[-.224,.093,.263],[-.046,.093,.263],.022,n)
  if(fine) {
    bearing(a,[-.228,.093,.263],side(-1),.029)
    for(let k=0;k<5;k++)g.box(k===3?ochre:zinc,[-.179,.109,.428+k*.024],[.097,.007,.009])
    rust(a,[x+.042,.117,.281],b,.087,.035,281+i)
  }
  const u=x-.089
  g.pipe(cast,[u,.079,-.513],[u,.496,-.327],.016,n)
  g.beam(copper,[u,.483,-.328],[x+.084,.491,-.334],.048,.041,.005)
  if(!fine)return
  for(let j=0;j<7;j++)g.pipe(j===4?copper:zinc,[u,.125+j*.034,-.491+j*.015],[u,.136+j*.034,-.487+j*.015],.023,n)
  for(const s of pair)screw(a,[x+s*.058,.1085,.494],top,.023)
  chip(a,[x,.1085,.409],top,.061,.042,146+i)
  bleed(a,[x+.042,.185,.091],b,.061,.073,731+i)
}

function lock(a:Yard,i:number) {
  const {g,ice,dust,fine}=a
  const x=position+(ice?.047:0)
  const y=ice?.632:dust?.596:.616
  const p:V=[x,y,.487]
  const body=ice?slate:dust?oldRed:verdigris
  cover(a,gun,p,nose,.181,.215,.209,.028)
  cover(a,body,add(p,[0,0,.012]),nose,.169,.201,.03,.017)
  cover(a,shade,add(p,[0,.037,.017]),nose,.121,.091,.008,.009)
  stamp(a,add(p,[0,.037,.017]),nose,'A'+(i+1),.054,chalk)
  cylinder(a,add(p,[-.018,-.05,.012]),nose,.032,i*1.37+.313)
  if(i===1) {
    // A stranded cable has been threaded through the second bay. Swaged
    // steel tips stay seated in the back of the lock.
    const p1:V=[x-.068,y-.067,.392],p2:V=[x+.072,y+.011,.372]
    const h:V=[-.211,.241,-.019]
    cord(g,pitch,p1,[-.301,.539,.571],[-.244,.327,.273],h,.014,fine?14:7)
    cord(g,pitch,h,[-.18,.113,-.528],[.449,.258,-.396],p2,.014,fine?19:9)
    g.pipe(nickel,p1,add(p1,[-.065,-.006,.027]),.021,a.n)
    g.pipe(nickel,p2,add(p2,[.026,-.046,-.074]),.022,a.n)
  }
  if(!fine)return
  g.box(i===0?oldRed:ochre,[x+.042,y-.051,.501],[.027,.009,.006],.001)
  for(const s of pair)rivet(a,[x+s*.065,y-.079,.499],nose,.008)
  fretting(a,[x-.024,y-.084,.499],nose,.059,.006,4,i+11)
  chip(a,[x+.047,y-.018,.499],nose,.042,.011,901+i)
  rust(a,[x-.0905,y,.367],side(-1),.064,.043,i+30)
}

export function staple(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)heater(a)
  else if(!a.dust)trough(a)
  else {
    // The old coupling beams are still buried in the anchor beds.
    for(const s of pair) {
      a.g.box(gun,[0,.023,.486*s],[2.803,.033,.084],.007)
      for(const x of [-1.352,1.352,-.479,.459]) {
        cover(a,fired,[x,.048,.486*s],top,.248,.307,.044,.031)
        if(a.fine)for(const j of pair)screw(a,[x+.078*j,.048,.486*s],top,.027)
      }
    }
  }
  for(let i=0;i<3;i++) {
    const local=yard(place(job,[(i-1)*.923,0,0]).w,job.theme,job.fine)
    runway(local,i)
    if(a.ice)fin(local,i)
    else if(a.dust)rocker(local,i)
    else keeper(local,i)
    lock(local,i)
  }
}
