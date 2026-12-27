// Alterations shop. Finished rolls leave by the rear left service door.
// The customer side has a working space in front of the cutting table and
// a narrow receiving counter on the right. All fabric hangs from hardware.
import { X, Z } from '../../vessel/geometry'
import { type Bench, sides, web, coal, steel } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, capHook, iron, label, nickel, scuffs, vent } from './fabrication.ts'
import { cutout, downpipe, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { arch, bow, clothRoof, endWall } from './architecture.ts'
import { deck, rear, pendant } from './structure.ts'
import { bins, casting, signCase, sill, truss, workBar } from './trade.ts'
import { canvas, cone, denim, needleTable, sail, stackRolls, textile, threads } from './thread.ts'
import { tapeWelder, winder } from './seamLine.ts'
import { drape } from './domestic.ts'
import { orderRail, serviceBin } from './orders.ts'
import { cheek } from './machinery.ts'

function linePress(b:Bench){
  const {g,m,fine,n}=b
  g.box(aged(m.frame,.765),[1.478,.431,.524],[1.066,.694,.684],.016)
  bins(b,[1.471,.118,.662],1.04,.539,4,aged(m.panel,.771),2)
  sill(b,[1.472,1.034,.651],1.26,.927,pewter)
  g.box(ash,[1.696,1.426,.378],[.237,.941,.164],.017)
  g.pipe(aged(iron,.778),[1.609,1.703,.398],[1.894,1.708,.397],.119,n)
  g.beam(mill,[1.74,1.716,.392],[1.49,1.549,.711],.103,.09,.011)
  g.box(m.frame,[1.532,1.52,.679],[.903,.137,.567],.022)
  g.box(aged(m.trim,.747),[1.535,1.461,.681],[.876,.048,.542],.014)
  g.box(blueing,[1.513,1.09,.633],[.921,.13,.662],.023)
  g.box(denim,[1.523,1.176,.642],[.763,.053,.59],.026)
  g.box(aged(sail,.729),[1.542,1.217,.618],[.71,.061,.596],.019)
  g.pipe(iron,[1.722,1.707,.436],[1.01,1.741,.971],.021,9)
  g.pipe(canvas,[1.177,1.733,.839],[1.011,1.747,.987],.039,n)
  g.box(iron,[1.312,1.517,.962],[.333,.101,.042],.011)
  label(b,[1.312,1.516,.983],.248,.063,'PRESS',linen,tar,true)
  if(fine){
    boltSet(b,[1.312,1.517,.983],.287,.069,.015)
    harness(b,[1.762,1.782,.341],[1.794,.801,.232],.219,tar,2,.013)
    capHook(b,[1.525,1.081,.959],.416,.143)
  }
}

function converter(b:Bench){
  const {g,m,fine}=b
  // Flying side shear. The guide roller and the cloth package project
  // beyond the front of the platform, leaving clearance for offcuts.
  for(const s of sides){
    const x=1.419+s*.552
    arch(b,aged(m.frame,.789),[[x-.09,.102],[x,.529],[x,1.963]],.496,.101,.379)
    g.box(iron,[x,.153,.509],[.291,.129,.629],.023)
    g.pipe(pewter,[x,1.579,.481],[x,1.582,.86],.078,9)
    bolt(b,[x,1.582,.86],.047)
  }
  g.box(aged(m.inlay,.74),[1.421,.649,.654],[1.166,.618,.637],.041)
  g.box(iron,[1.427,.688,.949],[.941,.398,.082],.013)
  vent(b,[1.403,.659,.99],.681,.196,pewter,5)
  g.box(aged(m.panel,.789),[1.421,1.035,.808],[1.408,.261,.968],.067)
  g.box(blueing,[1.419,1.122,1.274],[1.106,.097,.103],.013)
  g.box(m.glow,[1.419,1.128,1.319],[.923,.018,.034])
  textile(b,[1.417,1.581,.814],.997,.194,aged(sail,.79))
  g.pipe(mill,[.806,1.582,.811],[2.026,1.582,.811],.041,10)
  web(b,sail,1.441,.744,.014,[[1.643,.991],[1.209,1.031],[1.181,1.359],[.929,1.391]])
  g.box(haze,[1.403,1.791,.461],[1.273,.284,.479],.041)
  g.box(blueing,[1.411,1.852,.689],[.648,.127,.077],.014)
  label(b,[1.417,1.851,.7275],.343,.073,'CUT 21',linen,tar,true)
  if(fine){
    g.box(iron,[1.416,1.235,1.073],[1.284,.083,.137],.011)
    g.box(coal,[1.416,1.207,1.113],[1.217,.042,.166],.006)
    scuffs(b,[.968,1.251,1.1415],X,Z,.896,.018,7,nickel,9)
  }
}

function pedalLoom(b:Bench){
  const {g,m,fine,n}=b
  for(const s of sides){
    const x=1.423+.571*s
    cheek(b,aged(m.panel,.543),x,.131,[[.093,.279],[.114,1.069],[.663,1.121],[1.542,.453],[1.53,.327]])
    g.box(iron,[x,.159,.673],[.253,.14,1.137],.016)
    g.box(aged(m.trim,.589),[x,1.11,.739],[.161,.129,.754],.009)
    g.beam(ash,[x,1.446,.402],[x,1.852,.268],.079,.103)
  }
  g.pipe(aged(m.trim,.729),[.722,1.638,.332],[2.104,1.639,.339],.078,n)
  textile(b,[1.417,1.638,.336],.921,.169,denim)
  g.pipe(mill,[.77,.669,1.087],[2.119,.669,1.087],.091,n)
  textile(b,[1.431,.669,1.087],.943,.159,canvas)
  g.box(iron,[1.413,1.129,.772],[1.121,.097,.176],.013)
  const count=fine?36:13
  for(let i=0;i<count;i++){
    const x=.994+i*.834/(count-1)
    const material=i%4===1?ash:aged(linen,.686)
    g.pipe(material,[x,1.638,.434],[x,1.187,.791],.005,5)
    g.pipe(material,[x,1.19,.791],[x,.713,1.179],.005,5)
    g.pipe(iron,[x,.983,.762],[x,1.289,.77],.007,5)
  }
  g.box(aged(m.trim,.668),[1.413,1.269,.77],[1.016,.046,.059],.011)
  g.box(mill,[1.413,1.011,.769],[1.027,.059,.064],.011)
  web(b,ash,1.346,.437,.041,[[.127,.393],[.326,.769],[.441,.849]])
  g.beam(iron,[1.372,.355,.802],[1.412,1.024,.769],.038,.026)
}

function arcade(b:Bench){
  const {g,m,n,fine}=b
  for(const s of sides){
    const x=s*2.237
    casting(b,[x,.067,-.872],.397,2.88,1.89,ash)
    casting(b,[x,.078,1.183],.363,2.213,.52,aged(haze,.641))
    arch(b,aged(iron,.731),[[x,.108],[x,2.131],[s*1.869,2.741]],1.538,.141,.187)
    g.box(aged(m.inlay,.776),[x,2.393,-.153],[.357,.194,3.157],.033)
    g.box(ash,[x,.539,.359],[.314,.913,1.372],.021)
    g.pipe(aged(m.trim,.674),[x,.581,.167],[x,2.774,.172],.061,n)
    g.box(mill,[x,2.926,-.867],[.501,.102,1.964],.011)
    g.pipe(aged(m.trim,.771),[s*2.463,.144,-1.226],[s*2.463,2.951,-1.211],.047,n)
    if(fine)patch(b,[s*2.4355,1.441,-.604],[s,0,0],.772,1.261,aged(m.frame,.689))
    if(fine)mesh(b,[x,1.631,.542],[s,0,0],1.01,1.503,.127,aged(iron,.734))
  }
  const curve=bow(0,1.982,2.228,1.427,fine?24:12)
  arch(b,aged(ash,.913),curve,-.135,.207,3.319)
  for(const z of [-1.724,-.997,-.226,.515,1.247]){
    arch(b,aged(iron,.721),curve.slice(1,-1),z,.271,.093)
    if(fine){
      const portion=curve.slice(3,-3).map(([x,y]):[number,number]=>[x*1.015,1.982+(y-1.982)*1.027])
      arch(b,aged(pewter,.856),portion,z,.208,.037)
    }
  }
  arch(b,aged(m.frame,.711),curve.slice(1,-1),1.514,.254,.237)
  endWall(b,mill,curve.slice(fine?5:3,fine?-5:-3),-1.741,.134)
  for(let j=1;j<curve.length-1;j+=2){
    const [x,y]=curve[j]
    g.box(aged(pewter,.711),[x,y,1.638],[.167,.236,.083],.019)
    bolt(b,[x,y,1.6795],.054)
  }
  g.box(mill,[0,2.793,-.032],[3.581,.136,3.135],.017)
  signCase(b,[-.351,2.731,1.596],2.372,.284,'WORK CLOTH',aged(m.panel,.693),m.glow)
  g.box(aged(m.inlay,.753),[0,3.104,1.517],[1.127,.461,.187],.013)
  vent(b,[0,3.105,1.616],.921,.378,aged(m.trim,.627),5)
  downpipe(b,-2.428,.947,.117,2.522,.069)
  harness(b,[-2.232,2.217,1.407],[.534,2.854,1.562],.211,tar,2,.021)
  linePress(b)
}

function railcar(b:Bench){
  const {g,m,fine}=b
  const arc:[number,number][]=[[-2.217,.093],[-2.194,2.068],[-1.783,2.687],[-.826,2.891],[1.988,2.898],[2.267,2.714],[2.271,.096]]
  arch(b,aged(m.inlay,.738),arc,-.128,.266,3.379)
  arch(b,m.panel,arc.slice(1,6),1.54,.348,.244)
  arch(b,aged(iron,.757),arc.slice(1,6).map(([x,y])=>[x,y-.023]),1.671,.206,.069)
  for(const s of sides){
    const x=2.242*s
    g.box(aged(m.panel,.817),[x,1.145,.002],[.369,2.167,3.573],.131)
    g.box(mill,[x,.323,-.018],[.427,.393,3.635],.066)
    g.box(aged(m.inlay,.641),[x,1.46,1.746],[.262,1.382,.209],.061)
    g.box(m.glow,[x,1.521,1.849],[.036,.714,.017])
    if(fine){
      g.pipe(aged(m.trim,.614),[s*2.449,.673,-1.619],[s*2.449,.673,1.657],.047,9)
      g.box(iron,[s*2.426,2.036,-.036],[.074,.107,3.051],.017)
      for(const z of [-.911,.492])patch(b,[s*2.4265,1.413,z],[s,0,0],1.078,.917,aged(m.panel,.736))
      bolt(b,[x,.316,1.7995],.078)
    }
  }
  g.box(aged(m.frame,.823),[.147,2.849,.008],[3.717,.203,3.259],.027)
  g.box(mill,[.972,3.154,-.128],[2.033,.642,2.109],.084)
  g.box(aged(m.panel,.796),[.958,3.234,-.113],[2.189,.512,2.231],.071)
  for(const x of [.462,1.381])extract(b,[x,3.17,1.017],.261)
  for(const x of [-1.02,-.537]){
    g.box(aged(m.inlay,.818),[x,2.974,-.151],[.438,.313,2.614],.021)
    g.box(ash,[x,3.105,-.167],[.369,.139,1.417],.009)
  }
  signCase(b,[-.433,2.657,1.648],1.973,.364,'ALTER',blueing,m.signal)
  g.box(m.frame,[1.398,2.764,1.716],[.909,.174,.131],.009)
  label(b,[1.398,2.778,1.7815],.639,.141,'08 C',linen,tar,true)
  converter(b)
}

function tent(b:Bench){
  const {g,m,fine,tube}=b
  g.box(blueing,[0,2.826,-.719],[4.367,.181,2.339],.014)
  for(const s of sides){
    const x=2.201*s
    g.box(aged(m.panel,.573),[x,.464,-.083],[.296,.743,3.438],.027)
    for(const z of [-1.58,1.187]){
      g.box(iron,[x,1.765,z],[.122,3.373,.149],.014)
      g.box(aged(m.inlay,.778),[x,.944,z],[.166,.132,.187],.009)
      g.pipe(aged(m.trim,.687),[x,2.349,z],[x,3.663,z],.077,9)
    }
    g.beam(mill,[x,.734,-1.596],[x,2.714,1.177],.051,.112)
    mesh(b,[x,1.457,-.084],[s,0,0],2.89,1.331,.147,ash)
    tube(aged(m.trim,.668),[[x,1.526,1.172],[x,2.653,1.831],[x,3.631,1.13]],.041,.14)
    if(fine)patch(b,[s*2.349,.504,-.391],[s,0,0],.653,.357,aged(m.panel,.482))
  }
  truss(b,0,2.878,1.207,4.393,.374)
  truss(b,0,2.852,-1.502,4.411,.366)
  clothRoof(b,(u,t)=>[(u-.5)*(4.728+.189*t),3.692-.494*Math.sin(Math.PI*u)-.162*t-.146*Math.sin(Math.PI*t),-1.73+3.504*t],canvas,denim,pewter,17)
  for(const s of sides){
    g.beam(iron,[2.196*s,3.561,-1.681],[2.221*s,3.493,1.634],.078,.085)
    g.pipe(mill,[2.201*s,3.557,1.16],[2.423*s,3.519,1.743],.039,9)
  }
  harness(b,[-2.198,3.578,1.129],[2.198,3.571,1.132],.496,tar,3,.021)
  g.pipe(iron,[-2.309,2.836,1.642],[2.309,2.836,1.642],.038,9)
  for(const s of sides)g.beam(mill,[2.202*s,2.84,1.129],[2.232*s,2.839,1.677],.049,.052)
  signCase(b,[.81,2.682,1.648],1.88,.291,'LOOM',mill,aged(linen,1.433))
  for(const x of [-1.871,-1.429,-.911,-.415])drape(b,[x,2.829,1.642],.31,x===-1.429?.624:.453,x===-.911?denim:sail,x+2.03)
  pedalLoom(b)
}

export function stitchHouse(b:Bench){
  const {g,m,fine}=b
  deck(b,4.994,4.146)
  rear(b,2.212,-1.865,-1,aged(m.panel,.652))
  if(b.theme==='alpine')arcade(b)
  else if(b.theme==='ice')railcar(b)
  else tent(b)
  g.box(mill,[0,2.784,.074],[3.147,.094,2.597],.011)
  if(b.theme==='alpine'){
    needleTable(b)
    orderRail(b,[-1.189,2.091,1.08],1.037,['43','52','66'])
  }else if(b.theme==='ice')tapeWelder(b)
  else winder(b)
  if(b.theme==='alpine')stackRolls(b,[1.289,.1,-1.283],1.389,6)
  else if(b.theme==='ice'){
    // Keep the adhesive cartridges dry behind gasketed drawer fronts.
    g.box(aged(m.frame,.721),[1.284,.135,-1.262],[1.378,.086,.496],.014)
    bins(b,[1.284,.103,-1.213],1.339,.441,5,aged(m.panel,.686))
    g.box(m.inlay,[1.284,1.466,-1.21],[1.352,.761,.437],.021)
    vent(b,[1.298,1.312,-.994],.998,.246,iron,6)
    label(b,[1.311,1.662,-.9915],.729,.161,'STORE 06',linen,tar,true)
  }else{
    // Warp bundles hang free of the floor and the heat of the treadle.
    g.pipe(steel,[.568,1.943,-1.133],[1.926,1.943,-1.133],.026,b.n)
    for(const s of sides)g.box(iron,[1.258+s*.631,1.987,-1.224],[.092,.164,.317],.011)
    for(let j=0;j<4;j++){
      const x=.766+.321*j
      web(b,threads[1+j],x,.244,.014,[[.659+.074*j,-1.168],[1.926,-1.164],[1.976,-1.138],[1.952,-1.097],[.334+.103*j,-1.063]])
      g.box(aged(linen,.784),[x,1.289,-1.108],[.269,.091,.134],.009)
      label(b,[x,1.284,-1.041],.178,.055,'W'+(j+1),linen,tar,true)
    }
  }
  if(b.theme!=='alpine')for(const x of [.683,1.872]){
    g.box(mill,[x,1.098,-1.689],[.077,2.006,.212],.011)
    g.beam(iron,[x,1.751,-1.675],[x,2.076,-1.277],.051,.043)
    g.box(iron,[x,2.039,-1.516],[.135,.087,.391],.009)
  }
  serviceBin(b,[.239,.102,-1.157],'CUT')
  g.box(aged(m.inlay,.686),[1.307,2.067,-1.422],[1.431,.098,.473],.011)
  for(let j=0;j<7;j++)cone(b,[.712+.194*j,2.115,-1.264],.082,.221+.033*(j%3),threads[j])
  workBar(b,[.473,2.211,.491],1.172,.556)
  pendant(b,[-.803,2.207,-.383],.147,aged(m.trim,.681))
  if(fine){
    g.box(iron,[1.34,1.293,-1.589],[1.319,1.704,.203],.014)
    cutout(b,[1.329,1.644,-1.481],.677,.653,'WEFT',ash)
    g.box(mill,[1.419,2.21,-1.616],[.331,.417,.239],.018)
    runoff(b,[1.276,2.076,-1.1855],Z,.859,.049,oxide,77,16)
  }else g.box(iron,[1.291,1.838,-1.519],[1.383,.581,.159],.021)
}
