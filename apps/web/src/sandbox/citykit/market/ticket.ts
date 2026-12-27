// Take-a-number station. The same ticket cassette can plug into a building's
// service counter, a steam-line casting or an insulated pedestal.
import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Bench, forward, sides, coal, steel, upright, web } from './craft.ts'
import { aged, ash, bolt, boltSet, blueing, brass, iron, label, nickel, plate, scuffs, vent } from './fabrication.ts'
import { harness, linen, mill, oxide, patch, runoff, pewter, scale, tar } from './salvage.ts'
import { letters } from './signs.ts'
import { arch } from './architecture.ts'
import { cheek, flaps, punch, push, shoe } from './machinery.ts'

function cassette(b:Bench){
  const {g,m,fine}=b
  g.box(aged(m.frame,.868),[0,1.141,.01],[.57,.686,.375],.042)
  g.box(coal,[0,1.156,.182],[.551,.619,.084],.031)
  plate(b,[0,1.154,.225],.544,.598,.047,m.panel,.031)
  flaps(b,[0,1.309,.2485],.127,'217',tar,linen)
  letters(b,'TAKE ONE',[0,1.178,.2501],.04,linen)
  punch(b,[-.067,1.076,.2485],'219')
  push(b,[.136,1.066,.2485],.047,aged(m.accent,.852))
  label(b,[.134,.955,.2485],.154,.058,'Q19',linen,tar,true)
  // Descending chute catches a dropped number. Its short return lip
  // folds over a wire core so the edge never catches clothing.
  web(b,aged(steel,.817),0,.422,.014,[[.952,.24],[.886,.24],[.867,.364],[.895,.374]])
  g.pipe(iron,[-.216,.894,.374],[.216,.894,.374],.009,8)
  for(const s of sides)cheek(b,iron,s*.209,.016,[[.882,.24],[.871,.361],[.892,.369],[.93,.241]])
  if(!fine)return
  runoff(b,[.144,1.021,.2485],Z,.052,.037,aged(m.panel,.437),34,7)
  runoff(b,[0,.955,.2485],Z,.235,.091,aged(m.panel,.551),17,12)
  boltSet(b,[0,1.159,.2485],.467,.527,.018)
  scuffs(b,[-.203,1.005,.2485],X,Z,.187,.014,2,nickel,9)
  g.box(ash,[0,1.211,-.177],[.459,.286,.038],.009)
  for(let i=-2;i<=2;i++)g.box(iron,[0,1.222+i*.042,-.195],[.319,.031,.031],.006)
  for(const s of sides){
    const x=.252*s
    g.box(m.trim,[x,1.051,.218],[.061,.11,.038],.006)
    g.pipe(pewter,[x,.983,.242],[x,1.114,.242],.013,8)
  }
}

function bell(b:Bench,[x,y,z]:V){
  const {g,n,fine}=b
  const c:V=[x,y,z]
  g.band(iron,c,-.108,-.016,.097,0,.009,n,forward)
  g.turn(aged(brass,.695),c,[[-.043,.131],[-.017,.132],[.025,.114],[.055,.08],[.071,.031],[.071,0]],n,forward)
  g.band(aged(nickel,.765),c,-.053,-.031,.138,.121,.004,n,forward)
  g.pipe(brass,[x,y,z+.062],[x,y,z+.085],.014,8)
  g.box(blueing,[x+.153,y-.094,z-.052],[.083,.072,.127],.012)
  g.pipe(nickel,[x+.152,y-.088,z-.004],[x+.153,y-.013,z-.017],.011,8)
  g.pipe(pewter,[x+.153,y-.026,z-.017],[x+.153,y+.013,z-.017],.024,9)
  if(fine)bolt(b,[x,y,z+.085],.019)
}

function castStand(b:Bench){
  const {g,m,n,fine,tube}=b,c:V=[0,0,-.094]
  g.turn(mill,c,[[0,0],[0,.262],[.036,.262],[.079,.209],[.081,.139],[.139,.129],[.167,.084],[.795,.084],[.835,.129],[.881,.129],[.881,0]],n,upright)
  g.band(aged(m.trim,.749),c,.153,.192,.11,.078,.008,n,upright)
  for(const s of sides){
    arch(b,m.frame,[[.269*s,1.551],[.315*s,1.667],[.315*s,1.798]],.006,.043,.078)
    g.pipe(iron,[s*.188,.052,-.092],[s*.188,.086,-.092],.032,9)
    bolt(b,[s*.188,.086,-.092],.039,Y)
    g.beam(m.frame,[0,.466,-.096],[s*.228,.837,-.094],.057,.061,.006)
    g.box(m.inlay,[s*.293,1.183,-.054],[.076,.817,.343],.006)
    g.box(aged(m.frame,.811),[s*.291,.835,-.054],[.093,.101,.374],.011)
    g.box(iron,[s*.291,1.497,-.052],[.095,.105,.369],.009)
    g.box(m.trim,[s*.29,1.496,.134],[.057,.053,.023],.009)
    bolt(b,[s*.29,1.496,.1455],.028)
  }
  g.box(aged(m.panel,.71),[0,1.564,-.113],[.579,.256,.133],.021)
  bell(b,[-.034,1.605,.034])
  web(b,m.frame,0,.754,.034,[[1.69,-.348],[1.813,.046],[1.753,.339],[1.698,.35]])
  tube(blueing,[[0,.337,-.149],[0,.413,-.262],[0,1.457,-.262],[0,1.511,-.134]],.024,.071)
  g.band(aged(iron,.846),c,.271,.362,.096,.081,.008,n,upright)
  g.box(blueing,[0,.318,-.001],[.122,.085,.047],.01)
  label(b,[0,.316,.0225],.107,.046,'M14',linen,tar,true)
  if(fine){
    harness(b,[-.21,.847,-.151],[.11,.922,-.16],.231,tar,2,.009)
    g.box(coal,[0,.668,-.242],[.066,.104,.071],.006)
    g.pipe(ash,[0,.67,-.286],[0,.671,-.129],.015,8)
    g.box(aged(m.trim,.798),[0,1.699,.35],[.745,.036,.054],.007)
    for(const s of sides){
      patch(b,[s*.331,1.161,-.065],[s,0,0],.241,.226,aged(m.inlay,.775))
      bolt(b,[s*.29,.836,.133],.027)
    }
  }
}

function hotShell(b:Bench){
  const {g,m,fine}=b
  shoe(b,0,-.058,.702,.581,.166,blueing)
  g.loft(m.frame,[[.124,.244,.29,.021,-.068],[.371,.225,.289,.027,-.072],[.628,.181,.257,.036,-.11],[1.496,.181,.25,.041,-.119]],undefined,upright)
  for(const s of sides){
    const x=s*.301
    cheek(b,aged(m.panel,.832),x,.116,[[.202,-.268],[.251,.067],[.823,.286],[1.541,.282],[1.593,-.098],[1.536,-.289],[.682,-.304]])
    web(b,m.inlay,x,.089,.021,[[.242,.068],[.821,.288],[1.538,.284],[1.594,-.086]])
    for(const v of [.922,1.403]){
      g.box(coal,[x,v,.285],[.055,.137,.041],.008)
      g.box(m.glow,[x,v,.306],[.016,.101,.006])
    }
    g.box(m.frame,[s*.257,.221,-.071],[.116,.152,.273],.029)
    g.box(aged(m.panel,.679),[s*.356,1.168,-.031],[.026,.572,.368],.014)
    patch(b,[s*.369,1.181,-.026],[s,0,0],.267,.477,aged(m.panel,.802))
    if(fine)patch(b,[s*.359,.643,-.073],[s,0,0],.192,.286,aged(m.panel,.789))
  }
  g.box(aged(m.panel,.952),[0,1.559,-.003],[.762,.186,.672],.063)
  g.box(iron,[0,1.572,.322],[.62,.081,.04],.011)
  g.box(coal,[0,1.576,.343],[.546,.067,.023],.007)
  letters(b,'BAY 4',[0,1.579,.356],.049,m.signal)
  runoff(b,[0,.433,.1665],Z,.266,.097,tar,39)
  for(const s of sides)runoff(b,[s*.3,1.329,.2945],Z,.078,.281,tar,57+s)
  g.box(m.inlay,[0,.559,.071],[.431,.454,.191],.026)
  vent(b,[0,.567,.1665],.325,.217,iron,5)
  label(b,[0,.404,.1665],.23,.061,'HEAT',linen,tar,true)
}

function spoolStand(b:Bench){
  const {g,n,m,tube,fine}=b
  shoe(b,0,-.041,.649,.614,.112,oxide)
  g.box(aged(m.panel,.613),[0,.221,-.068],[.523,.251,.41],.022)
  plate(b,[0,.222,.138],.363,.179,.023,aged(oxide,.619),.013)
  boltSet(b,[0,.222,.1495],.316,.124,.023)
  label(b,[.052,.222,.1495],.151,.064,'DRV',scale,tar,true)
  g.pipe(iron,[-.101,.218,.14],[-.101,.218,.169],.039,9)
  g.pipe(coal,[-.101,.218,.163],[-.101,.218,.18],.024,9)
  // Dust-tight supply reel seals directly against the case through a
  // rising strip of paper. The open rail leaves the rewind spindle free.
  const reel:V=[0,.548,-.029]
  g.band(aged(linen,.77),reel,-.154,.154,.177,0,.009,n)
  g.pipe(iron,[-.336,.548,-.029],[.336,.548,-.029],.037,10)
  web(b,linen,0,.247,.007,[[.497,.143],[.558,.148],[.804,.067]])
  for(const s of sides){
    g.band(pewter,reel,.163*s-.013,.163*s+.013,.207,0,.005,n)
    g.box(mill,[s*.291,.572,-.082],[.071,.659,.131],.009)
    const pin:V=[s*.31,.548,-.029]
    g.pipe(m.trim,pin,[s*.362,.548,-.029],.071,n,.052)
    bolt(b,[s*.362,.548,-.029],.038,[s,0,0])
    tube(aged(m.trim,.715),[[s*.213,.282,-.193],[s*.353,.57,-.296],[s*.353,1.503,-.302],[s*.354,1.578,.291]],.027,.08)
    g.beam(iron,[s*.263,1.324,-.136],[s*.353,1.298,-.299],.056,.037)
    if(fine){
      for(const t of sides)g.box(aged(m.trim,.886),[s*.298,.704+t*.023,-.032],[.086,.019,.067],.005)
      patch(b,[s*.285,1.301,.031],[s,0,0],.217,.232,aged(m.inlay,.872))
    }
  }
  g.box(aged(m.inlay,.879),[0,1.482,-.082],[.663,.104,.458],.016)
  for(const s of sides)web(b,iron,s*.34,.069,.042,[[1.54,-.316],[1.618,.312]])
  for(let i=0;i<6;i++){
    const z=i*.121-.293,y=1.541+i*.015
    web(b,i%3?ash:scale,0,.799-i*.002,.017,[[y,z-.062],[y+.044,z+.062],[y+.023,z+.073]])
  }
  harness(b,[-.137,.976,-.168],[-.352,.923,-.299],.263,oxide,2,.011)
}

export function numbers(b:Bench){
  cassette(b)
  if(b.theme==='alpine')castStand(b)
  else if(b.theme==='ice')hotShell(b)
  else spoolStand(b)
}
