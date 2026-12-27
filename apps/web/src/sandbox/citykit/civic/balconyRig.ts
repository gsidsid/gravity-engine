// A former ore-weighing platform. The open trestles still carry the
// balancing rods. A single cantilever shields the optics from grit.
// It stops at the centreline to leave the route over the map in the open.
import { type V,add,unit } from '../../vessel/geometry'
import { formedTube } from '../../port/metalwork'
import { type Job,forward,signs,slab,vertical } from './fabrication.ts'
import { yard } from '../mobility/coachwork.ts'
import { at,cast,die,gun,nickel,rect,rivet,screw,side,sole,steel,top } from '../mobility/machining.ts'
import { bleed,chip,rust } from '../mobility/yardwear.ts'
import { floor,rail } from './balcony.ts'
import { legend } from './shiftPlates.ts'
import { cord,fold,tint } from './joinery.ts'
import { noise } from './wear.ts'
import { caution,fired,iron,kiln,marker,pin,scale,stripLight,wire } from './viaductWorks.ts'

function trestle(job:Job,s:number){
  const {g,fine}=job,x=2.124*s,b=side(s),a=yard(job.w,job.theme,fine)
  const hub:V=[x,1.442,-.118]
  for(const d of signs){
    const z=-.118+1.481*d,p:V=[x,0,z]
    slab(g,fired,[x,.123,z],1.084,.246,1.194,.21)
    slab(g,scale,[x,.248,z],.924,.149,1.034,.196)
    g.band(gun,p,.302,.473,.434,0,.039,12,vertical)
    g.band(iron,p,.441,.617,.357,0,.034,12,vertical)
    for(const u of signs){
      const v=x+.189*u
      g.beam(iron,[v,.481,z],[v,2.893,-.118-d*1.552],.209,.113+.004*d,.012)
      g.beam(u>0?kiln:cast,[v,.497,z-.129*d],[v,2.873,-.118-d*1.753],.076,.137-.004*d,.011)
      g.pipe(steel,[x+.273*u,.524,z],[x+.277*u,2.801,z],.047,9)
      g.pipe(cast,[v,.59,z],[v,2.864,z+.328*d],.063,9)
    }
    g.pipe(kiln,[x,.582,z],[x,2.863,z+.183*d],.152,12)
    for(const h of [.717,.884,1.782,2.47]){
      g.band(gun,[x,h,z+.183*d*(h-.582)/2.281],-.067,.067,.197,.117,.014,10,vertical)
    }
    g.box(iron,[x,2.793,z],[.711,.194,.698],.052)
    if(!fine)continue
    for(const t of signs)for(const k of signs)screw(job,[x+.188*t,.617,z+.236*k],top,.064)
    chip(a,[2.666*s,.093,z],b,.327,.093,468+d)
    bleed(a,[2.666*s,.214,z+.314],b,.149,.09,755+s)
  }
  g.box(gun,[x,2.946,-.091],[.626,.191,4.304],.036)
  g.box(iron,[x,2.864,-.073],[.739,.123,4.317],.024)
  // Central scale knife and cover. The sight glass sits in the recess
  // between the two lugs, with a zero-reference plate at its base.
  const q=add(hub,[.408*s,0,0])
  g.band(cast,hub,-.364,.349,.348,0,.021,16,b)
  die(job,iron,q,b,[[-.697,-.243],[-.448,-.479],[.41,-.479],[.629,-.329],[.676,.214],[.419,.391],[-.473,.391],[-.671,.189]],.157,.078,2)
  pin(job,q,b,.266)
  for(const d of signs){
    g.box(gun,at(q,b,.442*d,0,.036),[.124,.147,.467],.024,b)
    g.box(d>0?marker:cast,at(q,b,.442*d,.056,.101),[.061,.067,.212],.011,b)
  }
  legend(job,at(q,b,0,-.363,.011),'00',.416,.156,b,gun)
  // Back of the knife bearing and two slotted tie bars. The same
  // shaft emerges on both sides, leaving no unsupported blank cap.
  const axes=side(-s),r=add(hub,[-.418*s,0,0])
  g.band(gun,r,-.126,.007,.273,0,.018,14,axes)
  pin(job,r,axes,.192)
  for(const d of signs){
    const v=at(r,axes,d*.192,.036,-.056)
    g.beam(kiln,v,[1.807*s,2.667,-.118+1.478*d],.074,.086+.004*d,.014)
    g.pipe(cast,v,[1.873*s,.561,-.118+1.488*d],.039,9)
    g.band(steel,v,-.077,.073,.082,0,.011,10,axes)
  }
  if(!fine)return
  for(const t of signs)for(const d of signs)rivet(job,at(q,b,.426*t,.298*d),b,.032)
  rust(a,at(q,b,.273,-.289),b,.154,.104,726)
  bleed(a,at(q,b,-.239,.26),b,.167,.091,212)
}

const canopy=(x:number)=>5.627-.092*(x-.228)

function shade(job:Job){
  const {g,fine}=job,a=yard(job.w,job.theme,fine)
  // The leading lip is higher than the drip edge. Each run includes
  // the folded thickness, the two return faces and the corrugation.
  for(let j=0;j<8;j++){
    const z=-1.873+j*.42
    const rows=Array.from({length:13},(_,k)=>{
      const v=z+.034*k,raised=k%4===1||k%4===2
      const x=j===5?.51:.228+.039*noise(98+j)
      const h=raised?.047:0
      const tilt=k%4===0?-.46:k%4===2?.46:0
      return {a:[x,canopy(x)+h,v] as V,b:[2.693,canopy(2.693)+h,v] as V,n:unit([.092,1,tilt])}
    })
    fold(g,tint(j===3?kiln:j===5?cast:iron,.838+.29*noise(j*.734)),gun,rows,.029)
  }
  for(const d of signs) {
    const z=-.19+1.496*d
    g.beam(iron,[2.564,3.114,z],[2.361,5.441,z],.173,.204,.019)
    g.beam(kiln,[2.694,3.166,z],[2.517,5.401,z],.233,.089,.012)
    g.beam(gun,[2.452,4.538,z],[1.283,5.486,z],.112,.152,.021)
    g.beam(cast,[2.565,4.518,z],[2.34,5.418,z+.057*d],.061,.081,.007)
    g.beam(steel,[.269,canopy(.269)-.074,z],[2.699,canopy(2.699)-.074,z],.169,.13,.017)
    const p:V=[2.669,4.479,z]
    die(job,kiln,p,side(1),rect(.419,.386),.291,.074,2)
    pin(job,p,side(1),.131)
    g.box(gun,[2.569,3.337,z],[.423,.516,.416],.039)
    if(fine)for(const t of signs)screw(job,[2.569+t*.137,3.595,z+.135],top,.042)
  }
  for(const x of [.363,1.443,2.556]){
    const y=canopy(x)
    g.box(gun,[x,y-.061,-.198],[.117,.123,3.473],.021)
    g.box(x<.5?caution:cast,[x,y+.061,-.189],[.144,.058,3.43],.012)
    if(fine)for(let j=0;j<8;j++)rivet(job,[x,y+.09,-1.776+.42*j],top,.024,nickel)
  }
  g.box(iron,[1.521,5.473,1.468],[2.533,.114,.161],.018)
  g.box(gun,[1.867,5.347,1.564],[.893,.247,.112],.034)
  legend(job,[1.867,5.351,1.632],'C21',.677,.202,forward,iron)
  stripLight(job,[1.117,5.426,-1.688],sole,1.043)
  stripLight(job,[1.228,5.411,1.468],sole,.676)
  if(fine)chip(a,[2.556,canopy(2.556)+.09,.694],top,.071,.138,228)
}

function beacon(job:Job) {
  const {g,fine}=job,x=-2.591,z=.312,b=side(-1)
  g.box(gun,[x,3.56,z],[.346,.826,.646],.049)
  for(const s of signs){
    const v=z+.196*s
    g.pipe(iron,[x,3.386,v],[x-.123,5.481,z+.288*s],.073,10)
    g.pipe(cast,[x,4.272,v],[x-.131,5.464,z-.291*s],.039,9)
    g.beam(iron,[x,3.683,z+.984*s],[x-.067,4.734,v],.103,.097,.017)
  }
  const q:V=[-2.861,3.953,z]
  die(job,kiln,q,b,rect(.771,.657),.184,.078,2)
  for(let j=-2;j<=2;j++)
    g.box(j===1?caution:cast,at(q,b,0,.1*j,.018),[.066,.603,.048],.011,b)
  const m:V=[-2.63,5.377,z]
  g.box(iron,m,[.414,.432,1.068],.051)
  for(const s of signs)stripLight(job,[-2.416,5.377+.107*s,z],side(1),.956)
  g.box(steel,[-2.553,5.622,z],[.732,.058,1.128],.024)
  g.box(gun,[-2.846,5.377,z],[.109,.303,.784],.023)
  legend(job,[-2.912,5.387,z],'21',.512,.226,b,iron)
  cord(g,wire,[-2.727,4.145,z],[-2.881,4.547,z-.481],
    [-2.694,4.944,z-.476],[-2.637,5.304,z-.28],.018)
  if(fine)for(const d of signs)for(const s of signs)rivet(job,at(q,b,.317*d,.269*s),b,.023)
}

export function rig(job:Job) {
  const {g}=job
  floor(job,5.761,13,x=>[-2.358+.71*Math.max(0,x-2.492),2.331-.487*Math.max(0,x-1.616)])
  rail(job,[[1.061,2.29],[1.622,2.204],[2.706,1.631],[2.741,.716],[2.747,-.208],[2.743,-1.144],
    [2.688,-2.054],[1.671,-2.217],[.541,-2.214],[-.541,-2.214],[-1.671,-2.217],[-2.688,-2.054],
    [-2.743,-1.144],[-2.747,-.208],[-2.741,.716],[-2.706,1.631],[-1.622,2.204],[-1.061,2.29]])
  shade(job)
  beacon(job)
  for(const s of signs){
    trestle(job,s)
    g.box(gun,[0,2.876,1.53*s],[5.064,.29,.346],.023)
    g.box(kiln,[0,2.763,1.53*s],[5.126,.101,.418],.014)
    g.pipe(iron,[-2.161,2.697,1.704*s],[2.162,2.697,1.704*s],.089,11)
    for(let j=-2;j<=2;j++)g.box(steel,[j*.789,2.81,1.668*s],[.074,.452,.332],.031)
    formedTube(g,steel,[[s*1.74,2.968,-1.822],[s*1.74,2.647,-1.822],
      [s*1.74,2.647,1.819],[s*1.74,2.964,1.819]],.056,.118,9)
  }
}
