// Frost ward. A recirculating air knife with a heat exchanger in the
// ballast tower. Its lee side is open to a trolley or walking aid. A
// pressure purge briefly shuts the intake flap. No water is sprayed here.
import {
  add, X, Y, Z, type Axes, type V,
} from '../../../vessel/geometry'
import { metal, milled, formedTube } from '../../../port/metalwork'
import {
  alloy, carbon, front, lateral, sides,
  socketHead, steel, tau, vertical,
} from '../form.ts'
import { cast, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, dust, frost, gland, glass,
  gum, iron, label, oiled, ox, side, type as ink, up, wall,
} from './fixtures.ts'
import { loom } from './textile.ts'
import { scour } from './scour.ts'

const screed=metal.grit(0x666762)
const pewter=metal.satin(0x5f707a)
const foil=metal.satin(0x97a1a0)
const liner=metal.ceramic(0x9b9d92)
const dye=metal.enamel(0x405359)
const strip=metal.enamel(0x915432)
const fin=metal.carbon(0x31373b)
const ice=metal.glass(0x334952)
const dark=metal.cord(0x252729)
const east:Axes=[X,Y,Z]
const inward:Axes=[[-1,0,0],Z,Y]

function cantilever(b:Bench){
  const {g,fine}=b
  // A pair of stepped abutments capture the bolted root of the duct.
  // The skins follow each change of section, including the undercut on
  // the intake side, to leave space for the radiant tubes.
  const tower:V=[1.288,0,-.13]
  g.loft(fin,[
    [0,.54,1.187,.087],[.21,.58,1.201,.082,-.007,-.014],
    [.426,.478,1.088,.069,.02,.024],
  ],tower,vertical)
  g.loft(iron,[
    [.389,.477,1.09,.069,.022,.024],[.579,.531,1.084,.083,.012,.048],
    [1.295,.437,1.074,.071,.086,.098],[2.405,.411,.932,.088,.067,.096],
    [2.701,.479,1.014,.082,.053,.066],[2.929,.501,1.034,.084,.026,.086],
  ],tower,vertical)
  cast(g,screed,[1.365,1.317,.94],front,1.102,2.603,.562,fine,
    {ties:[2,6],batter:[.072,.158],lot:157})
  cast(g,slag,[1.281,1.248,-1.367],wall,.923,2.467,.607,fine,
    {ties:[2,5],batter:[.021,.075],lot:36})
  // A free draining knife edge folds back under the last vane. Right
  // end of the hood is deliberately thick to accommodate the return.
  g.loft(black,[
    [-1.518,.056,.614,.031,.021,-.194],[-1.136,.093,.737,.039,-.012,-.138],
    [-.847,.123,.902,.032,-.017,-.076],[.49,.212,1.076,.061,-.054,.064],
    [.946,.288,1.124,.079,-.115,.013],[1.616,.297,.98,.067,-.106,-.064],
  ],[0,2.808,-.104],lateral)
  g.loft(pewter,[
    [-1.693,.091,.643,.042,-.018,-.184],[-1.443,.127,.691,.044,-.025,-.163],
    [-1.013,.184,.937,.046,-.02,-.068],[.71,.271,1.267,.084,.038,.017],
    [1.402,.312,1.201,.071,.058,-.022],[1.74,.263,1.127,.083,.038,-.06],
  ],[0,2.975,-.137],lateral)
  const throat:V=[-.039,2.551,-.029]
  g.loft(black,[
    [-1.201,.137,.674,.031,.184,-.237],[-.762,.129,.792,.034,.084,-.156],
    [.471,.093,.897,.023,.029,-.028],[.937,.146,.888,.027,0,.005],
  ],throat,lateral)
  g.loft(lead,[
    [-1.134,.068,.517,.027,.089,-.199],[-.947,.062,.655,.021,.068,-.164],
    [.456,.066,.724,.022,.042,-.012],[.919,.068,.779,.018,.006,.012],
  ],[0,2.455,-.048],lateral)
  // Snow blade crosses the slot at an oblique angle. The projection
  // above the front step keeps ice out of the lower cartridge runner.
  const nose:V=[0,2.923,1.103]
  g.loft(liner,[
    [-1.546,.098,.082,.013,.016,-.608],[-.962,.147,.09,.028,.004,-.313],
    [.219,.201,.096,.033,.008,-.132],[.661,.231,.096,.027,.019],
    [1.332,.264,.087,.036,.036,-.041],[1.77,.227,.072,.029,-.006,-.122],
  ],nose,lateral)
  // Heat return duct under the slab, bolted into a low slot on the west.
  g.loft(fin,[
    [0,.178,1.099,.041],[.21,.261,1.116,.046,.011,.005],
    [.347,.199,.983,.039,.022,.044],[.42,.119,.814,.027,.041,.033],
  ],[-.923,0,0],vertical)
  g.box(ebon,[-.828,.391,-.023],[.305,.175,1.669],.017)
  for(const s of sides){
    const shoe:V=[-.837,.462,s*.666]
    g.band(black,shoe,-.084,.057,.116,0,.012,fine?28:8,up)
    g.band(steel,shoe,.049,.092,.069,0,.006,8,up)
  }
  formedTube(g,alloy,[[-.837,.536,-.666],[-.942,.892,-.693],[-.956,.941,.583],[-.837,.536,.666]],
    .041,.132,fine?16:7)
  if(!fine)return
  for(const s of sides){
    const p:V=[-.894,.187,1.127*s]
    g.box(ox,p,[.332,.071,.318],.016)
    for(const t of sides)socketHead(g,add(p,[.127*t,.0355,0]),Y,.014)
    g.band(ebon,[-.84,.552,s*.666],-.013,.026,.064,0,.006,16,up)
  }
}

export function leeward(b:Bench){
  scour(b)
  cantilever(b)
  knives(b)
  preheater(b)
  shutters(b)
  apron(b)
  cutout(b)
  returns(b)
}

const lead=metal.satin(0x495055)
const ebon=metal.satin(0x282d30)

// Vanes grow out of the cowl on slightly different planes. Both edges
// have a return. The light wells sit clear of the two induction paths.
function knives(b:Bench){
  const {g,fine}=b
  for(let j=0;j<9;j++){
    const t=(j-4)/4
    g.loft(j===3?pewter:fin,[
      [-1.083,.036,.028,.006,.055,-.216+t*.507],[-.71,.049,.041,.008,.044,-.132+t*.537],
      [.41,.065,.051,.008,.011,-.034+t*.626],[.87,.059,.041,.006,.003,-.024+t*.632],
    ],[0,2.372,.019],lateral)
    if(!fine)continue
    g.loft(j===8||j===0?foil:carbon,[
      [-1.026,.01,.009,.002,.057,-.211+t*.513],
      [-.714,.011,.009,.002,.037,-.136+t*.54],[.418,.019,.011,.002,-.012,-.04+t*.623],
      [.796,.012,.011,.002,-.011,-.032+t*.63],
    ],[0,2.34,.026],lateral)
  }
  for(const s of sides){
    const z=.516*s
    const a:V=[-.64,2.395,z-.202],c:V=[.375,2.357,z+.049]
    g.beam(black,a,c,.117,.065,.009)
    g.beam(frost,add(a,[.012,-.029,0]),add(c,[-.012,-.034,0]),.063,.026,.006)
  }
  // Felt wiper plates against the tower and two independent diagonal
  // baffles. The cold corner of the plenum is a replaceable cartridge.
  g.box(fin,[.856,1.646,-.187],[.259,1.471,1.251],.044)
  g.box(ebon,[.743,1.664,-.158],[.144,1.359,1.167],.019)
  for(let i=-1;i<=1;i++){
    const z=i*.331-.161
    const p:V=[.698,1.624,z]
    g.box(dye,p,[.139,1.178,.298],.029)
    g.loft(black,[
      [-.546,.094,.031,.008,.017],[-.051,.104,.069,.008,-.034],
      [.54,.111,.059,.008,.026],
    ],add(p,[-.097,0,0]),[Y,Z,X])
    for(let j=0;j<(fine?17:7);j++){
      const u=j/(fine?16:6),v=.037*Math.cos(tau*u+.106)
      const pos=add(p,[-.115,-.466+.938*u,v])
      g.loft(i===-1?iron:pewter,[
        [-.111,.024,.011,.004,-.001,-.023],[.111,.025,.011,.004,.008,.022],
      ],pos,front)
    }
    if(!fine)continue
    for(const s of sides)for(const t of sides){
      const a=add(p,[-.068,t*.558,s*.102])
      socketHead(g,a,inward[0],.011)
    }
  }
  const controls:V=[-.894,.409,.205]
  // Steel return comb along the length of the foot.
  g.loft(iron,[
    [-.824,.061,.087,.012,.036],[-.687,.091,.107,.013],
    [.551,.102,.131,.014,.041],[.696,.081,.121,.014,.014],
  ],add(controls,[.157,0,-.186]),front)
  for(let j=0;j<(fine?22:8);j++){
    const t=j/(fine?21:7)
    g.loft(black,[
      [-.033,.006,.018,.003],[.031,.013,.02,.003],
    ],[-.635+.043*t,.406,-.532+t*.998],up)
  }
  if(!fine)return
  g.box(ebon,[-.924,.251,.937],[.297,.347,.196],.018)
  for(const s of sides){
    const c:V=[-.931,.279+.087*s,1.037]
    g.box(s<0?dark:dim,c,[.211,.068,.019],.009)
    for(let i=0;i<3;i++)g.box(lead,add(c,[.075*(i-1),0,.009]),[.011,.071,.006])
  }
  const patch:V=[.722,.975,.228]
  g.box(strip,patch,[.056,.072,.373],.009)
  for(const i of sides)socketHead(g,add(patch,[-.028,0,i*.113]),inward[0],.011)
}

// Outside air intake. Two banks of rolled capillary loops disappear
// through the deck between the strainers, below the removable frame.
function preheater(b:Bench){
  const {g,fine}=b,n=fine?20:7
  const p:V=[1.051,3.276,-.224]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.loft(lead,[[-.283,.683,.922,.069],[.046,.604,.831,.046],[.156,.583,.786,.027]],p,vertical)
  g.box(fin,at(0,.161,0),[1.067,.051,1.393],.012)
  for(const s of sides){
    const foot=at(s*.534,.198,0)
    g.box(black,foot,[.108,.181,1.472],.018)
    g.box(steel,add(foot,[0,.081,0]),[.132,.049,1.519],.007)
    for(const t of sides){
      const p=at(s*.534,.306,t*.683)
      g.band(iron,p,-.018,.034,.062,0,.007,n,up)
      g.band(black,p,.021,.058,.04,0,.004,6,up)
      if(fine)socketHead(g,add(p,[0,.058,0]),Y,.021)
    }
    // Rear spillway and front winter flap share a short hinge.
    const end=at(0,.199,s*.703)
    g.box(ebon,end,[1.093,.138,.124],.021)
    g.pipe(steel,add(end,[-.446,.063,0]),add(end,[.451,.063,0]),.029,n)
    for(let j=0;j<4;j++){
      const x=-.34+j*.211
      g.band(j===2?strip:iron,end,x,x+.083,.044,0,.004,b.n,lateral)
    }
    const z=.367*s
    const path:V[]=[]
    for(let j=0;j<7;j++){
      const x=-.418+.134*j,h=.023*(j%2===0?1:-1)
      path.push(at(x,.209,z-(.247+h)*s*(j%2?1:-1)),at(x,.209,z+(.247+h)*s*(j%2?1:-1)))
    }
    formedTube(g,bronze,path,.024,.048,fine?10:6)
  }
  for(let j=-8;j<=8;j++){
    const z=.073*j
    g.loft(j===1||j===7?foil:iron,[[-.531,.016,.017,.003,-.008,-.026],
      [.519,.014,.017,.003,.034,.028]],at(0,.268,z),lateral)
    if(fine){
      for(const s of sides)socketHead(g,at(.527*s,.3045,z),Y,.01)
    }
  }
  const hook:V=[.648,3.297,.81]
  g.box(black,hook,[.37,.149,.177],.018)
  g.band(steel,add(hook,[0,.143,0]),-.038,.038,.156,.077,.009,fine?34:10,front)
  g.band(bronze,add(hook,[0,.143,0]),.031,.054,.114,.077,.005,n,front)
  // Paired de-icing headers go to the cantilever tip. Manifold flange
  // and the snow guard intersect the solid cowl along the whole seam.
  for(const s of sides){
    const root=at(-.548,.12,.46*s)
    const tip:V=[-1.342,3.016,-.269+s*.358]
    formedTube(g,s===1?dye:carbon,[root,add(root,[-.219,.107,.042*s]),
      [-1.128,3.289,-.257+.438*s],add(tip,[.047,.199,0]),tip],.057,.133,n)
    const pos:V=[-.595,3.118,-.305+s*.433]
    g.loft(pewter,[
      [-.061,.069,.118,.011],[.173,.077,.117,.013],[.247,.056,.077,.013],
    ],pos,vertical)
    if(fine){
      g.band(black,tip,-.047,.066,.114,0,.013,n,up)
      g.band(alloy,tip,.042,.16,.075,0,.005,n,up)
      g.band(ebon,tip,.117,.142,.091,0,.006,n,up)
      const p=add(pos,[0,.225,0])
      g.band(foil,p,-.082,.074,.094,.059,.008,n,lateral)
      socketHead(g,add(p,[0,.094,0]),Y,.017)
    }
  }
  if(!fine)return
  for(const z of [-.643,.641]){
    const low=at(-.401,.172,z)
    g.pipe(steel,low,add(low,[.788,.001,.001]),.013,n)
  }
  for(let j=0;j<6;j++){
    const c=at(-.59,.022,-.618+j*.239)
    g.band(steel,c,-.111,.037,.071,0,.007,n,side(-1))
    g.band(black,c,.021,.059,.043,0,.004,6,side(-1))
    socketHead(g,add(c,[-.059,0,0]),[-1,0,0],.019)
  }
  const run:V=[1.474,3.361,.812]
  g.box(strip,run,[.281,.106,.106],.009)
  // Two large transport lugs penetrate the root of the preheater and
  // continue through to the underside of the roof plate.
  formedTube(g,lead,[[1.438,3.203,.764],[1.476,3.538,.764],
    [1.718,3.52,.811],[1.655,3.013,.862]],.031,.062,17)
}

// Inside face is a nozzle bank. Outside, hinged insulated covers expose
// the exchanger and its two copper header rows. The dampers between the
// service doors stay open whenever the red cut-out bar is raised.
function shutters(b:Bench){
  const {g,fine}=b
  const p:V=[1.785,1.574,-.264]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.loft(ebon,[[-.217,.979,.767,.026],[.018,.921,.731,.018]],p,east)
  g.box(carbon,at(.037,.036,-.097),[.065,1.701,1.178],.026)
  for(const s of sides){
    const feed=at(.074,-.018,s*.523-.114)
    g.band(bronze,feed,-.801,.783,.039,0,.007,b.n,up)
    for(let j=0;j<4;j++){
      const v=add(feed,[0,-.629+.41*j,0])
      g.band(black,v,-.044,.033,.063,.031,.006,b.n,up)
    }
  }
  // Heat plates have a folded lip for drainage. Spacing is independent
  // of the outer shutter pitch. These are visible between the slats.
  if(fine)for(let j=0;j<36;j++){
    const q=at(.063,-.73+.042*j,-.103)
    g.loft(j%5===2?pewter:iron,[
      [-.481,.043,.008,.003],[.463,.034,.009,.002],
    ],q,front)
  }
  const count=fine?11:7
  for(let j=0;j<count;j++){
    const y=-.708+j*1.414/(count-1)
    const base=at(.103,y,-.106)
    const lid=j===3?strip:j===5?fin:pewter
    g.loft(lid,[[-.648,.063,.011,.003],[.626,.061,.012,.003]],
      base,[Z,[.513,-.85838,0],[.85838,.513,0]])
    if(!fine)continue
    const shaft=add(base,[0,.013,0])
    g.band(foil,shaft,-.69,.701,.014,0,.002,8,front)
    g.band(ebon,shaft,.624,.68,.038,0,.004,10,front)
    socketHead(g,add(shaft,[0,0,.701]),Z,.014)
  }
  for(const s of sides){
    const sill=at(.078,s*.855,-.106)
    g.box(lead,sill,[.151,.076,1.314],.009)
    if(fine)for(let j=-2;j<=2;j++){
      socketHead(g,add(sill,[.0755,0,.292*j]),X,.011)
    }
  }
  const cover=at(.066,.007,.624)
  g.loft(dye,[[-.137,.946,.133,.026],[.078,.852,.122,.023]],cover,east)
  const blade=add(cover,[.076,.372,0])
  g.box(lead,blade,[.037,.669,.133],.008)
  if(!fine)return
  for(let j=0;j<9;j++){
    const f=add(blade,[.0185,-.255+.058*j,0])
    g.box(j===2?dust:fin,f,[.017,.039,.092],.003)
  }
  for(const s of sides){
    socketHead(g,add(cover,[.078,.757*s,0]),X,.016)
    const plug=add(cover,[.071,-.461+.129*s,-.002])
    g.band(iron,plug,-.04,.016,.077,0,.006,b.n,east)
    g.band(s===1?ebon:strip,plug,.012,.024,.034,0,.003,8,east)
  }
  const tab=at(.027,.002,-.727)
  for(let j=0;j<3;j++){
    const h=add(tab,[0,.576*(j-1),0])
    g.band(iron,h,-.141,.139,.068,0,.009,14,up)
    g.box(ebon,h,[.167,.157,.066],.011)
    socketHead(g,add(h,[.0835,0,0]),X,.024)
  }
}

function apron(b:Bench){
  const {g,fine}=b
  // Blade ends fold over to protect the inner run of lamps. Indicator
  // windows have a replaceable black backing and separate masks.
  const p:V=[.828,2.904,1.208]
  g.loft(fin,[
    [-.659,.152,.122,.017,.004,-.128],[-.419,.169,.131,.017,.003,-.018],
    [.479,.196,.157,.022,.016,-.048],[.716,.144,.129,.021,-.012,-.098],
  ],p,lateral)
  const slot=add(p,[.014,.017,.132])
  milled(g,ebon,slot,.957,.313,.092,.033,.008,fine?6:1)
  milled(g,ice,add(slot,[.007,0,.048]),.841,.228,.033,.014,.005,fine?4:1)
  const count=fine?24:9
  for(let j=0;j<count;j++){
    const x=-.376+j*.369/count
    g.box(j<count*.747?frost:lead,add(slot,[x,.008,.068]),[.224/count,.081,.011],.002)
  }
  g.box(strip,add(slot,[.174,-.074,.067]),[.362,.017,.008],.002)
  label(b,add(slot,[.194,.008,.0645]),'AIR',.094)
  const lamp:V=[-.712,2.941,.997]
  g.loft(black,[
    [-.526,.117,.119,.016,0,-.268],[-.317,.117,.127,.017,0,-.192],
    [.486,.151,.114,.021,0,-.087],
  ],lamp,lateral)
  for(let j=0;j<5;j++){
    const d=j/4,x=-1.109+.754*d
    const c:V=[x,2.96,.891+d*.137]
    g.box(lead,c,[.173,.209,.099],.016)
    g.box(ebon,add(c,[0,0,.043]),[.147,.169,.065],.008)
    g.box(j===4?strip:ink,add(c,[0,.003,.076]),[.087,.031,.021],.003)
    if(!fine)continue
    for(const s of sides){
      g.box(iron,add(c,[0,.047*s,.074]),[.106,.023,.017],.002)
      socketHead(g,add(c,[s*.067,.088,.0495]),Z,.006)
    }
  }
  if(!fine)return
  boltSet(g,add(slot,[0,0,.046]),.896,.241,.009)
  const latch:V=[-.388,2.778,.825]
  g.box(strip,latch,[.116,.19,.228],.009)
  g.pipe(black,add(latch,[-.082,-.054,0]),add(latch,[.064,-.054,0]),.026,12)
  for(const s of sides){
    const c=add(slot,[.442*s,.136,.046])
    weep(g,c,[.001,-.162,0],Z,.022,5+s)
  }
  scuff(g,add(slot,[-.283,-.143,.046]),add(slot,[.149,-.147,.046]),Z,.006,23)
}

// An insulated pull handle releases the damper before it switches on
// the fan. The cut-out shaft is accessible behind the inspection door.
function cutout(b:Bench){
  const {g,fine}=b,n=fine?22:8
  const p:V=[1.218,1.306,1.083]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.loft(lead,[
    [-.221,.269,.681,.027],[-.053,.243,.543,.024],[.043,.214,.387,.019,.017],
    [.113,.181,.296,.017,.031],
  ],p,front)
  g.box(gum,at(.043,.039,.114),[.391,.643,.064],.013)
  milled(g,dye,at(.047,.041,.145),.378,.598,.038,.023,.006,fine?5:1)
  const port=at(.047,.128,.17)
  g.band(lead,port,-.063,.038,.148,0,.017,n,front)
  g.band(fin,port,.016,.061,.114,0,.009,n,front)
  g.band(steel,port,.052,.077,.069,0,.006,n,front)
  const axle=add(port,[0,0,.107])
  g.band(strip,axle,-.039,.026,.084,0,.005,8,front)
  g.loft(strip,[
    [-.293,.052,.035,.003,0,.051],[-.211,.043,.023,.002,.019,.029],
    [-.046,.03,.019,.002,.009,.026],[.017,.048,.017,.004],
  ],axle,vertical)
  const lever=add(axle,[0,-.259,-.031])
  g.band(lead,lever,.002,.156,.04,0,.009,n,front)
  g.band(ebon,lever,.124,.192,.059,0,.009,n,front)
  g.pipe(black,add(lever,[-.114,0,.156]),add(lever,[.119,0,.156]),.042,n)
  g.box(carbon,at(.011,.566,.089),[.417,.193,.272],.032)
  const interlock=at(.021,.564,.221)
  milled(g,ice,interlock,.328,.114,.027,.014,.004,fine?6:1)
  g.box(dim,add(interlock,[-.122,0,.013]),[.02,.079,.006],.002)
  label(b,add(interlock,[.023,0,.0135]),'PULL',.049)
  g.box(black,at(.035,.722,.016),[.572,.102,.456],.018)
  const right=at(.362,-.163,-.008)
  g.box(pewter,right,[.199,1.107,.268],.017)
  g.box(ebon,add(right,[0,0,.125]),[.144,.994,.072],.013)
  for(let j=0;j<5;j++){
    const c=add(right,[0,-.36+.168*j,.163])
    g.band(fin,c,-.086,.02,.059,0,.007,n,front)
    g.band(j===2?dim:glass,c,.006,.043,.044,0,.009,n,front)
  }
  const base=at(.072,-.832,-.047)
  g.box(ebon,base,[.534,.189,.258],.018)
  g.box(foil,add(base,[0,-.036,.088]),[.269,.127,.123],.012)
  for(const s of sides){
    const a=at(.05+.108*s,-.37,.023)
    const end=add(base,[s*.181,.066,.028])
    formedTube(g,s<0?dark:bronze,[a,add(a,[s*.027,-.156,.106]),add(end,[0,.12,.086]),end],.027,.09,b.n)
    gland(b,end,[0,1,.7],.027)
  }
  const deflector:V=[1.185,.107,1.091]
  g.loft(black,[
    [-.427,.069,.108,.009],[-.316,.116,.144,.011,.013,.018],[.529,.096,.138,.014],
  ],deflector,lateral)
  if(!fine)return
  boltSet(g,at(.047,.041,.164),.337,.533,.012)
  for(const s of sides){
    g.band(oiled,add(lever,[0,0,.156]),.09,.124,.048,0,.005,n,side(s))
    socketHead(g,add(lever,[s*.124,0,.156]),[s,0,0],.021)
    weep(g,at(.047+s*.168,-.149,.164),[.001,-.087,0],Z,.013,6+s)
  }
  for(let j=0;j<9;j++){
    const x=.021*j-.084
    g.band(gum,add(lever,[x,0,.156]),-.002,.006,.044,.034,.001,13,lateral)
  }
  socketHead(g,add(axle,[0,0,.026]),Z,.034)
  label(b,add(base,[0,-.047,.1495]),'HEAT',.048,black)
  label(b,at(.044,.719,.244),'FROST',.052)
  for(let i=0;i<5;i++){
    const a=add(deflector,[-.248+.169*i,.005,.1601-.0048*i])
    g.box(i===3?strip:ink,a,[.076,.044,.019],.004)
  }
}

// Three independent glycol loops with refill ports and valves on the
// sheltered back wall. A single flexible braid bridges the hinge axis.
function returns(b:Bench){
  const {g,fine}=b,n=fine?22:8
  const p:V=[1.239,1.345,-1.341]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.box(fin,p,[.726,1.769,.147],.019)
  g.box(dye,at(.163,0,-.065),[.296,1.571,.087],.016)
  for(let i=-1;i<=1;i++){
    const x=-.143+i*.154
    const foot=at(x,-.597,-.086)
    g.band(steel,foot,-.061,.074,.064,0,.008,n,up)
    g.band(black,foot,.061,.127,.057,0,.006,n,up)
    const point=at(x,.571,-.087)
    formedTube(g,i===-1?bronze:i===1?cord:foil,[
      foot,add(foot,[0,.235,-.053]),add(point,[.006,-.163,-.042]),point,
    ],.033,.071,n)
    g.band(iron,point,-.028,.092,.058,0,.006,n,up)
    if(fine){
      g.band(lead,foot,.657,.734,.049,0,.007,n,up)
      g.band(i===1?strip:fin,point,.041,.08,.071,.043,.003,n,up)
    }
  }
  const plenum=at(-.069,.579,-.073)
  g.box(pewter,plenum,[.518,.247,.143],.015)
  for(const s of sides){
    const valve=add(plenum,[.132*s,0,0])
    g.band(black,valve,-.101,-.046,.091,0,.009,n,front)
    g.band(s===1?strip:foil,valve,-.132,-.077,.061,0,.004,6,front)
    if(fine)socketHead(g,add(valve,[0,0,-.132]),wall[0],.031)
  }
  const q=at(.176,.184,-.123)
  g.box(ebon,q,[.196,.329,.063],.012)
  const boot:V=[1.714,2.333,-1.197]
  g.box(black,boot,[.198,.441,.311],.024)
  loom(b,[add(boot,[0,.163,0]),[1.786,2.718,-1.372],[1.479,2.746,-1.427],[1.419,2.639,-1.125]],.041)
  if(!fine)return
  weld(g,at(-.231,-.839,-.0735),at(.211,-.839,-.0735),wall[0],.006)
  for(let j=-3;j<=3;j++){
    const u=add(q,[0,.039*j,-.032])
    g.box(j===-1?dim:glass,u,[.151,.021,.019],.003)
  }
  const latch=at(.166,-.444,-.102)
  formedTube(g,iron,[
    add(latch,[0,-.178,0]),add(latch,[0,-.161,-.084]),
    add(latch,[0,.16,-.091]),add(latch,[0,.196,.009]),
  ],.017,.049,14)
  boltSet(g,at(0,0,-.0735),.672,1.667,.011,wall)
  g.box(lead,[1.513,2.818,-1.164],[.264,.109,.386],.007)
  for(let j=0;j<8;j++){
    const start:V=[1.513,2.883,-1.178-j*.021]
    g.box(carbon,start,[.183,.064,.012],.003)
  }
}
