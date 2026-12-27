import { formedTube, metal } from '../../port/metalwork'
import { type Coating, type V, add, tau, Y } from '../../vessel/geometry'
import { type Job, arc, place, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, cord, fastener, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, shard, soil, spiral, stalk, wetStone } from './botany.ts'
import { noise } from './wear.ts'
import { outcrop } from './decay.ts'
import { strainer } from './watershed.ts'
import { handwheel, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'

const shale=metal.grit(0x61574a)
const moss=metal.grit(0x4d5739)
const bedrock=metal.grit(0x383b39)
const salt=metal.grit(0x999891)
const laterite=metal.grit(0x89573e)
const sandstone=metal.grit(0xa87951)
const cast=metal.satin(0x535553)
const blue=metal.enamel(0x3e6071)
const ceramic=metal.ceramic(0x839497)
const brass=metal.satin(0x8d7355)
const wet=metal.glass(0x354d46)
const skarn=metal.grit(0x5a4b41)
const stain=metal.grit(0x6a4631)
const zero:V=[0,0,0]

// The stepped edge follows a surveyed fracture. The top and bottom are
// fans about the drain centre so inward corners can break the silhouette.
function bank(job:Job,at:V,rx:number,rz:number,h:number,seed:number,rock:Coating,fill:Coating) {
  const {g,fine}=job
  const n=fine?32:16
  const rim=(i:number,r:number,y:number):V=>{
    const a=tau*(i%n)/n
    const k=.837+.112*Math.cos(3*a+seed)+.087*Math.sin(6*a-seed)+.034*noise(a+seed)
    return add(at,[rx*r*k*Math.sin(a),y,rz*r*k*Math.cos(a)])
  }
  for(let i=0;i<n;i++) {
    const p=(j:number,r:number,y:number)=>rim(i+j,r,y)
    const normal=radial(tau*(i+.5)/n)
    const color=tint(rock,.778+.317*noise(i+seed))
    g.face([at,p(0,.87,0),p(1,.87,0)],bedrock,[0,-1,0])
    g.face([p(0,.87,0),p(0,1,h*.626),p(1,1,h*.626),p(1,.87,0)],color,normal)
    g.face([p(0,1,h*.626),p(1,1,h*.626),p(1,.904,h),p(0,.904,h)],tint(color,1.151),normal)
    g.face([add(at,[0,h,0]),p(0,.904,h),p(1,.904,h)],tint(fill,.853+.19*noise(i*1.329)),Y)
  }
}

// An overgrown spring mouth beneath a split slab of mica schist.
// Runoff follows the notch to the crescent of polished boulders.
function spring(job:Job) {
  const {g,m,fine}=job
  // The tall schist spines and the slumped rocks form the outside of
  // this bed. Keep their fracture planes aligned through a detail change.
  const crag={...job,fine:true}
  bank(job,zero,1.069,.948,.159,.478,bedrock,soil)
  const c:V=[.147,0,.16]
  g.band(wet,c,.143,.186,.472,0,.011,fine?28:14,vertical)
  // Choose the strike of each crag so the thin overhanging strata still
  // present outward faces across the change of detail.
  for(const [j,[x,z,r,h,phase]] of [[-.576,-.281,.36,2.126,4.595],[-.182,-.513,.391,2.174,8.325],
    [.241,-.521,.318,1.472,17.301],[.499,-.339,.272,1.431,4.44],[-.487,.213,.301,1.441,20.949],
    [-.631,.486,.166,.938,8.46],[.637,.047,.238,1.212,20.699]].entries()) {
    outcrop(crag,[x,.091,z],r,h,phase,tint(j%2?shale:wetStone,.714+.271*noise(phase)))
    fern(job,[x-.021,.154,z+(j===1?.669*r:.063)],r*.784,r*1.173,phase)
    for(let i=0;i<9;i++) {
      const a=i*spiral+phase
      const p=add([x,.134,z],radial(a,r*.768,.067*Math.sin(a)))
      shard(job,p,r*.403,a,tint(moss,.799+.3*noise(a)),1.193)
    }
  }
  for(let j=0;j<13;j++) {
    const a=(j-6)*.237
    const p=add(c,radial(a,.492,.137))
    shard(job,p,.141+.064*noise(a),a+.331,tint(shale,.743+.361*noise(j)),.827)
    if(j%2===0)reed(job,p,.317+.183*noise(a+.211),a,14,.441)
    if(j%2===1)herb(job,p,.119,j*spiral,13)
  }
  // Split rocks are pinned on both sides of the exposed bypass.
  for(const s of signs) {
    const p:V=[s*.681,.103,-.156]
    const q:V=[s*.533,.387,-.223]
    g.pipe(cast,p,q,.047,8)
    g.band(oxide,q,-.04,.062,.073,0,.008,8,vertical)
    cord(g,cable,q,[s*.336,.217,-.022],[s*.163,.36,-.06],[.024,.261,-.147],.013,9)
  }
  g.box(cast,[.017,.233,-.166],[.319,.213,.246],.021)
  spigot(job,[.024,.26,-.043],.084,false)
  strainer(job,[.066,.179,.267],.183,true)
  // A low stilling well shields the float from the inlet jet. The gauge
  // faces the outlet side and leaves the drain cover free to lift.
  const gauge:V=[.458,0,.229]
  g.band(cast,gauge,.149,.27,.084,.041,.008,fine?13:8,vertical)
  g.box(m.panel,add(gauge,[0,.363,0]),[.097,.391,.061],.008)
  g.box(blackened,add(gauge,[0,.389,.03]),[.062,.294,.013])
  g.box(m.accent,add(gauge,[0,.327,.043]),[.109,.028,.033],.005)
  cord(g,cable,add(gauge,[0,.496,-.022]),[.361,.568,.063],[.213,.344,-.097],[.128,.299,-.118],.014,fine?10:5)
  if(fine) {
    for(let j=0;j<12;j++) {
      g.box(j===10?m.glow:ceramic,add(gauge,[-.009,.261+j*.023,.038]),[j%3?.023:.043,.007,.007])
    }
    for(const s of signs) {
      g.pipe(brass,add(gauge,[s*.053,.215,.016]),add(gauge,[s*.053,.527,.016]),.009,6)
      fastener(g,add(gauge,[s*.031,.321,.0595]),.009)
    }
    g.box(oxide,add(gauge,[0,.556,.008]),[.127,.027,.094],.005)
    stains(job,[.106,.31,-.043],.117,.091,.817)
  }
  for(let j=0;j<6;j++) {
    const p:V=[-.477+.176*j,.142,-.207]
    if(fine||j===2||j===3)fern(job,p,.279,.437+.151*noise(j),1.319*j)
    stalk(job,p,.433+.226*noise(j),j+.713,.054,false)
  }
  if(fine)scatter(job,[.131,.186,.166],.407,1.223,49)
}

// Exposed return collars warm a broken crown of saline stone.
// The central flange remains accessible via a short inspection bridge.
function blowdown(job:Job) {
  const {g,m,fine}=job
  const n=fine?30:15
  g.band(blackened,zero,0,.109,.821,0,.027,n,vertical)
  g.band(blue,zero,.089,.196,.788,.344,.016,n,vertical)
  g.band(loam,zero,.163,.209,.72,.318,0,n,vertical)
  g.turn(cast,zero,[[.084,0],[.084,.383],[.226,.339],[.289,.231],[.773,.19],[.845,.174],[.869,0]],n,vertical)
  g.band(m.panel,zero,.677,.803,.237,.153,.016,n,vertical)
  g.band(m.frame,zero,.821,.913,.192,0,.019,n,vertical)
  strainer(job,[0,.909,0],.161)
  const strikes=[1.197,1.686,4.758,8.334,11.154,14.1,14.526]
  for(let j=0;j<strikes.length;j++) {
    const a=tau*(j+1)/8
    const h=.317+.237*noise(j+.321)
    const p=radial(a,.669,.197)
    const q=place(job,radial(a,.889),a)
    q.g.loft(blue,[[.029,.124,.19,.039],[.141,.164,.197,.036],[h,.139,.146,.039,-.051]],[0,0,0],vertical)
    q.g.box(ceramic,[0,h-.019,-.063],[.364,.094,.316],.024)
    q.g.pipe(steel,[0,.193,.091],[0,.261,.151],.071,9)
    q.g.box(iron,[0,.21,.139],[.204,.109,.079],.015)
    for(let k=-1;k<=1;k++)q.g.box(ceramic,[k*.053,.207,.181],[.033,.061,.023])
    if(fine) {
      for(const s of signs)fastener(q.g,[s*.109,h+.028,.029],.018,true)
      stains(q,[.006,.144,.164],.221,.084,a,saltRime)
    }
    arc(g,steel,[0,.197,0],.814,.271,.116,a-.312,a+.293,5)
    outcrop(job,p,.212+.063*noise(a),1.521+.984*noise(a+1.413),strikes[j],salt)
    reed(job,radial(a+.351,.624,.192),.273+.327*noise(.441+j),a,17,.31)
    if(fine) {
      const v=radial(a,.356,.321)
      g.beam(cold,v,radial(a,.812,h-.079),.091,.066)
      g.pipe(brass,radial(a,.172,.503),v,.021,7)
      scatter(job,radial(a,.563,.209),.104,a,14)
      herb(job,radial(a+.203,.591,.193),.141,a,12,1.32)
      q.g.box(blackened,[0,.119,.129],[.213,.052,.047])
    }
    // A thermocouple lead runs from each outlying cap to the warm core.
    // Offset the strain relief from the two hold-downs on the windward lip.
    const pin:V=[.064,h+.029,-.062]
    const inlet:V=[.064,.548,-.708]
    q.g.pipe(iron,add(pin,[0,-.019,0]),add(pin,[0,.039,0]),.031,7)
    cord(q.g,cable,add(pin,[0,.021,0]),[.092,h+.159,-.182],
      [.124,.667,-.49],inlet,.017,fine?10:5,fine?6:4)
    if(fine) {
      q.g.pipe(brass,add(inlet,[0,0,.041]),add(inlet,[0,0,-.036]),.034,7)
      q.g.box(blue,[-.036,h+.031,-.059],[.082,.019,.159],.004)
      for(let k=0;k<4;k++)q.g.box(k===j%4?m.signal:steel,
        [-.036,h+.041,-.111+.034*k],[.043,.011,.016])
    }
  }
  for(const s of signs) {
    const x=s*.193
    g.beam(m.frame,[x,.137,.409],[x,.219,1.021],.083,.079)
    formedTube(g,iron,[[x,.139,.487],[x,.427,.614],[x,.457,.962],[x,.217,1.004]],.021,.068,7)
  }
  for(let j=0;j<9;j++)g.box(steel,[0,.188+.009*j,.447+.069*j],[.41,.053,.049],.009)
  for(const s of signs) {
    const x=.162*s
    g.pipe(steel,[x,.319,.013],[x,.701,.036],.041,8)
    g.band(brass,[x,.477,.021],-.046,.047,.052,.027,.004,8,vertical)
    g.band(blackened,[x,.213,.932],-.043,.047,.079,0,.011,8,vertical)
  }
  g.band(iron,zero,.582,.673,.224,.169,.011,n,vertical)
  for(let j=0;j<12;j++) {
    const a=tau*j/12
    g.pipe(brass,radial(a,.206,.606),radial(a,.232,.613),.021,7)
  }
  handwheel(job,[0,.493,.311],.108)
  if(fine)patina(job,zero,.662,.201,.396,.223,n,.045,3.141,.776,saltRime)
}
const cold=metal.enamel(0x426777)
const iron=metal.satin(0x656b6b)
const steel=metal.satin(0x767e7f)


// A desert fault is held open by three removable cross ties. A porous
// return line sits in the shade of the taller west lip. The lower east
// ledge breaks up into salt pans and a dry bed of angular fragments.
function rift(job:Job) {
  const {g,m,fine}=job
  slab(g,skarn,[0,.052,-.024],.581,.104,1.898,.117)
  for(const s of signs) {
    const c:V=[.486*s,.008+.004*s,-.08*s]
    const ledge=s<0?{...job,fine:true}:job
    bank(job,c,.523,.973,.168+.023*s,.927+s,laterite,skarn)
    const strikes=s<0?[-1.749,-.336,.636,1.545,2.517]:[1.371,2.343,3.315,3.972,6.015]
    for(let j=0;j<strikes.length;j++) {
      const u=.533*s+.071*Math.sin(1.771*j)
      const z=.322*(j-2)
      const r=.237+.084*noise(s+.317*j)
      const h=s===-1?1.875+.876*noise(.073+j):.714+.737*noise(.318+j)
      const p:V=[u,.112,z]
      outcrop(ledge,p,r,h,strikes[j],tint(s<0?laterite:sandstone,.744+.349*noise(z)))
      herb(job,[u+.136*s,.152,z+.107],.161+.069*noise(z),1.911*j+s,14,1.331)
      if(j===1||j===3)stalk(job,[u,.142,z-.159],.531,j+s,.061,false)
      if(fine&&j>0&&j<4) {
        const base:V=[u,c[1]+.151+.023*s,z]
        for(let k=0;k<6;k++) {
          const t=k*spiral+j
          shard(job,add(base,radial(t,r*.783,.017)),r*(.176+.291*noise(t)),t,k%2===0?skarn:stain,.72)
        }
      }
    }
  }
  g.pipe(m.inlay,[-.132,.123,-.933],[-.141,.136,.896],.057,9)
  g.pipe(brass,[.139,.114,-.905],[.137,.12,.837],.033,8)
  for(const z of [-.626,-.236,.214]) {
    g.beam(iron,[-.499,.289,z-.059],[.386,.22,z+.041],.069,.119,.009)
    for(const s of signs) {
      const x=.282*s
      g.beam(oxide,[x,.139,z-.029],[x,.326,z-.011],.087,.067)
      g.band(bronze,[x,.321,z],-.019,.044,.066,0,.006,8,vertical)
      g.band(zinc,[x,.35,z],-.016,.033,.032,0,.006,6,vertical)
    }
    // A stack of disc springs spans the two moving sides of the fracture.
    // The sleeve turns with each inclined cross tie.
    const axis=(u:number):V=>[-.499+.885*u,.289-.069*u,z-.059+.1*u]
    g.pipe(blackened,axis(.394),axis(.742),.071,fine?12:7)
    if(fine) {
      for(let i=0;i<7;i++) {
        const t=.413+.043*i
        g.pipe(i===2?m.accent:brass,axis(t),axis(t+.024),i%2?.079:.073,9,i%2?.073:.079)
      }
      for(const t of [.383,.738])g.pipe(iron,axis(t),axis(t+.031),.087,8)
    }
  }
  for(const s of signs) {
    g.beam(oxide,[s*.203,.177,.711],[s*.479,.351,.417],.063,.051)
    const x=.274*s
    g.pipe(iron,[x,.146,-.874],[x,.437,-.499],.031,8)
    g.pipe(brass,[x,.434,-.491],[x,.219,.421],.021,7)
  }
  slab(g,m.frame,[.021,.127,.693],.569,.14,.57,.083)
  slab(g,oxide,[.019,.216,.713],.511,.087,.471,.044)
  strainer(job,[.024,.247,.651],.167)
  tag(job,[.012,.152,.977],'C02',.196)
  if(fine) {
    for(let j=0;j<5;j++)scatter(job,[0,.104,-.747+.211*j],.103,1.714*j,19)
    for(const s of signs)fastener(g,[.188*s,.2595,.867],.023,true)
    stains(job,[.146,.187,.978],.121,.086,.73)
  }
}
const bronze=metal.satin(0x956747)

export function quarry(job:Job) {
  if(job.ice)blowdown(job)
  else if(job.dry)rift(job)
  else spring(job)
}
