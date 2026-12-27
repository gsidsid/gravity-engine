// Malt window. A wet glass sits under the active draw head. The narrow
// aisles of the host market supply the service strip behind this assembly.
import { type V, X, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'
import { downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { crate } from './cart.ts'
import { empty } from './exchange.ts'
import { dial } from './service.ts'
import { jobs, signCase, sill } from './trade.ts'
import { register, handwheel } from './orders.ts'
import { cheek, shoe } from './machinery.ts'
import { strand } from './tailor.ts'

const amber=metal.glass(0x593d24), zinc=metal.satin(0x706f68), heat=metal.turned(0x835338)
const foam=metal.grit(0xc2ab86),crock=metal.ceramic(0xa4947b),top=.939

function mug(b:Bench,[x,y,z]:V,filled:boolean){
  const {g,n,fine,tube}=b,c:V=[x,y,z]
  g.turn(crock,c,[[0,0],[0,.049],[.009,.056],[.146,.069],[.151,.066],[.151,.061],[.029,.048],[.02,0]],n,upright)
  g.band(ash,c,.103,.117,.068,.061,.002,n,upright)
  tube(crock,[[x+.047,y+.12,z],[x+.104,y+.12,z],[x+.104,y+.037,z],[x+.046,y+.037,z]],.009,.022)
  if(filled){
    g.band(amber,c,.023,.129,.064,0,.004,n,upright)
    g.band(foam,c,.124,.139,.062,0,.002,n,upright)
  }
  if(fine)g.band(aged(crock,.641),c,.021,.039,.059,.054,.002,n,upright)
}

function tapBar(b:Bench,x:number,z:number){
  const {g,n,m,tube,fine}=b
  const y=top
  g.box(aged(iron,.774),[x,y+.017,z+.091],[.781,.038,.493],.007)
  for(let j=-8;j<=8;j++)g.box(j%2?mill:pewter,[x+j*.043,y+.037,z+.118],[.031,.013,.398],.002)
  for(const s of sides){
    const u=x+.327*s,c:V=[u,y,z-.083]
    g.band(m.frame,c,.017,.111,.068,0,.007,n,upright)
    g.band(heat,c,.083,.569,.043,0,.005,n,upright)
  }
  g.pipe(aged(pewter,.832),[x-.381,y+.54,z-.083],[x+.381,y+.54,z-.083],.079,n)
  for(let i=-1;i<=1;i++){
    const u=x+i*.231
    g.pipe(ash,[u,y+.539,z-.081],[u,y+.535,z+.074],.054,n)
    tube(i?aged(m.trim,.766):zinc,[[u,y+.534,z+.034],[u,y+.534,z+.154],[u,y+.389,z+.159]],.029,.048)
    g.pipe(iron,[u,y+.513,z+.077],[u+.026*i,y+.739,z+.063],.017,9)
    g.pipe(i===0?oxide:blueing,[u+.016*i,y+.636,z+.063],[u+.029*i,y+.773,z+.062],.031,9)
    if(fine){
      g.box(ash,[u+.022*i,y+.693,z+.092],[.081,.066,.027],.005)
      label(b,[u+.022*i,y+.693,z+.1055],.064,.044,String(i+2),linen,tar)
      g.pipe(nickel,[u,y+.422,z+.157],[u,y+.379,z+.159],.032,n)
    }
  }
  g.pipe(amber,[x,y+.397,z+.157],[x,y+.173,z+.158],.01,8,.008)
  mug(b,[x,y+.043,z+.151],true)
  mug(b,[x-.264,y+.043,z+.211],false)
  g.box(aged(m.inlay,.691),[x,y+.369,z-.105],[.579,.093,.051],.007)
  label(b,[x,y+.369,z-.0795],.44,.054,'HOUSE DRAUGHT',linen,tar)
}

function copper(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.031,3.024,1.223,.137,mill)
  const c:V=[-1.03,0,-.087]
  g.turn(aged(heat,.89),c,[[.088,0],[.088,.309],[.364,.398],[1.402,.398],[1.673,.317],[1.817,.153],[1.971,.127],[1.977,0]],n*2,upright)
  for(const y of [.418,.859,1.376])g.band(aged(iron,.763),c,y,y+.058,.426,.359,.007,n*2,upright)
  g.band(mill,c,1.782,1.947,.216,.136,.011,n,upright)
  g.pipe(iron,[-1.033,1.969,-.083],[-1.036,2.164,-.083],.078,12)
  tube(heat,[[-1.028,1.91,-.082],[-1.031,2.346,-.082],[-.083,2.338,-.084],[-.081,1.481,-.011]],.049,.104)
  g.box(blueing,[-1.021,1.192,.317],[.267,.349,.156],.014)
  dial(b,[-1.021,1.221,.403],.146)
  g.pipe(iron,[-1.032,.56,.291],[-1.032,.564,.466],.039,n)
  handwheel(b,[-1.031,.564,.467],.131)
  g.box(aged(m.inlay,.576),[.409,.489,-.031],[2.003,.751,.882],.016)
  for(let i=-3;i<=3;i++){
    const x=.406+i*.276
    g.box(aged(m.panel,i===1?.544:.748),[x,.522,.426],[.267,.631,.067],.011)
    if(fine){
      for(const s of sides)bolt(b,[x,.531+.252*s,.4595],.026)
      runoff(b,[x,.784,.4595],Z,.183,.384,aged(m.panel,.364),19+i,11)
    }
  }
  sill(b,[.406,top,.017],2.173,1.032,aged(m.inlay,.763))
  tapBar(b,-.081,.072)
  register(b,[1.062,top,.118],'3 80')
  jobs(b,[.729,top,-.299],.753,['13','17','22'],.617)
  for(let i=0;i<3;i++)empty(b,[.478+i*.165,top,.349],i===1?m.glass:amber)
  g.pipe(iron,[1.236,.729,-.314],[1.236,2.333,-.313],.041,n)
  g.box(aged(iron,.732),[.547,2.257,-.253],[1.729,.239,.189],.013)
  signCase(b,[.616,2.206,-.167],1.497,.258,'MALT 6',m.frame,aged(linen,1.141))
  if(fine){
    for(const x of [-.277,1.137])g.pipe(pewter,[x,.341,.434],[x,.279,.704],.027,10)
    g.pipe(aged(m.trim,.819),[-.389,.283,.681],[1.283,.283,.681],.036,10)
    harness(b,[-.118,1.448,-.049],[1.24,1.864,-.311],.302,tar,2,.017)
  }
}

function chill(b:Bench){
  const {g,m,fine,n,tube}=b
  shoe(b,0,-.071,2.881,1.197,.158,blueing)
  g.box(aged(m.inlay,.731),[-.309,.521,-.174],[1.876,.711,.832],.024)
  g.box(mill,[-.299,.218,-.082],[1.867,.279,.863],.037)
  g.box(m.panel,[-.296,.617,.26],[1.891,.424,.237],.044)
  for(const x of [-.843,.137])vent(b,[x,.601,.3785],.739,.262,aged(blueing,.734),6)
  sill(b,[-.379,top,-.013],2.216,1.157,pewter)
  register(b,[-1.021,top,.213],'4 25')
  tapBar(b,.054,.051)
  g.box(aged(m.frame,.736),[.916,.638,-.143],[.923,1.109,.918],.105)
  g.box(aged(m.panel,.788),[.921,1.469,-.113],[1.013,.999,.946],.092)
  g.box(m.inlay,[.899,1.506,.353],[.911,.706,.184],.068)
  extract(b,[.901,1.551,.446],.261)
  for(const s of sides){
    const x=.985+.227*s
    g.pipe(aged(m.trim,.894),[x,1.948,-.173],[x,2.281,-.173],.176,n)
    g.pipe(mill,[x,2.243,-.173],[x,2.307,-.173],.186,n)
    tube(aged(m.frame,.817),[[x,2.212,-.144],[x,2.171,-.608],[x,.639,-.611]],.059,.082)
  }
  g.box(mill,[.933,.812,.309],[.647,.283,.21],.033)
  signCase(b,[.943,.82,.403],.623,.174,'MALT',blueing,m.signal)
  g.box(mill,[-.241,1.178,-.404],[1.963,.569,.198],.029)
  for(let j=0;j<2;j++){
    const x=-.908+j*.441
    plate(b,[x,1.233,-.306],.418,.384,.091,m.panel,.036)
    label(b,[x,1.257,-.2605],.297,.111,'ICE '+(j+1),linen,tar,true)
    capHook(b,[x,1.123,-.2605],.221,.071)
  }
  if(fine){
    patch(b,[1.4275,1.447,-.081],X,.677,.369,haze)
    boltSet(b,[.933,.816,.414],.534,.196,.026)
    tube(iron,[[.666,1.608,-.164],[.161,1.739,-.18],[.07,1.491,-.009]],.031,.067)
  }
}

function saddle(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.073,3.011,1.099,.126,oxide)
  for(const x of [-1.26,-.466,.408,1.271]){
    cheek(b,aged(m.panel,.514),x,.142,[[.089,-.485],[.091,.309],[.827,.354],[.877,-.402]])
    if(fine)patch(b,[x+.071,.441,-.083],X,.519,.407,ash)
  }
  g.box(mill,[0,.396,.311],[2.612,.103,.144],.017)
  g.box(ash,[0,.312,-.413],[2.494,.114,.147],.013)
  sill(b,[0,top,-.014],2.873,1.103,aged(m.trim,.663))
  register(b,[1.014,top,.214],'3 10')
  tapBar(b,-.721,.095)
  for(let i=0;i<4;i++)mug(b,[-.119+i*.211,top,.378-.012*i],i%2===1)
  const c:V=[-.36,1.827,-.157]
  g.turn(aged(m.panel,.646),c,[[-.942,0],[-.91,.16],[-.731,.312],[.631,.312],[.809,.246],[.934,.107],[.937,0]],n*2)
  for(const s of sides){
    const x=c[0]+s*.632
    g.band(aged(iron,.786),c,s*.629-.047,s*.629+.048,.337,.266,.012,n*2)
    g.box(m.frame,[x,1.273,-.322],[.097,.844,.141],.011)
    g.beam(pewter,[x,1.386,-.334],[x+.069*s,1.791,.041],.041,.073)
    g.box(mill,[x,1.027,-.298],[.191,.203,.157],.016)
  }
  g.box(aged(m.inlay,.773),[-.362,1.876,.138],[.911,.284,.14],.023)
  signCase(b,[-.342,1.899,.198],.828,.191,'MALT',ash,linen)
  const loop=Array.from({length:fine?57:27},(_,i):V=>{
    const t=i/(fine?56:26)
    return [.922+Math.cos(t*25.133)*.209,1.363+t*.731,-.279+Math.sin(t*25.133)*.219]
  })
  strand(b,heat,loop,.029,9)
  tube(heat,[[.45,1.814,-.21],[1.13,1.866,-.27],[1.13,1.186,-.27],[1.296,.856,-.294]],.034,.078)
  g.pipe(heat,[1.133,2.066,-.279],[1.13,1.799,-.271],.036,n)
  crate(b,[-.01,.125,-.079],.669,.556,.341,aged(m.panel,.711),'MALT')
  crate(b,[.857,.125,-.044],.533,.519,.383,aged(m.inlay,.811),'CORK')
  for(let i=-1;i<=1;i++)empty(b,[.167*i,.468,-.173],i>0?zinc:amber)
  mesh(b,[-.027,.479,.386],Z,2.514,.738,.138,ash)
  if(fine){
    downpipe(b,-1.242,-.421,.233,1.893,.064)
    g.box(aged(m.frame,.637),[-.833,.477,.323],[.622,.47,.087],.014)
    latch(b,[-.514,.49,.392])
    scuffs(b,[-1.071,.891,.5495],X,Z,1.762,.012,71,nickel,19)
    harness(b,[1.274,.843,-.398],[.417,1.85,-.307],.311,oxide,2,.019)
  }
}

export function malt(b:Bench){
  if(b.theme==='alpine')copper(b)
  else if(b.theme==='ice')chill(b)
  else saddle(b)
}
