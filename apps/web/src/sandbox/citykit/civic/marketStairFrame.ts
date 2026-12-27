// Two independent load paths. The rear beams straddle the return. The
// four taller shores also carry the upper gallery and its weather hood.
import { type V, roll, tilt } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job, forward, signs, slab, vertical } from './fabrication.ts'
import { fold, tint } from './joinery.ts'
import { snowShelter } from './marketStairSnow.ts'
import { dustShelter } from './marketStairDust.ts'
import { noise } from './wear.ts'
import { basalt, glass, pin, silver, stripLight } from './viaductWorks.ts'
import { at, cast, die, gun, nickel, rivet, side, sole, top } from '../mobility/machining.ts'
import { yard } from '../mobility/coachwork.ts'
import { bleed, chip } from '../mobility/yardwear.ts'
import { concrete, duct, flange, jacket, rain, seal, stocks, stripe, tile } from './marketStairStock.ts'

function shore(job:Job,x:number,z:number,h:number) {
  const {g,fine,dry,ice}=job
  const {frame,trim,cut}=stocks(job)
  const d=x>1?1:-1,b=side(d),p:V=[x,0,z]
  const upper=h>4
  const a=yard(job.w,job.theme,fine)
  const foot=dry?concrete:ice?seal:basalt
  slab(g,foot,[x,.151,z],.496,.232,.539,.068)
  slab(g,flange,[x,.268,z],.429,.065,.438,.036)
  if(dry) {
    // Tapered shuttering foot, tied through in alternating courses.
    g.loft(concrete,[[.289,.207,.204,.026],[.538,.204,.191,.032],
      [h-.395,.136,.128,.018],[h-.213,.19,.175,.024]],p,vertical)
    const count=upper?6:3
    for(let i=0;i<count;i++) {
      const k=i/count,y=.541+k*(h-.933)
      slab(g,tile,[x,y,z],.409-.125*k,.032,.431-.135*k,.025)
      if(fine) {
        g.band(gun,[x+d*(.192-.063*k),y+.117,z],-.042,.009,.026,0,0,8,b)
        bleed(a,[x+d*(.2045-.0625*k),y+.011,z+.053],b,.021,.067,i+387)
      }
    }
    g.box(frame,[x,h-.245,z],[.429,.226,.444],cut)
    g.box(cast,[x,h-.128,z],[.323,.087,.331],cut)
  }else if(ice) {
    g.pipe(frame,[x,.291,z],[x,h-.082,z],.156,fine?16:8)
    for(const y of [.364,h-.249]) {
      g.band(seal,[x,y,z],-.112,.106,.198,.131,cut,fine?16:8,vertical)
      g.band(duct,[x,y,z],-.035,.034,.218,.171,cut,fine?14:8,vertical)
    }
    // Longitudinal split seam and buckles on the replaceable jacket.
    g.box(trim,[x+.133*d,h*.5,z],[.071,h-.595,.073],cut)
    if(fine)for(let j=1;j<4;j++) {
      const y=.341+j*(h-.6)/4
      g.band(duct,[x,y,z],-.024,.024,.174,.137,.006,13,vertical)
      g.box(gun,[x+.16*d,y,z],[.059,.071,.118],.009)
      rivet(job,[x+.1895*d,y,z],b,.019)
    }
  }else {
    // Built-up iron column. Both rolled flanges finish on the cap shoe.
    g.box(frame,[x,h*.5+.057,z],[.117,h-.391,.271],cut)
    for(const t of signs)g.box(trim,[x+t*.093,h*.5+.063,z],[.079,h-.389,.316],cut)
    g.box(gun,[x,h-.166,z],[.402,.148,.404],cut)
    const p1:V=[x+d*.173,h-.419,z]
    die(job,frame,p1,b,[[-.179,.27],[.179,.27],[.094,-.224],[-.094,-.224]],.088,.034,fine?2:1)
    if(fine) {
      for(const u of signs)for(const v of signs)rivet(job,at(p1,b,.062*u,.127*v),b,.023,nickel)
      for(let j=0;j<(upper?10:4);j++)
        rivet(job,[x+d*.1325,.438+j*.376,z+.089*(j%2?1:-1)],b,.021)
      bleed(a,at(p1,b,-.036,.067),b,.19,.088,511)
    }
  }
  if(fine) {
    for(const t of signs)for(const v of signs)
      rivet(job,[x+t*.181,.3005,z+v*.164],top,.021)
    chip(a,[x+d*.248,.114,z+.051],b,.135,.062,641)
  }
}

export function piers(job:Job) {
  const {g,fine,dry,ice}=job
  const {frame,trim,cut}=stocks(job)
  for(const z of [-3.893,-2.599]) {
    g.box(frame,[0,2.264,z],[4.944,.23,.29],cut)
    g.box(trim,[0,2.156,z],[4.986,.059,.353],cut)
    for(const s of signs) {
      const x=s*2.239
      shore(job,x,z,2.31)
      g.beam(trim,[x,1.349,z],[x*.644,2.213,z],.143,.183,cut)
      if(fine)pin(job,[x,2.244,z+.145],forward,.104)
    }
  }
  // The two central bearings sit immediately under the inside stringers.
  for(const x of [-.122,.122])g.box(gun,[x,2.263,-2.462],[.207,.287,.506],cut)
  for(const z of [1.827,3.886]) {
    g.box(frame,[1.308,4.817,z],[2.632,.346,.313],cut)
    g.box(trim,[1.313,4.664,z],[2.686,.074,.387],cut)
    for(const x of [.142,2.394]) {
      shore(job,x,z,4.797)
      g.beam(trim,[x,3.916,z],[x<1?.829:1.745,4.703,z],.164,.152,cut)
      if(fine) {
        pin(job,[x,4.84,z+.1565],forward,.099)
        for(const d of signs)rivet(job,[x+.157*d,4.691,z+.1935],forward,.023)
      }
    }
  }
  for(const s of signs) {
    const x=s*2.239
    g.box(trim,[x,2.302,-3.266],[.228,.166,1.821],cut)
    g.box(frame,[1.281+s*1.143,4.814,2.877],[.183,.312,2.379],cut)
    const node=(i:number):V=>[s*2.355,.364+i*.463,i%2?-2.611:-3.864]
    if(!ice&&!dry)for(let i=0;i<4;i++)g.beam(i%2?frame:trim,node(i),node(i+1),.087,i%2?.093:.079,cut)
    if(dry)for(let j=0;j<4;j++){
      const y=.638+.373*j
      g.box(tint(j%2?tile:frame,.91+.19*noise(j)),[x,y,-3.236],[.102,.269,1.321],cut)
      g.box(gun,[x+.053*s,y+.086,-3.237],[.093,.051,1.294],cut)
    }
    if(ice)for(const t of signs)g.beam(duct,[x+.044*t,.493,-3.887],[x+.051*t,2.195,-2.616],.141,.064,cut)
  }
  // Rear transverse ties keep the low undercroft out of the foot route.
  for(const s of signs) {
    g.beam(ice?duct:trim,[s*2.239,.324,-3.924],[.044*s,2.197,-3.925],.139,.125,cut)
    g.beam(frame,[s*2.212,.394,-2.573],[.108*s,2.206,-2.582],.174,.11,cut)
  }
  if(fine)stripLight(job,[.893,2.331,-3.338],sole,.894)
}

// Overlapping seams drain to the outboard metal half-box. The hopper
// discharges through the gallery's west fascia to a trapped floor sump.
function collector(job:Job) {
  const {g,fine}=job
  const {frame,trim,cut}=stocks(job)
  const pitch=.164, roof=8.038
  const h=(x:number)=>roof+pitch*x
  g.box(frame,[1.281,h(1.281),2.523],[2.791,.121,3.294],cut,tilt(Math.atan(pitch)))
  for(let j=0;j<=9;j++) {
    const z=.938+.351*j
    g.beam(j===7?rain:trim,[-.064,h(-.064)+.064,z],[2.638,h(2.638)+.067,z],.061,.047,cut)
    if(fine)for(const x of [.169,1.268,2.322])
      rivet(job,[x,h(x)+.096,z],top,.016)
  }
  for(const x of [.116,2.464])g.box(frame,[x,7.791,2.587],[.162,.113,2.908],cut)
  for(const z of [1.263,3.919]) {
    const point=(i:number):V=>[.137+.288*i,i%2?h(.137+.288*i)-.052:7.774,z]
    g.box(trim,[1.29,7.754,z],[2.56,.101,.155],cut)
    for(let i=0;i<8;i++) {
      g.beam(i%2?frame:trim,point(i),point(i+1),.076,i%2?.092:.081,cut)
      if(fine) {
        const [x,y]=point(i)
        g.box(frame,[x,y,z],[.131,.135,.12],.015)
        rivet(job,[x,y,z+.06],forward,.026)
      }
    }
  }
  g.box(gun,[-.072,7.965,2.525],[.238,.108,3.307],cut)
  g.box(rain,[-.178,8.021,2.527],[.046,.192,3.318],cut)
  g.box(trim,[-.074,7.87,2.61],[.291,.226,.349],cut)
  const tube:V[]=[[-.087,7.868,2.61],[-.087,5.387,2.61],[-.163,5.089,2.61],
    [-.163,1.137,2.61],[-.109,.901,2.61],[-.109,.243,2.61]]
  formedTube(g,rain,tube,.069,.133,fine?15:7)
  for(const y of [.69,1.304,2.255,3.672,4.828,5.79,6.949,7.615]){
    const x=y<1?-.109:y<5?-.163:-.087
    g.band(flange,[x,y,2.61],-.055,.037,.085,.049,cut,fine?12:7,vertical)
    if(y>5||y<4.8)g.box(trim,[x+.12,y,2.611],[.241,.056,.082],cut)
  }
  g.box(gun,[-.101,.176,2.607],[.273,.284,.339],cut)
  if(fine)for(let j=0;j<6;j++)g.box(cast,[-.239,.09+j*.034,2.611],[.012,.015,.25])
  // Heading and lockrail behind the downpipe support the clamps.
  g.box(frame,[.064,4.033,2.613],[.119,7.686,.136],cut)
  for(const y of [.346,2.278,4.793,7.727])g.box(trim,[.063,y,2.648],[.148,.079,2.127],cut)
}

function vault(job:Job) {
  const {g,fine}=job
  const {cut}=stocks(job)
  const n=fine?24:12,center=1.307
  for(let j=0;j<5;j++) {
    const z=.971+j*.643, wide=.322
    // Draw the two turned edges and underside of each insulated hood
    // panel. The stainless ribs are narrower than the expansion bellows.
    const arc=(r:number,depth:number)=>Array.from({length:n+1},(_,i)=>{
      const angle=(i/n-.5)*Math.PI,s=Math.sin(angle),c=Math.cos(angle)
      const x=center+(1.284+r)*s, y=7.738+(.741+r)*c-.127*r
      const l=Math.hypot(.741*s,1.284*c)
      return {a:[x,y,z-depth] as V,b:[x,y,z+depth] as V,n:[.741*s/l,1.284*c/l,0] as V}
    })
    fold(g,j===2?duct:job.m.panel,seal,arc(0,wide-.009),.139)
    const seam=arc(.045,.051)
    for(const {a,b} of seam) {a[2]+=wide;b[2]+=wide}
    fold(g,silver,seal,seam,.116)
  }
  for(const x of [.066,2.549]) {
    g.box(duct,[x,7.747,2.264],[.216,.281,3.214],cut)
    for(const z of [1.173,2.345,3.714])g.box(seal,[x,7.743,z],[.259,.322,.108],cut)
  }
  for(const z of [1.172,2.58,3.768]) {
    g.box(silver,[1.284,7.848,z],[2.48,.119,.161],cut)
    if(fine)stripLight(job,[1.304,7.779,z],sole,.843)
  }
  // Back wall of the upper wind trap with double seals at the mullions.
  for(let j=0;j<3;j++) {
    const z=2.079+j*.739
    g.box(duct,[.087,6.972,z],[.097,1.357,.732],cut)
    g.box(glass,[.071,6.943,z],[.133,1.147,.603],cut)
    if(fine)for(const h of [6.511,7.39])g.box(nickel,[.068,h,z],[.144,.013,.598])
  }
  g.box(seal,[.089,7.626,2.796],[.178,.12,2.356],cut)
}

function baffles(job:Job) {
  const {g,fine}=job
  const {trim,frame,cut}=stocks(job)
  const y=(z:number)=>8.148-.146*(z-2.57)
  for(const x of [.081,2.514]) {
    g.box(trim,[x,7.989,1.699],[.135,.398,.145],cut)
    g.beam(frame,[x,y(.791)-.096,.791],[x,y(4.134)-.096,4.134],.229,.176,cut)
    for(const z of [1.091,1.774,3.909]) {
      const p:V=[x+(x>1?.108:-.108),y(z)-.093,z]
      g.box(trim,[x,p[1],z],[.224,.294,.19],cut)
      if(fine)pin(job,p,side(x>1?1:-1),.077)
    }
  }
  // Narrow daylight slots between the upturned salvage channels. Sand
  // clears the lower heel of each one before hitting the next sheet.
  for(let i=0;i<11;i++){
    const z=1.007+i*.292, h=y(z)
    const tone=tint(i===4?jacket:frame,.893+.278*noise(i+43))
    g.box(tone,[1.291,h,z],[2.743,.079,.267],cut,roll(.396))
    g.box(trim,[1.279,h+.057,z-.124],[2.706,.083,.059],cut,roll(.396))
    if(fine)for(const x of [.089,2.499])rivet(job,[x,h+.044,z],top,.023)
  }
  for(const z of [1.662,3.883])g.box(frame,[1.28,y(z)-.167,z],[2.531,.166,.148],cut)
  // A high lee screen terminates above the top handrail.
  for(let j=0;j<5;j++) {
    const h=6.498+j*.248
    g.box(j===0?stripe:tile,[.066,h,2.815],[.094,.183,2.158],cut,tilt(.411))
    g.box(flange,[.032,h+.083,2.811],[.127,.041,2.243],cut)
  }
}

export function shelter(job:Job) {
  const {g,fine,dry,ice}=job
  const {frame,trim,cut}=stocks(job)
  for(const x of [.123,2.461])for(const z of [1.706,3.923]){
    g.box(frame,[x,6.454,z],[.152,2.849,.177],cut)
    for(const y of [5.303,7.661])g.box(trim,[x,y,z],[.223,.203,.241],cut)
    if(fine)for(const h of [5.263,5.339,7.656])rivet(job,[x,h,z+.1205],forward,.024)
  }
  if(ice) { vault(job); snowShelter(job) }
  else if(dry) { baffles(job); dustShelter(job) }
  else collector(job)
}
