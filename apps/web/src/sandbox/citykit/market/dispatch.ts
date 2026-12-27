// Pneumatic branch office, cold-chain drawers and a fenced freight
// wicket all accept the same 410 mm parcel transfer cassette.
import { asset } from '../asset.ts'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Z } from '../../vessel/geometry'
import { type Bench, bench, parcel, sides, steel, coal, web, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, plate, scuffs, vent } from './fabrication.ts'
import { cutout, downpipe, extract, harness, haze, linen, mesh, oxide, mill, patch, pewter, power, runoff, scale, tar, west } from './salvage.ts'
import { type Point, arch } from './architecture.ts'
import { reader, slip } from './cabinet.ts'
import { letters } from './signs.ts'

const tint=metal.enamel(0x5b5643), stone=metal.ceramic(0x848889), rust=metal.grit(0x62382e)
const skin=metal.enamel(0x474e4c), frost=metal.enamel(0x405561), dust=metal.grit(0x705640)
const paper=metal.grit(0x9a7952), felt=metal.grit(0x4a4840)

export function cubby(b:Bench,c:V,width:number,h:number,number:string,finish:Coating){
  const {g,fine,m}=b,[x,y,z]=c
  const p=(a:number,v:number,d:number):V=>[x+a*width,y+v*h,z+d]
  g.box(mill,p(0,0,-.308),[width,h,.616],.017)
  g.box(coal,p(.001,0,.002),[width-.023,h-.019,.047],.011)
  plate(b,p(0,0,.029),width-.04,h-.037,.046,finish,.023)
  const lock=x+width*.327
  plate(b,[lock,y,z+.053],.089,.161,.031,aged(blueing,.938),.021)
  g.box(tar,[lock,y,z+.066],[.063,.123,.027],.011)
  g.box(m.signal,[lock,y+.039,z+.079],[.021,.011,.009])
  g.pipe(iron,[lock,y-.021,z+.076],[lock,y-.021,z+.087],.021,10)
  g.box(coal,[lock,y-.021,z+.087],[.005,.019,.003])
  const cap=Math.min(.071,.117*h,width*.132)
  letters(b,number,p(-.213,.189,.054),cap,aged(linen,1.038))
  g.box(ash,p(-.198,-.114,.051),[.237*width,.058,.013],.004)
  g.box(black,p(-.201,-.119,.057),[.196*width,.032,.009],.003)
  for(const s of sides){
    const q=p(-.424,s*.264,.028)
    g.box(mill,q,[.041,.059,.062],.009)
    g.pipe(nickel,[q[0]-.017,q[1]-.037,q[2]+.006],[q[0]-.017,q[1]+.041,q[2]+.006],.013,8)
  }
  if(fine){
    boltSet(b,[lock,y,z+.0685],.058,.126,.011)
    scuffs(b,p(-.309,-.139,.052),X,Z,width*.329,.014,31+x,steel,7)
    const wet=noise(x*3.423+y*6.1)
    if(wet>.339)runoff(b,p(.096+.046*wet,.364,.052),Z,width*(.159+.186*wet),h*(.311+.426*wet),aged(finish,.632),37+8*x+3*y,11)
    if(wet<.168)scuffs(b,p(-.238,.303,.052),X,Z,width*.43,.022,39+12*y,aged(pewter,.723),11)
    if(h>.387)label(b,p(.018,-.304,.052),Math.min(.177,width*.364),.051,'ID'+number,aged(linen,.832),tar,true)
  }
}
const black=metal.elastic(0x171e21)

function openDrawer(b:Bench){
  const {g,m,fine,tube}=b,x=-.272
  const metalwork=b.theme==='ice'?frost:b.theme==='alpine'?tint:rust
  // No hidden closed door. A lip at the stop and telescoping slide
  // rails bear the load when the parcel is out over the footway.
  g.box(blueing,[x,1.081,-.446],[.547,.567,.086],.018)
  g.box(iron,[x,1.361,-.114],[.539,.051,.661],.01)
  g.box(m.glow,[x,1.332,.001],[.361,.023,.13],.008)
  for(const s of sides){
    const u=x+s*.259
    g.box(aged(blueing,.722),[u,1.069,-.121],[.026,.55,.651],.006)
    g.box(steel,[u,.853,.056],[.039,.119,.761],.009)
    g.box(coal,[u,.863,.148],[.042,.049,.598],.012)
    g.box(nickel,[u,.844,.221],[.033,.071,.717],.012)
    for(let j=0;j<4;j++){
      const z=-.047+j*.16
      g.pipe(mill,[u-.027,.871,z],[u+.027,.871,z],.038,10)
      bolt(b,[u+s*.027,.871,z],.023,[s,0,0])
    }
    g.box(aged(steel,.736),[u,.91,.291],[.032,.083,.561],.008)
  }
  g.box(haze,[x,.826,.116],[.517,.073,.934],.014)
  g.box(m.tread,[x,.861,.171],[.472,.026,.784],.011)
  parcel(b,[x,.873,.239],.413,.334,.466,paper)
  label(b,[x+.071,1.086,.472],.18,.102,'BX8',linen,tar,true)
  for(const s of sides)web(b,aged(paper,.721),x+s*.145,.021,.003,[[.882,.475],[1.199,.475],[1.209,.458],[1.209,.035],[1.192,.005],[.919,.006]])
  plate(b,[x,.889,.561],.53,.183,.067,metalwork,.022)
  g.box(mill,[x,.889,.594],[.456,.131,.023],.011)
  tube(nickel,[[x-.168,.895,.588],[x-.168,.895,.667],[x+.168,.895,.667],[x+.168,.895,.588]],.013,.034)
  g.pipe(black,[x-.114,.895,.667],[x+.114,.895,.667],.018,10)
  letters(b,'05',[x-.006,.918,.607],.061,linen)
  if(fine){
    boltSet(b,[x,.89,.6055],.38,.084,.023)
    scuffs(b,[x-.196,.864,.6055],X,Z,.39,.014,41,scale,14)
    runoff(b,[x+.125,.941,.6055],Z,.12,.095,tar,41,6)
  }
  b.w.lamp([x,1.255,.074],0xffdcad,.67,-.326)
}

function alpine(b:Bench){
  const {g,m,n,tube,fine}=b
  // A staggered set of recovered lockers follows three different
  // branch lines, each with a separate canister receiver.
  g.box(blueing,[-.247,.103,-.175],[1.946,.206,.916],.041)
  g.box(iron,[-.258,1.078,-.493],[1.864,1.97,.174],.029)
  g.box(aged(iron,.842),[.98,.073,-.197],[.611,.146,.863],.029)
  for(const [x,y,w,h,id] of [
    [-.878,.477,.621,.52,1],[-.878,.958,.621,.428,2],[-.878,1.417,.621,.476,3],[-.878,1.836,.621,.347,4],
    [-.272,.501,.564,.563,6],[-.272,1.646,.564,.552,7],
    [.287,.483,.521,.521,8],[.287,.963,.521,.417,9],[.287,1.462,.521,.563,10],
  ])cubby(b,[x,y,.147],w,h,String(id).padStart(2,'0'),aged(id===4||id===8?tint:skin,.879+.167*noise(id)))
  g.box(mill,[-.606,2.019,-.108],[1.28,.166,.814],.029)
  g.box(mill,[.283,1.827,-.127],[.609,.164,.789],.024)
  g.box(haze,[.92,1.036,-.192],[.643,1.847,.808],.052)
  g.box(aged(m.frame,.731),[.919,.942,.209],[.558,1.549,.078],.024)
  reader(b,[.912,1.317,.22],.467,'SCAN','05')
  slip(b,[.906,.853,.26],.381)
  vent(b,[.918,.474,.242],.423,.234,mill,6)
  cutout(b,[.909,1.886,.054],.596,.377,'PNEU',tint)
  g.box(mill,[.924,1.974,-.183],[.631,.207,.434],.018)
  g.pipe(m.frame,[.96,.293,-.413],[.96,.293,-.622],.112,n)
  for(const [x,h] of [[-.948,2.489],[-.464,2.437],[.283,2.369]]){
    const y=x>0?1.863:2.06
    const c:V=[x,0,-.174]
    g.band(iron,c,y-.043,y+.109,.176,0,.017,n,upright)
    g.band(black,c,y+.094,y+.151,.148,0,.006,n,upright)
    tube(aged(iron,.803),[[x,y+.112,-.174],[x,h,-.174],[x,h,-.599]],.089,.141)
    g.pipe(oxide,[x,h,-.386],[x,h,-.443],.103,n)
    g.box(mill,[x,h-.287,-.591],[.287,.845,.174],.034)
    g.box(aged(tint,.807),[x,h-.277,-.674],[.211,.707,.057],.022)
    if(fine)for(const s of sides){
      g.pipe(steel,[x+s*.079,h,-.49],[x+s*.079,h,-.577],.027,n)
      bolt(b,[x+s*.079,h,-.49],.029)
    }
    g.pipe(blueing,[x,h,-.561],[x,h,-.667],.123,n)
    for(const v of [y+.044,y+.081])g.band(aged(nickel,.859),c,v,v+.018,.189,.171,.004,n,upright)
  }
  downpipe(b,-1.237,-.161,.136,2.003,.062)
  patch(b,[-1.189,.706,-.311],west,.329,.442,tint)
  tube(steel,[[-.602,2.037,.23],[-.602,2.184,.349],[.251,2.184,.349],[.251,1.841,.191]],.026,.081)
  g.box(tar,[-.594,2.058,.287],[1.264,.229,.174],.026)
  letters(b,'NIGHT POST',[-.594,2.062,.376],.097,linen)
  g.box(m.glow,[-.591,1.948,.339],[.961,.024,.051],.008)
  harness(b,[.409,1.829,.147],[.909,2.031,.152],.21,power,2)
  if(fine){
    label(b,[.916,.671,.248],.321,.059,'L71',aged(linen,.911),tar,true)
    runoff(b,[.907,.757,.248],Z,.395,.451,tar,39,17)
    scuffs(b,[-1.097,.139,.283],X,Z,1.433,.021,24,pewter,22)
  }
}

function ice(b:Bench){
  const {g,m,n,tube,fine}=b
  // Pharmacy carriers, sealed for a cold chain. A retracting insulated
  // front is packed into the top roller behind its radiant heater rail.
  g.box(mill,[0,.106,-.137],[2.302,.212,.963],.041)
  const outline=(low:number):Point[]=>[[-1.161,low],[-1.161,1.739],[-.934,2.114],[.938,2.114],[1.161,1.739],[1.161,low]]
  arch(b,stone,outline(.065),-.182,.169,.914)
  for(const z of [-.54,.239])arch(b,frost,outline(.098),z,.21,.126)
  g.box(blueing,[.015,1.047,-.518],[2.239,1.862,.193],.036)
  g.box(aged(frost,.82),[0,1.962,-.138],[1.96,.226,.812],.046)
  g.pipe(iron,[.96,.293,-.451],[.96,.293,-.636],.109,n)
  for(const [x,y,w,h,id] of [
    [-.802,.473,.466,.493,1],[-.802,1.003,.466,.549,2],[-.802,1.568,.466,.561,3],
    [-.272,.491,.55,.551,4],[-.272,1.617,.55,.485,6],
    [.509,.413,.97,.376,7],[.509,.816,.97,.406,8],
  ])cubby(b,[x,y,.171],w,h,'C'+id,h>.5?stone:aged(frost,.93))
  g.box(iron,[.503,1.445,-.128],[.985,.83,.651],.037)
  g.box(aged(stone,1.109),[.508,1.451,.181],[.952,.79,.119],.024)
  reader(b,[.743,1.452,.231],.402,'USE','05')
  slip(b,[.254,1.249,.249],.346)
  plate(b,[.261,1.559,.253],.383,.249,.067,mill,.031)
  letters(b,'4C',[.251,1.568,.289],.092,m.signal)
  g.box(mill,[0,1.948,.301],[1.976,.171,.343],.043)
  g.pipe(frost,[-.977,1.962,.431],[.973,1.962,.431],.085,n)
  for(let j=0;j<7;j++)g.pipe(steel,[-.782+j*.251,1.964,.429],[-.731+j*.251,1.964,.429],.094,n)
  g.box(black,[0,1.873,.473],[1.641,.082,.123],.014)
  g.box(m.glow,[0,1.854,.528],[1.592,.023,.041],.011)
  for(const s of sides){
    const x=1.171*s
    g.box(iron,[x,.394,.196],[.271,.639,.369],.039)
    g.box(aged(stone,.749),[x,.485,.353],[.212,.318,.157],.028)
    g.box(ash,[x,.477,.433],[.151,.232,.039],.016)
    for(let j=0;j<4;j++)g.box(pewter,[x,.414+j*.038,.45],[.128,.011,.029])
    tube(steel,[[x,.627,.306],[x,1.695,.306],[s*.853,2.091,.306],[s*.853,2.091,.061]],.028,.079)
  }
  g.box(mill,[.118,2.143,.061],[1.522,.317,.642],.047)
  plate(b,[.127,2.141,.362],1.39,.226,.111,frost,.027)
  letters(b,'COLD DEPOT',[.131,2.141,.422],.117,linen)
  extract(b,[-1.076,1.433,.224],.141)
  patch(b,[-1.248,.942,-.096],west,.44,.398,aged(frost,.814))
  if(fine){
    runoff(b,[.122,2.222,.4175],Z,1.167,.149,tar,26,17)
    scuffs(b,[.115,1.349,.2405],X,Z,.259,.009,7,mill,6)
  }
}

function badlands(b:Bench){
  const {g,m,n,fine,tube}=b
  // A light freight wicket. Full-width freight bins can be winched
  // sideways off the track. One held package remains behind the cage.
  g.box(mill,[0,.105,-.15],[2.498,.21,1.022],.037)
  for(const x of [-1.193,-.585,.589,1.197]){
    g.box(blueing,[x,1.108,-.48],[.108,2.092,.147],.021)
    g.box(iron,[x,.253,-.436],[.173,.293,.342],.019)
  }
  for(const h of [.289,1.123,1.932])g.box(aged(iron,.724),[0,h,-.509],[2.432,.113,.149],.017)
  for(const [x,y,w,h,id] of [
    [-.262,.504,.571,.547,1],[-.262,1.631,.571,.551,3],
    [.319,.498,.526,.549,4],[.319,1.077,.526,.581,6],[.319,1.649,.526,.544,7],
    [.915,.609,.577,.748,8],
  ])cubby(b,[x,y,.132],w,h,'D'+id,aged(id%2?rust:felt,.843+.216*noise(id)))
  for(const y of [.586,1.371]){
    g.box(iron,[-.889,y-.311,-.064],[.614,.077,.862],.014)
    g.box(mica,[-.889,y,-.184],[.599,.637,.078],.018)
    parcel(b,[-.882,y-.274,.044],.471,.438,.493,aged(paper,y<1?.738:1.024))
    mesh(b,[-.884,y,.335],Z,.638,.654,.078)
    g.box(aged(iron,.826),[-1.213,y,.273],[.102,.581,.162],.011)
    g.box(ash,[-.642,y,.318],[.111,.173,.114],.019)
    g.pipe(iron,[-.641,y,.359],[-.641,y,.417],.043,n)
    bolt(b,[-.641,y,.417],.031)
  }
  mesh(b,[-1.217,.992,-.101],west,.677,1.538,.119)
  g.box(mill,[.934,1.496,-.147],[.592,.967,.689],.024)
  reader(b,[.926,1.488,.178],.437,'PICK','05')
  slip(b,[.934,1.104,.211],.371)
  vent(b,[.933,1.85,.197],.418,.123,pewter,3)
  g.pipe(iron,[.96,.293,-.441],[.96,.293,-.62],.104,n)
  g.box(aged(tint,.671),[.004,2.041,-.103],[2.504,.148,.697],.024)
  g.box(mill,[-.734,2.194,.178],[.978,.176,.213],.026)
  for(let j=0;j<5;j++)g.box(iron,[-1.077+.183*j,2.158,.238],[.06,.344,.217],.018)
  for(const s of sides){
    const x=s*1.173
    tube(mill,[[x,1.756,-.458],[x,2.456,-.458],[x,2.369,.554]],.042,.131)
    g.beam(aged(m.inlay,.744),[x,1.863,-.303],[x,2.353,.454],.061,.056)
  }
  const path:[number,number][]=[[2.522,-.521],[2.477,.047],[2.392,.589],[2.31,.614]]
  web(b,aged(dust,.774),0,2.513,.051,path)
  for(const x of [-1.185,-.729,.264,1.177])web(b,pewter,x,.034,.064,path.map(([y,z])=>[y+.027,z+.004]))
  for(const s of sides)g.box(mill,[s*1.194,2.279,-.463],[.118,.318,.163],.022)
  g.box(mill,[-.901,1.671,-.342],[.531,.771,.097],.027)
  g.box(mill,[.193,2.111,.232],[1.661,.246,.153],.021)
  letters(b,'FREIGHT',[.186,2.106,.312],.145,linen)
  harness(b,[-1.183,2.342,.361],[-.583,2.077,.273],.22,power,2)
  if(fine){
    runoff(b,[.188,2.211,.3085],Z,1.499,.174,tar,29,21)
    label(b,[-.919,2.014,.2455],.381,.069,'B12',linen,tar,true)
    g.box(m.glow,[.473,1.976,.238],[.782,.064,.068],.019)
    boltSet(b,[.193,2.111,.3085],1.547,.15,.024)
  }
}
const mica=metal.enamel(0x4c4c43)

export const post=asset('kiosk','kiosk-night-post',[2.676,1.426,2.641],{
  use:'Bring the post link in from behind. Reserve the front queue and stand outside the cassette stroke while parcels transfer.',
  clearance:[.566,.654,1.379,.438],
  sockets:[
    {name:'mail-link',at:[.96,.293,-.62],normal:[0,0,-1]},
    {name:'drawer-stop',at:[-.272,.823,.583],normal:[0,0,1]},
  ],
},(w,theme,fine)=>{
  const b=bench(w,theme,fine)
  if(theme==='alpine')alpine(b)
  else if(theme==='ice')ice(b)
  else badlands(b)
  openDrawer(b)
})
