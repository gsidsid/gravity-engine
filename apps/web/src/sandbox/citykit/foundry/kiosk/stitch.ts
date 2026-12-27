// Rain district — a late-shift tensioner and lockstitch table. The cast
// head drives a walking foot from a belt on the service side. The strap is
// hanging out of the machine: the platen and latch are genuinely open.
import {
  add, along, mul, sub, X, Y, Z, type V,
} from '../../../vessel/geometry'
import { metal, milled, formedTube } from '../../../port/metalwork'
import {
  alloy, bezier, carbon, front, lateral, seal, shade, sides, skin,
  socketHead, steel, strand, tau, vertical,
} from '../form.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import { bobbin, webbing, loom, reader } from './textile.ts'
import {
  type Bench, black, boltSet, bronze, consolePanel, cord, dim, dust, frost, gland, glass,
  gum, iron, label, louvre, oiled, ox, panel, side, slate, type as ink, up, wall,
} from './fixtures.ts'

const pine=metal.enamel(0x344b47)
const red=metal.enamel(0x703e31)
const spruce=metal.grit(0x544536)
const top=.907, edge=.701, needle=-.276

function stool(b:Bench){
  const {g,fine}=b
  // Backward-battered abutment carries the rain duct as well as the motor.
  // One side of the loading niche remains fully open.
  const base:V=[-.71,0,-.426]
  g.box(gum,add(base,[0,.028,0]),[.947,.056,.84],.012)
  cast(g,slag,[-.71,.493,-.032],front,.899,.91,.77,fine,{ties:[3,3],batter:[.144,.069]})
  cast(g,basalt,[-.887,1.687,-.246],front,.398,1.584,.528,fine,{ties:[1,5],batter:[.032,.07],lot:9})
  cast(g,basalt,[.842,1.117,-.266],front,.532,2.234,.541,fine,{ties:[2,7],batter:[.062,.019],lot:42})
  g.box(iron,[.813,2.29,-.546],[.491,.192,.508],.017)
  g.loft(slate,[[-.487,.263,.272,.024],[-.176,.257,.27,.017],[.561,.189,.173,.023],
    [.724,.167,.143,.021]],[.008,1.213,-.608],lateral)
  g.box(panel,[-.041,1.718,-.692],[1.714,1.291,.129],.019)
  // Shifted trough and exposed struts underneath. The two front corner
  // castings take impact without loading the drive head or the worktop.
  g.box(black,[-.058,.776,.037],[2.054,.159,1.307],.011)
  g.box(iron,[-.058,.864,.039],[2.074,.064,1.345],.008)
  g.box(gum,[-.056,.896,.039],[2.044,.022,1.332],.004)
  g.box(iron,[-.042,.817,.688],[2.065,.056,.072],.005)
  for(const s of sides){
    const p:V=[-.068+s*.812,.52,-.18]
    const q:V=[-.068+s*.812,.785,.597]
    g.loft(pine,[
      [0,.109,.072,.018],[.123,.124,.075,.017],[.633,.041,.067,.008],[.808,.036,.084,.012],
    ],p,along(p,q))
    g.band(steel,p,-.117,.111,.091,0,.009,fine?26:8)
    const guard:V=[-.058+s*.987,.815,.675]
    g.box(black,guard,[.121,.169,.156],.0189)
    if(fine){
      boltSet(g,add(guard,[0,0,.078]),.076,.115,.009)
      scuff(g,add(guard,[-.041,.008,.078]),add(guard,[.029,.041,.078]),Z,.005,3)
      socketHead(g,add(p,[s*.113,0,0]),[s,0,0],.022)
      weld(g,add(q,[s*.073,-.031,-.102]),add(q,[s*.073,-.026,-.047]),[s,0,0],.0048)
    }
  }
  // Electrical riser, cabinet and removable intake filter.
  const drive:V=[.763,.491,.102]
  milled(g,pine,drive,.506,.709,.753,.041,.016,fine?6:1)
  milled(g,black,add(drive,[0,0,.37]),.449,.581,.074,.032,.011,fine?6:1)
  milled(g,iron,add(drive,[0,0,.408]),.409,.535,.026,.024,.004,fine?5:1)
  louvre(b,add(drive,[0,-.087,.423]),.317,.201,10,black)
  label(b,add(drive,[-.041,.161,.421]),'BAY 03',.043)
  g.box(gum,add(drive,[0,.084,.427]),[.288,.044,.014],.004)
  g.box(dim,add(drive,[-.076,.084,.435]),[.069,.006,.005])
  const p:V=[-.568,.241,-.113]
  const q:V=[.504,.573,-.367]
  strand(g,cord,bezier(p,[-.139,-.012,-.148],[.381,.16,-.117],q,fine?26:8),.033,fine?12:6)
  if(!fine)return
  boltSet(g,add(drive,[0,0,.421]),.352,.466,.008)
  weep(g,add(drive,[.176,.231,.421]),[-.005,-.167,0],Z,.019)
  weld(g,[.027,.845,.723],[.217,.845,.723],Y,.0042)
  const tag:V=[-.677,.816,.725]
  milled(g,panel,tag,.395,.053,.014,.006,.0018,3)
  label(b,add(tag,[0,0,.007]),'SEAM TRADE',.026)
  for(const s of sides)socketHead(g,add(tag,[s*.173,0,.007]),Z,.006)
  for(let i=-7;i<=7;i++){
    const x=.046*i
    g.box(ink,[x,.819,.7247],[.0023,i%3?.008:.021,.002])
  }
}

// Spoked handwheel behind the machine (idler, tread, back plate and the
// return belt). A second, much smaller take-up pulley tensions the thread.
function drive(b:Bench){
  const {g,fine}=b,n=fine?36:9
  const p:V=[-.796,1.383,.183]
  const q:V=[-.795,1.07,-.16]
  const axis=side(-1)
  g.band(steel,p,-.174,.093,.049,0,.006,n,axis)
  g.band(black,p,.029,.078,.159,.129,.004,n,axis)
  g.band(iron,p,.02,.087,.147,.122,.006,n,axis)
  g.band(iron,q,-.164,.084,.079,0,.009,n,axis)
  for(let j=0;j<5;j++){
    const t=tau*j/5
    const end:V=add(p,[-.056,.136*Math.sin(t),.136*Math.cos(t)])
    g.beam(iron,add(p,[-.061,.036*Math.sin(t),.036*Math.cos(t)]),end,.021,.033)
    if(fine)socketHead(g,add(p,[-.087,.132*Math.sin(t),.132*Math.cos(t)]),axis[0],.006)
  }
  // Common external tangents between unequal pulleys.
  const delta=sub(q,p),d=Math.hypot(delta[1],delta[2])
  const w=.08/d,h=Math.sqrt(1-w*w)
  for(const s of sides){
    const t:V=[0,(w*delta[1]+s*h*delta[2])/d,(w*delta[2]-s*h*delta[1])/d]
    const a=add(add(p,mul(t,.159)),[-.051,0,0])
    const z=add(add(q,mul(t,.079)),[-.053,0,0])
    g.loft(gum,[[0,.012,.007,.001],[Math.hypot(...sub(z,a)),.012,.007,.001]],a,along(a,z))
  }
  g.band(bronze,p,.084,.112,.039,0,.004,6,axis)
  if(!fine)return
  g.band(bootStock,p,.059,.071,.167,.149,.001,40,axis)
  socketHead(g,add(p,[-.112,0,0]),axis[0],.018)
  socketHead(g,add(q,[-.084,0,0]),axis[0],.022)
  for(let k=0;k<24;k++){
    const a=tau*k/24
    const u:V=[0,.16*Math.sin(a),.16*Math.cos(a)]
    g.pipe(k%6?carbon:ink,add(p,add(u,[-.049,0,0])),add(p,add(u,[-.083,0,0])),.0025,6)
  }
}

const bootStock=metal.elastic(0x383531)

export function stitch(b:Bench){
  stool(b)
  drive(b)
  sewingHead(b)
  spoolStand(b)
  weather(b)
  output(b)
  reader(b)
  counter(b)
  gallery(b)
  issue(b)
  webbing(b,needle,-.213,edge,top,.154)
}

function sewingHead(b:Bench){
  const {g,fine}=b
  const n=fine?32:10
  const axle:V=[-.589,0,.172]
  const head:V=[needle,0,.18]
  // Slotted lower plate, removable throat and edge fence. Keep open
  // space to the right to work material under the walking foot.
  g.loft(black,[
    [.894,.141,.323,.013],[.922,.153,.334,.013],[.947,.143,.324,.014],
  ],[-.596,0,.057],vertical)
  g.loft(pine,[
    [.923,.127,.243,.023,0,.086],[.961,.118,.251,.026,0,.098],
    [1.026,.103,.239,.023,-.008,.096],[1.184,.092,.134,.021,-.037,.032],
    [1.329,.114,.127,.019,-.03,-.007],[1.423,.107,.107,.017,-.024,-.009],
  ],axle,vertical)
  g.loft(pine,[
    [-.738,.103,.114,.027],[-.684,.124,.141,.031],[-.554,.112,.134,.02],
    [-.414,.088,.086,.019,.034],[-.352,.089,.104,.016,.017],
    [-.299,.117,.134,.019,-.008],[-.201,.113,.137,.023,-.009],
    [-.146,.091,.106,.02,-.022],
  ],[0,1.378,.181],lateral)
  g.loft(iron,[
    [1.091,.062,.068,.012],[1.113,.079,.086,.012],
    [1.234,.084,.084,.012],[1.395,.103,.119,.017],
  ],head,vertical)
  g.band(steel,head,1.044,1.157,.064,0,.005,n,up)
  g.band(black,head,1.039,1.066,.059,.047,.004,n,up)
  g.band(iron,head,.966,1.091,.026,0,.003,n,up)
  g.band(bronze,head,.948,.992,.02,0,.004,n,up)
  g.band(alloy,head,.914,.961,.003,0,.0006,fine?15:6,up)
  // Offset two-toed presser fork. Pins and the hand release are out of
  // the needle plane so the strap can slide all the way to the take-up.
  for(const s of sides){
    const u=needle+s*.022
    g.pipe(black,[u,.935,.159],[u,1.096,.159],.008,n)
    g.loft(steel,[
      [-.032,.009,.014,.003,0,.004],[-.025,.011,.008,.004,0,-.004],
      [.021,.011,.007,.003,0,-.004],[.047,.009,.006,.003,0,.009],
    ],[u,.926,.164],front)
    g.box(iron,[needle+s*.087,.916,.142],[.019,.024,.31],.004)
    g.box(gum,[needle+s*.121,.926,.307],[.067,.048,.068],.005)
    g.pipe(nickel,[needle+s*.118,.942,.275],[needle+s*.118,.942,.33],.026,n)
    if(fine)socketHead(g,[needle+s*.118,.942,.33],Z,.012)
  }
  // Inspectable take-up bobbin and regulator.
  g.band(carbon,[-.507,1.384,0],.234,.345,.062,0,.007,n,front)
  g.band(alloy,[-.507,1.384,0],.323,.366,.055,0,.004,n,front)
  g.band(black,[-.507,1.384,0],.352,.389,.028,0,.004,6,front)
  g.box(iron,[-.611,1.084,-.087],[.19,.237,.284],.014)
  louvre(b,[-.61,1.082,.053],.146,.182,6,red)
  g.box(black,[-.287,1.391,.299],[.164,.197,.057],.017)
  g.box(slateColor,[-.287,1.381,.328],[.142,.143,.023],.007)
  if(!fine)return
  const eye:V=[needle,1.204,.277]
  milled(g,black,eye,.12,.133,.044,.013,.003,4)
  g.band(steel,eye,.009,.029,.047,0,.003,25,front)
  g.band(glass,eye,.026,.031,.039,0,.001,25,front)
  for(let i=0;i<13;i++){
    const t=i*.366-2.195
    g.beam(ink,add(eye,[.028*Math.sin(t),.028*Math.cos(t),.031]),
      add(eye,[.035*Math.sin(t),.035*Math.cos(t),.031]),.001,.0015)
  }
  label(b,[-.286,1.412,.3395],'14',.052)
  label(b,[-.286,1.353,.3395],'SEW',.027,dust)
  boltSet(g,[-.287,1.381,.3395],.118,.117,.006)
  weep(g,[-.345,1.433,.3395],[.006,-.086,0],Z,.011,52)
  g.beam(red,add(eye,[-.015,-.021,.032]),add(eye,[.017,.026,.032]),.0032,.0024)
  g.band(nickel,eye,.03,.034,.007,0,.001,14,front)
  socketHead(g,[-.507,1.384,.389],Z,.014)
  for(let i=0;i<32;i++){
    const a=i*tau/32
    const x=-.507+.055*Math.cos(a),y=1.384+.055*Math.sin(a)
    g.pipe(i%4?steel:bronze,[x,y,.33],[x,y,.359],.0023,7)
  }
  for(const k of [0,1,2]){
    const x=-.645+.075*k
    socketHead(g,[x,.947,.342],Y,.009)
  }
  for(const s of sides){
    const p:V=[needle+s*.087,.928,.156]
    for(const t of sides)socketHead(g,add(p,[0,0,t*.103]),Y,.0042)
    const bulb:V=add(head,[.031*s,1.126,.074])
    g.band(black,bulb,-.039,.017,.019,0,.003,18,up)
    g.band(dim,bulb,-.042,-.035,.014,0,.001,18,up)
  }
  const p:V=[-.187,1.174,.132]
  g.pipe(iron,p,add(p,[-.091,0,0]),.029,n)
  formedTube(g,alloy,[p,[-.129,1.186,.137],[-.083,1.294,.169],[-.069,1.298,.253]],.009,.026,10)
  g.pipe(red,[-.069,1.298,.201],[-.069,1.298,.282],.016,12)
}

const nickel=metal.turned(0x80796c)
const slateColor=metal.enamel(0x554842)

function spoolStand(b:Bench){
  const {g,fine}=b
  const a:V=[-.837,.93,-.34]
  const n=fine?18:7
  g.pipe(iron,a,add(a,[0,.869,0]),.026,n)
  g.box(panel,[-.597,1.578,-.337],[.743,.062,.288],.011)
  g.box(steel,[-.595,1.608,-.342],[.737,.024,.271],.006)
  const colors=[red,metal.cord(0xb09d74),metal.cord(0x363837)]
  for(let j=0;j<3;j++){
    const x=-.82+j*.227
    bobbin(b,[x,1.619,-.334],.079,.213,colors[j])
  }
  const wire:V[]=[[-.833,1.651,-.343],[-.833,1.956,-.346],[-.255,1.956,-.332],[-.241,1.613,-.334]]
  formedTube(g,iron,wire,.017,.046,n)
  const top:V=[-.386,1.952,-.321],guide:V=[-.355,1.502,.187]
  g.pipe(alloy,guide,add(guide,[0,-.065,0]),.019,n)
  g.band(bronze,guide,-.013,.013,.038,.019,.003,n,front)
  const thread=metal.cord(0xab9272)
  strand(g,thread,bezier([-.524,1.741,-.334],[-.511,1.849,-.294],[-.411,1.98,-.298],top,fine?18:6),.0024,6)
  strand(g,thread,bezier(top,[-.358,1.886,-.179],[-.358,1.636,.041],add(guide,[-.019,.009,0]),fine?22:6),.0025,6)
  if(!fine)return
  for(const s of sides){
    g.band(carbon,top,s*.029-.014,s*.029+.014,.021,0,.003,16,lateral)
    socketHead(g,add(top,[s*.029,0,.021]),Z,.006)
  }
  const pts:V[]=[add(guide,[-.019,.019,0]),[-.501,1.442,.354],[-.456,1.368,.355],
    [-.304,1.088,.223],[needle,.963,.18],[needle,.916,.18]]
  for(let i=1;i<pts.length;i++)g.pipe(thread,pts[i-1],pts[i],.0019,7)
}

// An angled hold-down at the right supports the rain shed. Leave the
// west cantilever open so a long torn sheet can pass through sideways.
function weather(b:Bench){
  const {g,fine}=b
  const n=fine?24:7
  const left:V=[-.858,2.307,-.448],right:V=[.892,2.217,-.455]
  g.loft(black,[
    [-1.185,.096,.316,.014,.026],[-.913,.121,.42,.02,.027],
    [.644,.144,.502,.017,-.04],[1.142,.116,.491,.016,-.067],
  ],[0,2.268,-.362],lateral)
  g.beam(iron,right,[.972,2.322,.665],.122,.108)
  g.beam(iron,left,[-.892,2.406,.699],.105,.094)
  for(const s of sides){
    const p:V=s>0?right:left
    const brace:V=s>0?[.974,1.47,-.338]:[-.967,1.624,-.359]
    g.beam(pine,brace,add(p,[.033*s,.071,.767]),.061,.089)
    const shoe:V=add(brace,[-.017*s,.162,.126])
    g.box(red,shoe,[.116,.164,.219],.01)
    if(fine){
      g.pipe(steel,add(shoe,[-.082,0,0]),add(shoe,[.077,0,0]),.034,14)
      socketHead(g,add(shoe,[s===1?.077:-.082,0,0]),[s,0,0],.017)
      socketHead(g,add(shoe,[0,.041,.1095]),Z,.009)
    }
  }
  // One continuous pan is pitched across the street, with double standing
  // seams and a folded scupper on the far side. The three replacement
  // sheets are a different stock from the oxidised outer sections.
  const roof=(u:number,z:number):V=>[u,2.52-.057*u+.082*z,z]
  const boards=7
  for(let i=0;i<boards;i++){
    const a=-1.128+2.256*i/boards,h=a+2.256/boards
    const dye=i===3||i===5?slate:shade(pine,.86+.18*Math.cos(4*i))
    const A:V=roof(a,-.851),B:V=roof(a,.717)
    const dir:V=[1,-.057,0],length=h-a
    const p=add(A,mul(dir,.0005)),q=add(B,mul(dir,.0005))
    const span=mul(dir,length-.001)
    const points=[p,q,add(q,span),add(p,span)]
    const lower=points.map(v=>add(v,[0,-.033,0]))
    g.face(points,dye,Y)
    g.face(lower,black,[0,-1,0])
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      const d=sub(points[k],points[j])
      g.face([points[j],lower[j],lower[k],points[k]],iron,[-d[2],0,d[0]])
    }
    const barA=add(A,[0,.004,0]),barB=add(B,[0,.004,0])
    g.beam(iron,barA,barB,.036,.024)
    if(fine){
      for(let j=0;j<4;j++)g.pipe(steel,add(roof(a,-.724+j*.412),[0,-.013,0]),
        add(roof(a,-.724+j*.412),[0,.026,0]),.009,7)
      g.pipe(zinc,add(A,[.016,.002,0]),add(B,[.016,.002,0]),.005,8)
    }
  }
  g.beam(iron,roof(1.11,-.844),roof(1.11,.719),.046,.088)
  // Rain can drop directly into the hidden deck return, avoiding the
  // open sewing bed and the service side electronics.
  const down:V=[1.029,0,-.843]
  g.band(black,[1.029,0,-.893],0,.104,.079,0,.009,n,up)
  g.pipe(zinc,[1.029,.08,-.843],[1.029,2.401,-.843],.06,n)
  for(const y of [.119,.668,1.431,2.147,2.321]){
    g.band(iron,down,y-.021,y+.021,.073,.052,.006,n,up)
    g.box(oiled,[1.029,y,-.765],[.114,.064,.127],.008)
    if(fine)socketHead(g,[1.086,y,-.789],X,.011)
  }
  // Suspended blade sign and replaceable service-side shutters.
  const p:V=[-.178,2.304,.594]
  for(const s of sides)g.box(black,add(p,[s*.77,.105-s*.022,-.033]),[.058,.299-s*.041,.114],.006)
  milled(g,black,p,1.797,.343,.192,.023,.008,fine?6:1)
  milled(g,slate,add(p,[0,0,.094]),1.76,.312,.044,.015,.005,fine?4:1)
  milled(g,panel,add(p,[0,.01,.109]),1.671,.253,.032,.015,.004,fine?5:1)
  g.box(iron,add(p,[0,-.153,.012]),[1.562,.108,.124],.009)
  g.box(frost,add(p,[-.124,-.211,.012]),[1.232,.022,.071],.004)
  if(!fine){
    g.box(dust,add(p,[-.188,.016,.125]),[1.016,.077,.014])
    return
  }
  label(b,add(p,[-.19,.016,.125]),'BELT REPAIR',.116)
  g.box(red,add(p,[.651,.012,.126]),[.289,.193,.022],.004)
  label(b,add(p,[.651,.012,.137]),'14',.128,dim)
  boltSet(g,add(p,[0,0,.116]),1.698,.258,.01)
  weep(g,add(p,[-.848,.12,.116]),[.003,-.214,0],Z,.029,23)
  weep(g,add(p,[.846,.12,.116]),[.004,-.136,0],Z,.033,44)
  for(let i=0;i<7;i++){
    const u=-.68+.185*i
    const q=add(p,[u,-.216,.015])
    g.pipe(black,add(q,[0,.003,-.058]),add(q,[0,.003,.062]),.006,10)
  }
}

const zinc=metal.satin(0x636560)
function output(b:Bench){
  const {g,fine}=b,n=fine?18:7
  // Operator-side console with an actual hinged tape cutter, bin,
  // receipt and bent-over serial ribbon. A riser houses the controller.
  const p:V=[.756,1.369,.382]
  g.loft(panel,[
    [.894,.174,.219,.021,-.008,.157],[.954,.207,.227,.018,-.004,.143],
    [1.126,.17,.174,.024,.052,.193],[1.267,.187,.228,.021,.012,.172],
    [1.513,.194,.199,.017,.004,.145],[1.574,.139,.209,.011,-.032,.182],
  ],[.756,0,.382],vertical)
  consolePanel(b,p,'STITCH',true)
  milled(g,iron,[.787,1.061,.361],.221,.157,.177,.023,.006,fine?5:1)
  g.box(seal,[.787,1.068,.443],[.17,.031,.046],.006)
  g.pipe(steel,[.696,1.059,.462],[.878,1.059,.462],.013,n)
  const slip=metal.grit(0xc9be9e)
  const rows=[
    [1.071,.437],[1.074,.459],[1.071,.484],[1.059,.501],[1.026,.519],[.968,.534],[.952,.553],
  ].map(([y,z],i)=>[[.737,y,z],[.836,y+.005*Math.sin(i*.78),z+.003*i]] as V[])
  skin(g,rows,slip,false,true)
  const second=rows.map(r=>r.map(p=>add(p,[0,-.001,-.001])))
  skin(g,second,dust)
  g.box(black,[.486,1.129,-.125],[.319,.426,.137],.014)
  g.box(iron,[.505,1.121,-.046],[.179,.233,.056],.007)
  g.band(black,[.509,1.164,0],-.07,.044,.059,0,.006,n,front)
  g.band(ox,[.509,1.164,0],.026,.071,.041,0,.004,n,front)
  g.pipe(iron,[.455,1.164,.07],[.58,1.164,.07],.013,n)
  // High-mounted inspection lamp. Its cable terminates at the rear plug
  // bank and never enters the hand space above the working platen.
  const head:V=[.11,1.593,.166]
  const rods:V[]=[[.393,1.216,-.121],[.296,1.758,-.209],[.11,1.721,.005],head]
  for(let i=1;i<rods.length;i++)g.beam(iron,rods[i-1],rods[i],.03,.024)
  for(const p of rods){
    g.band(zinc,p,-.033,.033,.042,0,.004,n,lateral)
    if(fine)socketHead(g,add(p,[.033,0,0]),X,.017)
  }
  g.loft(spruce,[
    [-.207,.029,.027,.006],[-.164,.061,.081,.009],
    [.141,.061,.079,.009],[.18,.042,.054,.008],
  ],head,lateral)
  g.box(dim,add(head,[0,-.061,0]),[.272,.013,.098],.004)
  loom(b,[[.609,1.445,.169],[.417,1.379,.052],[.473,1.283,-.144]],.014)
  loom(b,[[.425,1.266,-.147],[.274,1.831,-.237],[.099,1.788,-.017],[.092,1.637,.131]],.011)
  if(!fine)return
  // Apply each printed bar to the two actual triangles on the crease;
  // the distance along the rolled paper is not a linear function of Y.
  const inkPoint=(u:number,t:number)=>{
    const A=rows[4][0],B=rows[4][1],C=rows[5][1],D=rows[5][0]
    return t<u?add(add(A,mul(sub(B,A),u)),mul(sub(C,B),t))
      :add(add(A,mul(sub(D,A),t)),mul(sub(C,D),u))
  }
  for(let i=0;i<9;i++){
    const t=.112+i*.087
    g.pipe(slate,inkPoint(.196,t),inkPoint(i%2?.79:.59,t),.00087,6)
  }
  for(const s of sides){
    boltSet(g,add(head,[s*.069,0,.079]),.107,.048,.004)
    socketHead(g,[.787+s*.094,1.103,.4495],Z,.006)
  }
  gland(b,[.611,1.444,.17],[-1,-.4,-.5],.014)
}

function counter(b:Bench){
  const {g,fine}=b
  // Calibrated cutting mat under the lamp. Bright ticks are on the
  // far edge so the work order can be read with a belt on the near edge.
  const slab:V=[.173,.905,.244]
  milled(g,black,slab,.61,.017,.309,.005,.002,fine?3:1)
  g.box(rubber,[.176,.917,.241],[.573,.011,.272],.004)
  const rack:V=[-.793,.923,.556]
  g.box(zinc,rack,[.374,.043,.198],.004)
  g.box(black,add(rack,[0,.017,0]),[.354,.023,.18],.003)
  for(const s of sides){
    g.box(oiled,add(rack,[0,.053,s*.089]),[.36,.081,.007],.002)
    g.box(iron,add(rack,[s*.176,.055,0]),[.011,.076,.178],.002)
  }
  g.box(iron,add(rack,[.047,.05,0]),[.009,.068,.177],.002)
  // A row of crimp sleeves on end and two oval repair links.
  for(let i=0;i<5;i++){
    const at=add(rack,[.081+i%2*.047,.027,-.048+Math.floor(i/2)*.052])
    g.band(i===2?bronze:steel,at,0,.072-(i%3)*.012,.022,.013,.002,fine?16:7,up)
  }
  for(let i=0;i<2;i++){
    const p=add(rack,[-.107+i*.091,.033,-.005])
    const q=(x:number,z:number):V=>add(p,[x,0,z])
    formedTube(g,i===1?bronze:iron,[q(.027,-.052),q(.027,.058),q(-.027,.058),q(-.027,-.052)],.008,.019,fine?11:6)
    g.pipe(steel,q(-.032,-.041),q(.032,-.041),.0098,fine?12:6)
  }
  // Belt gauge slide. The forward knife can be drawn to the right.
  const p:V=[.165,.938,.364]
  g.box(alloy,p,[.54,.044,.025],.003)
  g.box(carbon,add(p,[-.13,.006,.011]),[.083,.052,.059],.005)
  g.pipe(black,add(p,[-.131,-.002,-.16]),add(p,[-.131,0,.017]),.007,fine?14:6)
  g.band(iron,add(p,[-.131,0,-.147]),-.027,.028,.021,0,.002,fine?14:6,up)
  if(!fine)return
  g.band(red,add(p,[-.131,0,-.147]),.021,.046,.024,0,.006,16,up)
  label(b,add(rack,[0,.057,.0925]),'RETURN',.028)
  for(let i=0;i<51;i++){
    const x=.01*(i-25)
    g.box(i%5?panel:red,add(p,[x,.022,0]),[.0014,.001,i%5?.007:.018])
  }
  for(let j=0;j<20;j++){
    const z=.119+j*.011
    const w=j%4?.00071:.00108
    g.box(spruce,[.179,.9225,z],[.539,.0007,w])
  }
  for(let j=0;j<25;j++){
    const x=-.086+j*.022
    g.box(dust,[x,.9227,.225],[.00094,.00083,.229])
  }
  for(let j=0;j<7;j++){
    const z=.146+j*.017
    scuff(g,[.246-j*.025,.9225,z],[.443,.9225,z+.068],Y,.0023,j,slate)
  }
  for(let j=0;j<4;j++){
    const u=-.068+j*.054
    const z=.521+j*.024
    scuff(g,[u,.907,z],[u+.057,.907,z-.056],Y,.004,13+j)
  }
  // Frayed lengths left after trimming, drawn just into the rubber mat.
  for(let j=0;j<3;j++){
    const x=.101+.079*j
    strand(g,j===0?cord:spruce,bezier([x,.922,.288],[x+.031,.929,.24],
      [x+.024,.928,.174],[x+.062,.922,.173],15),.0012,6)
  }
}

const rubber=metal.elastic(0x39403c)

function gallery(b:Bench){
  const {g,fine}=b,n=fine?18:7
  // Deep, ribbed electrical hatch behind the brake. Cover can swing out
  // to the right. A separately keyed breaker stays accessible when locked.
  const door:V=[-.243,1.824,-.762]
  milled(g,carbon,door,.805,.656,.103,.027,.007,fine?4:1)
  milled(g,iron,add(door,[0,0,-.052]),.778,.618,.026,.018,.004,fine?4:1)
  milled(g,pine,add(door,[0,0,-.065]),.719,.572,.019,.013,.005,fine?4:1)
  const breaker:V=[.338,1.93,-.803]
  g.box(black,breaker,[.268,.351,.14],.01)
  g.box(ox,add(breaker,[0,0,-.076]),[.239,.322,.033],.006)
  for(const s of sides){
    const post=add(breaker,[.091*s,.027,-.093])
    g.box(iron,post,[.028,.163,.038],.006)
    g.beam(black,add(post,[0,.049,0]),add(post,[0,-.041,-.051]),.027,.018)
    g.pipe(iron,add(door,[-.39,.204*s-.052,-.062]),add(door,[-.39,.204*s+.048,-.062]),.026,n)
    g.band(steel,add(door,[.317,.204*s,-.073]),-.032,.03,.033,0,.003,n,wall)
  }
  const handle=add(breaker,[0,-.015,-.145])
  g.pipe(red,add(handle,[-.095,0,0]),add(handle,[.095,0,0]),.015,n)
  for(let i=-2;i<=2;i++){
    const y=i*.08
    g.box(black,add(door,[-.04,y,-.076]),[.412,.049,.016],.005)
    g.beam(zinc,add(door,[-.237,y+.006,-.087]),add(door,[.153,y+.007,-.087]),.021,.029)
  }
  for(let k=0;k<3;k++){
    const z=-.783-.043*k
    const start:V=[.522-.08*k,1.808,z]
    const end:V=[-.341+.09*k,.781,z]
    formedTube(g,k===1?oiled:iron,[start,add(start,[0,-.329,0]),[-.251+.102*k,1.396,z],end,
      add(end,[0,-.044,.413])],.017,.049,n)
    g.pipe(iron,start,add(start,[0,.112,.088]),.023,n)
    g.band(black,add(start,[0,-.114,0]),-.021,.023,.037,0,.003,n,up)
  }
  const step:V=[-.007,1.142,-.874]
  g.box(slate,step,[.561,.127,.048],.009)
  g.box(iron,add(step,[0,0,-.033]),[.433,.091,.044],.004)
  g.pipe(black,[-.681,.616,-.803],[-.681,.184,-.804],.036,n)
  const patch:V=[-.766,.499,-.813]
  g.box(iron,patch,[.402,.283,.059],.011)
  g.box(black,add(patch,[0,0,-.035]),[.364,.242,.026],.006)
  // External double earth braid and two exposed inspection bosses.
  loom(b,[[.773,.119,-.538],[.696,.303,-.911],[.211,.642,-.873],[.053,.843,-.716]],.012)
  if(!fine)return
  boltSet(g,add(door,[0,0,-.0745]),.611,.517,.008,wall)
  boltSet(g,add(breaker,[0,0,-.0925]),.194,.281,.007,wall)
  for(const s of sides){
    socketHead(g,add(door,[.317,.204*s,-.103]),wall[0],.013)
    const center=add(patch,[s*.094,0,-.044])
    g.band(zinc,center,-.031,.041,.063,0,.004,24,wall)
    g.band(red,center,.024,.058,.054,0,.004,6,wall)
    socketHead(g,add(center,[0,0,-.058]),wall[0],.022)
    weep(g,add(door,[.319,.204*s,-.0745]),[.008,-.068,0],wall[0],.03,71+s)
  }
  for(let k=0;k<14;k++){
    const x=-.157+.017*k
    g.box(k<4?red:slate,[x,1.142,-.929],[.011,.048,.004])
  }
  scuff(g,[-.19,1.118,-.929],[-.027,1.163,-.929],wall[0],.003,18)
}

// Just outside the travel of the loading arms. The paper receipts lift
// at the corners and a dark metric rule is hung to the right of the wrenches.
function issue(b:Bench){
  const {g,fine}=b,p:V=[.156,1.789,-.488]
  milled(g,panel,p,1.062,.674,.301,.022,.009,fine?4:1)
  g.box(black,add(p,[0,0,.151]),[1.002,.612,.035],.008)
  for(const s of sides){
    g.box(iron,add(p,[0,s*.294,.178]),[.989,.036,.059],.006)
    g.box(zinc,add(p,[s*.485,0,.177]),[.026,.566,.027],.004)
  }
  const pos=(x:number,y:number,z:number)=>add(p,[x,y,z])
  const paper=metal.grit(0x948c7a)
  for(let j=0;j<2;j++){
    const a=pos(-.401+j*.138,.095,.19)
    g.box(oiled,a,[.123,.222,.044],.005)
    g.box(j===0?ink:paper,add(a,[0,-.006,.023]),[.108,.184,.008])
    g.box(red,add(a,[0,.079,.028]),[.092,.038,.027],.002)
    if(fine){
      label(b,add(a,[0,.027,.027]),j?'034':'031',.038,spruce)
      for(let k=0;k<6;k++)g.box(k<5?zinc:ox,add(a,[k%3?.009:0,-.01-.011*k,.027]),[k%3?.06:.082,.0025,.0014])
      socketHead(g,add(a,[0,.079,.0415]),Z,.007)
    }
  }
  for(let i=-2;i<=3;i++){
    const x=.089*i+.058
    const hook=pos(x,.172,.158)
    formedTube(g,steel,[hook,add(hook,[0,0,.063]),add(hook,[0,.032,.064])],.006,.014,fine?8:6)
    const c=pos(x,.139,.218)
    g.band(i===-1?ox:steel,c,-.012,.009,.038,.023,.004,fine?18:7,front)
    const bottom=add(c,[.003,-.19-.02*(i+2),0])
    g.beam(i===0?spruce:iron,add(c,[0,-.024,0]),bottom,.011,.023)
    const at=add(bottom,[0,.013,0])
    g.band(i%2?bronze:steel,at,-.011,.011,.032,.017,.003,fine?14:6,front)
    if(fine){
      g.beam(i%2?black:spruce,add(bottom,[0,.042,.001]),add(bottom,[0,.131,.002]),.022,.025)
      const lug=pos(x,.172,.17)
      g.band(gum,lug,-.006,.017,.02,.004,.002,14,front)
    }
  }
  if(!fine)return
  for(let i=0;i<15;i++)for(let j=0;j<6;j++){
    const q=pos(-.451+i*.064,.228-j*.085,.1685)
    g.band(slate,q,-.003,.002,.005,0,0,6,front)
  }
  boltSet(g,pos(0,0,.2075),.91,.588,.01)
  scuff(g,pos(-.36,-.29,.2075),pos(-.179,-.297,.2075),Z,.007,61)
  const rule=pos(.409,-.019,.194)
  g.box(oiled,rule,[.055,.45,.011])
  g.pipe(steel,add(rule,[0,.203,-.052]),add(rule,[0,.203,.011]),.011,10)
  for(let k=0;k<31;k++){
    const h=.173-k*.012
    g.box(ink,add(rule,[k%3?.016:.007,h,.0057]),[k%3?.014:.031,.0015,.0011])
  }
}
