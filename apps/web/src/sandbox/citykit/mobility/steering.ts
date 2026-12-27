import { metal } from '../../port/metalwork'
import { type Axes, type V, along, sub, tau } from '../../vessel/geometry'
import { type Yard, nose, pair, wire } from './coachwork.ts'
import {
  at, badge, burnish, cast, charcoal, clock, code, dark, die, gun, leather, meter,
  mix, nickel, oxide, radium, rect, screw, shade, side, steel, top,
} from './machining.ts'

const amber=metal.optic(0xf4a444)
const beam=metal.optic(0xffe5b6)
const windscreen=metal.glass(0x284853)

function fork(a:Yard) {
  const {g,m,tube}=a
  // Both lower members stay outboard of the tread. The inner travel stops
  // are deliberately above the front of the guard. A cross brace fits over
  // the centre rather than intersecting the rotating bead.
  for(const s of pair) {
    const b=side(s)
    const frame=(x:number,z:number,y:number):V=>[x*s,y,z]
    const cut=[[-.053,.471],[.036,.426],[.29,.554],[.332,.606],[.302,.686],[.232,.688]]
    const path=cut.map(([z,y]):[number,number]=>[-s*z,y])
    die(a,m.frame,frame(.188,0,0),b,path,.031,.021,4)
    die(a,m.panel,frame(.196,0,0),b,
      [[.016,.474],[.254,.56],[.309,.608],[.285,.666],[.244,.655]].map(([z,y])=>[-s*z,y]),.012,.016,4)
    const diagonal=clock(b,s<0?.465:-.465)
    die(a,shade,frame(.198,.188,.566),diagonal,rect(.137,.023),.006,.011,4)
    for(const [z,y] of [[.109,.513],[.278,.622],[.236,.614]])
      screw(a,frame(.197,z,y),b,.012)
    g.pipe(cast,frame(.148,.276,.647),frame(.197,.276,.647),.036,18)
    screw(a,frame(.197,.276,.647),b,.026)
    const root=frame(.17,.284,.64), post=frame(.08,.312,1.047)
    const axes=along(root,post), length=Math.hypot(...sub(post,root))
    g.turn(burnish,root,[[0,0],[0,.018],[length,.018],[length,0]],18,axes)
    g.turn(cast,root,[[.028,.016],[.034,.029],[.05,.029],[.063,.024],
      [.255,.023],[.274,.026],[.286,.026],[.289,.017]],22,axes)
    for(const t of [.045,.073,.248,.28])
      g.band(t===.073?m.accent:nickel,root,t-.003,t+.003,.0296,.0211,.001,18,axes)
    const p=at(root,axes,0,0,.353)
    g.band(m.trim,p,-.013,.013,.026,.017,.003,16,axes)
    // A return loop allows steering travel without dragging the conduits
    // over the lacquer. Two straps fasten them behind each caster shroud.
    tube(wire,[frame(.192,.114,.514),frame(.202,.21,.576),frame(.21,.355,.61),
      frame(.184,.374,.768),frame(.127,.352,.868),frame(.109,.33,.96)],.0065,.04)
    g.pipe(nickel,frame(.189,.099,.509),frame(.202,.132,.528),.011,12)
    const boot=frame(.206,.359,.642), route=along(boot,frame(.184,.374,.768))
    g.turn(shade,boot,[[0,.005],[.003,.009],[.041,.009],[.046,.005]],12,route)
    for(const t of [.006,.031])
      g.band(nickel,boot,t,t+.006,.01,.008,.001,12,route)
    g.pipe(steel,frame(.171,.32,.667),frame(.201,.362,.663),.0055,8)
    g.band(gun,boot,.018,.023,.013,.008,.001,12,route)
  }
}

function lamp(a:Yard) {
  const {g,m}=a
  const c:V=[0,.699,.369]
  const outline:[number,number][]=[[-.196,-.021],[-.163,-.059],[-.079,-.084],[.081,-.084],
    [.164,-.059],[.196,-.021],[.189,.041],[.141,.077],[-.138,.077],[-.189,.041]]
  die(a,shade,c,nose,outline,.097,.024,4)
  die(a,m.panel,[0,.699,.375],nose,outline.map(([x,y])=>[x*.968,y*.913]),.028,.024,4)
  const z0:V=[0,.699,.379]
  g.turn(gun,z0,[[-.01,0],[-.01,.074],[.007,.075],[.013,.069],[.013,.059],[.005,.056]],40,nose)
  g.turn(nickel,z0,[[.006,.069],[.013,.07],[.017,.066],[.017,.06],[.01,.058]],40,nose)
  g.turn(meter,z0,[[.005,.062],[.012,.06],[.015,.048],[.018,.037],[.018,0]],36,nose)
  for(let j=0;j<6;j++) {
    const b=clock(nose,j*tau/6)
    const o=at(z0,b,.0467,0,.015)
    g.turn(cast,o,[[-.005,.012],[.003,.012],[.006,.009],[.004,0]],12,b)
    g.turn(beam,o,[[0,.007],[.005,.008],[.008,.006],[.009,0]],14,b)
  }
  g.turn(steel,z0,[[.015,.031],[.023,.029],[.023,.025],[.015,.024]],28,nose)
  g.turn(m.glow,z0,[[.012,.024],[.023,.023],[.029,.017],[.033,0]],24,nose)
  for(const s of pair) {
    // The marker lens is recessed between removable transverse guards.
    const o:V=[s*.127,.707,.381]
    die(a,gun,o,nose,rect(.078,.046),.018,.013,4)
    die(a,meter,at(o,nose,0,0,.003),nose,rect(.067,.035),.007,.011,4)
    for(let j=-2;j<=2;j++)
      g.box(amber,[o[0]+j*.011,.707,.386],[.007,.017,.006],.0016)
    screw(a,[s*.151,.669,.375],nose,.013,steel)
    for(let j=0;j<3;j++)
      g.box(shade,[s*(.095+.017*j),.662+j*.004,.375],[.009,.017,.003],.0008)
  }
  a.w.lamp([0,.7,.423],0xffcf92,.45,-.33)
}

function levers(a:Yard,s:number) {
  const {g,m,tube}=a
  const center:V=[s*.203,1.093,.277], end:V=[s*.34,1.093,.203]
  const b=along(center,end), length=Math.hypot(...sub(end,center))
  const grip=mix(leather,m.inlay,.27)
  g.turn(grip,center,[[-.004,.012],[-.003,.026],[.012,.026],[.023,.021],[.078,.022],
    [length-.017,.021],[length-.012,.024],[length,.024],[length,.014]],24,b)
  for(let j=0;j<14;j++) {
    const h=.021+j*.0087
    g.turn(j%4?grip:dark,center,[[h,.02],[h+.0008,.0225],[h+.003,.023],[h+.004,.02]],18,b)
  }
  g.turn(nickel,center,[[length-.009,.019],[length,.0245],[length+.004,.023],
    [length+.004,.019],[length,.015]],20,b)
  g.turn(shade,center,[[length-.004,.02],[length+.005,.018],[length+.007,0]],16,b)
  screw(a,at(center,b,0,0,length+.006),b,.013)
  g.band(oxide,center,-.003,.004,.027,.013,.0012,20,b)
  const block=at(center,b,0,0,-.018)
  g.band(gun,center,-.039,-.006,.03,.012,.003,18,b)
  const k=at(block,b,.024,0)
  g.pipe(s>0?m.accent:radium,k,at(block,b,.033,0),.008,10)
  const mount:V=[s*.181,1.062,.336]
  g.beam(gun,block,mount,.027,.021,.004)
  g.pipe(steel,[s*.181,1.051,.336],[s*.181,1.079,.336],.016,12)
  screw(a,[s*.181,1.079,.336],top,.014)
  tube(burnish,[mount,[s*.207,1.049,.354],[s*.296,1.049,.314],[s*.336,1.056,.285]],.0058,.016)
  g.pipe(steel,[s*.33,1.055,.29],[s*.344,1.057,.281],.009,10,.006)
  tube(dark,[mount,[s*.171,1.022,.385],[s*.161,.931,.392],[s*.129,.883,.337],
    [s*.114,.816,.298],[s*.119,.753,.319]],.005,.04)
}

function dashboard(a:Yard) {
  const {g,m,tube}=a
  tube(nickel,[[-.35,1.093,.197],[-.141,1.093,.311],[.141,1.093,.311],[.35,1.093,.197]],.014,.054)
  const cover:V=[0,1.065,.339]
  die(a,gun,cover,nose,rect(.239,.094),.088,.027,4)
  die(a,m.panel,[0,1.065,.345],nose,rect(.221,.076),.021,.026,3)
  badge(a,[0,1.065,.346],nose,.119,'C12')
  const display:V=[0,1.107,.254]
  const bezel:Axes=[[0,.6,-.8],[-1,0,0],[0,.8,.6]]
  die(a,charcoal,display,bezel,rect(.187,.103),.048,.018,4)
  const v=(x:number,y:number,z=0)=>at(display,bezel,x,y,z)
  die(a,windscreen,v(0,0,.003),bezel,rect(.169,.084),.008,.009,3)
  code(a,v(-.029,.008,.003),bezel,'12',.039,radium)
  for(let j=0;j<6;j++)
    g.box(j<4 ? m.signal : cast,v(.041,-.016+.007*j,.004),[.0025,.044,.0035],0,bezel)
  for (const s of pair) {
    const base:V=[s*.074,1.034,.294]
    g.band(cast,base,-.019,.012,.032,.019,.003,14,top)
    screw(a,[s*.092,1.056,.345],nose,.012,steel)
    levers(a,s)
  }
}

// Stationary assemblies used by the tread swept-volume check.
export function steering(a:Yard) {
  fork(a)
  lamp(a)
  dashboard(a)
}
