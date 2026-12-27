// Wet-lab proof counter built into the base of a rain pier. The actual
// exposure is in the hood. The external enlarger projects the crop onto
// a marked board with a red filter across the lens.
import { add, mul, X, Y, Z, type Axes, type V } from '../../../vessel/geometry'
import { metal, formedTube, milled } from '../../../port/metalwork'
import {
  alloy, carbon, front, lateral, seal, shade, sides, socketHead, steel, tau, vertical,
} from '../form.ts'
import { basalt, cast, slag } from '../mineral.ts'
import { weep, scuff, weld } from '../wear.ts'
import {
  type Bench, black, boltSet, bronze, cord, dim, dust, frost, gland, glass,
  gum, iron, label, louvre, oiled, ox, panel, side, slate, type as ink, up, vernier, wall,
} from './fixtures.ts'
import { proof } from './proof.ts'
import { transport } from './transport.ts'
import { loom } from './textile.ts'

const blackened=metal.satin(0x353434)
const nickel=metal.turned(0x928d80)
const opal=metal.glass(0x2e4a43)
const heater=metal.enamel(0x6f4037)
const chlorite=metal.ceramic(0x74786a)
const screen=metal.enamel(0x364844)
const darkRed=metal.optic(0xb74328)
const print=metal.grit(0xb8ae99)
const blank=metal.grit(0x34302f)

function foundations(b:Bench){
  const {g,fine}=b
  // Board-tied buttress and dogleg return. The processor and walkway
  // share a drain below the thrust block, with a second, open side feed.
  cast(g,slag,[-.272,.437,.253],front,1.348,.874,1.114,fine,
    {lot:63,batter:[.079,.107],ties:[3,2]})
  cast(g,basalt,[-.927,1.278,-.132],front,.409,2.546,.714,fine,
    {lot:35,batter:[.061,-.029],ties:[1,6]})
  const back:V=[-.388,0,-.629]
  g.loft(fin,[
    [.607,.491,.219,.017],[1.473,.553,.194,.032],
    [2.189,.583,.186,.029,.014,-.039],[2.503,.587,.284,.033,.016,-.053],
  ],back,vertical)
  g.loft(oiled,[
    [0,.118,.103,.009],[.769,.163,.127,.016],[1.093,.179,.132,.017],
  ],[.556,0,-.517],vertical)
  const bay:V=[.468,0,.001]
  // Shorter processor cabinet. Toe recess and rolled diagonal heel
  // allow a wheeled refill can to dock below its side door.
  g.loft(blackened,[
    [.117,.312,.308,.033,.041,.074],[.311,.374,.451,.041,.064,.014],
    [.539,.396,.519,.031,.063,.001],[.727,.366,.561,.028,.077],
    [1.167,.346,.539,.023,.074],[1.621,.328,.493,.021,.071,.046],
    [1.769,.287,.398,.023,.062,.083],
  ],bay,vertical)
  g.box(iron,[.507,.412,.429],[.626,.372,.349],.027)
  g.box(panel,[.493,1.247,.384],[.608,.326,.299],.019)
  // Upper visor has a steep rain side and a compressed drip edge. Open
  // front and back corners keep the duct inspection cover accessible.
  g.loft(fin,[
    [-.806,.637,.161,.026,-.059,.069],[-.391,.666,.197,.017,-.019,.013],
    [.245,.594,.079,.011,-.037,-.092],[.372,.521,.053,.009,-.067,-.111],
  ],[-.392,2.482,0],front)
  g.loft(screen,[
    [-.819,.657,.052,.009,-.049,.111],[-.467,.664,.047,.009,-.041,.129],
    [.204,.621,.041,.007,-.064,-.035],[.417,.576,.027,.004,-.061,-.101],
  ],[-.396,2.543,0],front)
  // Replenisher and waste channel under the feed table.
  g.loft(black,[
    [-.461,.51,.198,.021,0,-.043],[.241,.527,.128,.023,-.021,-.014],
    [.474,.514,.081,.016,-.051,.024],[.58,.481,.068,.014,-.071,.044],
  ],[-.356,.802,0],front)
  g.box(steel,[-.402,.914,.114],[1.133,.067,1.067],.016)
  g.box(gum,[-.409,.947,.123],[1.092,.022,1.034],.007)
  if(!fine)return
  for(let j=0;j<6;j++){
    const x=-.924+.176*j
    const a:V=[x,2.733,-.467],q:V=[x-.016,2.487,.411]
    g.beam(iron,add(a,[0,-.015,-.278]),a,.029,.053,.006)
    g.beam(iron,a,q,.024,.051,.004)
    socketHead(g,a,Y,.013)
  }
  const sill:V=[-.393,.913,.645]
  g.box(nickel,sill,[.813,.064,.031],.004)
  label(b,add(sill,[.014,0,.0155]),'MASK',.035,blank)
  for(const s of sides){
    const p=add(sill,[.372*s,0,.0155])
    socketHead(g,p,Z,.009)
    scuff(g,add(sill,[.113*s,-.024,.0155]),add(sill,[.275*s,-.019,.0155]),Z,.004,34+s)
  }
}

const fin=metal.carbon(0x25282a)
const axis:V=[-.333,0,.044]
function optics(b:Bench){
  const {g,fine}=b,n=fine?38:12
  const at=(x:number,y:number,z:number)=>add(axis,[x,y,z])
  const bracket:V=[-.319,0,-.253]
  g.box(blackened,add(bracket,[0,1.69,0]),[.166,1.596,.227],.022)
  for(const s of sides){
    const p=add(bracket,[s*.138,0,.046])
    g.band(alloy,p,.924,2.35,.044,0,.008,n,up)
    for(const y of [1.067,1.856,2.234])g.band(black,p,y-.057,y+.059,.063,0,.009,n,up)
  }
  g.loft(iron,[
    [-.379,.277,.181,.021],[.043,.235,.196,.023],[.176,.166,.168,.019],
  ],at(0,1.916,0),front)
  g.turn(screen,axis,[
    [1.756,.073],[1.78,.217],[1.861,.221],[2.019,.205],[2.076,.151],
    [2.129,.114],[2.129,0],
  ],n,up)
  g.band(carbon,axis,2.048,2.137,.184,0,.011,n,up)
  for(let j=0;j<4;j++){
    const a=2.1+.026*j
    g.band(j===2?iron:blackened,axis,a,a+.017,.182-.013*j,.089,.003,n,up)
  }
  g.band(dry,axis,2.127,2.196,.126,0,.007,n,up)
  // Focus bellows fold on a taper, each crease ending against the
  // square pressure plate. The viewer can see right up to the carrier.
  g.box(black,at(0,1.766,.009),[.551,.069,.521],.018)
  g.box(nickel,at(.044,1.713,.022),[.593,.034,.539],.009)
  const folds=fine?11:6
  for(let i=0;i<folds;i++){
    const a=i/folds,y=1.43+.278*a,w=.117+.077*a,h=.28/folds
    g.loft(i===2?seal:rubber,[
      [y-.001,w-.014,w-.023,.013],[y+.51*h,w+.021,w+.009,.017],
      [y+h,w-.009,w-.019,.014],
    ],axis,vertical)
  }
  g.box(welt,at(0,1.432,0),[.31,.051,.29],.011)
  g.band(iron,axis,1.371,1.43,.143,0,.006,n,up)
  g.band(black,axis,1.286,1.396,.113,0,.011,n,up)
  g.band(bronze,axis,1.303,1.327,.124,.104,.004,n,up)
  g.turn(nickel,axis,[
    [1.317,.073],[1.267,.071],[1.251,.087],[1.247,.1],[1.259,.106],[1.308,.1],
  ],n,up)
  g.band(opal,axis,1.253,1.281,.091,0,.007,n,up)
  const swing=at(-.171,1.247,-.035)
  g.band(iron,swing,-.056,.568,.021,0,.004,n,up)
  g.beam(blackened,swing,at(0,1.203,.016),.023,.038)
  g.band(blackened,axis,1.181,1.214,.128,.103,.004,n,up)
  g.band(darkRed,axis,1.19,1.202,.11,0,.003,n,up)
  const c=at(0,1.936,.201)
  milled(g,black,c,.293,.117,.086,.013,.005,fine?4:1)
  g.box(heater,add(c,[0,0,.04]),[.242,.089,.024],.004)
  label(b,add(c,[0,0,.052]),'DUP',.041)
  if(!fine)return
  boltSet(g,add(c,[0,0,.043]),.264,.083,.007)
  for(let j=0;j<26;j++){
    const a=tau*j/26
    const d:V=[Math.sin(a),0,Math.cos(a)]
    g.pipe(dry,add(at(0,1.331,0),mul(d,.112)),add(at(0,1.367,0),mul(d,.112)),.0043,6)
    g.band(iron,add(at(0,2.195,0),mul(d,.086)),-.003,.006,.009,0,.001,9,up)
  }
  for(const s of sides){
    const pin=at(s*.196,1.906,.052)
    g.band(nickel,pin,-.023,.091,.072,0,.003,n,side(s))
    g.band(gum,pin,.071,.128,.074,0,.005,n,side(s))
    socketHead(g,add(pin,[.128*s,0,0]),[s,0,0],.026)
  }
  const a=at(.161,1.936,.115)
  loom(b,[a,at(.429,2.056,.137),at(.373,2.233,-.167),at(.352,2.12,-.389)],.018)
}
const dry=metal.satin(0x787069)
const rubber=metal.elastic(0x252326)
const welt=metal.satin(0x514846)

export function enlarger(b:Bench){
  foundations(b)
  optics(b)
  easel(b)
  carrier(b)
  tanks(b)
  processor(b)
  shielding(b)
  discharge(b)
  transport(b)
}

// The hinged easel has four movable stops and brass runners. The
// current proof is caught only by the bottom two corners. A greasy red
// pencil has been left on the guard, against its anti-roll stop.
function easel(b:Bench){
  const {g,fine}=b,n=fine?21:8
  const p:V=[-.353,.966,.212]
  const at=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.box(iron,p,[.791,.031,.519],.007)
  g.box(black,at(0,.018,0),[.737,.019,.472],.004)
  g.box(print,at(0,.029,0),[.634,.009,.368],.002)
  proof(b,'viaduct',at(-.017,.034,-.151),vertical,.487,.292,.005,104)
  for(const s of sides){
    const edge=at(0,.043,.193*s)
    g.box(lead,edge,[.736,.033,.057],.004)
    const guide=at(s*.295,.043,0)
    g.box(dry,guide,[.038,.019,.381],.003)
    const lock=at(s*.311,.051,.134)
    g.box(black,lock,[.173,.029,.057],.004)
    g.box(oiled,add(lock,[0,-.006,0]),[.195,.021,.032],.003)
    g.band(nickel,lock,.009,.029,.027,0,.003,n,up)
    g.band(gum,lock,.023,.044,.021,0,.004,n,up)
    if(!fine)continue
    socketHead(g,add(lock,[0,.044,0]),Y,.009)
    for(let k=0;k<48;k++){
      const u=-.329+k*.014
      g.box(k===24?heater:ink,add(edge,[u,.0165,.001]),[k%4?.0014:.0026,.0018,k%4?.013:.029])
    }
    for(let k=-5;k<=5;k++)g.box(black,add(guide,[.001,.0091,k*.025]),[.021,.002,.004])
    g.band(bronze,add(guide,[0,0,-.156]),.003,.014,.023,0,.003,6,up)
  }
  const hinge=at(0,.03,-.249)
  g.band(nickel,hinge,-.342,.334,.021,0,.002,n,lateral)
  for(let j=0;j<4;j++){
    const a=-.311+j*.17
    g.band(black,hinge,a,a+.082,.033,0,.004,n,lateral)
  }
  if(!fine)return
  const pencil=at(-.106,.0002,.313)
  g.turn(heater,pencil,[
    [-.083,0],[-.083,.009],[.062,.009],[.077,.004],[.077,0],
  ],6,lateral,0,tau,true)
  g.pipe(black,add(pencil,[.075,0,0]),add(pencil,[.083,0,0]),.004,8,.0007)
  g.box(black,add(pencil,[0,-.003,.01]),[.179,.014,.008],.002)
  g.band(bronze,pencil,-.079,-.068,.01,.008,.0004,12,lateral)
}

// Strip holder slides straight out. Rack and pinion selects the negative
// under the lamp. A removable folding glass is attached at the far end.
function carrier(b:Bench){
  const {g,fine}=b,n=fine?26:9
  const seat:V=[-.279,1.691,.325]
  const p=(x:number,y:number,z:number)=>add(seat,[x,y,z])
  g.box(black,seat,[.621,.06,.099],.008)
  g.box(bronze,p(0,.013,.046),[.598,.023,.015],.002)
  g.box(iron,p(-.091,0,.067),[.33,.043,.068],.009)
  g.box(gum,p(-.091,.001,.096),[.306,.031,.049],.007)
  const screw=p(.217,.023,.041)
  g.band(iron,screw,-.04,.087,.037,0,.004,n,front)
  g.band(ebon,screw,.062,.102,.058,0,.009,n,front)
  const viewer:V=[-.783,1.245,.213]
  const base:V=[-.83,.948,.133]
  g.band(black,base,-.011,.064,.073,0,.009,n,up)
  g.band(iron,base,.018,.131,.046,0,.005,n,up)
  const arm=add(base,[.006,.083,.003]),elbow:V=[-.847,1.303,.002]
  g.beam(blackened,arm,elbow,.048,.029)
  g.beam(dry,elbow,viewer,.038,.024)
  for(const anchor of [arm,elbow,viewer]){
    g.band(ebon,anchor,-.037,.039,.042,0,.004,n,lateral)
    if(fine)socketHead(g,add(anchor,[.039,0,0]),X,.015)
  }
  const glass=add(viewer,[.063,0,.007])
  const ax:Axes=[[0,.91712,.39861],X,[0,.39861,-.91712]]
  g.turn(iron,glass,[
    [-.064,.079],[-.052,.092],[-.023,.092],[.011,.085],
    [.041,.11],[.059,.111],[.068,.102],[.068,.079],
  ],n,ax)
  g.band(blackened,glass,-.057,.044,.086,.068,.002,n,ax)
  g.band(opal,glass,.039,.054,.092,0,.006,n,ax)
  g.band(blackened,glass,-.067,-.041,.093,.038,.004,n,ax)
  if(!fine)return
  socketHead(g,add(screw,[0,0,.102]),Z,.017)
  for(let j=0;j<21;j++){
    const a=tau*j/21
    g.pipe(dry,add(screw,[.058*Math.sin(a),.058*Math.cos(a),.071]),
      add(screw,[.058*Math.sin(a),.058*Math.cos(a),.093]),.003,6)
    const u=-.284+j*.025
    g.box(print,p(u,.028,.041),[.006,.005,.024])
  }
  // Cut end of the strip, down the far side of the negative gate.
  g.box(blank,p(-.344,.019,-.016),[.094,.004,.086])
  for(let j=0;j<8;j++)g.box(nickel,p(-.308-j*.011,.021,.016),[.006,.002,.006])
}

const lead=metal.satin(0x5a554c)
const ebon=metal.satin(0x2e2d2d)

// Processor is fed from the top, above the drip line of the print tray.
// Its two tanks are removable. The valves point outboard so a leaking
// feed seal wets the catch basin rather than the exposed negative.
function tanks(b:Bench){
  const {g,fine}=b,n=fine?31:9
  const p:V=[.484,1.732,.005]
  g.box(ebon,p,[.723,.193,.711],.021)
  g.box(chlorite,add(p,[0,.086,.011]),[.648,.086,.603],.008)
  for(const s of sides){
    const c=add(p,[s*.147,.11,.042])
    const h=s===-1?.346:.244
    g.band(iron,c,-.028,.051,.137,0,.011,n,up)
    g.turn(s<0?heater:glass,c,[
      [.031,.024],[.034,.119],[.053,.131],[h-.052,.13],
      [h,.084],[h+.013,.054],[h+.057,.051],[h+.057,0],
    ],n,up)
    g.band(black,c,h+.027,h+.089,.067,0,.011,n,up)
    g.band(steel,c,h+.077,h+.123,.036,0,.004,n,up)
    const hose=add(c,[0,h+.101,0])
    const end:V=[.507+.229*s,1.511,-.344]
    formedTube(g,s<0?gum:bronze,[hose,add(hose,[0,.167,0]),add(hose,[s*.051,.173,-.283]),
      add(end,[0,.341,-.107]),end],.021,.094,b.n)
    const labelPos=add(c,[0,.127,.118])
    g.box(blackened,labelPos,[.216,.107,.072],.011)
    g.box(heater,add(labelPos,[0,0,.034]),[.146,.08,.01],.005)
    label(b,add(labelPos,[0,0,.039]),s<0?'A':'B',.047)
    if(!fine)continue
    g.band(nickel,c,.156,.197,.136,.123,.002,n,up)
    for(let j=0;j<5;j++){
      const q=add(labelPos,[-.088,-.031+.015*j,.036])
      g.box(j===3?dim:ink,q,[.019,.004,.001])
    }
    gland(b,end,[0,1,-.32],.024)
    for(let k=0;k<21;k++){
      const t=tau*k/21,u=.067*Math.sin(t),v=.067*Math.cos(t)
      g.pipe(dry,add(c,[u,h+.04,v]),add(c,[u,h+.077,v]),.003,6)
    }
  }
  const post=add(p,[0,.326,-.278])
  g.box(black,post,[.686,.65,.088],.018)
  const roof=add(post,[0,.339,.171])
  g.box(lead,roof,[.751,.092,.638],.022)
  g.box(screen,add(roof,[.024,.038,.009]),[.719,.054,.663],.01)
  const lip=add(roof,[0,-.021,.286])
  g.box(ebon,lip,[.559,.126,.136],.013)
  label(b,add(lip,[.016,0,.068]),'FIXER',.062)
  const sight:V=[.484,1.577,.34]
  g.box(fin,sight,[.486,.133,.258],.017)
  g.box(dry,add(sight,[0,.009,.121]),[.412,.081,.066],.009)
  if(!fine)return
  boltSet(g,add(lip,[0,0,.068]),.491,.082,.008)
  for(let j=0;j<12;j++){
    const c=add(sight,[-.149+.027*j,.013,.154])
    g.box(j===7?dim:gum,c,[.016,.038,.008],.002)
  }
  for(const s of sides){
    g.beam(lead,add(post,[s*.296,-.107,0]),add(roof,[s*.335,-.038,.16]),.046,.043,.005)
    g.pipe(steel,add(roof,[s*.309,.064,.242]),add(roof,[s*.321,.058,-.247]),.016,n)
  }
}

function processor(b:Bench){
  const {g,fine}=b,n=fine?23:8
  const p:V=[.475,1.29,.541]
  g.box(ebon,p,[.623,.369,.118],.018)
  milled(g,lead,add(p,[0,.003,.059]),.593,.324,.045,.023,.009,fine?4:1)
  const knob=add(p,[.139,-.018,.082])
  vernier(b,knob,.102,2.042)
  const counter=add(p,[-.111,.066,.084])
  g.box(black,counter,[.279,.133,.037],.013)
  g.box(glass,add(counter,[0,0,.018]),[.25,.102,.019],.008)
  label(b,add(counter,[0,0,.0275]),'8X5',.059,dim)
  for(let j=0;j<4;j++){
    const a=add(p,[-.212+.064*j,-.079,.097])
    g.box(black,a,[.054,.099,.043],.004)
    g.box(j===3?ox:panel,add(a,[0,.005,.023]),[.038,.071,.027],.006)
    if(fine)g.box(j===2?dim:dust,add(a,[0,.018,.036]),[.022,.008,.003])
  }
  const vent:V=[.486,.456,.612]
  louvre(b,vent,.411,.234,8)
  const jamb:V=[.742,.914,.558]
  g.box(lead,jamb,[.212,.386,.164],.011)
  g.box(black,add(jamb,[0,0,.092]),[.159,.341,.06],.008)
  const accept=add(jamb,[0,.053,.117])
  g.band(nickel,accept,-.033,.036,.067,0,.006,n,front)
  g.band(black,accept,.03,.061,.044,0,.009,n,front)
  g.box(bronze,add(accept,[0,0,.059]),[.073,.027,.012],.003)
  g.box(black,add(accept,[0,0,.065]),[.047,.012,.005])
  g.box(ox,add(jamb,[0,-.107,.123]),[.094,.043,.028],.006)
  if(!fine){
    g.box(dim,add(counter,[0,0,.027]),[.119,.018,.006])
    return
  }
  boltSet(g,add(p,[0,.003,.0815]),.523,.274,.008)
  boltSet(g,add(jamb,[0,0,.122]),.121,.299,.007)
  const door:V=[.913,.83,.004]
  g.box(lead,door,[.079,.567,.726],.021)
  g.box(black,add(door,[.034,0,0]),[.048,.531,.632],.017)
  for(let j=0;j<13;j++){
    const p=add(door,[.059,-.218+.035*j,.03])
    g.beam(j%5?iron:dry,p,add(p,[0,.016,.221]),.011,.029)
  }
  for(const s of sides){
    const a=add(door,[.057,.193*s,-.168])
    g.band(lead,a,-.036,.04,.077,0,.007,n,side(1))
    socketHead(g,add(a,[.04,0,0]),X,.029)
    weep(g,add(door,[.058,.212,-.117*s]),[0,-.131,.012],X,.042,38+s)
  }
  loom(b,[add(door,[.07,.194,-.183]),[1.072,1.033,-.308],[.979,.526,-.354],
    add(door,[.057,-.193,-.168])],.021)
  const clip=add(door,[.122,.034,-.241])
  g.box(ebon,clip,[.137,.061,.168],.007)
  socketHead(g,add(clip,[.0685,0,0]),X,.014)
  g.pipe(dry,add(door,[.081,-.198,-.174]),add(door,[.079,.192,-.173]),.017,n)
}

// One sprung screen protects the replenisher glass. Its latch is on
// the packing side, away from the customer access to the coin counter.
function shielding(b:Bench){
  const {g,fine}=b,n=fine?21:7
  const sill:V=[.493,1.879,.304]
  for(const s of sides){
    const base=add(sill,[s*.304,0,0])
    g.pipe(blackened,base,add(base,[0,.538,-.064]),.027,n)
    g.band(black,base,-.084,.041,.053,0,.007,n,up)
  }
  g.box(lead,add(sill,[0,.204,-.034]),[.691,.056,.06],.008)
  for(let j=0;j<6;j++){
    const x=.239+.102*j
    g.pipe(steel,[x,1.814,.285],[x,2.405,.243],.008,n)
  }
  g.box(iron,add(sill,[0,.106,-.018]),[.051,.203,.073],.006)
  const light:V=[-.496,2.309,.286]
  g.box(ebon,light,[.762,.148,.113],.016)
  g.box(black,add(light,[0,-.079,.009]),[.721,.037,.089],.007)
  g.box(frost,add(light,[0,-.09,.006]),[.669,.029,.071],.009)
  const head:V=[-.895,1.706,.049]
  g.box(ebon,head,[.289,1.264,.443],.029)
  g.box(lead,add(head,[.01,.067,.218]),[.259,1.076,.071],.019)
  g.box(blackened,add(head,[.013,.106,.253]),[.222,.941,.042],.011)
  const text='PHOTO'
  for(let i=0;i<5;i++){
    const loc=add(head,[.016,.447-i*.174,.271])
    if(fine)label(b,add(loc,[0,0,.003]),text[i],.114,i===2?print:dust)
    else g.box(i===2?print:slate,loc,[.079,.092,.016])
  }
  const lower=add(head,[.011,-.467,.269])
  g.box(heater,lower,[.217,.113,.052],.007)
  label(b,add(lower,[0,0,.026]),'12',.064)
  // Roof overhang returns to a rear rail with caged plug bank. The
  // service switch projects from the shaded side of the pier.
  const rail:V=[-.383,1.874,-.795]
  g.box(black,rail,[.804,.463,.105],.031)
  g.box(lead,add(rail,[0,.011,-.029]),[.757,.357,.079],.011)
  for(let j=-2;j<=2;j++){
    const plug=add(rail,[.134*j,.055,-.071])
    g.band(black,plug,-.031,.039,.057,0,.006,n,wall)
    g.band(j===1?heater:nickel,plug,.026,.057,.041,0,.004,8,wall)
    if(fine)socketHead(g,add(plug,[0,0,-.057]),wall[0],.016)
  }
  const drain:V=[-.758,.131,.376]
  g.box(blackened,drain,[.282,.193,.282],.018)
  g.band(lead,drain,.065,.203,.114,0,.009,n,up)
  const at=add(drain,[.047,.117,.014])
  formedTube(g,steel,[at,add(at,[-.089,.261,0]),[-.746,.646,.374],[-.392,.686,.254]],.058,.084,n)
  g.band(ebon,drain,.207,.274,.078,0,.007,n,up)
  const service:V=[-.492,.403,.291]
  g.box(screen,service,[.419,.389,.147],.016)
  g.box(black,add(service,[0,.014,.071]),[.376,.334,.067],.013)
  for(const s of sides){
    const valve=add(service,[.088*s,.043,.111])
    g.band(dry,valve,-.036,.032,.078,0,.009,n,front)
    g.band(s===1?heater:bronze,valve,.023,.066,.058,0,.008,6,front)
    if(fine)socketHead(g,add(valve,[0,0,.066]),Z,.021)
  }
  g.box(lead,[-1.082,1.416,-.478],[.143,.767,.438],.021)
  const patch:V=[-1.134,1.436,-.477]
  g.box(heater,patch,[.041,.673,.362],.016)
  for(let j=0;j<7;j++)g.box(ebon,add(patch,[-.021,-.136+j*.063,0]),[.011,.027,.277])
  if(!fine)return
  for(const s of sides){
    const pin=add(light,[.331*s,0,.0565])
    socketHead(g,pin,Z,.011)
    weep(g,pin,[0,-.039,0],Z,.012,s+41)
    const lap=add(head,[.103*s,-.411,.249])
    g.band(black,lap,-.011,.029,.021,0,.003,11,front)
  }
  boltSet(g,add(service,[0,.014,.1045]),.307,.271,.009)
  weld(g,add(service,[-.149,-.134,.1045]),add(service,[.154,-.134,.1045]),Z,.006)
  boltSet(g,add(rail,[0,.011,-.0685]),.691,.281,.011,wall)
  const port:V=[-.794,.518,-.753]
  g.band(black,port,-.095,.081,.079,0,.006,n,wall)
  formedTube(g,cord,[add(port,[0,0,-.041]),[-.918,.524,-.875],[-.952,1.648,-.888],
    [-.71,1.672,-.803]],.024,.124,n)
  for(let j=0;j<10;j++){
    const f=add(sill,[-.286+.066*j,.211,-.002])
    g.box(j===7?darkRed:shade(ink,.83),f,[.021,.02,.006],.002)
  }
  g.box(heater,[.015,.348,.269],[.171,.186,.062],.021)
  label(b,[.015,.348,.3],'09',.071)
}

function discharge(b:Bench){
  const {g,fine}=b,n=fine?23:9
  const shoe:V=[.609,0,.132]
  g.loft(slate,[
    [0,.176,.327,.021],[.039,.207,.341,.023],[.12,.192,.291,.022],
    [.204,.21,.307,.013],
  ],shoe,vertical)
  g.box(gum,add(shoe,[0,.135,.166]),[.401,.127,.284],.018)
  for(const s of sides){
    const d=add(shoe,[.134*s,.12,.314])
    g.band(steel,d,-.03,.01,.038,0,.006,n,front)
    if(fine)socketHead(g,add(d,[0,0,.01]),Z,.021)
  }
  const pull:V=[-.284,.498,-.842]
  g.box(blackened,pull,[.723,.521,.136],.023)
  g.box(dry,add(pull,[0,.011,-.047]),[.671,.477,.045],.009)
  for(let i=-2;i<=2;i++){
    const pos=add(pull,[0,.057*i,-.066])
    g.box(gum,pos,[.459,.044,.033],.004)
    g.box(screen,add(pos,[0,.011,-.013]),[.422,.031,.022],.004)
  }
  const ramp:V=[.226,.975,-.613]
  g.box(screen,ramp,[.464,.28,.343],.033)
  g.band(black,ramp,-.181,.023,.118,0,.007,n,front)
  g.band(steel,ramp,-.214,-.174,.081,0,.008,8,front)
  g.band(lead,ramp,-.246,-.188,.047,0,.005,n,front)
  const end:V=[.523,1.038,-.629]
  g.box(lead,end,[.209,.272,.173],.012)
  formedTube(g,gum,[add(ramp,[0,0,-.194]),add(ramp,[.121,.181,-.237]),
    add(end,[.023,.213,-.189]),end],.026,.097,n)
  if(!fine)return
  boltSet(g,add(pull,[0,.011,-.0695]),.614,.432,.011,wall)
  const plate=add(pull,[.024,-.179,-.074])
  g.box(ink,plate,[.253,.06,.014],.004)
  for(let i=-8;i<=8;i++)g.box(ebon,add(plate,[.014*i,0,-.007]),[i%2?.004:.009,.033,.003])
  for(const s of sides){
    const u=add(end,[.069*s,0,-.09])
    g.band(black,u,-.032,.018,.029,0,.002,n,front)
    socketHead(g,add(u,[0,0,-.032]),wall[0],.015)
  }
}
