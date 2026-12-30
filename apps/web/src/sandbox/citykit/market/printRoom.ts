// Copperside screen printer and can crusher. Details face the return
// onto the avenue, where the drive ends of both machines are exposed.
import { type V, type Axes, X, Y, Z, along } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { station } from '../fitout/ballastKit.ts'
import { type Bench, sides, steel, tin, coal, forward, upright, web } from './craft.ts'
import { cheek } from './machinery.ts'
import { cubic, strand } from './tailor.ts'
import { burnish, clip, dryer, rubbed, russet } from './wearKit.ts'
import { runoff } from './salvage.ts'
import { aged, brass, foil, iron, nickel, silt, scuffs } from './fabrication.ts'

const linen=metal.enamel(0x817965), casting=metal.enamel(0x613f33)
const zinc=metal.satin(0xaaa498), oxide=metal.grit(0x72442f)

// The cheek rises to a level machining bed. Its outside returns and two
// load ribs terminate at the pressed-in bearing, clear of the feed.
export function journal(b:Bench,c:V,s:number){
  const {g,fine}=b
  const side:Axes=[[s,0,0],Y,[0,0,s]]
  const x=c[0]+s*.391
  const outline:[number,number][]=[[.122,-.379],[.124,.428],[1.381,.218],[1.449,.15],[1.449,-.213],[1.405,-.257]]
  const castingRing=(d:number,k:number)=>outline.map(([y,z]):V=>[
    x+s*d,y+(y<.2?k:-k),z+(z<0?k:-k),
  ])
  const back=castingRing(-.062,.006),lip=castingRing(-.055,0)
  const front=castingRing(.051,0),bed=castingRing(.062,.009)
  const enamel=aged(russet,.887)
  g.face(back,enamel,[-s,0,0])
  g.face(bed,enamel,[s,0,0])
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length
    const hint=(d:number):V=>[d*s,front[i][1]+front[j][1]-1.9,front[i][2]+front[j][2]]
    g.face([back[i],back[j],lip[j],lip[i]],enamel,hint(-.7))
    g.face([lip[i],lip[j],front[j],front[i]],enamel,hint(0))
    g.face([front[i],front[j],bed[j],bed[i]],aged(nickel,.93),hint(.7))
  }
  const ribX=x+s*.069
  cheek(b,casting,ribX,.031,[[.765,-.257],[.765,-.207],[1.143,-.023],[1.186,-.079]])
  cheek(b,casting,ribX,.033,[[.77,.194],[.77,.249],[1.176,.16],[1.139,.117]])
  g.turn(aged(iron,.958),c,[[.447,.137],[.452,.156],[.464,.156],[.473,.146],[.473,.106]],
    fine?28:14,side)
  g.turn(aged(brass,.831),[x,0,.052],[[1.438,.025],[1.459,.025],[1.459,.012],[1.477,.012],[1.479,0]],
    6,upright,0,Math.PI*2,true)
  if(!fine)return
  g.turn(iron,[x,0,.052],[[1.471,.007],[1.471,.013],[1.476,.016],[1.487,.014],[1.487,0]],10,upright)
  runoff(b,[x+s*.062,1.082,.054],[s,0,0],.097,.177,aged(casting,.687),13+5*s,6)
}

// Split spool. A rolled lip retains the outer winding and leaves the
// cross section of the web visible between the five radial spokes.
export function endWheel(b:Bench,c:V,s:number){
  const {g,fine,n}=b
  const side:Axes=[[s,0,0],Y,[0,0,s]]
  const steps=fine?40:20
  g.turn(aged(zinc,.749),c,[[.259,.411],[.263,.493],[.273,.503],[.298,.503],[.308,.493],[.308,.453],
    [.291,.438],[.259,.411]],steps,side)
  g.turn(iron,c,[[.251,.105],[.254,.173],[.29,.173],[.307,.156],[.315,.091]],n,side)
  for(let i=0;i<5;i++){
    const a=.376+Math.PI*2*i/5,y=Math.cos(a),z=Math.sin(a)
    g.box(aged(iron,1.273),[c[0]+s*.284,c[1]+.304*y,c[2]+.304*z],[.041,.313,.064],.006,
      [X,[0,y,z],[0,-z,y]])
  }
  // Raised journal on the outside of the cast cheek. Its shoulder
  // keys into the old spindle, with the fixing sunk below the flange.
  // A replaceable split bronze bush sits inside the boss. Keep the
  // end of the through axle behind the keyed cap and washer.
  const count=fine?24:14
  g.turn(aged(iron,.776),c,[[.456,.149],[.474,.141],[.477,.124],[.488,.111],[.495,.111]],count,side)
  g.turn(aged(russet,1.087),c,[[.489,.11],[.497,.114],[.507,.104],[.51,.087],[.504,.078]],count,side)
  g.turn(aged(brass,.857),c,[[.491,.064],[.505,.088],[.514,.085],[.514,.065]],count,side)
  g.turn(coal,c,[[.498,.048],[.511,.068],[.519,.064],[.519,.034]],n,side)
  g.turn(aged(nickel,.912),c,[[.506,.047],[.529,.047],[.536,.039],[.536,.021],
    [.531,.017]],6,side,0,Math.PI*2,true)
  g.turn(aged(iron,.611),c,[[.529,.025],[.533,.019],[.533,0]],8,side)
  if(!fine)return
  g.turn(oxide,c,[[.306,.468],[.31,.47],[.31,.478],[.306,.48]],steps,side)
  // The oil seal is behind the key, four studs on the stationary
  // flange pick up the bored holes in the casting, outside the taper.
  g.turn(burnish,c,[[.512,.084],[.515,.079],[.515,.075],[.513,.073]],24,side)
  for(let i=0;i<4;i++){
    const a=Math.PI*(.25+i/2),p:V=[c[0]+s*.463,c[1]+.131*Math.cos(a),c[2]+.131*Math.sin(a)]
    g.turn(aged(nickel,.881),p,[[0,.014],[.019,.014],[.021,.011],[.021,0]],6,side,0,Math.PI*2,true)
  }
  // Position witness on one flat of the lock nut and the sleeve below.
  const d=station(g,[c[0]+s*.536,0,c[2]],[s,0,0])
  d.block(aged(linen,1.4),.028,.007,c[1]-.003,c[1]+.004,-.005,.0007)
  d.block(aged(linen,1.313),.064,.016,c[1]-.004,c[1]+.003,-.032,-.015)
  for(const a of [-1,1]){
    const p:V=[c[0]+s*.447,1.394,.052+a*.122]
    g.pipe(iron,p,[p[0]+s*.022,p[1],p[2]],.013,6)
  }

}

export function dustHood(b:Bench){
  const {g,fine}=b
  // A hinged dust screen leaves the feed and the full lift-off side
  // of the reel open. The rear fold is pinned back to both uprights.
  const x=-.921
  const hood:[number,number][]=[[1.256,-.512],[1.55,-.512],[1.805,-.257],[1.805,.273],[1.738,.34]]
  web(b,linen,x,.927,.021,hood)
  for(const s of sides){
    const p=x+s*.391
    cheek(b,casting,p,.076,[[1.301,-.518],[1.301,-.188],[1.435,-.213],[1.435,-.518]])
    g.pipe(nickel,[p-.06,1.399,-.503],[p+.061,1.399,-.503],.039,fine?12:8)
    if(fine){
      web(b,aged(zinc,.781),p,.045,.029,[[1.455,-.514],[1.555,-.514],[1.807,-.262],[1.807,.163]])
      g.pipe(foil,[p-.067,1.367,-.316],[p+.067,1.367,-.316],.018,8)
    }
  }
  g.pipe(iron,[x-.474,1.737,.342],[x+.473,1.737,.342],.019,10)
}

// The pressure lead stays entirely outboard of the rotating flange,
// between a fixed nipple on the cheek and a union just behind the tray lip.
export function inkLine(b:Bench){
  const {g}=b
  g.turn(aged(silt,.782),[-.532,1.131,0],[[.237,.04],[.271,.04],[.275,.035],[.275,.022]],8,forward)
  g.turn(brass,[-.532,1.131,0],[[.264,.027],[.298,.027],[.301,.018]],6,forward,0,Math.PI*2,true)
  g.turn(zinc,[-.537,0,.374],[[.708,.033],[.744,.033],[.751,.027],[.78,.027],[.78,.014]],8,upright)
  strand(b,aged(casting,.654),cubic([-.532,1.131,.287],[-.52,1.124,.597],
    [-.537,.921,.374],[-.537,.761,.374],21),.018,8)
}

// Ventilated drying chest. Field-formed louvres return into a dark
// recess, with a catch on the operator side, two offset knuckles on the
// other side and a replaceable stainless kick trim on the lower edge.
export function printCabinet(b:Bench){
  const {g,fine,n}=b
  const cabinet=station(g,[1.4235,0,-.053],X)
  const {block,fold,nut,nosing}=cabinet
  dryer(b)
  block(aged(iron,.691),.298,.091,.414,.578,.021,.034)
  block(aged(nickel,.894),.298,.063,.426,.564,.031,.046)
  // Wrapped lever returns under the key cylinder. Its upper socket
  // remains coaxial with the capped lock on the inspection light.
  nut(iron,.298,.532,.045,.024,.019)
  fold(burnish,.298,.029,[[.437,.042],[.443,.074],[.453,.071],[.518,.043]],true)
  for(const y of [.26,.676]){
    block(aged(nickel,.818),-.399,.094,y-.033,y+.033,.024,.041)
    g.pipe(aged(zinc,.762),[1.466,y-.047,.367],[1.466,y+.048,.367],.017,8)
    if(fine){
      nut(iron,-.373,y,.041,.009,.007)
      g.pipe(iron,[1.466,y-.006,.367],[1.466,y+.004,.367],.019,8)
    }
  }
  nosing(aged(iron,.894),0,.224,.679,.025,.049,3)
  fold(burnish,-.023,.587,[[.25,.046],[.255,.051],[.259,.051],[.263,.047]],true)
  // Tangent gearbox of the mechanical till and the embossed cap of
  // its drawer, facing the queue. Leave the crank free at all angles.
  g.turn(zinc,[1.069,1.061,.155],[[.202,.037],[.209,.057],[.223,.057],[.231,.049],[.231,.035]],n)
  g.box(aged(steel,.862),[1.308,.955,.241],[.016,.038,.339],.004)
  const stand:V=[1.1635,1.53,-.307]
  g.box(iron,stand,[.052,.092,.058],.008)
  // A removable template rides the outside of the job-ticket rail.
  clip(b)
  g.pipe(brass,[1.186,1.529,-.298],[1.218,1.529,-.298],.018,9)
  if(!fine)return
  for(const y of [.204,.713])for(const u of [-.373,.368])nut(iron,u,y,.028,.011,.006)
  runoff(b,[1.4515,.329,.009],X,.431,.081,aged(casting,.938),183,13)
  scuffs(b,[1.4725,.237,.16],Z,X,.067,.018,451,tin,4)
  scuffs(b,[1.4725,.197,-.28],Z,X,.181,.009,44,steel,6)
  for(const z of [.096,.384])g.pipe(iron,[1.311,.955,z],[1.32,.955,z],.009,6)
  scuffs(b,[1.4725,.216,-.125],Z,X,.367,.025,183,oxide,8)
}

// The latch side faces the queue. A removable striker bridges the
// retaining post to the gate. Keep the latch itself separate from its
// stop so that the thumb lever and the exclusion plate are legible.
export function striker(b:Bench){
  const {g,fine}=b
  const side:V=[-1,0,0]
  const {block,nut,nosing}=station(g,[-.454,0,.082],side)
  block(aged(iron,.813),-.002,.292,.972,1.483,-.008,.011)
  block(aged(silt,.716),-.018,.237,.997,1.462,.007,.018)
  block(aged(iron,.821),-.019,.075,1.065,1.377,.016,.023)
  block(nickel,-.021,.046,1.086,1.357,.019,.036)
  for(const y of [1.025,1.433]){
    for(const u of [-.107,.073])nut(iron,u,y,.018,.011,.007)
  }
  nosing(aged(casting,1.166),-.018,1.204,.271,.014,.054,1)
  const face=station(g,[0,0,.256],Z)
  face.block(aged(zinc,.647),-.421,.061,.98,1.495,-.019,.012)
  face.block(aged(iron,.808),-.397,.095,1.112,1.254,.007,.027)
  face.block(aged(casting,1.03),-.393,.092,1.142,1.225,.024,.038)
  face.nut(tin,-.415,1.183,.038,.016,.01)
  if(!fine)return
  for(const y of [1.042,1.366,1.465])face.nut(iron,-.421,y,.012,.009,.005)
  runoff(b,[-.472,1.151,.047],side,.116,.11,aged(oxide,.882),193,4)
  scuffs(b,[-.408,1.193,.294],X,Z,.056,.006,11,steel,3)
}

// The four tension studs carry cap loads to the lower flange. Piston
// rod and can remain visible behind the replaceable galvanized screen.
export function pressHead(b:Bench,ram:V){
  const {g,n,fine}=b
  g.turn(aged(iron,1.19),ram,[[1.496,.163],[1.503,.195],[1.522,.21],[1.552,.21],
    [1.56,.201],[1.56,.163]],n+4,upright)
  g.turn(aged(casting,.857),ram,[[1.709,.166],[1.713,.21],[1.744,.21],[1.747,.187]],n+4,upright)
  g.turn(burnish,ram,[[1.773,.122],[1.79,.135],[1.806,.125],[1.806,.081],[1.8,.075],[1.781,.072]],n,upright)
  for(const s of sides)for(const d of sides){
    const p:V=[ram[0]+s*.132,0,ram[2]+d*.132]
    g.turn(aged(nickel,.934),p,[[1.534,.014],[1.75,.014]],8,upright)
    g.turn(aged(iron,1.263),p,[[1.733,.023],[1.769,.023],[1.77,.018],[1.77,0]],6,upright,0,Math.PI*2,true)
    if(fine)g.turn(coal,p,[[1.543,.023],[1.57,.023],[1.57,.012]],8,upright)
  }
  // Guard swings on two captive pins. A folded keeper clamps the wire
  // frame to the right jamb without covering the exclusion plate.
  for(const y of [1.067,1.318]){
    const pin:V=[.413,y,.214]
    g.box(aged(casting,1.167),[.379,y,.141],[.103,.082,.182],.01)
    g.box(aged(steel,.691),[.401,y,.236],[.087,.108,.042],.006)
    g.turn(aged(zinc,.824),pin,[[-.069,.024],[.072,.024],[.072,0]],n,upright)
    if(fine)g.turn(iron,pin,[[.061,.028],[.079,.028],[.079,0]],6,upright,0,Math.PI*2,true)
  }
  // The latch interlock uses a bent contact shoe, a pressure roller
  // and an isolated stop. The guard can still open on its two pins.
  const shoe=station(g,[0,0,.244],Z)
  const {block,fold,nut}=shoe
  block(aged(iron,.783),.206,.255,1.414,1.472,.012,.031)
  fold(russet,.206,.237,[[1.415,.024],[1.421,.043],[1.436,.043]])
  fold(russet,.206,.237,[[1.45,.043],[1.465,.043],[1.471,.025]])
  rubbed(shoe,Z,.206,.237,1.436,.014,.043,russet,3.19,fine)
  for(const u of [.113,.298])nut(aged(nickel,1.116),u,1.443,.043,.011,.005)
  for(const a of sides)g.face([[.206+a*.1185,1.415,.268],[.206+a*.1185,1.421,.287],
    [.206+a*.1185,1.465,.287],[.206+a*.1185,1.471,.269]],casting,[a,0,0])
  block(aged(iron,.72),.198,.117,1.424,1.459,.041,.048)
  block(aged(steel,.871),.169,.043,1.428,1.455,.047,.054)
  fold(aged(tin,.703),.22,.068,[[1.431,.046],[1.436,.063],[1.452,.063],
    [1.457,.045]],true)
  // A plunger lives on the fixed post beside the moving leaf.
  block(iron,.345,.055,1.41,1.487,-.226,-.118)
  block(aged(nickel,.74),.346,.042,1.441,1.497,-.132,-.008)
  g.pipe(iron,[.33,1.463,.23],[.36,1.463,.23],.018,n)
  if(fine){
    block(coal,.16,.011,1.436,1.449,.053,.055)
    block(aged(brass,1.14),.161,.005,1.439,1.447,.054,.056)
    scuffs(b,[.245,1.428,.287],X,Z,.064,.005,33,iron,6)
    runoff(b,[.113,1.433,.287],Z,.013,.016,oxide,43,3)
  }
  // The dust seal is held by folded retaining strips. They turn back
  // onto the woven screen at the bottom. None lap over the safety type.
  fold(aged(iron,.808),-.142,.399,[[1.498,.041],[1.507,.054],
    [1.517,.054],[1.524,.017]],true)
  fold(aged(nickel,.926),-.14,.381,[[1.397,.027],[1.403,.049],
    [1.409,.05],[1.414,.042]],true)
  for(const s of sides){
    const u=-.141+s*.184
    block(iron,u,.021,1.412,1.501,.03,.047)
    if(fine)for(const y of [1.43,1.487])nut(burnish,u,y,.047,.006,.002)
  }
  if(fine){
    fold(iron,-.089,.416,[[1.36,.022],[1.364,.03],[1.375,.03],[1.381,.021]],true)
    scuffs(b,[-.26,1.368,.274],X,Z,.324,.004,54,burnish,8)
    for(const y of [1.067,1.318]){
      g.turn(aged(iron,.852),[.413,y,.214],[[.053,.022],[.054,.029],[.06,.029],[.06,.022]],10,upright)
      nut(iron,.392,y,.013,.011,.009)
    }
  }
  // Twin retaining shoulders on the lever trunnion. The blackened
  // steel nose and felt seal leave the inspection screw accessible.
  g.turn(aged(steel,.705),[0,1.477,-.084],[[.462,.067],[.467,.086],[.476,.092],
    [.483,.092],[.489,.079],[.534,.079],[.54,.092],[.558,.092],[.565,.082],[.566,.068]],fine?18:n)
  const a:V=[.479,1.291,.344],axis=along(a,[.517,1.184,.488])
  g.turn(aged(iron,1.157),a,[[.138,.033],[.145,.04],[.171,.04],[.173,.034]],fine?20:n,axis)
  // The hand pump's return elbow runs above the task light bracket.
  // Cast delivery port, crimp ferrule, braided line and the union on
  // the plunger remain within the tilted grip's sweep.
  const inlet:V=[0,1.675,-.015]
  g.turn(iron,inlet,[[.171,.028],[.181,.04],[.211,.04],[.216,.029],[.248,.029],
    [.251,.018]],n)
  g.turn(burnish,inlet,[[.21,.03],[.212,.034],[.237,.034],[.239,.024]],6,undefined,0,Math.PI*2,true)
  const socket:V=[.394,0,-.084]
  g.turn(iron,socket,[[1.518,.038],[1.569,.036],[1.576,.027],[1.602,.027],[1.602,.014]],n,upright)
  strand(b,metal.cord(0x312e2c),cubic([.235,1.675,-.015],[.31,1.675,-.013],
    [.394,1.728,-.084],[.394,1.583,-.084],fine?12:7),.019,fine?8:6)
  if(!fine)return
  g.turn(aged(nickel,.783),ram,[[1.665,.171],[1.669,.184],[1.679,.184],[1.681,.17]],24,upright)
  g.turn(aged(brass,.837),socket,[[1.562,.028],[1.564,.04],[1.582,.04],[1.586,.026]],6,upright,0,Math.PI*2,true)
  g.turn(tin,a,[[.019,.032],[.023,.039],[.036,.039],[.04,.033]],20,axis)
  g.turn(coal,[0,1.477,-.084],[[.573,.072],[.578,.08],[.587,.08],[.593,.072]],n)
  g.pipe(iron,[.584,1.477,-.084],[.584,1.48,.008],.019,8)
  g.turn(aged(nickel,.851),a,[[.063,.036],[.064,.039],[.072,.039],[.073,.036]],12,axis)
  g.pipe(foil,[.584,1.48,-.002],[.584,1.48,.038],.013,8)
}
