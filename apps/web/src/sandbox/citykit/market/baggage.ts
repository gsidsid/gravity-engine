import { type V, X, Y, Z } from '../../vessel/geometry'
import { asset } from '../asset.ts'
import { type Bench, bench, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, nickel, scuffs, vent } from './fabrication.ts'
import { cutout, extract, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { bins, signCase, sill, truss, workBar } from './trade.ts'
import { dial } from './service.ts'

const benchHeight=.84

function cargoDeck(b:Bench){
  const {g,m,theme,fine}=b
  const top=theme==='badlands'?m.trim:theme==='ice'?m.panel:m.inlay
  // Side receiver plates keep clamping loads away from the conveyor.
  for(const [x,w] of [[-.817,.97],[.798,1.136]]){
    sill(b,[x,benchHeight-.02,0],w,.974,aged(top,.767))
    g.box(blueing,[x,.827,-.021],[w-.081,.026,.868],.009)
    if(fine){
      for(const s of sides)for(const t of sides)bolt(b,[x+s*(w*.5-.061),.82,t*.456],.033,Y)
      scuffs(b,[x-w*.416,.827,.413],X,Z,w*.847,.009,18+x,aged(ash,.866),13)
    }
  }
  g.box(tar,[-.041,.672,-.013],[.633,.127,.973],.016)
  for(let i=-4;i<=4;i++){
    const z=i*.103
    const stock=i%3===0?pewter:nickel
    g.pipe(aged(stock,.862),[-.323,.776,z],[.222,.776,z],.046,fine?16:9)
    if(fine)g.pipe(aged(mill,.818),[-.08,.776,z],[-.03,.776,z],.0465,9)
  }
  g.box(aged(m.frame,.727),[-.043,.639,.454],[.632,.271,.093],.014)
  flaps(b,[-.07,.645,.501],.134,'089')
  push(b,[.173,.624,.501],.048,m.accent)
}

function brake(b:Bench){
  weighArm(b)
  const {g,m,fine}=b
  for(const x of [-1.182,-.49,.374,1.197]){
    shoe(b,x,0,.276,.894,.136,mill)
    g.box(aged(iron,.85),[x,.374,.002],[.106,.661,.665],.017)
    g.box(pewter,[x,.671,.01],[.231,.089,.859],.011)
  }
  truss(b,-.012,.446,-.25,2.519,.363)
  g.pipe(aged(m.inlay,.866),[-1.231,.349,.196],[1.265,.349,.197],.026,9)
  g.box(mill,[.036,.422,.195],[.912,.293,.284],.021)
  mesh(b,[.033,.418,.339],Z,.891,.277,.06)
  for(const s of sides){
    g.box(aged(m.panel,.729),[s*.82,.611,.186],[.536,.157,.459],.017)
    capHook(b,[s*.819,.608,.4155],.193,.076)
  }
  if(fine){
    g.pipe(ash,[.218,.348,.197],[.178,.098,.417],.021,9)
    g.box(aged(m.trim,.761),[.193,.1,.433],[.241,.037,.174],.009)
    harness(b,[-.461,.546,-.176],[.411,.416,-.149],.237,oxide,2,.013)
  }
}

function jacket(b:Bench){
  airGate(b)
  const {g,m,fine}=b
  shoe(b,0,0,2.713,.981,.135,blueing)
  g.box(aged(m.inlay,.698),[.043,.437,-.049],[2.437,.617,.787],.089)
  for(const s of sides){
    const x=.932*s
    g.box(aged(m.panel,.859),[x,.411,-.021],[.811,.639,.929],.076)
    vent(b,[x,.357,.444],.599,.346,m.inlay,8)
    g.box(mill,[x,.595,.444],[.347,.073,.023],.007)
    label(b,[x,.596,.4555],.267,.052,s>0?'STRAP':'DIE',linen,tar,true)
  }
  cutout(b,[-.025,.375,.283],.479,.44,'S12')
  if(fine){
    for(let i=0;i<6;i++)g.box(aged(iron,.844),[.022+(i-2.5)*.119,.381,-.442],[.042,.337,.089],.013)
  }
}

function binsAndRejects(b:Bench){
  vacuum(b)
  const {g,m,fine,tube}=b
  g.box(aged(oxide,.896),[0,.067,-.007],[2.657,.134,.881],.018)
  for(const [x,w] of [[-.811,.809],[.868,.896]]){
    bins(b,[x,.12,-.011],w,.837,3,aged(m.inlay,.802))
    if(fine)for(let j=0;j<3;j++)g.box(aged(m.trim,.763),[x+w*.333,.167+j*.198,.433],[.091,.023,.047],.005)
  }
  g.box(ash,[.022,.199,-.126],[1.079,.143,.468],.017)
  g.box(mill,[.019,.398,-.313],[.789,.537,.181],.021)
  g.box(aged(m.panel,.669),[.021,.361,.013],[.69,.231,.754],.014)
  g.box(tar,[.021,.373,.385],[.473,.119,.043],.009)
  g.box(haze,[.008,.337,.417],[.503,.045,.117],.008)
  if(fine){
    label(b,[.033,.218,.108],.249,.071,'REJECT',linen,tar,true)
    tube(ash,[[.43,.301,.19],[.34,.271,.033],[.297,.136,-.367]],.019,.051)
  }
}

// All local coordinates leave both service volumes empty above the
// receiver plates. The high sign can be read over a standing queue.
function weighArm(b:Bench){
  const {g,m,n,fine,tube}=b
  g.box(aged(iron,.79),[-1.232,.189,-.489],[.579,.183,.569],.014)
  g.box(mill,[-1.408,.358,-.656],[.291,.619,.399],.037)
  g.box(aged(m.inlay,.672),[-1.417,1.404,-.703],[.192,2.079,.187],.017)
  g.box(aged(iron,.761),[-1.429,1.482,-.772],[.081,1.986,.123],.011)
  for(const h of [.691,1.604,2.132]){
    g.box(aged(m.frame,.81),[-1.417,h,-.702],[.251,.106,.232],.014)
    boltSet(b,[-1.417,h,-.586],.169,.041,.019)
  }
  g.beam(ash,[-1.419,1.713,-.711],[-.574,2.263,-.733],.087,.094,.009)
  g.box(aged(mill,.814),[-.649,2.328,-.703],[1.893,.191,.206],.019)
  tube(aged(m.trim,.823),[[-1.433,2.176,-.742],[-1.446,2.524,-.755],[-.164,2.527,-.757],[-.158,2.292,-.719]],.029,.097)
  for(const x of [-1.256,-.277])g.beam(aged(iron,.811),[x,2.327,-.719],[x,2.263,.169],.071,.087,.013)
  g.box(aged(m.panel,.647),[-.778,2.26,.104],[1.367,.461,.279],.044)
  flaps(b,[-.617,2.245,.243],.183,'0187')
  dial(b,[-1.226,2.253,.247],.17)
  for(const s of sides)g.box(aged(m.trim,.756),[-.769,2.263+s*.178,.229],[.837,.027,.063],.009)
  // Suspended mercury switch and balancing masses can be reached
  // from the rear without crossing into either customer's workspace.
  g.pipe(iron,[.167,1.272,-.763],[.164,2.369,-.756],.014,9)
  for(let j=0;j<3;j++){
    const c:V=[.164,1.177+j*.084,-.763]
    g.band(aged(j===2?m.trim:iron,.764),c,-.017,.079,.114,0,.011,n,upright)
  }
  if(fine){
    harness(b,[-1.416,1.734,-.778],[.168,2.237,-.729],.433,tar,2,.011)
    g.box(ash,[-1.443,.481,-.443],[.179,.216,.067],.011)
    label(b,[-1.443,.49,-.4095],.127,.083,'KG',linen,tar,true)
    g.box(blueing,[-.812,2.098,-.034],[.723,.121,.117],.017)
    g.box(m.glow,[-.803,2.034,-.041],[.411,.021,.089],.007)
  }
}

function airGate(b:Bench){
  const {g,m,fine}=b
  // Independent side ducts keep the machine's jaws warm. The spar
  // crosses above the two open covers and carries a service light.
  const bridge=2.419
  for(const s of sides){
    const u=1.666*s
    g.box(blueing,[u,.303,-.052],[.237,.576,1.256],.069)
    g.box(aged(iron,.813),[s*1.372,.288,-.191],[.439,.261,.611],.039)
    g.box(aged(m.inlay,.742),[u,1.414,-.269],[.147,1.988,.631],.061)
    cheek(b,aged(m.panel,.838),u,.178,[[.496,-.678],[.518,-.066],[2.317,.177],[2.549,-.512]])
    g.box(aged(m.frame,.833),[u,2.369,-.129],[.199,.396,1.123],.049)
    for(let j=0;j<4;j++)g.box(aged(m.trim,.79),[u,1.832+j*.067,.113],[.166,.044,.249],.007)
    if(fine){
      vent(b,[u,.316,.569],.169,.289,aged(m.inlay,.685),5)
      g.box(aged(m.frame,.723),[u,1.281,.013],[.157,.643,.164],.017)
      boltSet(b,[u,1.289,.095],.087,.457,.023)
    }
  }
  g.box(aged(m.panel,.864),[.029,bridge,-.169],[3.324,.297,1.004],.091)
  g.box(aged(m.inlay,.769),[.044,bridge+.101,-.194],[2.328,.307,.824],.063)
  signCase(b,[.132,bridge,.303],1.681,.207,'WARM',blueing,m.signal)
  for(const s of sides)extract(b,[s*1.169,bridge,.338],.164)
  workBar(b,[.043,2.203,-.163],1.391,.229)
  if(fine){
    for(let i=-4;i<=4;i++)g.box(aged(m.trim,.718),[i*.227,2.664,-.174],[.134,.069,.584],.011)
    g.box(mill,[.081,2.393,-.566],[1.331,.241,.304],.031)
    harness(b,[-1.577,2.363,-.583],[1.586,2.372,-.531],.184,tar,2,.014)
  }
}

function vacuum(b:Bench){
  const {g,m,n,fine,tube}=b
  // Abrasive grit is drawn into the cyclone before the strap is fed.
  // Keep the hopper accessible on the approach side of the service rack.
  const x=1.062,z=-.781
  g.box(aged(m.frame,.726),[.647,.258,-.587],[1.134,.376,.607],.031)
  g.box(aged(iron,.787),[x,.678,z],[.419,1.139,.294],.019)
  g.box(aged(m.inlay,.747),[x,1.397,z],[.241,1.957,.179],.011)
  g.box(aged(oxide,.758),[-.627,.431,-.647],[1.123,.464,.555],.019)
  g.box(ash,[-.986,.861,-.753],[.144,1.417,.157],.019)
  for(let j=0;j<6;j++){
    const y=.906+.121*j
    cheek(b,aged(m.panel,j===3?.581:.709),.041,2.247,[[y,-.89],[y+.027,-.898],[y+.114,-.731],[y+.086,-.712]])
  }
  const c:V=[1.562,0,-.887]
  g.turn(aged(m.panel,.652),c,[[.472,0],[.472,.067],[.78,.137],[1.274,.164],[1.793,.171],[1.924,.139],[1.945,0]],n*2,upright)
  for(const [h,r] of [[.731,.157],[1.449,.181],[1.782,.189]])g.band(aged(iron,.81),c,h,h+.061,r,r-.056,.009,n,upright)
  g.box(mill,[1.308,.427,-.68],[.798,.31,.611],.023)
  g.box(aged(m.inlay,.773),[1.534,.482,-.372],[.297,.341,.127],.023)
  boltSet(b,[1.534,.488,-.3085],.219,.259,.031)
  tube(aged(iron,.811),[[1.564,1.879,-.888],[1.562,2.363,-.883],[-.867,1.883,-.803],[-.902,1.497,-.799]],.092,.159)
  g.box(ash,[.023,1.567,-.794],[2.141,.126,.217],.014)
  g.box(aged(m.frame,.718),[.172,1.704,-.789],[1.042,.334,.122],.014)
  flaps(b,[.177,1.724,-.731],.167,'24')
  if(fine){
    harness(b,[-.931,1.535,-.816],[.989,2.168,-.746],.329,tar,3,.014)
    g.box(aged(mill,.72),[1.56,1.248,-.731],[.256,.179,.076],.017)
    label(b,[1.56,1.251,-.693],.181,.071,'DUST',linen,tar,true)
    runoff(b,[1.546,1.238,-.693],Z,.133,.056,oxide,11,7)
  }
}

const porterBench=asset('kiosk','kiosk-porters-bench',[3.58,2.177,2.738],{
  use:'Set into a baggage gate. Bolt a claim press to the left and a strap machine to the right. Leave the centre rollers and the rear service approach clear.',
  clearance:[.314,.798,1.493,.663],
  sockets:[
    {name:'press-rail',at:[-.817,benchHeight,-.043],normal:Y},
    {name:'tag-rail',at:[.798,benchHeight,-.081],normal:Y},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  cargoDeck(b)
  if(theme==='alpine')brake(b)
  else if(theme==='ice')jacket(b)
  else binsAndRejects(b)
})

export const baggage=[porterBench]
