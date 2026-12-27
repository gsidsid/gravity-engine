import { type V,type Axes,add,mul,roll,Z } from '../../../vessel/geometry.ts'
import { type Stock, signs, socket, front, upright, line, gasket } from '../stock.ts'
import {
  aft,bezel,bolt,chevrons,clip,hinge,iron,number,
  pinhead,scuff,side,slip,spot,stamp,tag,vents,zinc,
} from '../precision.ts'
import { bitumen,bleed,bluing,copperOxide,patch,rust,salt } from '../aging.ts'
import { bucket } from './skip.ts'
import { tendon } from '../overhead/pressure.ts'
import { works } from './fittings.ts'
import { pins } from './mix.ts'

import { payout } from './payout.ts'

/** Fork pockets remain open all the way through the skip runners. The
 * replaceable heel is under the sloping floor where abrasive rubble lands. */
function runners(a:Stock,x:number,w:number,d:number){
  const {g,m,fine,cut}=a
  for(const s of signs){
    const p:V=[s*x,0,0]
    for(const j of signs)g.box(iron,add(p,[.471*w*j,.102,0]),[.066*w,.161,d],cut*.29)
    g.box(m.tread,add(p,[0,.018,0]),[w,.036,d+.033],cut*.39)
    g.box(m.frame,add(p,[0,.183,0]),[w+.014,.046,d+.011],cut*.43)
    if(fine)for(const j of signs){
      const z=d*.467*j
      g.box(zinc,add(p,[0,.192,z]),[.851*w,.049,.041],.011)
      g.box(bluing,add(p,[0,.034,z]),[.823*w,.023,.058],.007)
    }
  }
  for(const s of signs)g.box(iron,[0,.224,.345*d*s],[2*x+w+.162,.093,.174],cut*.49)
}

function skip(a:Stock){
  runners(a,.621,.243,1.304)
  bucket(a)
}

/** The heel blocks resist slip. A webbing strap presses the panels into
 * rubber-faced trestles without taking the full dead load. */
function stillage(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a
  runners(a,.673,.256,1.183)
  for(const s of signs){
    const x=.782*s
    g.box(m.frame,[x,.319,0],[.173,.179,1.347],cut)
    for(const b of signs) {
      g.beam(m.inlay,[x,.342,.332*b],[x,2.164,.047*b],.094,.136,cut*.57)
      g.box(m.trim,[x,.453,.612*b],[.182,.313,.103],cut*.41)
      if(fine)bolt(a,[x,.397,.6635*b],b>0?front:aft,.029)
    }
    g.box(iron,[x,2.059,0],[.187,.269,.221],cut)
    g.box(m.tread,[0,.373,.456*s],[2.26,.119,.256],cut)
    g.box(gasket,[0,.437,.459*s],[2.187,.051,.194],cut*.57)
    if(fine) {
      bolt(a,[.8755*s,2.018,0],side(s),.036)
    }
  }
  g.box(iron,[0,1.919,0],[1.583,.141,.114],cut)
  for(const s of signs){
    const q:V=[.673*s,.304,.566]
    stamp(a,iron,q,front,clip(.308,.113,.014),.087,.006)
    if(fine)chevrons(a,add(q,[0,0,.004]),front,.246,.06,5,m.accent)
  }
  if(frost) {
    // Single vacuum cassette. Heater strips stay behind the outer skirt.
    const p:V=[0,1.264,0]
    g.loft(m.inlay,[[-.872,.433,1.061,.081],[-.702,.524,1.174,.113],[.841,.357,1.126,.111],[1.113,.287,.889,.076]],p,upright)
    for(const s of signs){
      const axes=roll(-.105*s)
      const b:Axes=[s===1?axes[2]:axes[2].map(x=>-x) as V,s===1?axes[0]:[-1,0,0],axes[1]]
      const q:V=[0,1.358,.474*s]
      bezel(a,q,b,2.052,1.427,.13,.119,.046,m.frame,m.panel)
      for(let j=0;j<5;j++) {
        const w=spot(q,b,(j-2)*.37,0,-.007)
        stamp(a,j===1?zinc:m.trim,w,b,clip(.277,1.177,.037),.071,.011)
      }
      // Paired draw latches pull the seal onto its rebate. The hinge
      // seats lie above the heel blocks, clear of the fork openings.
      for(const k of signs){
        const latch=spot(q,b,k*.954,.157,.051)
        stamp(a,iron,latch,b,clip(.094,.386,.024),.112,.008)
        g.pipe(m.accent,spot(latch,b,0,.102),spot(latch,b,0,-.156,.036),.033,9)
        if(fine)pinhead(a,spot(latch,b,0,.126),b,.027)
        if(fine){
          const seat=spot(q,b,k*.756,-.653,.023)
          stamp(a,m.frame,seat,b,clip(.266,.096,.016),.069,.005)
          hinge(a,seat,[b[0],b[2],mul(b[1],-1)],.186)
        }
      }
      if(fine) {
        const plate=spot(q,b,-.234,-.104,.032)
        stamp(a,m.inlay,plate,b,clip(.671,.362,.046),.061,.011)
        tag(a,spot(plate,b,.089,.019,.004),b,.342,'lift')
        bleed(a,spot(plate,b,-.196,.146),b,.122,.258,m.inlay,salt)
      }
    }
    for(const s of signs){
      const p:V=[1.181*s,1.202,0],b=side(s)
      stamp(a,m.frame,p,b,clip(.407,.953,.041),.133,.016)
      stamp(a,m.trim,spot(p,b,0,.055,.021),b,clip(.286,.578,.037),.046,.009)
      if(fine){
        for(const u of signs)bolt(a,spot(p,b,.111*u,.391),b,.021)
        patch(a,spot(p,b,0,-.321),b,.209,.108,salt)
        vents(a,spot(p,b,0,.057,.038),b,.197,.321,7,iron)
      }
    }
    for(const s of signs){
      const rail:V=[1.099*s,2.036,0]
      g.beam(m.trim,[.873*s,2.369,0],rail,.119,.157,cut)
      line(a,m.trim,[[s*1.139,.81,.234],[s*1.176,.634,.194],[s*1.213,.65,-.195],[s*1.151,1.078,-.229]],.024,.071)
      if(fine){
        g.box(iron,[1.107*s,2.031,0],[.102,.119,.113],.012)
        pinhead(a,[s*1.158,2.038,.008],side(s),.033)
      }
    }
    for(const x of [-.687,.687])line(a,iron,[[x-.109,2.306,0],[x-.097,2.537,0],[x+.091,2.537,0],[x+.103,2.298,0]],.041,.096)
  }else if(dust){
    // Two unequal loads. Tall vertical sun fins bear on the uphill side.
    // Shorter cross-louvres nest inside a second rack on the delivery side.
    for(const s of signs) {
      const axes=roll(-.171*s)
      const height=s<0?1.956:1.174
      const p:V=[0,.444+height*.49,(.584-.087*height)*s]
      const at=(x:number,y:number,d=0)=>spot(p,axes,y,d*s,x)
      for(const j of signs){
        g.box(m.tread,at(0,height*.477*j),[2.217,.124,.139],cut*.73,axes)
        g.box(iron,at(1.069*j,0),[.092,height,.151],cut*.47,axes)
      }
      if(s<0){
        for(let i=-6;i<=6;i++) {
          const r=at(.157*i,0)
          g.box(i===-3?rust:m.trim,r,[.051,height-.111,.115],cut*.44,axes)
          g.box(m.inlay,add(r,[.012,0,-.057]),[.127,height-.117,.028],cut*.24,axes)
        }
        for(let k=-2;k<=2;k++)g.box(m.inlay,at(0,.342*k,.078),[2.109,.053,.067],cut*.31,axes)
      }else{
        for(const j of [-.876,-.289,.292,.873])g.box(iron,at(j,0,-.057),[.051,1.123,.069],cut*.34,axes)
        for(let k=-4;k<=4;k++){
          const r=at(0,.113*k,.008),tilted=roll(.624)
          g.box(k===2?rust:m.panel,r,[2.104,.156,.038],cut*.29,tilted)
          if(fine)for(const j of [-.876,-.289,.292,.873])g.pipe(scuff,add(r,[j,.031,-.063]),add(r,[j,.021,.058]),.014,6)
        }
      }
      // The top rails are trapped between a centre stop and a floating
      // jaw. Shackles tie the load diagonally into the fork frame.
      for(const j of signs){
        const h=s<0?2.292:1.527
        g.box(m.frame,[.782*j,h,.186*s],[.116,.118,.46],cut*.37)
        g.box(m.trim,[.782*j,h-.064,.382*s],[.132,.231,.079],cut*.33)
        if(s<0)g.box(iron,[.782*j,2.182,.012],[.111,.313,.141],cut*.46)
        if(fine)bolt(a,[.782*j,h-.058,.4215*s],s>0?front:aft,.022)
      }
      g.pipe(m.trim,[.782,s<0?2.274:1.525,.353*s],[.782,s<0?2.274:1.525,.509*s],.039,8)
      tendon(a,[-.771,.401,.645*s],[.782,s<0?2.274:1.525,.492*s],.019,iron)
      if(fine)for(const x of [-.971,.968]) {
        const q=at(x,.177,.078)
        g.box(m.trim,q,[.072,.263,.089],.011,axes)
      }
    }
  }else {
    // Staggered glazing sizes share a datum along the lower seal.
    // Compressible pads and cranked clamps follow the actual pane angle.
    for(const s of signs) {
      const axes=roll(-.137*s)
      const p:V=[0,1.265,.325*s]
      const b:Axes=[mul(axes[2],s),mul(axes[0],s),axes[1]]
      for(let j=0;j<3;j++) {
        const h=1.631-.177*j, w=2.279-.192*j
        const at=spot(p,b,.047*j,-.09*j,.057*j)
        g.box(m.glass,at,[w,h,.047],cut*.48,axes)
        for(const k of signs){
          g.box(copperOxide,spot(at,b,0,(h/2-.012)*k),[w+.016,.041,.052],cut*.29,axes)
          g.box(m.trim,spot(at,b,(w/2-.011)*k,0),[.037,h-.029,.051],cut*.31,axes)
        }
      }
      for(const j of signs) {
        for(const y of [-.53,.147])for(const gap of [.0285,.0855]){
          g.box(gasket,spot(p,b,j*.689,y,gap),[.096,.133,.011],0,axes)
        }
        const q=spot(p,b,.689*j,0,.152)
        g.box(iron,spot(p,b,.783*j,.006,-.109),[.097,1.631,.147],cut*.51,axes)
        g.box(gasket,spot(p,b,.783*j,.003,-.036),[.085,1.528,.027],cut*.24,axes)
        g.box(bitumen,q,[.068,1.646,.044],cut*.35,axes)
        g.beam(m.tread,spot(q,b,0,.804),[.692*j*s,2.13,.028*s],.071,.049,cut*.32)
        const buckle=spot(q,b,0,-.174,.037)
        stamp(a,zinc,buckle,b,clip(.133,.212,.023),.064,.006)
        g.pipe(m.trim,spot(buckle,b,-.092,.066),spot(buckle,b,.088,.066),.032,9)
        if(fine){
          for(const k of signs)g.beam(iron,spot(buckle,b,.051*k,.064),spot(buckle,b,.051*k,-.131,.058),.019,.021)
          g.pipe(m.accent,spot(buckle,b,-.064,-.113,.053),spot(buckle,b,.064,-.113,.053),.023,8)
          bolt(a,spot(buckle,b,0,-.014),b,.021)
        }
      }
      // A removable vacuum handle on the outermost pane.
      for(const j of signs){
        const r=spot(p,b,-.142+j*.256,-.294,.138)
        g.turn(gasket,r,[[-.017,.136],[.001,.138],[.017,.117],[.042,.081],[.044,0]],a.facets,b)
        g.band(m.inlay,r,.027,.091,.062,0,.007,a.facets,b)
        if(fine)pinhead(a,spot(r,b,0,0,.091),b,.024)
      }
      g.pipe(m.trim,spot(p,b,-.408,-.294,.206),spot(p,b,.122,-.294,.206),.021,9)
      g.pipe(bitumen,spot(p,b,-.247,-.294,.206),spot(p,b,-.058,-.294,.206),.032,9)
      if(s===1)for(const j of signs){
        g.beam(m.frame,[.782*j,1.96,0],[.782*j,2.211,0],.099,.148,cut*.43)
        g.band(slip,[.782*j,2.297,0],-.042,.042,.128,.074,.007,a.facets,front)
      }
      if(fine){
        const c=spot(p,b,.227,.211,.169)
        stamp(a,iron,c,b,clip(.367,.219,.027),.039,.007)
        number(a,'A032',c,b,.111)
      }
    }
  }
}

const pockets=(x:number,d:number)=>signs.map(s=>socket(s<0?'fork-left':'fork-right',[x*s,.104,d*.5],[0,0,1]))
export const handling=[
  works('cable-payout',[2.28,1.68,1.63],'Leave a straight cable pull ahead of the rollers. Keep the right brake clear.',[.532,.661,1.595,.531],payout,
    [...pins(.69,.584),socket('line',[.39,.658,.744],Z)]),
  works('rubble-skip',[2.21,2.04,1.54],'Approach the open pockets from the front. Set the tip pivot above the collection bed.',[.51,.46,1.881,1.379],skip,pockets(.621,1.304)),
  works('facade-stillage',[2.49,1.38,2.59],'Approach the skids squarely. Leave room on both sides to remove a panel.',[1.41,1.339,1.849,1.14],stillage,pockets(.673,1.183)),
]
