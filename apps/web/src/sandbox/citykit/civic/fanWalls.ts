import { formedTube, metal } from '../../port/metalwork'
import { type V, add, mul, sub, tau } from '../../vessel/geometry'
import { type Job, forward, radial, signs, slab, vertical } from './fabrication.ts'
import { cable, cord, fastener, oxide, tint, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, soil, spiral, stem } from './botany.ts'
import { noise } from './wear.ts'
import { handwheel, spigot, tag } from './millwork.ts'
import { patina, saltRime, stains } from './mineral.ts'
import { vine } from './training.ts'

const timber=metal.grit(0x74513c)
const bark=metal.grit(0x4b3e2e)
const bronze=metal.satin(0x8e6d4c)
const iron=metal.satin(0x525857)
const dark=metal.carbon(0x2c3233)
const sash=metal.enamel(0x485f56)
const cold=metal.enamel(0x386279)
const porcelain=metal.ceramic(0x90a09f)
const clay=metal.grit(0x89543c)
const marl=metal.grit(0x946745)
const basalt=metal.grit(0x52514b)
const rust=metal.enamel(0x814530)
const fibre=metal.cord(0x8c7651)
const pointBetween=(p:V,q:V,t:number)=>add(p,mul(sub(q,p),t))

// Split the wire through a pair of differently sized ferrules, one
// recessed into the socket, the other free of it for tension adjustment.
function stay(job:Job,p:V,q:V) {
  const {g,fine}=job
  g.pipe(iron,pointBetween(p,q,.026),pointBetween(p,q,.974),.011,fine?6:4)
  for(const s of signs) {
    const a=s>0?p:q,b=s>0?q:p
    g.pipe(bronze,a,pointBetween(a,b,.081),.028,fine?8:5)
    if(fine) {
      g.pipe(zinc,pointBetween(a,b,.056),pointBetween(a,b,.112),.017,7)
      g.pipe(dark,pointBetween(a,b,.021),pointBetween(a,b,.052),.034,6)
    }
  }
}

// One mature root sends a fan of fruiting spurs over the bent ribs.
// Pinned joints at the spring line carry the thrust to two stone shoes.
function pearFan(job:Job) {
  const {g,fine}=job
  const o:V=[0,0,-.022]
  g.loft(basalt,[[0,.31,.537,.16],[.089,.363,.609,.151],[.233,.387,.632,.141],[.316,.394,.68,.091]],o,vertical)
  slab(g,soil,[0,.317,0],1.163,.074,.621,.096)
  const hoop=(a:number):V=>[1.452*Math.sin(a),.456+1.637*Math.cos(a),-.091-.054*Math.cos(a)]
  for(const s of signs) {
    const x=1.37*s
    slab(g,dark,[x,.068,-.041],.401,.136,.751,.121)
    g.loft(sash,[[.094,.243,.163,.061],[.29,.139,.106,.043],[.557,.107,.087,.036]],[x,0,-.059],vertical)
    g.band(iron,[x,.479,-.091],-.124,.139,.13,0,.011,10,forward)
    g.pipe(bronze,[x,.479,-.148],[x,.479,.096],.055,8)
    g.beam(timber,[s*.44,.17,-.061],[x,.223,-.041],.137,.131,.013)
    g.beam(iron,[s*.717,.181,-.059],[s*1.366,.511,-.091],.059,.055)
    g.pipe(oxide,[x,.077,-.231],hoop(1.113*s),.032,8)
    for(const d of signs)if(fine)fastener(g,[x+s*.066,.136,.203*d],.016,true)
  }
  for(let j=0;j<16;j++) {
    const a=Math.PI*(j/16-.5),b=a+Math.PI/16
    g.beam(tint(timber,.831+.22*noise(j)),hoop(a),hoop(b),.088,.137,.009)
    g.pipe(iron,add(hoop(a),[0,0,-.077]),add(hoop(b),[0,0,-.077]),.024,fine?7:5)
    g.pipe(sash,add(hoop(a),[0,0,-.111]),add(hoop(a),[0,0,.092]),.061,fine?10:7)
    if(fine)fastener(g,add(hoop(a),[0,0,.092]),.023)
  }
  g.box(sash,[.013,.456,-.136],[.219,.217,.123],.021)
  g.pipe(iron,[.019,.515,-.174],[.019,.515,.031],.064,8)
  for(const s of signs) {
    const x=s*1.36
    g.box(iron,[x,.163,.169],[.207,.172,.239],.014)
    g.beam(oxide,[s*.408,.154,.102],[x,.197,.124],.061,.057)
    g.box(sash,[s*.953,.201,.057],[.218,.144,.156],.021)
    g.pipe(steel,[s*.961,.248,.041],[s*1.303,.442,-.061],.021,8)
    if(fine) {
      for(const d of signs)fastener(g,[x+d*.073,.178,.2885],.016)
      stains(job,[x,.224,.2885],.157,.119,1.124*s)
    }
  }
  const root:V=[.013,.599,.017]
  stem(job,[[-.091,.316,.021],[-.041,.471,-.028],root],[.124,.093,.074],bark,1.846,10)
  for(let j=0;j<9;j++) {
    const a=(j-4)*.365
    const high=hoop(a)
    const p:V=[.019,.512,-.089]
    stay(job,p,high)
    if(fine) {
      // One threaded draw sleeve per radial cable. A locknut and a
      // split keeper trap the shoulder against the back of the oak hoop.
      const at=(u:number)=>pointBetween(high,p,u)
      g.pipe(iron,at(.064),at(.156),.021,8)
      g.pipe(j===6?oxide:sash,at(.087),at(.134),.029,6)
      g.pipe(zinc,at(.142),at(.157),.032,6)
      g.pipe(bronze,add(high,[0,0,-.099]),add(high,[0,0,.102]),.029,8)
      g.pipe(iron,add(high,[0,0,.081]),add(high,[0,0,.096]),.043,9)
    } else g.pipe(sash,pointBetween(high,p,.063),pointBetween(high,p,.156),.027,5)
    const path=Array.from({length:7},(_,i):V=>{
      if(!i)return root
      const k=i/6
      const v=pointBetween(root,high,.873*k)
      return add(v,[.041*Math.cos(j*1.731+i*2.841),.061*Math.sin(j*.971-i*1.383),.101+.047*Math.sin(i*1.632)])
    })
    vine(job,path,.299+j*1.793,true,j%2===0)
    if(fine)for(const i of [2,5])g.pipe(oxide,path[i],pointBetween(p,high,.873*i/6),.014,6)
  }
  for(let j=1;j<=3;j++) {
    const points=Array.from({length:13},(_,k)=>pointBetween([.019,.512,-.089],hoop((k-6)*.239),j*.247))
    stem(job,points,points.map(()=>.012),zinc,j+.37,6)
  }
  for(let j=-3;j<=3;j++) {
    fern(job,[j*.139,.347,.129],.211,.172+.126*noise(j),j*spiral)
    if(fine)scatter(job,[j*.143,.354,.089],.118,j*.132,17)
  }
  for(const s of signs) {
    g.box(iron,[s*.391,.201,.329],[.113,.242,.117],.013)
    if(fine) {
      fastener(g,[s*.391,.227,.3875],.019)
      // The protected drip line feeds each half of the trough. Loose
      // saddles let the tube slide against the brass expansion fitting.
      g.pipe(bronze,[s*.041,.19,.367],[s*.397,.195,.366],.017,8)
      for(const j of [1,2]) {
        const x=s*(.078+.119*j)
        g.box(sash,[x,.194,.353],[.048,.098,.067],.007)
        fastener(g,[x,.222,.3865],.011)
        stains(job,[x,.168,.3865],.033,.021,1.783*s+j)
      }
    }
  }
  spigot(job,[0,.201,.332],.097)
  tag(job,[.951,.213,.133],'A13',.186)
}


// The fruiting arms sit at alternating ends of a vertical heat store.
// Each trough lifts out sideways, with a tension bow on its outer end
// and a radiant back edge to keep frost off the live wood.
function radiator(job:Job) {
  const {g,m,fine}=job
  const n=fine?20:11
  const c:V=[0,0,-.123]
  g.loft(dark,[[0,.353,.477,.096],[.117,.387,.502,.086],[.317,.231,.274,.091]], [0,0,-.052],vertical)
  g.turn(cold,c,[[.136,0],[.167,.258],[.452,.219],[1.948,.156],[2.136,.193],[2.26,.144],[2.294,0]],n,vertical)
  for(const y of [.391,.971,1.447,2.086])g.band(iron,c,y,y+.116,.239,.146,.017,n,vertical)
  for(const s of signs) {
    formedTube(g,porcelain,[[s*.418,.112,-.142],[s*.246,.384,-.302],[s*.209,2.098,-.273],[s*.062,2.192,-.132]],.043,.116,8)
    const x=1.202*s
    slab(g,cold,[x,.082,-.059],.646,.164,.548,.114)
    g.beam(m.frame,[x,.133,-.042],[s*.123,.573,-.16],.096,.11,.016)
    g.pipe(steel,[x,.144,.083],[s*.176,.466,-.024],.039,8)
    const p:V=[s*1.284,.321,.044]
    g.box(cold,[s*1.288,.23,-.176],[.251,.271,.224],.019)
    g.band(cold,p,-.121,.083,.106,0,.014,11,forward)
    spigot(job,add(p,[0,0,.077]),.091)
    if(fine)for(const d of signs)fastener(g,[x+d*.191,.164,.119],.022,true)
  }
  for(let j=0;j<4;j++) {
    const s=j%2===0?-1:1
    const h=.272+.323*j
    const x=s*.993
    const y=h+.653
    const box:V=[x,0,.017]
    g.turn(iron,box,[[h-.167,0],[h-.126,.171],[h-.074,.236],[h,.247],[h+.023,.199],[h-.067,0]],n,vertical)
    g.band(cold,box,h-.048,h+.049,.261,.212,.011,n,vertical)
    g.band(loam,box,h-.047,h+.041,.221,0,.009,n,vertical)
    g.box(steel,[s*.761,h-.113,-.129],[1.232,.118,.197],.017)
    g.beam(m.frame,[s*.227,h+.297,-.153],[x,h-.101,-.137],.067,.051)
    // A short flex run follows the warm arm into the removable pan.
    // Its plug faces outward so the trough can slide off the runner.
    const port:V=[s*.168,h+.048,.018],heelTap:V=[s*.807,h-.033,.086]
    cord(g,cable,port,[s*.271,h+.184,.216],[s*.566,h-.164,.157],heelTap,.019,fine?12:6,fine?6:4)
    if(fine) {
      g.pipe(iron,add(port,[-s*.052,-.006,-.048]),add(port,[s*.057,.039,.041]),.036,8)
      g.pipe(zinc,add(heelTap,[-s*.097,-.029,.021]),add(heelTap,[s*.027,.019,-.021]),.031,8)
      g.pipe(cold,add(heelTap,[-s*.069,-.024,.011]),add(heelTap,[-s*.046,-.01,.009]),.044,6)
    }
    const tip:V=[s*1.424,y-.064,-.123],heel:V=[s*.167,y+.113,-.151]
    g.beam(j===3?m.panel:porcelain,heel,tip,.12,.193,.016)
    g.beam(m.glow,add(heel,[0,-.066,.039]),add(tip,[0,-.066,.039]),.017,.073)
    g.beam(cold,[s*1.291,h-.136,-.121],tip,.053,.067,.009)
    for(let k=0;k<2;k++) {
      const a:V=[s*.169,h+.168+.254*k,-.056]
      const b:V=[s*(1.334+.041*k),h+.156+.233*k,-.061]
      stay(job,a,b)
      g.pipe(iron,b,add(b,[0,0,-.102]),.028,7)
      g.pipe(oxide,add(b,[0,0,-.026]),add(b,[0,0,-.068]),.041,7)
    }
    const root:V=[x+s*.098,h+.031,.012]
    const path:V[]=[root,[s*1.214,h+.153,.039],[s*1.233,h+.312,.073],[s*1.157,h+.391,.077],
      [s*.997,h+.414,.074],[s*.783,h+.437,.021],[s*.613,h+.383,.079],[s*.419,h+.466,.056]]
    vine(job,path,2.311*j+.481,false,true)
    for(const d of signs)reed(job,[x+d*.099,h+.034,.091],.317,d*2.731+j,14)
    vine(job,[root,[s*.911,h+.194,.093],[s*.784,h+.223,.126],[s*.619,h+.157,.107],[s*.413,h+.207,.06]],.37+j*2.115,false,true)
    g.box(cold,[s*1.421,y-.091,-.119],[.194,.209,.221],.034)
    g.band(iron,[s*1.422,y-.102,-.047],-.019,.097,.081,0,.011,12,forward)
    if(fine) {
      fastener(g,[s*1.422,y-.102,.05],.034)
      for(let i=0;i<7;i++) {
        const p=pointBetween(heel,tip,.121+i*.113)
        g.box(m.frame,add(p,[0,.061,0]),[.043,.036,.141],.006)
      }
      scatter(job,[x,h+.041,0],.187,j+.814,32)
      patina(job,box,h+.034,.261,h-.033,.261,n,.121,1.438,j+.68,saltRime)
    }
  }
  g.box(cold,[0,.739,.102],[.348,.54,.204],.036)
  handwheel(job,[0,.691,.321],.159)
  tag(job,[0,.934,.205],'B2',.276)
  for(let i=0;i<11;i++)g.band(jacket,c,1.219+i*.063,1.254+i*.063,.201,.129,fine?.006:0,n,vertical)
  if(fine) {
    g.box(iron,[0,1.549,.081],[.091,.491,.057],.013)
    for(let i=0;i<9;i++)g.box(i===6?m.accent:i<5?m.glow:porcelain,
      [.001,1.371+i*.044,.11],[i%4?.037:.056,.015,.013],.002)
    for(const y of [1.326,1.76])fastener(g,[0,y,.1095],.014)
    stains(job,[.106,.92,.204],.094,.193,.175,saltRime)
  }
}
const steel=metal.satin(0x6c7373)
const jacket=metal.enamel(0x59696e)

// The desert cordon recycles two opposing crane booms. Short spurs hang
// below the wire rather than reaching into dusty air above the fabric.
function derricks(job:Job) {
  const {g,m,fine}=job
  const o:V=[0,0,0]
  slab(g,basalt,[0,.046,.013],2.88,.092,.549,.111)
  g.box(iron,[0,.124,-.161],[2.731,.119,.163],.017)
  for(const s of signs) {
    const h=s>0?1.523:2.246
    const x=s*1.176
    const c:V=[x,0,.016]
    g.turn(clay,c,[[.022,0],[.038,.281],[.246,.346],[.517,.292],[.612,.246],[.622,.199],[.506,0]],11,vertical,0,tau,true)
    g.band(dark,c,.156,.216,.349,.276,.009,11,vertical)
    g.band(oxide,c,.526,.584,.302,.21,.009,11,vertical)
    g.band(soil,c,.535,.609,.232,0,.008,11,vertical)
    const top:V=[s*1.417,h,-.134]
    g.beam(rust,[x,.134,-.107],top,.139,.154,.009)
    g.beam(iron,[s*1.472,.224,.126],top,.061,.087,.009)
    g.beam(bronze,[x,.497,-.077],[s*.643,h-.416,-.139],.049,.061)
    g.beam(iron,[s*.643,h-.416,-.139],top,.089,.096,.011)
    g.band(m.inlay,top,-.114,.128,.142,0,.018,11,forward)
    g.pipe(oxide,top,add(top,[0,0,.187]),.071,9)
    const start:V=[x,.596,.044]
    const branch=Array.from({length:10},(_,i):V=>{
      const v=i/9
      return [x-i*s*.226+.044*Math.cos(i*1.936),.579+(s>0?1.286:.576)*v+.041*Math.sin(i*2.17),.046+.041*Math.cos(i+s)]
    })
    branch[0]=start
    vine(job,branch,1.912*s,true,true)
    const verticalSpur=Array.from({length:6},(_,i):V=>[x+s*.031*i,.61+(h-.897)*i/5,.058+.087*Math.sin(i*1.187)])
    vine(job,verticalSpur,1.417*s,true,false)
    for(const d of signs)herb(job,[x+d*.106,.595,.091],.133,d*1.291+s,12,1.429)
    const centre:V=[s*.802,.45,.074]
    g.box(m.inlay,[s*.797,.297,.007],[.224,.366,.213],.024)
    g.beam(rust,[s*.777,.196,-.051],[x,.361,.074],.089,.071)
    handwheel(job,add(centre,[0,0,.136]),.131)
    const spool:V=[s*.794,0,.003]
    if(fine)for(let i=0;i<6;i++)g.band(fibre,spool,.232+.028*i,.254+.028*i,.161,.113,.004,12,vertical)
    else g.band(fibre,spool,.232,.394,.161,.113,0,10,vertical)
    // The last turn leaves the drum at the inboard tangent, runs up
    // to the masthead pulley and locks onto the near side of the boom.
    const fairlead:V=[s*.653,h-.417,-.124]
    g.band(iron,fairlead,-.067,.056,.089,0,fine?.009:0,fine?12:7,forward)
    if(fine)g.pipe(bronze,add(fairlead,[0,0,.043]),add(fairlead,[0,0,.079]),.037,7)
    cord(g,fibre,[s*.641,.374,.004],[s*.583,.504,-.066],
      add(fairlead,[-s*.111,-.216,-.039]),add(fairlead,[-s*.077,0,-.006]),.014,fine?12:5,fine?6:4)
    g.pipe(fibre,add(fairlead,[-s*.038,.067,.006]),add(top,[-s*.023,.116,-.017]),.014,fine?7:5)
    for(let i=0;i<11;i++) {
      const a=tau*i/11
      g.pipe(oxide,add(c,radial(a,.324,.163)),add(c,radial(a,.275,.548)),.014,7)
    }
    const shoot=Array.from({length:7},(_,i):V=>[x-s*.207*i,.61+(s>0?.039:.118)*i,.111+.044*Math.sin(i*1.73)])
    vine(job,shoot,3.37+s*.731,false,true)
    if(fine) {
      patina(job,c,.514,.292,.248,.346,11,0,1.799,s+2.371)
      scatter(job,[x,.609,.025],.179,s+1.991,37)
    }
  }
  // Inclined awning, ventilated at its exposed edge.
  const left:V=[-1.412,2.242,-.129],right:V=[1.423,1.518,-.124]
  g.beam(m.inlay,left,right,.111,.173,.011)
  for(let i=0;i<11;i++) {
    const p=pointBetween(left,right,.048+i*.09)
    g.beam(i===2?m.inlay:tint(marl,.74+.296*noise(i)),add(p,[-.082,.029,-.277]),add(p,[.054,.033,.354]),.045,.205,.006)
    g.pipe(iron,add(p,[.013,-.049,-.244]),add(p,[.013,-.069,.231]),.018,7)
    if(fine) {
      // Replaceable wear clips protect the exposed ends of each slat.
      const c=add(p,[.046,.033,.313])
      g.box(i===2?iron:bronze,c,[.179,.061,.073],.009)
      g.pipe(iron,add(c,[0,0,.022]),add(c,[0,0,.057]),.017,6)
      fastener(g,add(c,[0,.03,0]),.014,true)
    }
  }
  for(let j=0;j<3;j++) {
    const a:V=[-1.244-.064*j,.526+j*.556,-.092]
    const b:V=[1.22+.089*j,1.249-j*.304,-.098]
    stay(job,a,b)
  }
  cord(g,fibre,[-1.27,.527,-.093],[-.549,.284,.151],[.737,.12,.137],[1.262,.749,-.038],.022,11)
  g.band(iron,o,.041,.327,.126,0,.011,12,vertical)
  g.pipe(oxide,[-1.173,.241,.126],[1.184,.239,.131],.037,8)
  spigot(job,[0,.209,.117],.122,false)
  if(fine) {
    for(let j=0;j<5;j++)g.pipe(bronze,[-1.107+j*.501,.24,.129],[-1.022+j*.501,.239,.131],.052,8)
    stains(job,[.861,.173,-.0795],.261,.089,.187)
  }
}

export function cordon(job:Job) {
  if(job.ice)radiator(job)
  else if(job.dry)derricks(job)
  else pearFan(job)
}

