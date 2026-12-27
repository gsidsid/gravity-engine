// Lamp repair concession. A rack stores wet-service hand lamps, a
// collimating jig reads compressed search lights, and a third field station
// reconditions the long arc sticks used on desert survey fences.
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { type Bench, coal, forward, sides, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, scuffs, vent } from './fabrication.ts'
import { black, cutout, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { bins, jobs, signCase, sill } from './trade.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { zinc } from './rigging.ts'
import { cashbox } from './cashbox.ts'
import { cubic, strand } from './tailor.ts'
import { dial } from './service.ts'

const level=.918

function handlamp(b:Bench,[x,y,z]:V,finish:Coating,lit=false){
  const {g,m,fine,n,tube}=b,c:V=[x,y,z]
  g.band(aged(iron,.826),c,-.002,.041,.119,0,.009,n,upright)
  g.band(finish,c,.032,.119,.108,0,.017,n,upright)
  g.band(nickel,c,.104,.136,.117,0,.007,n,upright)
  g.turn(lit?m.glow:aged(m.glass,1.282),c,[[.131,0],[.131,.083],[.166,.091],[.318,.091],[.367,.071],[.381,0]],n,upright)
  g.turn(finish,c,[[.338,0],[.338,.09],[.356,.119],[.38,.121],[.397,.064],[.427,.041],[.428,0]],n,upright)
  g.band(iron,c,.397,.446,.047,0,.011,n,upright)
  tube(aged(brass,.781),[[x-.037,y+.414,z],[x-.052,y+.523,z],[x+.052,y+.523,z],[x+.037,y+.414,z]],.01,.038)
  for(let j=0;j<6;j++){
    const a=j*tau/6+.197
    const u=x+.101*Math.cos(a),d=z+.101*Math.sin(a)
    g.pipe(aged(iron,.722),[u,y+.121,d],[u,y+.369,d],.006,7)
  }
  if(fine){
    for(const v of [.197,.294])g.band(aged(iron,.711),c,v,v+.009,.106,.098,.002,n*2,upright)
    g.box(ash,[x,y+.072,z+.101],[.109,.068,.041],.007)
    g.pipe(black,[x,y+.074,z+.106],[x,y+.074,z+.128],.024,10)
    bolt(b,[x,y+.074,z+.128],.023)
  }
  if(lit)b.w.lamp([x,y+.239,z+.108],0xffdeb2,.59,-.31)
}

function lanterns(b:Bench){
  const {g,m,fine,tube}=b
  for(const x of [-1.353,-.39,1.334]){
    shoe(b,x,-.014,.314,1.016,.126,aged(iron,.721))
    g.box(aged(m.inlay,.662),[x,.455,-.057],[.137,.774,.677],.014)
  }
  g.box(mill,[.197,.572,-.171],[2.477,.241,.329],.021)
  bins(b,[-.913,.199,.013],.727,.674,3,aged(m.panel,.761),1)
  sill(b,[.005,level,-.007],3.107,1.106,aged(m.inlay,.742))
  g.pipe(ash,[-1.416,.267,.157],[1.389,.267,.158],.019,9)
  const z=-.189
  tube(aged(iron,.852),[[-1.44,.796,z],[-1.443,2.242,z],[.489,2.232,z],[.486,.849,z]],.049,.107)
  g.pipe(pewter,[-1.463,1.981,z],[.508,1.981,z],.021,12)
  signCase(b,[-.51,2.189,z+.064],1.361,.218,'LAMP',aged(m.frame,.683),linen)
  for(let j=0;j<4;j++){
    const x=-1.237+.419*j
    const y=1.391+.024*Math.sin(j*2.67)
    tube(aged(m.trim,.711),[[x,2.003,z-.01],[x,1.846,z],[x,1.846,z+.067],[x,1.939,z+.067]],.012,.026)
    handlamp(b,[x,y,z+.014],j===1?aged(oxide,1.041):aged(m.panel,.77),j===2)
  }
  handlamp(b,[-1.173,level,.266],haze,true)
  handlamp(b,[.372,level,.218],aged(m.inlay,.621))
  cashbox(b,[1.086,level,.197],'34')
  jobs(b,[.987,level,-.291],.703,['12','14'],.58)
  // Replacement screens and burnished reflectors, still on the paper.
  g.box(aged(linen,.724),[-.394,.934,.226],[1.013,.034,.463],.009)
  for(let i=0;i<3;i++){
    const c:V=[-.716+i*.318,.947,.211]
    g.turn(i===1?brass:nickel,c,[[0,.029],[0,.047],[.087,.117],[.099,.121],[.105,.104],[.011,.036],[.009,.029],[0,.029]],b.n,upright)
  }
  if(fine){
    harness(b,[-1.404,2.16,z-.022],[.472,2.148,z-.026],.381,tar,2,.012)
    cutout(b,[.773,.439,-.116],.593,.492,'ARC',aged(m.frame,.819))
    g.box(ash,[.784,.429,-.216],[.643,.53,.173],.023)
    strand(b,coal,cubic([.439,.477,-.193],[.241,.133,-.047],[-.3,.206,-.174],[-.451,.538,-.22],17),.019)
  }
}

function fresnel(b:Bench,[x,y,z]:V){
  const {g,n,m,fine}=b,c:V=[x,y,z]
  g.turn(aged(m.inlay,.837),c,[[-.466,0],[-.464,.187],[-.417,.237],[-.262,.281],[-.239,.381],[-.117,.439],[.264,.462],[.296,.423],[.19,.349],[.157,0]],n*2,forward)
  g.band(ash,c,.231,.317,.468,.399,.007,n*2,forward)
  g.band(nickel,c,.266,.307,.475,.449,.006,n*2,forward)
  g.band(aged(m.glass,1.152),c,.171,.299,.412,0,.013,n*2,forward)
  for(let j=0;j<(fine?8:4);j++){
    const w=fine?.041:.079,r=.393-j*w
    g.turn(j%2?aged(m.glass,1.729):aged(m.inlay,1.078),c,[[.296,r-w+.003],[.296,r],[.305,r-.003],[.319,r-.017],[.299,r-w+.005]],n*2,forward)
  }
  g.band(m.signal,c,.283,.336,.077,0,.014,n*2,forward)
  for(let j=0;j<8;j++){
    const a=tau*j/8+.39,u=x+.433*Math.cos(a),v=y+.433*Math.sin(a)
    g.box(aged(m.frame,.779),[u,v,z+.29],[.067,.066,.139],.011)
    bolt(b,[u,v,z+.3595],.028)
  }
  if(fine){
    for(let j=0;j<3;j++)g.band(aged(iron,.78),c,-.196+.14*j,-.163+.14*j,.46,.379,.011,n*2,forward)
    g.box(mill,[x,y+.44,z-.027],[.21,.119,.319],.023)
    g.box(aged(m.trim,.879),[x,y+.498,z-.031],[.147,.047,.221],.011)
  }
}

function beams(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,0,2.937,1.109,.139,blueing)
  g.box(aged(m.panel,.884),[.037,.454,.006],[2.74,.714,.936],.117)
  sill(b,[.048,level,.023],2.854,1.134,aged(m.trim,.879))
  for(const x of [.693,1.175])vent(b,[x,.458,.475],.367,.411,aged(m.inlay,.837),7)
  g.box(aged(m.inlay,.631),[-.694,.461,.46],[1.11,.466,.174],.039)
  signCase(b,[-.693,.473,.526],.951,.218,'BEAM',aged(m.frame,.737),m.signal)
  const x=.677,z=.031
  for(const s of sides){
    const u=x+s*.571
    cheek(b,aged(m.panel,.741),u,.108,[[.891,-.372],[.894,.296],[1.676,.18],[1.731,-.12]])
    g.pipe(aged(iron,.789),[u-.162,1.552,z],[u+.161,1.552,z],.106,b.n)
    g.box(ash,[u,.961,-.013],[.173,.141,.753],.021)
    g.pipe(nickel,[u+.139*s,1.552,z],[u+.193*s,1.552,z],.069,10)
    bolt(b,[u+.193*s,1.552,z],.049,[s,0,0])
  }
  fresnel(b,[x,1.552,z])
  g.box(aged(m.frame,.812),[-.402,1.387,-.261],[.647,.997,.489],.057)
  dial(b,[-.396,1.564,-.013],.218)
  flaps(b,[-.432,1.188,-.016],.116,'460')
  for(const u of [-.549,-.363,-.212])push(b,[u,1.047,-.017],.041,u<-.43?m.accent:nickel)
  tube(aged(m.inlay,.734),[[-.527,1.833,-.226],[-.536,2.172,-.224],[.633,2.178,-.227],[.642,1.834,-.214]],.053,.117)
  // A sample stop plate, screwdriver and retaining ring on the bench.
  g.box(aged(iron,.826),[-.499,.927,.295],[.497,.022,.377],.007)
  g.band(zinc,[-.377,.937,.277],-.001,.02,.103,.096,.002,b.n*2,upright)
  g.pipe(nickel,[-.639,.948,.129],[-.561,.946,.411],.009,9)
  g.pipe(aged(m.inlay,.682),[-.611,.963,.255],[-.566,.966,.436],.027,11)
  cashbox(b,[-1.087,level,.223],'89')
  handlamp(b,[-1.098,level,-.206],aged(m.panel,.883))
  if(fine){
    boltSet(b,[-.402,1.389,-.0165],.513,.854,.024)
    harness(b,[-.342,1.412,-.432],[.697,1.375,-.391],.341,tar,3,.019)
    label(b,[-.426,1.281,-.0165],.208,.056,'LUX',linen,tar,true)
    runoff(b,[-.299,.662,.474],Z,1.867,.297,aged(m.frame,.646),21,26)
  }
}

function arc(b:Bench){
  const {g,m,fine,n,tube}=b
  g.box(aged(oxide,.86),[0,.068,-.003],[3.14,.136,1.076],.021)
  for(const x of [-1.297,-.527,.479,1.281]){
    cheek(b,aged(m.panel,.641),x,.21,[[.101,-.383],[.125,.423],[.787,.312],[.826,-.287]])
    g.box(mill,[x,.198,.013],[.287,.166,.871],.011)
  }
  sill(b,[0,level,.001],3.082,1.025,aged(m.trim,.719))
  g.box(ash,[.043,.494,.122],[2.612,.343,.288],.036)
  signCase(b,[.422,.482,.263],1.257,.231,'ARC',aged(m.inlay,.711),linen)
  for(const x of [-1.308,-.653])g.box(iron,[x,1.581,-.113],[.109,1.477,.111],.013)
  for(const h of [.991,2.178]){
    g.box(aged(m.trim,.732),[-.984,h,.042],[.889,.161,.493],.029)
    g.box(mill,[-.988,h,.281],[.797,.117,.037],.008)
    boltSet(b,[-.986,h,.2995],.731,.063,.017)
  }
  for(let j=0;j<5;j++){
    const x=-1.293+.153*j
    const c:V=[x,0,.094]
    g.band(j===2?m.glow:j%2?aged(m.panel,.884):aged(haze,1.167),c,1.045,2.131,.043,0,.007,n,upright)
    for(const y of [1.038,2.056]){
      g.band(aged(iron,.863),c,y,y+.092,.057,0,.008,n,upright)
      if(fine)g.band(aged(brass,.819),c,y+.041,y+.077,.062,.052,.004,n,upright)
    }
  }
  mesh(b,[-1.418,1.576,.017],[-1,0,0],.509,1.173,.091)
  for(const s of sides){
    const x=.156+s*.509
    g.box(mill,[x,1.003,.031],[.157,.181,.501],.016)
    g.box(aged(m.panel,.771),[x,1.174,-.071],[.121,.291,.274],.011)
    g.pipe(nickel,[x-.074,1.254,-.041],[x+.077,1.254,-.041],.066,n)
  }
  const c:V=[.151,1.255,-.041]
  g.band(aged(m.glass,1.783),c,-.458,.458,.069,0,.012,n)
  g.band(brass,c,-.268,-.239,.083,.06,.005,n)
  g.box(iron,[.173,.952,.274],[.689,.081,.289],.008)
  g.box(ash,[.182,1.028,.275],[.733,.171,.317],.019)
  dial(b,[.38,1.029,.431],.078)
  flaps(b,[.043,1.021,.433],.085,'075')
  jobs(b,[.257,level,-.331],.967,['42','43','48'],.837)
  cashbox(b,[1.143,level,.196],'18')
  handlamp(b,[1.171,level,-.233],haze)
  if(fine){
    tube(aged(m.inlay,.761),[[-.585,2.162,.056],[-.331,2.169,.022],[-.312,1.263,-.098]],.021,.069)
    strand(b,tar,cubic([.556,1.059,.262],[.763,.981,.331],[.819,1.293,.279],[.66,1.298,-.011],21),.009)
    scuffs(b,[-.136,1.084,.4335],X,Z,.608,.007,37,oxide,17)
    label(b,[-.99,2.17,.2995],.344,.078,'TYPE 6',linen,tar,true)
  }
}

export function lampShop(b:Bench){
  if(b.theme==='alpine')lanterns(b)
  else if(b.theme==='ice')beams(b)
  else arc(b)
}
