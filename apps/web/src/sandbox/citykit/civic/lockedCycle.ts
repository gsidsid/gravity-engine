import { formedTube, metal } from '../../port/metalwork'
import { type V, add, tau, X, Y, Z } from '../../vessel/geometry'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import { blackened, cable, chalk, cord, fastener, oxide, rubber, stamp, zinc } from './joinery.ts'
import { strike } from './wear.ts'

const slate=metal.satin(0x515c5c)
const iron=metal.satin(0x383d3a)
const brass=metal.satin(0x806243)
const red=metal.enamel(0x893e29)
const pack=metal.grit(0x544e3a)
const leather=metal.grit(0x5c4736)
const tread=metal.elastic(0x242221)
const steel=metal.satin(0x797d77)
const iceguard=metal.enamel(0x617278)

function wheel({g,ice,dry,fine}:Job,o:V,r:number,front:boolean) {
  const n=fine?36:16
  const hub=dry&&!front?.086:.043
  const w=ice?.042:dry?.034:.028
  g.turn(rubber,o,[[-w*.767,r-.049],[-w,r-.029],[-w*.83,r-.011],[-w*.431,r],
    [w*.434,r],[w*.83,r-.011],[w,r-.029],[w*.767,r-.049],[w*.431,r-.057],[-w*.431,r-.057],[-w*.767,r-.049]],n)
  g.band(slate,o,-.023,.023,r-.041,r-.073,.004,n)
  g.band(steel,o,-.051,.051,hub,0,.009,fine?16:9)
  g.pipe(slate,add(o,[-.091,0,0]),add(o,[.092,0,0]),.016,8)
  const num=fine?28:12
  const at=(a:number,k:number,x:number):V=>add(o,[x,Math.cos(a)*k,Math.sin(a)*k])
  for(let j=0;j<num;j++) {
    const a=tau*j/num
    const d=j%2?-1:1
    const p=at(a+.383*d,hub*.843,.033*d)
    const q=at(a,r-.067,.008*d)
    g.pipe(j%3===2?steel:slate,p,q,fine?.0027:.005,5)
    if(fine)g.pipe(oxide,at(a,r-.086,.007*d),q,.005,5)
  }
  // Both discs are on the left hub. The chain clears their full run.
  g.band(zinc,o,-.045,-.04,.103,hub*.842,0,n)
  if(fine) {
    for(let i=0;i<9;i++) {
      const a=tau*(i+.111)/9
      g.pipe(iron,at(a,.091,-.044),at(a,.091,-.046),.006,6)
    }
    for(let j=0;j<(ice?36:18);j++) {
      const a=tau*j/(ice?36:18)+.033
      const p:V=[0,Math.cos(a),Math.sin(a)],q:V=[0,-p[2],p[1]]
      g.box(tread,at(a,r-.0007,(j%2?.299:-.297)*w),[1.097*w,.009,.021],0,[X,p,q])
    }
    g.pipe(steel,at(1.066,r-.064,.011),at(1.066,r-.097,.015),.007,6)
    for(const d of signs)g.pipe(oxide,at(0,0,.081*d),at(0,0,.101*d),.027,6)
  }
  // Fenders have a real shallow U section, including both rolled edges.
  const profile:[number,number][]=[[-w*1.143,r+.014],[-w*.91,r+.027],[-w*.433,r+.032],
    [w*.466,r+.032],[w*.941,r+.027],[w*1.141,r+.014]]
  const paint=ice?iceguard:dry?brass:iron
  const start=front?-.914:-.776,end=front?1.117:1.739
  g.turn(paint,o,profile,fine?21:8,[X,Y,Z],start,end)
  for(const d of signs)g.pipe(slate,at(0,0,d*.059),at(end-.073,r+.024,.807*w*d),.007,6)
}

// This bike stays attached to the first hoop, using the actual station
// channels. Its front wheel sits higher on the raised curb, or on the
// heated lip when ice would otherwise collect beneath the tyre.
export function parked(job:Job) {
  const {g,m,ice,dry,fine}=job
  const r=ice?.346:dry?.318:.332
  const front:V=[0,r+(ice?.235:.106),-.629]
  const back:V=[0,r+.036,dry?.637:.518]
  const crank:V=[0,.374,.069]
  const neck:V=[0,.874,-.473]
  const seat:V=[0,.828,.227]
  const paint=ice?iceguard:dry?oxide:red
  wheel(job,front,r,true)
  wheel(job,back,r,false)
  for(const d of signs) {
    const axle=add(front,[.067*d,0,0])
    const fork=add(neck,[.057*d,-.066,0])
    g.pipe(paint,axle,fork,.021,9)
    g.pipe(steel,axle,add(fork,[0,-.117,-.031]),.026,9)
    g.pipe(iron,add(back,[.061*d,0,0]),add(crank,[.028*d,0,0]),.017,7)
    g.pipe(paint,add(back,[.071*d,0,0]),add(seat,[.032*d,0,0]),.014,8)
  }
  g.pipe(slate,add(neck,[-.079,-.074,0]),add(neck,[.079,-.074,0]),.036,8)
  g.pipe(paint,add(neck,[0,-.099,-.026]),add(neck,[0,.091,.013]),.048,10)
  g.pipe(paint,crank,add(neck,[0,-.031,0]),.054,11,.036)
  g.pipe(paint,crank,seat,.037,9)
  if(!dry)g.pipe(paint,seat,neck,.031,10)
  if(ice) {
    g.beam(iron,add(crank,[0,.047,-.104]),add(neck,[0,-.144,-.012]),.104,.149,.016)
    g.box(blackened,[0,.541,.071],[.113,.271,.132],.031)
    for(let i=0;i<4;i++)g.box(zinc,[0,.486+i*.037,.14],[.087,.013,.013])
  }
  g.pipe(steel,seat,add(seat,[0,.174,.061]),.024,9)
  g.loft(leather,[[.966,.071,.051,.027,-.004],[.994,.132,.089,.049],[1.029,.129,.084,.061,.014]],
    [0,0,.272],vertical)
  g.pipe(rubber,[0,.999,.171],[0,1.022,.099],.037,8)
  g.pipe(steel,[0,.917,-.474],[0,1.111,-.527],.029,8)
  const h=ice?1.239:1.198
  formedTube(g,slate,[[-.321,h,-.356],[-.163,h,-.467],[-.115,1.109,-.51],[.105,1.109,-.51],
    [.166,h,-.464],[.317,h,-.361]],.017,.059,9)
  for(const d of signs) {
    g.pipe(rubber,[.217*d,h,-.43],[.334*d,h,-.353],.023,8)
    g.pipe(zinc,[.198*d,h-.027,-.448],[.299*d,h-.019,-.417],.009,6)
    g.band(slate,[.186*d,h,-.449],-.019,.018,.029,0,.004,9)
    if(fine)cord(g,cable,[.182*d,h,-.458],[.11*d,.986,-.831],[.023*d,.969,-.613],[.057*d,.733,-.502],.005,15)
  }
  g.pipe(iron,[0,1.057,-.51],[0,1.059,-.599],.057,11)
  g.pipe(chalk,[0,1.057,-.591],[0,1.058,-.607],.048,12)
  // Drive, pedals, chain case and rear sprocket are all on the right.
  g.band(iron,crank,-.077,.081,.066,0,.009,11)
  g.band(zinc,back,.062,.076,.064,0,.003,11)
  g.band(steel,crank,.047,.068,.101,0,.009,15)
  for(const d of signs) {
    g.pipe(blackened,add(crank,[.057,.087*d,0]),add(back,[.066,.057*d,0]),.009,7)
    g.pipe(slate,add(crank,[.081*d,0,0]),add(crank,[.102*d,.147*d,.056*d]),.019,8)
    g.pipe(steel,add(crank,[.097*d,.147*d,.055*d]),add(crank,[.183*d,.147*d,.055*d]),.012,8)
    g.box(rubber,add(crank,[.143*d,.147*d,.056*d]),[.086,.031,.079],.009)
    if(fine)g.box(m.accent,add(crank,[.143*d,.147*d,.095*d]),[.067,.014,.011])
  }
  // Rear load rack and repair pouch. Badlands trades a full top tube
  // for a deeper carrier and a folding platform behind the saddle.
  const z=back[2]
  for(const s of signs) {
    g.pipe(steel,add(back,[s*.063,0,0]),[s*.112,.806,z+.146],.009,7)
    g.pipe(iron,[s*.112,.791,z+.146],[s*.044,.793,.207],.012,7)
  }
  slab(g,iron,[0,.797,z],.271,.032,dry?.552:.401,.026)
  if(dry) {
    slab(g,brass,[0,.886,z+.081],.433,.184,.443,.041)
    slab(g,iron,[0,.979,z+.081],.451,.027,.451,.021)
    for(let i=0;i<6;i++)g.box(slate,[0,.879+i*.016,z+.304],[.319,.009,.011])
  } else {
    const sign=ice?-1:1
    const p:V=[sign*.162,.677,z+.044]
    g.box(ice?slate:pack,p,[.181,.287,.314],.036)
    g.box(leather,add(p,[0,.118,.009]),[.193,.094,.321],.021)
    g.box(slate,add(p,[0,0,.161]),[.099,.076,.031],.009)
    if(fine) {
      fastener(g,add(p,[0,.006,.176]),.014)
      strike(job,add(p,[.033,-.024,.1765]),.045,.019,.729)
    }
  }
  g.box(red,[0,.771,z+(dry?.273:.198)],[.154,.067,.029],.009)
  if(fine)stamp(g,'1',[0,.771,z+(dry?.287:.212)],.041,chalk)
  cord(g,blackened,[0,.461,.081],[-.191,.613,.311],[.197,.852,-.147],[.159,.601,-.291],.013,13)
  g.box(slate,[.154,.639,-.282],[.064,.231,.121],.01)
  g.pipe(blackened,[.164,.516,-.312],[.156,.688,ice?-.404:dry?-.28:-.21],.017,9)
}

// The lift is still a working store. A carrier handles spares above the
// Alpine rack. Ice reuses the same rear line to feed a bent de-icing
// screen. Badlands instead strings a scavenged shade over the clamp.
export function overhead(job:Job) {
  const {g,fine,ice,dry,m}=job
  if(dry) {
    const a:V=[-.476,2.714,-1.171]
    const b:V=[3.179,2.79,-1.257]
    const c:V=[2.896,3.903,1.393]
    const mid:V=[1.958,2.777,.041]
    g.pipe(brass,[3.216,.11,-1.271],c,.071,10)
    g.pipe(slate,[3.183,1.55,-1.368],[2.931,3.173,.829],.047,9)
    g.pipe(zinc,[2.964,3.512,1.106],c,.094,9)
    g.pipe(iron,[2.851,3.907,1.446],[2.96,3.916,1.467],.039,8)
    const point=(p:V,q:V,t:number):V=>[p[0]*(1-t)+q[0]*t,p[1]*(1-t)+q[1]*t,p[2]*(1-t)+q[2]*t]
    // The three cut gores share a lower centre point to shed dust.
    for(const [k,[p,q]] of [[a,b],[b,c],[c,a]].entries()) {
      g.pipe(blackened,p,q,.021,8)
      const u:V=[0,1,0],v:V=[0,-1,0]
      const cut=k===1?pack:leather
      const back=add(mid,[0,-.021,0])
      const y=add(p,[0,-.021,0]),z=add(q,[0,-.021,0])
      g.face([p,q,mid],cut,u)
      g.face([y,z,back],pack,v)
      g.face([p,q,z,y],iron,[p[0]-mid[0],0,p[2]-mid[2]])
      g.pipe(iron,p,mid,.016,7)
      if(fine)for(let j=1;j<4;j++) {
        const r=point(p,q,j*.244)
        g.pipe(leather,r,mid,.008,6)
      }
    }
    g.pipe(iron,add(mid,[0,-.132,0]),add(mid,[0,.021,0]),.059,8)
    g.pipe(m.glow,add(mid,[0,-.146,0]),add(mid,[0,-.113,0]),.044,8)
  } else if(ice) {
    for(let k=0;k<7;k++) {
      const x=(k-3)*1.031
      const rib=(j:number):V=>[x,2.091+1.19*Math.sin(.156+.223*j),-.517-.904*Math.cos(.156+.223*j)]
      for(let j=0;j<7;j++) {
        const p=rib(j),q=rib(j+1)
        g.pipe(slate,p,q,.066,9)
        if(k===6)continue
        const c=(a:V,b:V):V=>[a[0]+.515,a[1]+.047*(b[1]-a[1]),a[2]+.047*(b[2]-a[2])]
        g.beam(j===5?m.glass:k===2?slate:iceguard,c(p,q),c(q,p),.059,1.009-.002*(j%2))
      }
      g.box(slate,[x,2.3,-1.405],[.147,.246,.153],.017)
      if(fine)for(const h of [2.286,2.371])fastener(g,[x,h,-1.329],.021)
    }
    g.pipe(iron,[-3.233,3.274,-.374],[3.216,3.274,-.374],.083,11)
    for(let j=0;j<6;j++) {
      const x=(j-2.5)*1.031
      g.box(slate,[x,3.235,-.306],[.614,.081,.113],.017)
      g.box(m.glow,[x,3.207,-.271],[.538,.026,.068])
    }
  } else {
    for(let i=0;i<3;i++) {
      const x=-3.069+i*1.694
      g.beam(iron,[x,2.599,-1.243],[x,3.526,-1.172],.139,.126,.017)
      g.beam(steel,[x,2.838,-1.257],[x,3.474,-.646],.079,.083)
      g.box(iron,[x,3.514,-1.016],[.163,.136,1.106],.031)
    }
    g.box(brass,[-1.376,3.537,-1.228],[3.777,.103,.41],.017)
    g.pipe(slate,[-3.296,3.468,-.554],[.581,3.468,-.554],.036,9)
    for(let i=0;i<4;i++) {
      const x=-2.81+i*.728
      const p:V=[x,3.173,-.576]
      const n=fine?26:14
      const ring=i===2?steel:rubber
      g.band(ring,p,-.049,.047,.283,.232,.013,n,[Z,X,Y])
      g.band(iron,p,-.033,.037,.238,.218,.007,n,[Z,X,Y])
      formedTube(g,oxide,[[x,3.509,-.555],[x-.014,3.375,-.461],
        [x+.074,3.347,-.681],[x+.114,3.39,-.663]],.016,.047,7)
      if(i===2) {
        g.pipe(brass,add(p,[0,0,-.097]),add(p,[0,0,.093]),.043,8)
        for(let k=0;k<(fine?20:8);k++) {
          const a=tau*k/(fine?20:8)
          g.pipe(zinc,add(p,[.028*Math.sin(a),.028*Math.cos(a),-.009]),add(p,[.227*Math.sin(a),.227*Math.cos(a),.008]),.005,5)
        }
      }
      if(fine) {
        g.box(leather,[x,2.91,-.532],[.04,.093,.059],.013)
        fastener(g,[x,2.919,-.502],.012)
      }
    }
  }
}
