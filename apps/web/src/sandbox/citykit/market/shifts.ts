// Work tickets and crew assignments. Joint infrastructure is limited to
// the six-hole card size, the rail clips and the district clock.
import { type V, type Coating, X, Z } from '../../vessel/geometry'
import { type Bench, sides, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, plate, scuffs, vent } from './fabrication.ts'
import { cutout, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { arch, plank } from './architecture.ts'
import { reader, slip } from './cabinet.ts'
import { cheek, flaps, punch, shoe } from './machinery.ts'
import { letters } from './signs.ts'

const queue=['GAS','LIFT','M77','MILL','G12','OIL','C42','LOAD']

function card(b:Bench,[x,y,z]:V,id:number,width:number,paper:Coating){
  const {g,fine}=b
  const h=.287
  g.box(aged(paper,.736+.217*noise(id+.821)),[x,y,z],[width,h,.008])
  g.box(aged(tar,.763),[x,y+.06,z+.004],[width*.871,.061,.004])
  letters(b,queue[id],[x,y+.06,z+.0072],.036,linen)
  g.box(aged(iron,.783),[x,y+.132,z-.005],[width*.389,.046,.057],.007)
  g.pipe(nickel,[x-width*.203,y+.136,z+.018],[x+width*.201,y+.136,z+.018],.01,7)
  if(!fine)return
  for(let j=0;j<5;j++){
    const w=width*(.373+.37*noise(j+id))
    g.box(ash,[x-width*.368+w*.5,y+.012-j*.018,z+.0041],[w,.004,.002])
  }
  for(let j=-3;j<=3;j++){
    if(noise(j-id+.822)<.31)continue
    const u=x+j*.11*width
    g.box(aged(paper,1.043),[u,y-.15,z+.003],[.099*width,.107,.007])
    g.box(ash,[u,y-.158,z+.006],[.014*width,.057,.003])
  }
  g.box(ash,[x,y-.092,z+.004],[width*.838,.006,.006])
}

function strip(b:Bench,[x,y,z]:V,n:number,stock:Coating){
  const {g,m,fine}=b,w=n*.264+.081
  g.box(blueing,[x,y,z],[w,.416,.068],.013)
  g.box(stock,[x,y,z+.036],[w-.023,.388,.037],.007)
  g.box(aged(m.trim,.819),[x,y+.15,z+.068],[w-.044,.047,.047],.005)
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*.264
    if(i===2){
      if(fine){
        label(b,[u,y+.071,z+.0545],.192,.093,'VOID',ash,linen,true)
        g.box(mill,[u,y+.14,z+.097],[.086,.069,.026],.011)
        bolt(b,[u,y+.139,z+.11],.017)
      }
      continue
    }
    card(b,[u,y+.008-noise(i+3.86)*.014,z+.079],(i+(y>1.3?3:0)+Math.floor(Math.abs(x)*10))%8,.192+noise(i)*.04,linen)
  }
  for(const s of sides)bolt(b,[x+(w*.5-.052)*s,y-.114,z+.0545],.02)
}

function roster(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.109,2.08,.688,.142,aged(ash,.872))
  for(const s of sides){
    const x=.888*s
    g.box(iron,[x,1.097,-.112],[.158,2.091,.254],.012)
    g.box(m.frame,[x,.926,-.241],[.193,1.631,.046],.007)
    g.box(m.frame,[x,1.107,.012],[.202,2.166,.061],.008)
    g.box(aged(m.inlay,.657),[x,1.546,.05],[.16,.881,.04],.009)
    g.box(mill,[x,.217,-.129],[.243,.19,.331],.022)
    g.beam(pewter,[x,1.74,-.124],[x,2.114,.324],.039,.073,.009)
    if(fine){
      g.box(ash,[x,1.757,.134],[.082,.103,.184],.009)
      bolt(b,[x,1.761,.226],.032)
      for(const y of [.35,.406,.932,1.037,2.102])bolt(b,[x,y,.0425],.031)
      runoff(b,[x,.407,.0425],Z,.117,.12,oxide,41+s)
    }
  }
  // The lower service cage protects a separate isolator. There is an
  // open knee space between the check-in block and the waste drawer.
  g.box(aged(tar,.756),[-.237,.516,-.215],[1.019,.75,.047],.01)
  for(let j=-1;j<=1;j++){
    const x=-.256+j*.249
    b.tube(j?oxide:blueing,[[x-.095,.792,-.131],[x-.095,.243,-.133],[x+.064,.243,-.133],[x+.064,.914,-.131]],.032,.047)
  }
  g.box(ash,[-.244,.803,-.139],[.817,.093,.11],.007)
  g.box(blueing,[0,.913,-.102],[1.824,.144,.291],.018)
  mesh(b,[-.301,.483,-.077],Z,1.122,.786,.144,aged(m.frame,.787))
  g.box(m.frame,[.53,.516,-.14],[.583,.799,.246],.016)
  cutout(b,[.525,.546,-.017],.511,.563,'Q 47',aged(m.panel,.711))
  g.box(iron,[0,1.453,-.078],[1.694,1.089,.192],.026)
  strip(b,[-.216,1.59,.026],4,aged(m.inlay,.618))
  strip(b,[-.216,1.151,.026],4,aged(m.panel,.697))
  plate(b,[.576,1.376,.077],.418,.877,.216,aged(m.panel,.708),.036)
  reader(b,[.569,1.514,.185],.325,'SHIFT','22')
  punch(b,[.574,1.152,.185],'44',.253)
  g.box(aged(m.frame,.671),[0,1.956,-.041],[1.718,.268,.283],.018)
  flaps(b,[-.317,1.957,.1],.145,'NIGHT')
  g.box(coal,[.397,1.957,.099],[.639,.168,.056],.011)
  letters(b,'04 50',[.397,1.957,.1284],.097,m.glow)
  web(b,mill,0,2.193,.054,[[2.086,-.464],[2.233,.163],[2.164,.5],[2.108,.522]])
  g.box(aged(m.trim,.789),[0,2.116,.515],[2.221,.081,.073],.013)
  if(fine){
    for(let i=-3;i<=3;i++)web(b,ash,i*.311,.028,.024,[[2.108,-.442],[2.265,.163],[2.191,.503]])
    harness(b,[-.902,1.956,-.193],[.883,2.118,-.124],.481,webbing,3,.014)
    scuffs(b,[-.814,.93,.0435],X,Z,1.511,.017,42,nickel,21)
    runoff(b,[0,2.141,.5515],Z,2.122,.057,aged(scale,.718),4,41)
    boltSet(b,[.576,1.376,.185],.342,.801,.019)
  }
}

function assignments(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.073,1.74,.833,.217,aged(blueing,.811))
  g.box(m.frame,[0,.619,-.138],[1.073,.893,.547],.091)
  for(const s of sides){
    const x=.589*s
    cheek(b,aged(m.panel,.796),x,.344,[
      [.164,-.296],[.281,.256],[1.668,.343],[2.178,.231],[2.216,-.189],[1.794,-.387],[.511,-.407],
    ])
    g.box(m.inlay,[x,.508,.023],[.389,.343,.552],.031)
    g.box(iron,[x,.499,.296],[.362,.135,.078],.013)
    g.box(m.glow,[x,.501,.335],[.243,.014,.011])
    if(fine){
      patch(b,[.761*s,1.321,-.087],[s,0,0],.416,.571,aged(iron,.829))
      runoff(b,[.761*s,1.928,-.094],[s,0,0],.334,.259,aged(m.panel,.529),s+27,21)
    }
  }
  g.box(aged(m.inlay,.653),[0,1.671,-.009],[1.894,1.141,.59],.094)
  plate(b,[0,1.718,.271],1.814,.977,.173,blueing,.087)
  g.box(aged(m.panel,.936),[0,2.148,.237],[1.933,.237,.562],.063)
  g.box(iron,[0,2.104,.489],[1.603,.103,.089],.021)
  g.box(m.glass,[0,2.102,.533],[1.387,.083,.027],.009)
  letters(b,'DISPATCH',[0,2.103,.548],.063,m.signal)
  const rows=[['REFIT','06 25'],['HAUL','08 10'],['LIFT','11 44']]
  for(const [i,row] of rows.entries()){
    const y=1.912-.219*i
    g.box(iron,[0,y,.35],[1.672,.203,.058],.014)
    g.box(m.glass,[-.352,y,.38],[.821,.164,.038],.009)
    letters(b,row[0],[-.374,y,.4005],.109,i===1?m.signal:aged(linen,1.17))
    flaps(b,[.405,y,.377],.132,row[1])
    g.box(i===1?m.glow:ash,[-.791,y,.389],[.021,.132,.03])
  }
  g.box(m.frame,[0,1.114,.024],[1.801,.294,.67],.044)
  g.box(aged(m.panel,.843),[0,1.103,.338],[1.638,.33,.242],.059)
  for(const s of sides){
    const x=.506*s
    g.box(m.frame,[x,1.115,.454],[.431,.212,.102],.022)
    label(b,[x,1.169,.505],.279,.057,s<0?'CLIP':'OPEN',ash,linen)
    slip(b,[x,1.089,.499],.194)
  }
  g.box(m.glass,[0,1.121,.447],[.417,.156,.061],.012)
  letters(b,'M2',[0,1.124,.479],.107,m.signal)
  vent(b,[0,.537,.1355],.619,.343,aged(iron,.735),7)
  if(fine){
    g.box(iron,[0,1.681,-.309],[1.55,.834,.107],.019)
    patch(b,[0,1.666,-.3625],[0,0,-1],1.24,.678,aged(m.inlay,.686))
    for(const s of sides)runoff(b,[s*.509,1.01,.459],Z,.31,.22,aged(m.panel,.619),47+s,16)
  }
}

function gantry(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.074,2.089,.751,.153,oxide)
  for(const s of sides){
    const x=.918*s
    arch(b,aged(iron,.762),[[x,.103],[x*.767,1.658],[x*1.067,2.29]],-.186,.137,.201)
    g.box(aged(m.panel,.524),[x,.319,-.097],[.237,.398,.489],.034)
    g.beam(m.trim,[x,.414,.105],[s*.677,1.789,-.174],.052,.091,.007)
    g.pipe(iron,[x,.388,-.312],[s*.821,1.811,-.167],.031,10)
    plank(b,pewter,[x*.89,.785],[s*.409,1.217],-.161,.062,.071)
    tube(aged(m.trim,.752),[[.758*s,1.554,-.151],[.992*s,2.161,.396],[.987*s,2.269,-.193]],.034,.113)
    if(fine){
      bolt(b,[x,.314,.1475],.041)
      harness(b,[x*.785,1.887,-.149],[.943*s,2.102,.279],.112,tar,2,.013)
    }
  }
  g.box(mill,[0,1.153,-.124],[1.593,.147,.194],.011)
  g.box(aged(m.inlay,.651),[0,2.164,-.13],[2.158,.182,.251],.018)
  g.pipe(pewter,[-1.072,2.059,.081],[1.072,2.059,.081],.037,10)
  for(let j=-1;j<=1;j++){
    const x=.578*j,y=1.652+.081*j
    g.box(aged(j===0?haze:m.inlay,.671),[x,y,.085],[.494,.611,.085],.009)
    for(const s of sides){
      const u=x+.169*s
      g.pipe(webbing,[u,y+.229,.068],[u,2.064,.095],.016,7)
      g.box(ash,[u,2.071,.021],[.063,.142,.217],.009)
      bolt(b,[u,2.072,.1295],.023)
    }
    flaps(b,[x,y+.146,.1275],.104,['OIL','M18','GAS'][j+1])
    card(b,[x,y-.118,.151],[3,0,7][j+1],.281,linen)
  }
  for(const s of sides){
    g.box(aged(iron,.689),[s*.252,1.143,-.045],[.101,.242,.196],.019)
    bolt(b,[s*.252,1.153,.053],.032)
  }
  g.box(iron,[0,.874,-.071],[.713,.582,.442],.018)
  g.box(aged(m.panel,.693),[0,.893,.141],[.692,.441,.094],.019)
  punch(b,[-.117,.913,.188],'03',.238)
  label(b,[.147,.93,.188],.221,.13,'TAG',linen,tar,true)
  harness(b,[-.834,.779,-.144],[-.289,1.029,-.15],.297,oxide,3,.022)
  harness(b,[.765,1.142,-.157],[.262,.813,-.193],.264,tar,2,.013)
  for(let j=0;j<7;j++){
    const z=-.351+j*.128,y=2.279-j*.021
    web(b,j%2?mill:ash,0,2.223,.024,[[y,z-.061],[y+.067,z+.049]])
  }
  for(const s of sides)g.beam(iron,[s*.809,2.307,-.41],[s*.808,2.167,.491],.057,.084)
}

export function shifts(b:Bench){
  if(b.theme==='alpine')roster(b)
  else if(b.theme==='ice')assignments(b)
  else gantry(b)
}
