import { metal, milled } from '../../port/metalwork'
import { type V, add, tau } from '../../vessel/geometry'
import { forward, type Job, radial, signs, slab, vertical } from './fabrication.ts'
import { blackened, bolt, cable, chalk, cord, fastener, oxide, rubber, stamp, tint, zinc } from './joinery.ts'
import { fern, herb, loam, reed, scatter, soil, spiral, stalk } from './botany.ts'
import { noise, rust, seep, strike } from './wear.ts'

const pump=metal.satin(0x4c5052)
const plate=metal.carbon(0x303433)
const valve=metal.enamel(0x863925)
const basin=metal.enamel(0x515b54)
const moss=metal.grit(0x434834)
const mineral=metal.grit(0x83725a)
const screen=metal.glass(0x142426)
const nutrient=metal.glass(0x496754)
const clay=metal.grit(0x755139)
const tyre=metal.elastic(0x292927)
const seed=metal.grit(0x786245)
const reedStock=metal.grit(0x786147)
const carbide=metal.satin(0x868985)
const tar=metal.satin(0x42423f)
const tracking=metal.enamel(0x6f8082)
const frost=metal.ceramic(0x879a9b)
const basalt=metal.grit(0x5c574f)

// Recirculation head. A carbon cartridge sits behind the pump and the
// dial reads actual line pressure. Feed and return have separate valves.
export function returnHead(job:Job,at:V,r=.089) {
  const {g,m,fine}=job
  const p=(x:number,y:number,z:number)=>add(at,[x,y,z])
  const n=fine?16:8
  g.turn(pump,at,[[-.092,0],[-.092,r],[-.046,r*1.119],[.121,r*1.073],
    [.142,r*.786],[.144,0]],n,forward)
  g.band(zinc,at,.091,.144,r*1.21,r*.979,.006,n,forward)
  g.band(m.panel,at,.138,.168,r*.824,0,.009,n,forward)
  g.pipe(oxide,p(0,.063,.027),p(0,.147,.027),.023,7)
  const gauge=p(0,.157,.051)
  g.band(plate,gauge,-.049,.034,.061,0,.009,n,forward)
  g.band(chalk,gauge,.031,.041,.049,0,0,n,forward)
  g.pipe(valve,p(0,.151,.091),p(-.028,.184,.091),.004,5)
  g.pipe(blackened,p(0,.157,.091),p(0,.157,.101),.009,6)
  for(const s of signs) {
    const x=r*s
    g.pipe(zinc,p(x*.806,-.018,.017),p(x*1.846,-.018,.017),.028,8)
    g.pipe(lead,p(x*1.57,-.018,.017),p(x*1.957,-.018,.017),.039,8)
    g.pipe(oxide,p(x*1.717,-.007,.02),p(x*1.717,.077,.02),.014,7)
    g.box(s<0?valve:m.inlay,p(x*1.714,.073,.02),[.061,.013,.082],.004)
  }
  if(!fine)return
  for(let i=0;i<6;i++) {
    const a=tau*i/6
    const q=(h:number)=>p(r*1.123*Math.sin(a),r*1.123*Math.cos(a),h)
    g.pipe(bolt,q(.141),q(.151),.009,6)
  }
  for(let i=0;i<5;i++)
    g.band(i===1?m.trim:zinc,at,-.052+i*.029,-.037+i*.029,r*1.143,r*.946,.003,n,forward)
  g.box(blackened,p(0,.013,.171),[.061,.026,.013])
  g.box(m.glow,p(.014,.013,.178),[.014,.011,.006])
}

const lead=metal.satin(0x424b4c)
export function pot(job:Job,at:V,size:number,phase:number,growth:number) {
  const {g,m,ice,dry,fine}=job
  const n=fine?16:8
  const paint=tint(ice?tracking:dry?clay:basin,.894+.149*noise(phase))
  const r=size,h=1.186*size
  g.turn(paint,at,[[-h,0],[-h,.571*r],[-.881*h,.639*r],[-.346*h,.811*r],
    [-.146*h,.936*r],[-.024*h,.991*r],[.049*h,.967*r],[.049*h,.816*r],
    [-.319*h,.768*r],[-.546*h,.556*r],[-.553*h,0]],n,vertical)
  g.band(ice?m.frame:dry?oxide:tar,at,-.143*h,-.062*h,r*1.006,.867*r,.004,n,vertical)
  g.band(soil,at,-.328*h,-.036*h,.843*r,0,.004,n,vertical)
  const root=add(at,[0,-h*.041,0])
  const r0=size*growth
  if(growth>.2) {
    if(growth<.75)reed(job,root,r0*1.881,phase,11)
    else herb(job,root,r0*1.073,phase,12,1.338)
    if(growth>1.17) {
      stalk(job,root,r0*1.63,phase,r0*.291,phase%2>1.11)
      if(fine)fern(job,root,r0*.997,r0*1.327,phase+2.42)
    }
  }
  if(!fine)return
  scatter(job,add(at,[0,-h*.036,0]),r*.711,phase,18)
  for(let i=0;i<7;i++) {
    const a=tau*i/7
    g.beam(i%3===0?oxide:rubber,add(at,radial(a,.771*r,-.393*h)),add(at,radial(a,.926*r,-.127*h)),.011,.021)
  }
  if(phase%3<1.522) {
    const p=add(at,[.036,-.016,.061])
    g.beam(m.accent,p,add(p,[.014,.133,.055]),.013,.019)
    g.box(moss,add(p,[.014,.129,.056]),[.073,.046,.013])
    g.box(chalk,add(p,[.013,.136,.063]),[.045,.011,.006])
  }
}

// An Alpine scavenger rack uses the warm discharge from adjacent rooms.
// Mobile planting bars clip onto the two perforated rear uprights, with a
// rain rope that guides the surplus back down to an open collection tray.
function cascade(job:Job) {
  const {g,m,fine}=job
  const n=fine?18:9
  slab(g,blackened,[0,.055,-.051],2.599,.11,.914,.169)
  slab(g,basalt,[0,.124,-.049],2.461,.087,.813,.125)
  g.loft(basin,[[.154,.234,1.128,.106],[.274,.383,1.201,.154],[.314,.384,1.199,.166]],
    [0,0,.031],vertical)
  slab(g,moss,[0,.312,.026],2.283,.025,.687,.119)
  slab(g,nutrient,[0,.321,.027],2.187,.019,.581,.11)
  const pipe:V=[1.123,0,-.224]
  g.turn(pump,pipe,[[.083,.184],[.233,.174],[.419,.132],[2.133,.101],[2.239,.129],[2.334,.126],[2.352,0]],n,vertical)
  for(const y of [.453,.928,1.691,2.178])g.band(oxide,pipe,y-.022,y+.021,.141,.093,.007,n,vertical)
  for(const x of [-1.089,.897]) {
    g.beam(plate,[x,.153,-.226],[x,2.298,-.341],.14,.116)
    g.beam(lead,[x,.131,.289],[x,1.431,-.306],.083,.077)
    g.beam(oxide,[x,.131,-.291],[x,2.291,-.34],.043,.148)
    if(fine)for(let k=0;k<15;k++) {
      const y=.436+k*.126
      g.box(rubber,[x,y,-.149-y*.052],[.053,.059,.026],.009)
    }
  }
  g.box(pump,[-.091,2.278,-.313],[2.26,.118,.173],.023)
  for(const s of signs) {
    const x=s*.855-.093
    g.beam(m.trim,[x,2.289,-.327],[x,2.217,.219],.067,.051)
    g.pipe(oxide,[x,2.211,.188],[x,.239,.184],.013,7)
    if(fine)for(let i=0;i<9;i++)
      g.pipe(lead,[x,.441+i*.179,.187],[x,.488+i*.179,.187],.021,7)
  }
  g.box(plate,[-.098,2.22,.182],[1.949,.073,.131],.016)
  g.box(m.glow,[-.093,2.196,.221],[1.763,.041,.056])
  for(let i=0;i<3;i++) {
    const y=.637+i*.552
    const offset=.151-.101*i
    g.box(lead,[-.094,y-.147,-.084],[2.233,.083,.392],.023)
    g.beam(blackened,[-1.151,y-.088,offset-.141],[.973,y-.089,offset-.141],.059,.048)
    for(let j=0;j<5;j++) {
      const x=(j-2)*.384-.074
      const z=offset+.034*Math.cos(j*2.131+i)
      const p:V=[x,y,z]
      g.box(oxide,[x,y-.146,z],[.249,.057,.366],.014)
      const a=i*2.2+j*.84+.261
      pot(job,p,.142+.009*Math.cos(j*2.41+i),a,i===2&&j===1?.163:.834+.537*noise(a*2.241))
      if(fine) {
        g.band(tar,p,-.111,-.08,.139,.111,0,12,vertical)
        const q:V=[x,y-.133,z+.158]
        g.box(blackened,q,[.133,.061,.041])
        g.box(j===i?m.accent:mineral,add(q,[0,0,.023]),[.087,.028,.012])
      }
    }
    g.pipe(plate,[1.12,y-.147,-.224],[.913,y-.147,-.124],.043,8)
  }
  returnHead(job,[1.074,.54,.059])
  g.pipe(lead,[1.081,.541,-.203],[1.072,.544,.059],.047,8)
  g.pipe(oxide,[1.167,.565,.023],[1.165,.224,.021],.034,7)
  g.pipe(oxide,[1.166,.237,.018],[.994,.231,-.153],.033,8)
  if(fine) {
    g.box(blackened,[-.197,.247,.411],[1.119,.116,.033],.014)
    g.box(mineral,[-.263,.256,.429],[.721,.064,.023])
    stamp(g,'A13',[.273,.256,.427],.069,chalk)
    seep(job,[.713,.296,.414],.329,.071,.841,rust)
    for(const j of [-2,-1,0,1,2]) {
      g.box(plate,[j*.368,.212,.4117],[.091,.094,.029],.011)
      fastener(g,[j*.368,.212,.423],.015)
    }
    for(let i=0;i<17;i++)g.box(zinc,[-.711+.089*i,.336,.282],[.043,.023,.153])
  }
}

function conservatory(job:Job) {
  const {g,m,fine}=job
  // Seal the cold back side. A row of glass capsules would ice up on a
  // public walk, so each open tray instead has a small overhead air knife.
  slab(g,blackened,[0,.049,0],2.648,.098,.979,.142)
  g.loft(tracking,[[.074,.369,1.257,.094],[.246,.436,1.263,.11],[.323,.416,1.238,.121]],
    [0,0,-.011],vertical)
  g.box(plate,[0,1.239,-.367],[2.381,2.091,.231],.073)
  for(const s of signs) {
    const x=s*1.118
    g.loft(frost,[[.284,.434,.113,.056],[.633,.331,.106,.041,-.108],
      [1.803,.271,.097,.047,-.152],[2.23,.386,.126,.054,-.033]],
    [x,0,-.061],vertical)
    g.box(lead,[x,1.336,-.016],[.213,1.716,.196],.063)
    for(let j=0;j<4;j++) {
      g.pipe(plate,[x,.689+j*.421,.053],[x,.689+j*.421,.11],.053,8)
      g.pipe(m.accent,[x,.689+j*.421,.104],[x,.689+j*.421,.119],.029,6)
    }
    if(fine) {
      milled(g,pump,[x,.427,.362],.191,.271,.084,.043,.014,3)
      for(let j=0;j<4;j++)g.box(zinc,[x,.373+j*.032,.399],[.121,.014,.026])
    }
  }
  g.loft(frost,[[2.136,.428,1.223,.153],[2.257,.448,1.256,.139],
    [2.332,.394,1.201,.149],[2.371,.234,1.051,.113]], [0,0,-.056],vertical)
  for(let i=0;i<3;i++) {
    const y=.53+i*.58
    g.box(m.glass,[0,y+.199,-.231],[2.089,.563,.147],.027)
    g.box(m.inlay,[0,y-.077,-.006],[2.261,.174,.657],.054)
    g.box(soil,[0,y+.003,0],[1.949,.047,.492],.029)
    g.box(plate,[0,y-.027,.338],[1.978,.114,.071],.021)
    g.box(lead,[0,y+.461,.183],[2.133,.107,.263],.029)
    g.box(m.glow,[0,y+.41,.237],[1.989,.026,.109])
    for(let j=0;j<6;j++) {
      const x=.32*(j-2.5)
      const phase=i*.826+j*1.328+.343
      const p:V=[x,y+.087,.052+.041*Math.sin(phase)]
      g.turn(tracking,p,[[-.117,.129],[-.041,.138],[0,.133],[.002,.108],[-.071,.101]],fine?14:8,vertical)
      g.band(loam,p,-.074,-.011,.121,0,0,fine?12:6,vertical)
      const at=add(p,[0,-.019,0])
      const r=.111+.064*noise(phase*1.367)
      herb(job,at,r,phase,12,1.018)
      if(j%2!==i%2)stalk(job,at,.233+.029*Math.sin(phase),phase,r*.326,(j+i)%3===1)
      if(fine) {
        scatter(job,add(p,[0,-.011,0]),.093,phase,12)
        g.box(j===i?m.accent:frost,[x,y-.033,.374],[.219,.056,.018])
        for(let k=0;k<5;k++)
          g.box(lead,[x-.069+.02*k,y-.028,.385],[.011,.027,.007])
      }
    }
    if(fine) {
      for(const s of signs) {
        g.box(lead,[s*.912,y+.49,.022],[.049,.139,.468])
        for(let j=0;j<17;j++)g.box(rubber,[s*(j+.5)*.052,y+.467,.311],[.024,.043,.027])
      }
      g.box(tracking,[0,y+.161,-.484],[2.226,.497,.083],.063)
      g.box(lead,[0,y+.213,-.523],[1.691,.279,.028])
      for(let j=0;j<6;j++)g.box(brush,[0,y+.107+j*.039,-.534],[1.433,.023,.012])
    }
  }
  milled(g,plate,[0,.187,.433],1.722,.164,.079,.043,.011,3)
  g.box(screen,[-.261,.198,.473],[.827,.076,.016])
  stamp(g,'C12',[.211,.197,.472],.068,chalk)
  for(let i=0;i<7;i++)g.box(i===5?m.signal:m.glow,[-.563+i*.088,.191,.483],[.045,.039,.009])
  if(fine) {
    for(const s of signs) {
      fastener(g,[s*.776,.191,.472],.021)
      seep(job,[s*.764,.139,.472],.064,.031,s*.471)
      strike(job,[s*.577,.161,.472],.118,.019,s*.732)
    }
  }
}

const brush=metal.satin(0x536066)
function dripRack(job:Job) {
  const {g,m,fine}=job
  // Rejected casks have their perished centre sections cut away. The
  // lower ends fit on a single pallet and grow as independent root towers.
  slab(g,blackened,[0,.041,-.034],2.616,.082,.918,.128)
  for(let j=-3;j<=3;j++)g.box(tint(reedStock,.902+.177*noise(j)),[j*.348,.103,-.014],[.331,.074,.914],.011)
  const n=fine?18:9
  for(let k=0;k<4;k++) {
    const x=(k-1.5)*.614
    const z=[-.078,-.127,-.089,-.163][k]
    const h=[1.391,1.86,1.659,2.036][k]
    const o:V=[x,0,z]
    const p=(y:number,d:number,a=0)=>add(o,radial(a,d,y))
    g.turn(tint(k===2?m.inlay:tar,.944+.136*Math.sin(k*2.66)),o,
      [[.119,0],[.119,.288],[.297,.291],[.331,.251],[.549,.214],[h-.117,.208],[h-.049,.251],
        [h,.253],[h,.199],[h-.087,.177],[h-.118,0]],n,vertical)
    g.band(tyre,o,.174,.231,.304,.253,.011,n,vertical)
    g.band(carbide,o,h-.046,h+.019,.262,.203,.006,n,vertical)
    g.band(nutrient,o,h-.081,h-.026,.207,0,0,n,vertical)
    const root=p(h-.031,0)
    herb(job,root,.217,.111+k*spiral,14,1.04)
    if(k===1||k===2)stalk(job,root,.303,k*1.336,.068,false)
    const count=k===0?3:4
    for(let i=0;i<count;i++) {
      const f=i/(count-1)
      const y=.504+(h-.764)*f
      const a=.637*(-1)**(i+k)
      const cup=p(y,.317,a)
      const phase=1.237*i+2.996*k+.533
      g.pipe(oxide,p(y-.178,.121,a),p(y-.061,.281,a),.101,n/2|0,.119)
      g.band(lead,o,y-.177,y-.128,.239,.191,.009,n,vertical)
      pot(job,cup,.117,phase,.741+.611*noise(phase*3.785))
      if(fine) {
        const plate=p(y-.116,.291,a)
        const u=add(plate,[0,0,.067])
        g.box(k===1?seed:carbide,u,[.118,.06,.077],.011)
        g.box(blackened,add(u,[0,.004,.039]),[.083,.016,.009])
      }
    }
    const tail:V=[x,.396,-.382],high:V=[x,h-.013,-.382]
    g.pipe(lead,tail,high,.042,8)
    g.pipe(blackened,high,[x,h-.124,z],.048,9)
    g.pipe(zinc,[x,.197,-.102],tail,.036,8)
    if(fine) {
      g.pipe(oxide,add(high,[.032,-.044,.013]),add(high,[-.053,.013,-.006]),.067,7)
      g.pipe(salt,p(.246,.281),p(.246,.327),.056,7)
      g.pipe(valve,p(.246,.316),p(.246,.339),.042,7)
      g.pipe(brass,p(.239,.33),p(.289,.33),.016,7)
      for(let j=0;j<5;j++) {
        const u=tau*j/5
        g.pipe(zinc,p(h-.133,.207,u),p(h-.023,.246,u),.014,7)
      }
    }
  }
  g.pipe(lead,[-1.073,.366,-.382],[1.079,.366,-.382],.062,8)
  g.pipe(tyre,[-.933,.341,-.341],[-.932,1.384,-.342],.024,7)
  for(const s of signs) {
    g.box(m.frame,[s*1.107,.291,-.377],[.112,.317,.151],.017)
    g.beam(oxide,[s*1.106,.124,.287],[s*1.117,.372,-.384],.044,.051)
  }
  if(fine) {
    cord(g,cable,[.937,.247,-.201],[.791,.614,-.377],[.469,.521,-.513],[.283,.374,-.396],.023)
    g.box(carbide,[-.059,.218,-.386],[.207,.214,.166],.021)
    g.box(blackened,[-.057,.231,-.469],[.169,.117,.04])
  }
}
const salt=metal.satin(0x706654)
const brass=metal.satin(0x936c49)

export function harvest(job:Job) {
  if(job.ice)conservatory(job)
  else if(job.dry)dripRack(job)
  else cascade(job)
}
