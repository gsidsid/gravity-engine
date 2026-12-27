/** Perpendicular feeders. Fixed termination planes allow adjacent conduits
 * to register even where the five conductors rise over a deflection rack. */
import { type V, type Coating, add, Y } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, line, gasket } from '../stock.ts'
import { bolt, braid, bronzePatina, clip, iron, pinhead, scuff, side, spot, stamp, table, underside, zinc } from '../precision.ts'
import { bitumen, patch, rust, salt } from '../aging.ts'
import { tendon } from './pressure.ts'
import { plate } from './build.ts'

const first:V=[-.515,4.6,-.045],last:V=[.047,4.6,.496]
const elbow:V=[-.702,3.802,.693]
const at=(r:number,t:number,h:number):V=>add(elbow,[r*Math.cos(t),h,-r*Math.sin(t)])
const quarter=Math.PI/2

/** Shell.turn leaves the last section edge open. On a bent tray this edge
 * is the entire inward return, visible from beneath the slab. */
function sector(a:Stock,coat:Coating,profile:[number,number][],n:number,start:number,end:number) {
  a.g.turn(coat,elbow,profile,n,table,start,end)
  const [y,r]=profile[0],[h,R]=profile[profile.length-1]
  const dt=(end-start)/n
  for(let i=0;i<n;i++) {
    const t=start+i*dt,k=t+dt,u=t+.5*dt
    a.g.face([at(r,t,y),at(R,t,h),at(R,k,h),at(r,k,y)],coat,[-Math.cos(u),0,Math.sin(u)])
  }
}

/** Wet valley. Perforated ladder tray with drain gaps, cross straps and
 * suspended end clamps held by threaded couplings. */
function ladder(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:10
  for(const p of [first,last]){
    const [x,,z]=p,axis=x>0?across:front
    plate(a,x,z,.452,.369)
    const q:V=[x,3.759,z]
    g.band(iron,q,-.453,.448,.046,0,.006,n,axis)
    for(const s of signs){
      const anchor=add(p,[.137*s,-.096,.086*s])
      const foot=spot(q,axis,0,0,s*.356)
      tendon(a,foot,anchor,.018,iron)
      g.band(m.inlay,foot,-.046,.042,.056,0,.007,n,axis)
      g.band(zinc,anchor,-.107,.011,.049,0,.004,n,upright)
      if(fine)pinhead(a,add(foot,[0,.055,0]),table,.022)
    }
  }
  for(const s of signs){
    const r=.766+s*.306
    sector(a,m.frame,[[-.062,r-.031],[-.063,r+.028],[.128,r+.033],[.127,r-.028]],n,0,quarter)
    if(fine)sector(a,m.trim,[[.077,r-.034],[.082,r+.038],[.117,r+.038],[.123,r-.034]],n,.014,quarter-.018)
  }
  for(let i=0;i<8;i++){
    const t=.034+i*.215
    g.beam(iron,at(.431,t,-.009),at(1.11,t,-.009),.047,.068,cut*.43)
    if(i%3===1) {
      const q=at(1.054,t,.269)
      g.pipe(m.trim,q,at(1.05,t,.047),.033,n)
      g.pipe(iron,q,at(.467,t,.167),.018,n)
    }
    if(fine) {
      const outer=at(1.039,t,.081)
      g.pipe(m.trim,outer,at(1.113,t,.081),.034,8)
      g.beam(zinc,at(.476,t,.114),at(1.04,t,.114),.026,.024,.004)
      for(const r of [.468,1.072])bolt(a,at(r,t,.128),table,.019)
    }
  }
}

/** Glacial switchhouse. A gasketed weather hood covers a heated sump.
 * High backs on the segment returns carry the slab loads off the lid. */
function boot(a:Stock){
  const {g,m,fine,cut}=a,n=fine?24:10
  for(const p of [first,last]){
    const [x,,z]=p,horizontal=x>0
    plate(a,x,z,horizontal?.628:.331,horizontal?.314:.629)
    const q=add(p,[0,-.288,0])
    g.box(m.frame,q,horizontal?[.518,.318,.201]:[.197,.318,.521],cut)
    for(const s of signs){
      const u=add(q,horizontal?[s*.202,.027,0]:[0,.027,s*.2])
      g.box(zinc,u,[.098,.201,.098],cut*.47)
      if(fine)pinhead(a,add(u,[0,-.099,0]),underside,.018)
    }
  }
  const shell=(y:number,h:number,r:number,R:number)=>[
    [y,r+.047],[y,R-.041],[y+.092,R],[y+h-.074,R-.027],[y+h,R-.171],[y+h,r+.087],[y+h-.102,r],
  ] as [number,number][]
  sector(a,m.inlay,shell(-.068,.517,.391,1.231),n,-.014,quarter+.017)
  sector(a,m.panel,shell(.138,.267,.366,1.309),n,.019,quarter-.018)
  for(const t of [.058,.436,.861,1.264,1.513]) {
    g.beam(iron,at(.414,t,.417),at(1.187,t,.416),.111,.069,cut*.42)
    const q=at(1.298,t,.273),b:[V,V,V]=[[Math.cos(t),0,-Math.sin(t)],[-Math.sin(t),0,-Math.cos(t)],Y]
    g.box(m.inlay,q,[.082,.133,.252],cut*.53,b)
    if(fine)for(const j of signs)bolt(a,spot(q,b,0,.077*j,.041),b,.018)
  }
  if(fine){
    for(const i of [0,1]){
      const b=i===1?front:side(-1),q:V=i===1?[.052,4.064,.723]:[-.732,4.061,-.061]
      stamp(a,iron,q,b,clip(.637,.196,.027),.058,.007)
      stamp(a,m.panel,spot(q,b,0,.014,.011),b,clip(.463,.131,.027),.021,.004)
      for(const j of signs)bolt(a,spot(q,b,.269*j,.011),b,.016)
      g.box(zinc,spot(q,b,0,.011,.014),[.009,.301,.037],.002,b)
    }
    const q:V=[-.052,3.742,-.027]
    stamp(a,iron,q,underside,clip(.471,.281,.051),.034,.007)
    patch(a,add(q,[.063,0,0]),underside,.239,.142,salt)
    line(a,gasket,[[-.316,4.262,-.153],[-.111,4.374,-.237],[.229,4.363,.159],[.147,4.276,.479]],.023,.079)
  }
}

/** Salvage yard. No tray. The armoured cores climb separately from the
 * two restraints and bear on a staggered row of ceramic turning saddles. */
function saddles(a:Stock){
  const {g,m,cut,fine}=a,n=fine?16:8
  for(const p of [first,last]){
    const b=p[0]>0?across:front
    g.band(m.tread,p,-.087,0,.159,0,.009,n,upright)
    g.band(iron,p,-.272,-.073,.073,0,.012,n,upright)
    const end=add(p,[0,-.709,0])
    g.band(iron,end,-.314,.316,.091,0,.013,n,b)
    for(const s of signs){
      const q=spot(end,b,0,0,s*.288)
      g.beam(iron,q,add(spot(p,b,0,0,.041*s),[0,-.189,0]),.064,.053,cut*.45)
      g.band(m.trim,end,s*.271-.037,s*.271+.028,.119,.063,.011,n,b)
    }
    if(fine) {
      g.band(m.trim,p,-.186,-.133,.082,0,.011,n,upright)
      g.box(iron,add(p,[0,-.268,0]),[.143,.116,.141],.009)
      bolt(a,add(p,[0,-.269,.0705]),front,.032)
    }
  }
  const beam:V=[-.167,4.028,.158]
  g.beam(m.inlay,at(.36,.785,.147),at(1.181,.785,.298),.087,.127,cut)
  for(const p of [first,last])g.beam(iron,add(p,[0,-.226,0]),beam,.093,.072,cut*.59)
  for(let j=-2;j<=2;j++){
    const p=at(.756+.101*j,.785,.301+.017*j)
    g.band(j===1?rust:m.trim,p,-.124,.059,.066,0,.006,n,upright)
    g.band(iron,p,-.009,.044,.081,.056,.008,n,upright)
    if(fine)pinhead(a,add(p,[0,.059,0]),table,.023)
  }
}

export function tray(a:Stock){
  const {g,fine,frost,dust}=a,n=fine?26:10
  if(frost)boot(a)
  else if(dust)saddles(a)
  else ladder(a)
  for(let i=-2;i<=2;i++){
    const r=.756+i*.101
    const cable=Array.from({length:n+1},(_,k)=>{
      const t=quarter*k/n
      return at(r,t,.041+(dust?.303+.017*i:0)*Math.sin(2*t)**2)
    })
    braid(a,cable,i===0?.049:.041,i===-1?bronzePatina:bitumen,fine?8:5)
    for(const k of [0,1]) {
      const q=cable[n*k],b=k===0?front:side(-1)
      g.band(iron,q,-.048,.049,.048,0,.006,10,b)
      if(fine)g.band(scuff,q,-.041,.012,.05,.037,.004,10,b)
    }
  }
}
