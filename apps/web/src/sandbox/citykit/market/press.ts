import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type V, X, Z } from '../../vessel/geometry'
import { bench, type Bench, coal, sides, steel, upright, web } from './craft.ts'
import { booth, floor, taskLight } from './booth.ts'
import { screenTrade } from './screenTrade.ts'
import { routePlotter } from './routePlotter.ts'
import { pendant } from './structure.ts'
import { foil, bolt, boltSet, brass, iron, nickel, label, buff, aged, ash, blueing, scuffs, vent, lake } from './fabrication.ts'
import { orderRail, serviceBin } from './orders.ts'
import { printChart, editions, folio, drawerBank, rollStock, wheel, vellum } from './editions.ts'
import { dial } from './service.ts'
import { harness, mill, oxide, runoff } from './salvage.ts'
import { letters } from './signs.ts'
import { strand, cubic } from './tailor.ts'

const copper=metal.satin(0x654938),ink=metal.grit(0x334449)
const damson=metal.enamel(0x403039),cedar=metal.grit(0x594738)

function cylinderPress(b:Bench,x:number,z:number){
  const {g,m,n,fine,tube}=b
  g.box(iron,[x,.186,z],[1.527,.174,1.223],.044)
  g.box(m.frame,[x,.531,z],[1.413,.588,1.092],.047)
  g.box(copper,[x,.84,z],[1.491,.094,1.169],.023)
  for(const s of sides){
    const u=x+s*.488
    g.loft(aged(lake,.952),[
      [.856,.536,.138,.057],[1.032,.501,.115,.042],
      [1.354,.383,.093,.033],[1.726,.25,.096,.029,-.077],[1.918,.207,.083,.041,-.136],
    ],[u,0,z],upright)
    g.pipe(iron,[u,.842,z+.432],[u,1.511,z+.168],.058,n)
    g.pipe(brass,[u,1.484,z+.176],[u,1.777,z+.064],.038,n)
    g.box(nickel,[u,1.005,z+.474],[.171,.16,.077],.013)
    if(fine)boltSet(b,[u,1.004,z+.512],.116,.091,.022)
  }
  const drum=(y:number,offset:number,r:number,tint:typeof iron)=>{
    const c:V=[x,y,z+offset]
    g.band(tint,c,-.421,.421,r,0,.012,n*2)
    g.band(iron,c,-.586,.586,r*.424,0,.007,n)
    for(const s of sides){
      g.band(foil,c,s*.447-.023,s*.447+.023,r*.929,r*.347,.009,n)
      g.band(coal,c,s*.577-.036,s*.577+.036,r*.684,0,.009,n)
      if(fine)bolt(b,[x+s*.613,y,z+offset],.037,[s,0,0])
    }
  }
  drum(1.697,-.063,.177,vellum)
  drum(1.422,.213,.129,damson)
  drum(1.172,.296,.108,nickel)
  drum(.987,.491,.061,blueing)
  // An uninterrupted paper path over the pressure roller, through the
  // guide bars and down to the shear. The proof is still in the machine.
  web(b,vellum,x,.698,.009,[[1.773,z+.055],[1.663,z+.133],[1.581,z+.28],[1.47,z+.389],[1.204,z+.481],[.988,z+.549],[.833,z+.594],[.669,z+.595]])
  printChart(b,[x,.972,z+.611],.661,.575,'RIDGE')
  g.pipe(brass,[x-.454,1.249,z+.613],[x+.454,1.249,z+.613],.018,10)
  g.pipe(steel,[x-.454,.658,z+.614],[x+.454,.658,z+.614],.029,10)
  for(const s of sides){
    const u=x+s*.452
    g.beam(nickel,[u,1.236,z+.622],[u,1.12,z+.291],.032,.041)
    g.beam(copper,[u,.658,z+.647],[u,.658,z+.481],.044,.053)
    g.pipe(coal,[u,.328,z+.496],[u,.328,z+.691],.019,9)
  }
  g.box(iron,[x,.303,z+.684],[1.017,.069,.317],.016)
  for(let j=0;j<5;j++)g.box(j%2?buff:vellum,[x+.015*Math.sin(4.27*j),.344+j*.017,z+.653-.009*j],[.667,.018,.271],.004)
  g.box(aged(m.panel,.83),[x,1.977,z-.106],[1.239,.293,.447],.064)
  g.box(ash,[x,1.946,z+.113],[.982,.181,.044],.016)
  letters(b,'FOLIO 2',[x,1.955,z+.138],.083,m.glow)
  runoff(b,[x,2.013,z+.135],Z,.91,.141,mill,14,19)
  harness(b,[x+.377,1.984,z+.036],[x+.668,1.134,z+.185],.14,b.m.tread,2,.016)
  tube(brass,[[x-.516,1.925,z-.099],[x-.516,2.201,z-.099],[x+.516,2.201,z-.099],[x+.516,1.93,z-.099]],.021,.081)
  wheel(b,[x+.668,1.131,z+.673],.337)
  g.pipe(nickel,[x+.668,1.131,z+.043],[x+.668,1.131,z+.658],.091,n)
  g.beam(iron,[x+.668,1.121,z+.161],[x+.546,.788,z+.327],.115,.129)
  if(fine){
    g.box(iron,[x-.521,1.531,z+.302],[.229,.231,.193],.026)
    dial(b,[x-.521,1.531,z+.417],.104)
    g.box(m.inlay,[x-.521,1.301,z+.354],[.211,.212,.127],.019)
    label(b,[x-.521,1.334,z+.418],.173,.058,'BAR',buff,ash)
    vent(b,[x-.516,.51,z+.542],.258,.179,nickel,4)
    runoff(b,[x-.483,.779,z+.546],Z,.296,.533,mill,75,12)
    runoff(b,[x,.859,z+.5845],Z,1.297,.057,oxide,58,24)
    scuffs(b,[x-.483,.84,z+.5845],X,Z,.845,.017,56,iron,9)
    for(let j=0;j<3;j++){
      const u=x-.193+j*.192
      bolt(b,[u,2.06,z+.117],.022)
      g.box(copper,[u,2.096,z+.007],[.134,.107,.14],.019)
      g.pipe(j%2?damson:ink,[u,2.135,z+.007],[u,2.257,z+.007],.069,n)
      g.pipe(brass,[u,2.233,z+.007],[u,2.263,z+.007],.073,n)
    }
  }
}

function printShelves(b:Bench){
  const {g,m,fine}=b
  // Gaps between the shelving banks leave the maintenance aisle
  // unobstructed when the service door rolls left.
  editions(b,[1.027,.168,-1.604],2.329,5,23)
  for(const s of sides)g.box(m.frame,[1.027+s*.992,.143,-1.581],[.147,.081,.347],.012)
  for(const z of [-.921,-.661,-.374]){
    const h=.949+.551*(z+1)
    rollStock(b,[2.21,.103,z],h,.111)
  }
  g.box(m.panel,[2.209,.222,-.654],[.327,.247,.958],.021)
  g.box(iron,[2.208,.663,-.661],[.289,.075,.841],.019)
  if(fine){
    g.box(ash,[2.268,1.152,-.924],[.191,.267,.209],.016)
    g.pipe(brass,[2.244,1.143,-.914],[2.487,1.143,-.914],.029,9)
  }
}

export const press=asset('shopfront','shopfront-leaf-press',[5.392,3.972,4.241],{
  use:'Place the map press on a booksellers’ arcade. Reserve a walk up to the proof stand and a clear rear connection for paper stock.',
  clearance:[.317,1.376,1.552,.531],
  sockets:[
    {name:'proof-ledge',at:[-.76,.967,.985],normal:[0,1,0]},
    {name:'paper-feed',at:[1.191,1.874,.249],normal:[0,1,0]},
    {name:'rear-loading',at:[-1.872,.102,-1.879],normal:[0,0,-1]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine),{g,m}=b
  booth(b,5.392,3.972,'print')
  if(theme==='ice')return routePlotter(b)
  if(theme==='badlands')return screenTrade(b)
  printShelves(b)
  cylinderPress(b,1.191,.312)
  const y=drawerBank(b,[-.848,floor+.0005,.986],2.723,4,4)
  folio(b,[-.829,y,1.166],.638,.441)
  editions(b,[-1.712,y+.028,.892],.783,1,9)
  for(const s of sides)g.box(iron,[-1.712+s*.291,y+.006,.879],[.133,.044,.282],.009)
  taskLight(b,[-1.147,y,.824],1)
  orderRail(b,[-.636,2.03,.087],1.269,['14','17','21','22'])
  serviceBin(b,[-.47,floor,-.831],'PULP')
  pendant(b,[.641,2.093,.818],.155,copper)
  const x=-.073
  g.box(iron,[x,y+.054,.955],[.508,.127,.397],.025)
  g.box(aged(cedar,.797),[x,y+.338,.885],[.577,.532,.082],.011)
  printChart(b,[x,y+.341,.926],.518,.452,'GATE')
  for(const s of sides)g.box(brass,[x+s*.148,y+.591,.936],[.042,.073,.041],.009)
  if(fine){
    for(let j=0;j<5;j++){
      const u=-1.936+j*.068
      g.pipe(j%2?cedar:ink,[u,y+.009,1.097],[u+.086,y+.009,1.291],.01,8)
      g.pipe(aged(buff,.81),[u+.073,y+.009,1.259],[u+.093,y+.009,1.309],.009,8,.003)
    }
    g.box(m.tread,[-.058,y+.033,1.241],[.428,.069,.159],.013)
    label(b,[-.058,y+.032,1.3205],.296,.051,'PRINT',buff,coal,true)
    strand(b,coal,cubic([.473,.634,.891],[.72,.53,.774],[.53,.284,.259],[.739,.248,.17],14),.017,8)
  }
})
