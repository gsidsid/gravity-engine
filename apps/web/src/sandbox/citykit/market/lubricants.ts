// Metered machine oil. Seated nozzles, close-return delivery lines and
// catch pans are kept together so a district can stamp down a whole stop.
import { type V, X, Z } from '../../vessel/geometry'
import { type Bench, sides, upright, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { harness, haze, linen, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { arch } from './architecture.ts'
import { flaps, push, shoe } from './machinery.ts'
import { dial, filter } from './service.ts'
import { cubic, strand } from './tailor.ts'
import { letters } from './signs.ts'

function nozzle(b:Bench,c:V,returnX:number,slack:number){
  const {g,m,n,fine}=b,[x,y,z]=c
  g.box(aged(m.frame,.742),[x,y,z],[.191,.41,.132],.022)
  g.box(ash,[x,y+.104,z+.06],[.156,.107,.096],.013)
  g.pipe(iron,[x,y+.094,z+.088],[x,y+.297,z+.103],.029,n)
  g.pipe(m.trim,[x,y+.259,z+.099],[x+.039,y+.347,z+.115],.02,9)
  g.pipe(aged(m.accent,.69),[x,y+.128,z+.118],[x,y+.024,z+.118],.064,n,.047)
  g.beam(aged(m.frame,.753),[x,y+.019,z+.113],[x+.061,y-.151,z+.132],.07,.057,.009)
  arch(b,iron,[[x-.044,y+.079],[x-.101,y+.012],[x-.063,y-.117],[x+.057,y-.131]],z+.119,.026,.047)
  g.beam(nickel,[x-.03,y+.031,z+.124],[x-.06,y-.067,z+.119],.014,.026)
  g.pipe(m.trim,[x+.046,y-.11,z+.123],[x+.074,y-.197,z+.137],.034,n)
  g.pipe(iron,[returnX,y-.302,z-.119],[returnX,y-.302,z+.149],.044,n)
  const path=cubic([x+.073,y-.174,z+.131],[x+.138,y-slack,z+.224],[returnX-.109,y-slack,z+.349],[returnX,y-.301,z+.124],fine?37:19)
  strand(b,coal,path,.022,fine?9:6)
  if(fine){
    for(const s of sides){
      const h=y+s*.144
      bolt(b,[x+.069,h,z+.066],.019)
    }
    g.pipe(aged(nickel,.83),[x+.036,y-.117,z+.122],[x+.063,y-.161,z+.129],.038,9)
    for(const f of [.063,.88]){
      const i=Math.ceil(f*(path.length-1))
      g.pipe(iron,path[i],path[i+1],.028,9)
    }
  }
}

function catchPan(b:Bench,[x,y,z]:V,w:number,d:number){
  const {g,fine}=b
  g.box(blueing,[x,y+.043,z],[w,.086,d],.011)
  g.box(aged(tar,.716),[x,y+.082,z],[w-.047,.046,d-.058],.009)
  const n=Math.floor((w-.049)/.063)
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*.063
    g.box(i%3?aged(iron,.877):oxide,[u,y+.106,z],[.039,.027,d-.063],.003)
  }
  for(const s of sides)g.box(ash,[x+s*(w/2-.017),y+.089,z],[.028,.085,d-.009],.004)
  if(fine){
    runoff(b,[x,y+.072,z+d/2],Z,w-.094,.053,oxide,45,24)
    scuffs(b,[x-w*.421,y+.032,z+d/2],X,Z,w*.842,.015,17,pewter,11)
  }
}

function salvagePump(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.079,1.147,.907,.174,aged(mill,.767))
  const c:V=[-.203,0,-.098]
  g.turn(aged(m.panel,.758),c,[[.146,0],[.146,.295],[.196,.312],[.972,.312],[1.024,.306],[1.024,0]],n*2,upright)
  for(const y of [.182,.437,.779,.991])g.band(aged(iron,.779),c,y,y+.046,.331,.286,.008,n*2,upright)
  plate(b,[-.211,.618,.209],.344,.22,.062,aged(m.inlay,.719),.021)
  label(b,[-.211,.619,.24],.286,.096,'RECLAIM',linen,tar,true)
  const fill:V=[-.335,0,.038]
  g.band(mill,fill,.997,1.058,.074,0,.006,n,upright)
  g.band(aged(m.trim,.681),fill,1.04,1.076,.059,0,.004,8,upright)
  g.box(blueing,[-.337,1.074,.038],[.098,.017,.029],.004)
  g.pipe(blueing,[-.177,.998,-.103],[-.177,1.419,-.103],.079,n)
  g.pipe(aged(m.trim,.794),[-.177,1.386,-.103],[-.177,1.658,-.103],.038,n)
  g.pipe(iron,[-.266,1.606,-.102],[-.018,1.606,-.104],.047,n)
  g.beam(aged(ash,.779),[-.189,1.584,-.104],[.309,1.454,-.071],.041,.077,.009)
  g.pipe(aged(m.inlay,.709),[.251,1.47,-.075],[.512,1.4,-.061],.041,n)
  dial(b,[-.177,1.269,.008],.154)
  g.box(iron,[.36,.701,-.083],[.196,1.127,.194],.023)
  tube(ash,[[.356,.412,-.019],[.214,.421,.135],[.08,.301,.15],[-.102,.32,.103]],.029,.042)
  g.box(aged(m.trim,.654),[.378,.429,-.061],[.212,.223,.269],.011)
  g.box(m.frame,[.323,.727,.067],[.419,.239,.233],.014)
  nozzle(b,[.409,1.049,.139],.172,.914)
  tube(iron,[[-.184,1.109,-.093],[-.184,1.104,-.33],[.352,1.094,-.33],[.349,.58,-.094]],.027,.077)
  catchPan(b,[.317,.173,.172],.462,.458)
  if(fine){
    boltSet(b,[-.211,.618,.24],.295,.163,.021)
    runoff(b,[-.207,.567,.24],Z,.208,.051,aged(m.inlay,.419),4,12)
    g.box(ash,[.351,1.041,.059],[.216,.461,.095],.014)
  }
}

function hotPump(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.152,1.039,.812,.132,mill)
  g.loft(m.frame,[[.11,.327,.39,.046,-.164],[.406,.313,.407,.042,-.141],[1.133,.249,.286,.052,-.187],[1.672,.264,.321,.061,-.175]],undefined,upright)
  g.box(m.inlay,[0,.685,-.008],[.781,.873,.386],.037)
  for(const s of sides){
    const x=.391*s
    g.box(aged(m.panel,.837),[x,1.32,-.131],[.213,1.181,.672],.061)
    web(b,m.inlay,x,.139,.046,[[.967,.191],[1.201,.26],[1.758,.253],[1.861,.183]])
    g.box(m.glow,[x,1.416,.275],[.021,.413,.012])
    if(fine)patch(b,[.4975*s,1.359,-.072],[s,0,0],.331,.698,aged(m.panel,.713))
  }
  g.box(aged(m.panel,.936),[0,1.712,-.068],[.941,.391,.713],.068)
  plate(b,[0,1.703,.304],.723,.238,.124,blueing,.024)
  g.box(m.glass,[-.107,1.708,.367],[.411,.161,.027],.013)
  letters(b,'HOT 5',[-.107,1.708,.382],.078,m.signal)
  push(b,[.226,1.704,.366],.051,m.accent)
  g.box(iron,[.004,.622,.171],[.459,.253,.082],.014)
  label(b,[.049,.648,.212],.211,.083,'RETURN',linen,tar,true)
  g.box(ash,[0,1.321,.116],[.542,.527,.268],.023)
  nozzle(b,[.144,1.141,.241],-.194,1.035)
  catchPan(b,[0,.128,.266],.786,.491)
  g.box(m.frame,[0,.178,.061],[.863,.189,.358],.011)
  if(fine){
    boltSet(b,[0,1.703,.366],.652,.174,.021)
    vent(b,[-.148,1.311,.25],.211,.242,iron,5)
    g.box(mill,[0,1.384,-.439],[.623,.722,.103],.016)
    patch(b,[0,1.447,-.4905],[0,0,-1],.532,.464,haze)
  }
}

function blend(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.06,1.477,.866,.145,aged(oxide,.764))
  g.box(iron,[0,.297,-.223],[1.291,.354,.384],.018)
  for(let i=-1;i<=1;i++){
    const x=.377*i
    filter(b,[x,.441,-.231],.939+i*.119,.144,i?aged(m.panel,.611):mill,'M'+(i+3))
    const h=1.372+i*.119
    tube(aged(m.trim,.716),[[x,h-.026,-.231],[x,h+.118,-.231],[x,h+.124,.05],[x,1.145,.05]],.028,.058)
  }
  g.box(aged(m.inlay,.653),[.01,.94,.043],[1.212,.432,.241],.022)
  flaps(b,[-.239,.934,.1635],.139,'028')
  label(b,[.092,.932,.1635],.193,.08,'LITRE',linen,tar,true)
  nozzle(b,[.413,1.032,.17],.073,.829)
  catchPan(b,[.203,.144,.169],.936,.497)
  for(const s of sides){
    const x=s*.566
    g.pipe(iron,[x,.636,-.201],[x,1.837,-.303],.043,8)
    g.beam(iron,[x,1.423,-.241],[x,1.753,.261],.043,.064)
  }
  web(b,ash,0,1.384,.042,[[1.842,-.457],[1.783,.316],[1.724,.339]])
  if(fine){
    for(let i=-3;i<=3;i++)web(b,aged(pewter,.773),i*.19,.029,.029,[[1.873,-.434],[1.809,.332]])
    harness(b,[-.561,1.527,-.237],[.563,1.557,-.246],.246,tar,2,.014)
    g.box(iron,[-.504,.56,-.097],[.29,.226,.281],.013)
    vent(b,[-.502,.566,.0435],.213,.139,mill,3)
  }
}

export function oil(b:Bench){
  if(b.theme==='alpine')salvagePump(b)
  else if(b.theme==='ice')hotPump(b)
  else blend(b)
}
