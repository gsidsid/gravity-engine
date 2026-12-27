// Glaze and refractory shop. Three heat sources change the whole
// building section: an updraught kiln, a recovered pressure vessel,
// and low wind-fed furnaces facing a vented walled yard.
import { type V, X, Z, tau } from '../../vessel/geometry'
import { type Bench, sides, forward, upright } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, iron, label, nickel, noise, vent } from './fabrication.ts'
import { cutout, extract, harness, haze, linen, mesh, mill, oxide, patch, pewter, runoff, tar } from './salvage.ts'
import { arch, bow, plank } from './architecture.ts'
import { casting, jobs, signCase, sill, workBar } from './trade.ts'
import { cheek, flaps, push } from './machinery.ts'
import { deck, rear } from './structure.ts'
import { cashbox } from './cashbox.ts'
import { dial } from './service.ts'
import { bushing, firingLatch, testRack, filterBench } from './kilnGoods.ts'
import { serviceBin } from './orders.ts'
import { bone, bowls, celadon, clay, clinker, cobalt, firedOrder, firingShelf, glaze, pitcher, ribs, trough, turntable } from './pottery.ts'

function chimney(b:Bench,x:number,z:number){
  const {g,n,m,fine}=b,c:V=[x,0,z]
  g.band(aged(clinker,.761),c,.083,.294,.871,0,.054,n*2,upright)
  g.turn(aged(oxide,.763),c,[[.227,0],[.227,.783],[.408,.812],[1.823,.769],[2.061,.659],[2.304,.48],[2.543,.298],
    [4.363,.299],[4.427,.327],[4.499,.327],[4.508,.227],[4.149,.229],[4.142,0]],n*2,upright)
  for(const [j,[u,v,r]] of [[.286,.397,.843],[1.493,1.596,.813],[1.77,1.864,.802],[2.37,2.526,.446],[3.21,3.403,.361],[4.188,4.268,.37]].entries()){
    g.band(j%2?aged(iron,.748):mill,c,u,v,r,r-.13,.011,n*2,upright)
    if(fine){
      g.box(aged(nickel,.693),[x,(u+v)*.5,z+r-.009],[.178,v-u+.023,.039],.006)
      boltSet(b,[x,(u+v)*.5,z+r+.0105],.137,(v-u)*.57,.019)
    }
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6
    const point=(h:number,r:number):V=>[x+r*Math.sin(a),h,z+r*Math.cos(a)]
    g.pipe(iron,point(4.439,.296),point(4.781,.371),.019,9)
  }
  g.turn(aged(m.frame,.774),c,[[4.686,0],[4.684,.493],[4.727,.508],[4.914,.163],[4.923,0]],n*2,upright)
  // Cast door with a real glazed sight and a row of clamped fire bricks.
  g.box(aged(mill,.859),[x,.936,z+.761],[.947,1.001,.283],.094)
  g.box(aged(iron,.771),[x,.929,z+.882],[.781,.881,.14],.057)
  g.band(mill,[x,1.153,z+.925],-.026,.091,.193,.118,.013,n*2,forward)
  g.pipe(aged(m.glow,.702),[x,1.153,z+.947],[x,1.153,z+.998],.132,n*2)
  for(const s of sides){
    const u=x+s*.396
    g.box(ash,[u,.812,z+.936],[.106,.254,.152],.017)
    g.pipe(pewter,[u,.611,z+.981],[u,1.027,z+.984],.036,9)
    if(fine)for(const y of [.732,.879])bolt(b,[u,y,z+1.012],.023)
  }
  vent(b,[x,.684,z+.953],.452,.213,aged(iron,.711),5)
  if(!fine)return
  label(b,[x,1.719,z+.786],.254,.083,'FIRE',linen,tar,true)
  g.box(aged(mill,.717),[x,1.712,z+.753],[.307,.139,.077],.011)
  for(let i=0;i<7;i++){
    const a=i*.706+.664
    const point=(h:number,r:number):V=>[x+r*Math.cos(a),h,z+r*Math.sin(a)]
    g.beam(aged(iron,.725),point(.361,.817),point(1.828,.769),.057,.041,.007)
    g.beam(aged(iron,.704),point(1.79,.779),point(2.461,.391),.059,.043,.006)
  }
  for(const s of sides)runoff(b,[x+s*.271,1.301,z+.952],Z,.102,.519,aged(oxide,.718),37+s,15)
}

function updraught(b:Bench){
  const {g,m,fine,tube}=b
  // The left third of the roof is actually cut away around the flue.
  g.box(aged(m.frame,.818),[1.112,2.831,-.246],[3.086,.184,3.701],.031)
  for(const [x,z,w,d] of [[-1.542,-1.232,2.317,1.689],[-2.368,.845,.657,2.483],[-.577,.85,.471,2.489],[-1.441,1.892,1.147,.379]]){
    g.box(aged(iron,.694),[x,2.889,z],[w,.223,d],.024)
  }
  g.box(aged(m.inlay,.661),[-1.359,2.893,-.034],[1.421,.219,.802],.026)
  g.box(aged(m.inlay,.549),[-1.398,2.901,1.409],[1.342,.24,.674],.023)
  g.band(aged(iron,.771),[-1.422,0,.732],2.928,3.074,.743,.327,.017,b.n*2,upright)
  g.band(aged(m.trim,.691),[-1.422,0,.732],3.053,3.119,.401,.295,.009,b.n*2,upright)
  if(fine)for(let i=0;i<12;i++){
    const a=i*tau/12
    bolt(b,[-1.422+.61*Math.cos(a),3.074,.732+.61*Math.sin(a)],.037,[0,1,0])
  }
  for(const s of sides){
    const x=s*2.632
    g.box(aged(blueing,.763),[x,1.491,-.332],[.226,2.843,3.392],.021)
    for(let j=0;j<5;j++){
      const z=-1.636+.621*j
      g.box(aged(m.inlay,.51+.18*noise(j*41+5)),[x+s*.109,1.433,z],[.088,2.348,.603],.011)
      if(fine)for(const y of [.514,2.387])bolt(b,[x+s*.153,y,z],.047,[s,0,0])
    }
    casting(b,[x,.079,1.397],.316,2.736,.429,aged(clinker,1.196))
    g.box(aged(m.frame,.844),[x,.304,1.361],[.387,.439,.569],.017)
  }
  // The gas train is outside the fire wall. A jacketed return crosses
  // the brick hood and drops to the pilot at the edge of the access door.
  tube(pewter,[[-2.606,.312,-1.465],[-2.829,.312,-1.465],[-2.829,2.636,-1.465],[-2.829,2.636,1.164],[-2.663,2.636,1.164]],.049,.11)
  tube(mill,[[-2.629,.442,.923],[-2.838,.442,.923],[-2.838,2.401,.923],[-2.838,2.401,-1.074],[-2.676,2.401,-1.074]],.036,.089)
  for(const z of [-1.219,-.587,.037,.675]){
    g.box(aged(iron,.739),[-2.774,2.476,z],[.21,.487,.071],.009)
    bolt(b,[-2.879,2.513,z],.033,[-1,0,0])
    runoff(b,[-2.785,2.491,z+.179],[-1,0,0],.271,.742,aged(oxide,.648),38+91*z,11)
  }
  g.box(ash,[-2.723,1.331,-.151],[.192,.997,1.062],.013)
  patch(b,[-2.819,1.333,-.146],[-1,0,0],1.013,.915,aged(haze,.691))
  g.box(aged(iron,.811),[-2.317,2.243,1.362],[.517,.682,.339],.034)
  vent(b,[-2.312,2.309,1.533],.412,.379,mill,5)
  label(b,[-2.317,2.031,1.5315],.347,.083,'GAS',linen,tar,true)
  tube(aged(m.trim,.75),[[-2.342,2.027,1.355],[-2.342,1.251,1.355],[-2.174,1.251,1.355],[-2.174,.673,1.355],[-1.838,.673,1.355]],.034,.066)
  harness(b,[-2.327,2.106,1.465],[-1.684,2.337,1.012],.267,tar,2,.017)
  chimney(b,-1.422,.732)
  // A narrow casting hood over the glazier's bench is tied back to the
  // support wall and shares the same drain as the basin.
  cheek(b,aged(m.panel,.641),1.047,3.223,[[2.789,.137],[2.577,2.037],[2.674,2.077],[2.996,.189]])
  for(const x of [-.427,.276,1.156,1.862,2.551]){
    g.beam(iron,[x,2.932,.346],[x,2.688,2.079],.091,.053,.009)
    g.box(aged(iron,.751),[x,2.695,2.046],[.092,.119,.137],.011)
    bolt(b,[x,2.69,2.1145],.026)
  }
  signCase(b,[1.112,2.742,1.948],2.266,.391,'GLAZE',aged(m.frame,.737),m.glow)
  tube(aged(m.trim,.744),[[-1.444,3.287,.851],[-1.456,3.189,-1.294],[1.727,3.19,-1.304],[1.731,2.916,-1.305]],.079,.143)
  casting(b,[.993,.094,1.136],2.714,.779,.881,aged(clinker,1.168))
  sill(b,[1.002,.956,1.146],2.847,1.039,aged(m.trim,.681))
  trough(b,[.717,.956,1.449],1.736)
  ribs(b,[.714,.956,.91])
  cashbox(b,[2.004,.956,1.359],'7 8')
  jobs(b,[1.914,.956,.777],.693,['21','27'],.791)
  if(fine){
    mesh(b,[-.518,1.123,1.217],X,1.154,1.749,.146)
    for(const z of [.769,1.672])g.box(aged(iron,.694),[-.517,1.32,z],[.104,2.489,.093],.013)
    g.box(ash,[.693,.53,1.563],[1.144,.34,.121],.011)
    vent(b,[.693,.538,1.6235],.898,.242,m.frame,7)
    harness(b,[2.453,2.721,1.816],[-.363,2.739,1.704],.244,tar,2,.013)
  }
}

function autoclave(b:Bench){
  const {g,m,n,fine,tube}=b
  for(const s of sides){
    const x=2.58*s
    g.box(aged(m.inlay,.737),[x,1.441,-.339],[.258,2.773,3.369],.103)
    for(let j=0;j<4;j++){
      const z=-1.493+j*.723
      g.box(aged(m.panel,.776),[x+s*.109,1.331,z],[.169,2.17,.692],.031)
      if(fine)g.box(blueing,[x+s*.168,1.991,z],[.097,.067,.457],.013)
    }
    g.box(aged(m.panel,.884),[x,1.54,1.467],[.396,2.963,.823],.081)
    g.box(aged(m.frame,.831),[x,.571,1.561],[.437,.953,.891],.063)
    if(fine)vent(b,[x,.576,2.0065],.263,.697,aged(m.trim,.813),11)
  }
  // Ice plugs tend to form in the low return. Removable panels let
  // the external heater be changed without draining the overhead drum.
  tube(iron,[[-2.527,.426,1.307],[-2.827,.426,1.307],[-2.827,.426,-1.488],[-2.827,2.374,-1.488],[-2.527,2.374,-1.488]],.041,.121)
  tube(m.trim,[[-2.527,.634,1.379],[-2.816,.634,1.379],[-2.816,.634,-1.257],[-2.816,2.291,-1.257],[-2.539,2.291,-1.257]],.039,.109)
  for(const z of [-.97,-.109,.776]){
    g.box(m.frame,[-2.782,.531,z],[.151,.408,.131],.021)
    bolt(b,[-2.8575,.531,z],.039,[-1,0,0])
  }
  patch(b,[-2.7735,1.447,-.049],[-1,0,0],.816,.709,aged(m.inlay,.917))
  g.box(blueing,[0,2.88,-.138],[5.231,.278,3.796],.041)
  // Heat recovery loop lies across the building. Four independent
  // access bands, expansion drum and twin transfer lines sit above it.
  const c:V=[0,3.437,-.111]
  g.turn(aged(m.panel,.776),c,[[-2.414,0],[-2.401,.411],[-2.214,.639],[-1.961,.749],[1.913,.751],[2.159,.661],[2.394,.391],[2.417,0]],n*2)
  for(const x of [-1.911,-.781,.591,1.847]){
    g.band(aged(m.frame,.717),c,x-.076,x+.078,.799,.706,.011,n*2)
    g.box(aged(m.inlay,.842),[x,3.171,.389],[.171,.383,.539],.021)
    boltSet(b,[x,3.169,.6585],.089,.217,.033)
  }
  for(const s of sides){
    const x=2.517*s
    tube(aged(m.trim,.843),[[s*2.128,3.443,-.114],[x,3.444,-.107],[x,3.443,1.237],[x,2.912,1.242]],.137,.268)
  }
  signCase(b,[-.817,2.816,1.78],2.637,.382,'FIRED',aged(m.inlay,.611),m.signal)
  g.box(aged(iron,.816),[1.578,2.836,1.632],[1.687,.546,.431],.069)
  for(const s of sides)extract(b,[1.608+s*.378,2.823,1.836],.228)
  g.box(aged(m.panel,.831),[1.451,1.271,1.089],[1.717,2.347,1.203],.167)
  g.box(blueing,[1.459,1.39,1.618],[1.531,1.983,.249],.141)
  const face:V=[1.448,1.561,1.739]
  g.band(mill,face,-.071,.127,.711,.536,.031,n*3,forward)
  g.band(nickel,face,.076,.14,.664,.561,.021,n*3,forward)
  g.band(m.glass,face,-.036,.097,.579,0,.047,n*3,forward)
  g.box(aged(m.inlay,.781),[1.456,.651,1.756],[1.281,.342,.184],.021)
  dial(b,[1.847,.662,1.836],.147)
  flaps(b,[1.179,.664,1.848],.151,'924')
  for(let j=0;j<12;j++){
    const a=tau*j/12,x=face[0]+.631*Math.cos(a),y=face[1]+.631*Math.sin(a)
    g.pipe(iron,[x,y,1.866],[x,y,1.917],.037,7)
    bolt(b,[x,y,1.917],.029)
  }
  g.box(aged(m.inlay,.754),[-.999,.498,1.213],[2.443,.817,.883],.068)
  sill(b,[-.961,.941,1.192],2.607,1.119,aged(m.panel,.714))
  firingLatch(b)
  bushing(b,[-1.906,.941,1.372],.203,.673,celadon,5)
  bowls(b,[-1.392,.941,1.356],.213,3,bone)
  pitcher(b,[-2.069,.941,.876],.143,.437,bone,true)
  bushing(b,[-1.599,.941,.876],.139,.527,cobalt,3)
  cashbox(b,[-.178,.941,1.416],'8 6')
  ribs(b,[-.719,.941,.976])
  if(fine){
    cutout(b,[-.239,.497,1.653],.53,.54,'F9')
    vent(b,[-1.517,.532,1.655],.944,.429,m.frame,8)
    for(const s of sides){
      const x=1.446+s*.412
      g.pipe(aged(nickel,.646),[x,1.147,1.849],[x,1.979,1.849],.017,8)
      g.pipe(aged(m.frame,.781),[.99,1.558+s*.302,1.853],[1.9,1.558+s*.302,1.853],.026,8)
    }
    g.box(mill,[1.447,1.162,1.814],[.379,.138,.129],.011)
    label(b,[1.447,1.16,1.8785],.318,.063,'HOT',linen,tar,true)
    harness(b,[1.537,2.414,1.157],[-1.052,2.847,1.014],.263,tar,3,.019)
  }
}
function breeze(b:Bench){
  const {g,m,fine,tube}=b
  // Walled pottery yard. The back wind catcher is deliberately taller
  // than the sun screen. A throat behind the firing shelf feeds the kilns.
  for(const s of sides){
    const x=s*2.587
    casting(b,[x,.098,-.287],.299,1.412,3.594,aged(clay,.863))
    g.box(aged(clinker,.878),[x,1.438,-.242],[.348,.138,3.796],.019)
    for(const z of [-1.899,-.313,1.441]){
      g.box(aged(iron,.717),[x,1.789,z],[.153,3.418,.196],.014)
      g.box(aged(m.trim,.693),[x,2.836,z],[.213,.298,.242],.026)
    }
    mesh(b,[x,2.136,-.216],[s,0,0],3.263,1.334,.157,aged(mill,.794))
    if(fine)patch(b,[x+s*.1495,.771,.133],[s,0,0],.863,.596,aged(oxide,.831))
  }
  g.box(aged(m.frame,.781),[0,2.849,-.138],[5.286,.218,3.863],.031)
  casting(b,[1.542,2.901,-1.094],1.731,1.394,1.837,aged(clay,.897))
  g.box(mill,[1.537,4.297,-1.141],[1.893,.144,1.934],.014)
  g.box(aged(oxide,.844),[1.581,3.789,-.149],[1.428,.857,.217],.021)
  for(const s of sides)vent(b,[1.565+s*.321,3.837,-.041],.557,.603,aged(m.trim,.681),8)
  for(const x of [-2.263,-1.61,-.988,-.359,.281]){
    cheek(b,aged(clinker,.866),x,.507,[[2.916,-1.914],[2.94,1.61],[3.146,1.632],[3.358,-1.883]])
    g.box(aged(m.trim,.644),[x,3.038,1.593],[.461,.191,.119],.011)
    if(fine)boltSet(b,[x,3.035,1.6525],.356,.107,.031)
  }
  signCase(b,[1.271,2.831,1.847],1.977,.334,'CLAY',aged(m.inlay,.687),aged(linen,1.423))
  tube(aged(iron,.78),[[-2.456,2.394,1.643],[-2.428,3.471,1.611],[2.482,3.487,1.611],[2.489,2.319,1.636]],.054,.116)
  harness(b,[-2.461,3.358,1.619],[2.486,3.348,1.614],.392,tar,3,.017)
  // Two flue apertures are faced with wedge-cut tile. Burnt bricks
  // continue inside the reveal and run up around the return.
  g.box(aged(clay,.76),[-1.402,.853,1.17],[1.929,1.529,1.181],.067)
  for(const [k,x] of [-1.846,-.957].entries()){
    g.box(aged(clinker,.774),[x,.771,1.752],[.772,.997,.192],.047)
    g.box(aged(tar,.761),[x,.711,1.867],[.492,.659,.141],.019)
    const pts=bow(x,.906,.284,.23,9)
    arch(b,aged(oxide,.686),pts,1.849,.093,.313)
    for(let i=0;i<9;i++){
      const a=pts[i],d=pts[i+1]
      plank(b,aged(i%4?clay:clinker,.72+.212*noise(i+3*k)),[a[0],a[1]+.009],[d[0],d[1]+.009],2.005+i*.0007,.113,.096,.011)
    }
    for(const s of sides)g.box(aged(clay,.747),[x+.303*s,.637,1.885],[.137,.557,.321],.011)
    g.box(ash,[x,.567,1.935],[.477,.076,.043],.009)
    g.box(k===0?m.glow:aged(m.panel,.471),[x,.571,1.957],[.374,.023,.017],.003)
    // The hotter firebox has its draught shutter cracked. Faint orange
    // shows between the fire bars and under the warped bottom lip.
    for(let j=-2;j<=2;j++){
      const u=x+j*.071
      g.box(k===0&&j%2===0?aged(m.glow,.674):ash,[u,.668,1.941],[.046,.032,.032],.004)
      g.pipe(aged(iron,.658),[u+.031,.472,1.948],[u+.031,.724,1.948],.011,7)
    }
    g.box(mill,[x,.742,1.948],[.448,.061,.051],.009)
    if(k===0)b.w.lamp([x,.657,1.991],0xffab5a,.376,-.352)
    push(b,[x,1.367,1.796],.081,k===0?m.accent:haze)
    g.box(ash,[x,1.354,1.761],[.257,.186,.073],.009)
    if(fine){
      boltSet(b,[x,1.358,1.7975],.217,.113,.014)
      g.box(mill,[x+.223,1.383,1.77],[.131,.174,.059],.009)
      label(b,[x+.223,1.398,1.7995],.106,.077,k===0?'V1':'V2',linen,tar)
      for(const s of sides){
        g.box(aged(iron,.693),[x+s*.247,.763,1.987],[.174,.123,.142],.013)
        g.pipe(aged(nickel,.769),[x+s*.247,.642,2.049],[x+s*.247,.871,2.049],.027,9)
        bolt(b,[x+s*.281,.76,2.058],.016)
      }
    }
  }
  g.box(aged(iron,.738),[-1.423,1.616,1.164],[1.976,.157,1.226],.021)
  for(let j=0;j<4;j++)firedOrder(b,[-2.101+j*.422,1.691,1.281+.043*Math.cos(j*3.7)],.143,.404+.099*noise(31*j),glaze[(j+1)%5],[3,0,2,1][j])
  turntable(b,[1.583,.102,1.123],m.panel)
  g.box(aged(clinker,.789),[.224,.481,1.126],[.863,.778,.738],.029)
  sill(b,[.227,.918,1.139],.964,.861,aged(m.trim,.819))
  cashbox(b,[.147,.918,1.197],'32')
  if(fine){
    g.box(aged(iron,.713),[.217,2.411,1.453],[1.294,.061,.081],.007)
    for(const s of sides)g.pipe(ash,[.217+s*.554,2.398,1.463],[.218+s*.554,2.796,1.402],.024,9)
    for(let i=0;i<5;i++){
      const x=-.226+i*.197,h=2.121+.148*noise(22+i)
      g.pipe(aged(m.trim,.761),[x,2.435,1.451],[x,h,1.439],.018,9)
      g.pipe(ash,[x,h-.017,1.439],[x,h+.047,1.441],.033,9)
      g.pipe(glaze[i],[x,h-.112,1.435],[x,h-.011,1.442],.024,9,.029)
    }
    label(b,[.197,.632,1.495],.58,.169,'WET',linen,tar,true)
    vent(b,[.216,.374,1.495],.623,.212,aged(m.inlay,.736),4)
    for(const s of sides)runoff(b,[-1.431+.371*s,1.518,1.7605],Z,.121,.349,aged(clinker,.719),12+s,9)
  }
}

export function firing(b:Bench){
  const {g,m,fine}=b
  deck(b,5.661,4.748)
  rear(b,2.614,-2.113,-1,aged(m.panel,.691))
  if(b.theme==='alpine')updraught(b)
  else if(b.theme==='ice')autoclave(b)
  else breeze(b)
  if(b.theme==='alpine')firingShelf(b,[1.272,.102,-1.758],1.923)
  else if(b.theme==='ice')testRack(b)
  else filterBench(b)
  serviceBin(b,[b.theme==='ice'?1.279:-.348,.102,-1.396],'CHIP')
  g.box(blueing,[.892,2.767,-.163],[2.286,.121,2.637],.013)
  workBar(b,[.873,2.382,.187],1.609,.39)
  if(fine){
    g.box(ash,[.911,2.539,-1.954],[2.274,.187,.133],.014)
    harness(b,[.074,2.547,-1.908],[1.883,2.521,-1.941],.151,tar,2,.014)
  }
}
