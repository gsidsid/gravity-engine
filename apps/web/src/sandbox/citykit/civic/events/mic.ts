// A stage boom with an elastomer suspension. The camera and the service
// controls see the XLR end. The grille always points toward local -Z.
import { type V, type Axes, tau, along, unit, sub } from '../../../vessel/geometry'
import { type Yard, nose, pair } from '../../mobility/coachwork.ts'
import { at, back, brass, cast, charcoal, clock, dark, gun, nickel,
  rivet, screw, shell as mould, side, steel, top, type XY } from '../../mobility/machining.ts'
import { chip, fretting } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { cover, grip, journal, slideWear, winding } from '../../workshop/tooling.ts'
import { amber, basalt, belt, brassplate, cable, fray, ivory, knob, label, led, lens, oxide, shell, slate, socket, stage, tilt, timber, trim, wire } from './stock.ts'

const seat=.041
const hinge:V=[0,1.337,.034]
const tiltAxis=unit([0,.159,-1]),frame:Axes=[tiltAxis,[-1,0,0],unit([0,1,.159])]

// The radial wires follow the crown of the grille. The inner basket is
// distinct from the polished collar and rubber anti-roll band.
function grille(a:Yard) {
  const {g,fine,dust,ice}=a
  const p:V=[0,0,0],n=fine?32:10
  const r=ice?.053:dust?.049:.043
  const basket=dust?fray:ice?charcoal:basalt
  const mesh:XY[]=ice?[[.023,.71],[.032,.918],[.047,1],[.101,.96],[.121,.79],[.131,0]]:
    dust?[[.013,.8],[.042,.932],[.099,1],[.12,.94],[.132,.493],[.137,0]]:
    [[.012,.811],[.026,.948],[.049,1],[.079,.92],[.098,.742],[.106,.531],[.113,0]]
  g.turn(basket,p,mesh.map(([z,k])=>[z,k*r]),n,nose)
  g.turn(shell(a),p,[[-.142,0],[-.142,.019],[-.124,.028],[-.051,.029],[-.014,.034],
    [.004,.041],[.024,.042],[.026,.031],[.016,0]],n,nose)
  g.band(trim(a),p,.009,.023,r*1.039,.033,.002,n,nose)
  g.band(cast,p,-.143,-.109,.032,.016,.002,n,nose)
  g.band(charcoal,p,-.165,-.136,.018,0,.002,n,nose)
  if(!fine)return
  const steps=ice?18:dust?12:24
  for(let i=0;i<steps;i++){
    const q=clock(nose,tau*i/steps)
    const skin=ice?steel:dust?brassplate:i%3===2?cast:nickel
    // Grille struts are seated in the cross ribs, offset into the fabric.
    const run=mesh.slice(0,-1).map(([z,h])=>at(p,q,r*h+.0004,0,z))
    a.tube(skin,run,i%4?.00125:.0018,.003)
  }
  for(let j=1;j<mesh.length-1;j++) {
    const [z,k]=mesh[j]
    g.band(j===2?trim(a):cast,p,z-.0019,z+.0019,k*r+.0019,k*r-.002,.0006,n,nose)
  }
  for(let j=0;j<5;j++)g.band(j===1?brass:dark,p,-.103+j*.009,-.099+j*.009,.03,.027,0,14,nose)
  for(const s of pair)screw(a,[.03*s,0,-.124],side(s),.009)
  if(ice){
    // A low wattage sleeve protects the capsule from condensation.
    winding(a,p,nose,.041,.106,.052,.003,6.5,trim(a))
    g.band(steel,p,.087,.099,.058,.047,.001,24,nose)
  }
}

function suspension(a:Yard) {
  const {g,fine,dust,ice,tube}=a
  const p:V=[0,0,-.047],n=fine?28:10
  g.band(slate,p,-.019,.018,.038,.024,.003,n,nose)
  for(const s of pair)g.band(s>0?trim(a):steel,p,s*.024-.006,s*.024+.006,.078,.069,.001,n,nose)
  for(let j=0;j<6;j++){
    const b=clock(nose,j*tau/6)
    g.pipe(cast,at(p,b,.073,0,-.031),at(p,b,.073,0,.031),.004,fine?10:5)
    for(const s of pair) {
      const q=clock(b,.351*s)
      g.pipe(dust?fray:charcoal,at(p,b,.073,0,.021*s),at(p,q,.032,0,-.016*s),.0035,fine?7:4)
    }
    if(fine)rivet(a,at(p,b,.073,0,-.03),back,.0046)
  }
  const cradle:V=[0,-.083,-.05]
  g.pipe(steel,[-.093,-.083,-.05],[.094,-.083,-.05],.016,fine?14:6)
  for(const s of pair){
    const x=.079*s
    g.beam(ice?trim(a):brassplate,[x,-.083,-.05],[x,.007,-.05],.017,.017,.003)
    journal(a,[s*.087,0,-.047],side(s),.018)
  }
  if(!dust)return
  // Independent gauze screen and flexible gooseneck ahead of the capsule.
  tube(gun,[cradle,[.083,-.082,-.008],[.116,-.071,.121],[.084,-.038,.158]],.007,.017)
  const shield:V=[0,0,.158]
  g.band(charcoal,shield,-.007,.008,.099,.089,.001,n,nose)
  if(!fine)return g.band(belt,shield,-.002,.003,.092,0,0,10,nose)
  for(let j=-9;j<=9;j++){
    const v=.009*j,d=Math.sqrt(.092**2-v*v)
    for(const k of pair){
      const b=clock(nose,k*Math.PI/4)
      g.pipe(j%4?belt:brassplate,at(shield,b,v,-d,.001*k),at(shield,b,v,d,.001*k),.0013,5)
    }
  }
}

function boom(a:Yard,c:V){
  const {g,fine,ice,dust,tube}=a
  const ear=at(c,frame,0,-.083,-.05), axis=along(ear,hinge)
  const length=Math.hypot(...sub(hinge,ear)), end=at(hinge,axis,0,0,.306)
  g.pipe(steel,ear,end,.013,fine?14:6)
  g.band(shell(a),ear,.066,length-.061,.021,.012,.003,fine?18:8,axis)
  g.band(cast,hinge,.171,.281,dust?.044:.037,.009,.005,fine?18:8,axis)
  g.band(belt,hinge,.263,.307,.04,0,.004,fine?16:7,axis)
  g.pipe(gun,[-.077,hinge[1],.034],[.084,hinge[1],.034],.043,fine?18:7)
  for(const s of pair)journal(a,[s*.078,hinge[1],.034],side(s),.044)
  const cableEnd=at(c,frame,0,0,-.157)
  tube(wire(a),[cableEnd,[cableEnd[0]-.077,c[1]-.069,.086],[-.133,1.419,.132],
    [-.082,1.263,.115],[.01,1.126,.071]],.006,.051)
  if(ice){
    // A pair of power-assisted parallel links hold the cold-weather head.
    for(const s of pair){
      g.beam(trim(a),at(ear,side(s),0,0,.054),at(hinge,side(s),0,0,.054),.024,.018,.003)
      const xx=.046*s
      g.pipe(brass,[xx,1.32,.042],[xx,1.172,.136],.014,fine?14:6)
      g.pipe(steel,[xx,1.18,.131],at(hinge,axis,0,0,.202),.009,fine?14:6)
    }
  }
  if(!fine)return
  for(const k of [.069,length-.084]){
    g.band(trim(a),ear,k,k+.019,.023,.017,.0015,16,axis)
    g.band(dark,ear,k+.003,k+.007,.024,.019,0,14,axis)
  }
  for(let j=0;j<6;j++)g.band(j===4?oxide:charcoal,hinge,.184+j*.011,.191+j*.011,dust?.045:.038,.031,.001,16,axis)
  const lever:V=[.081,1.27,.105]
  g.beam(cast,[.079,1.337,.034],lever,.012,.014,.002)
  grip(a,lever,along([.079,1.337,.034],lever),.069,.011,oxide)
  tube(cable,[[-.079,1.335,.025],[-.109,1.321,-.006],[-.153,1.389,-.031],cableEnd],.004,.023)
}

function pole(a:Yard) {
  const {g,fine,tube,ice}=a
  const p:V=[0,0,.034]
  g.band(slate,p,.068,.846,.027,0,.002,fine?20:8,top)
  g.band(nickel,p,.761,1.339,.016,0,.002,fine?16:7,top)
  for(const h of [.129,.727,.823,1.106,1.272]){
    const r=h>.89?.029:.039
    g.band(h===.823?trim(a):gun,p,h,h+.056,r,.012,.004,fine?20:8,top)
    if(!fine)continue
    for(const k of pair)g.band(nickel,p,h+.026+k*.017,h+.032+k*.017,r+.001,r-.004,0,14,top)
  }
  tube(wire(a),[[.01,1.138,.071],[.022,.841,.076],[.043,.509,.069],[.068,.183,.091],
    [.143,.069,.134],[.169,.063,.25],[.023,.065,.251],[0,.081,.161]],.006,.039)
  cover(a,cast,[0,.093,.161],top,.128,.127,.062,.014)
  socket(a,[0,.093,.161],top,.019)
  if(!fine)return
  for(const h of [.25,.591,.857,1.137]){
    g.pipe(belt,[.013,h,.044],[.046,h,.071],.012,10)
    screw(a,[.034,h,.071],nose,.011)
  }
  if(ice)winding(a,p,top,.851,1.093,.024,.006,12,dark)
  g.pipe(cast,[-.048,.83,.034],[.054,.83,.034],.014,14)
  screw(a,[.054,.83,.034],side(1),.019)
  g.beam(oxide,[.047,.832,.033],[.048,.734,.003],.019,.012,.003)
}

function score(a:Yard){
  const {g,fine,tube}=a
  for(let j=0;j<3;j++){
    const b=clock(top,tau*j/3+.485)
    const foot=at([0,seat,0],b,.299,0,.026)
    g.band(dark,foot,-.027,.024,.039,0,.004,fine?16:7,top)
    g.pipe(steel,foot,[0,.281,.034],.016,fine?14:6)
    g.pipe(cast,foot,[0,.111,.034],.009,fine?10:5)
  }
  // The reused instrument tray holds a torn, clamped cue sheet.
  g.band(timber,[0,.072,.034],-.035,.062,.079,0,.006,fine?22:8,top)
  const q:V=[.174,1.107,-.119]
  g.beam(steel,[0,.934,.034],q,.024,.026,.003)
  tube(brass,[[0,1.177,.034],[.101,1.15,.003],[.204,1.079,-.13]],.012,.039)
  const b:Axes=[[0,.28,-.96],[-1,0,0],[0,.96,.28]]
  const v=tilt(a,q,b)
  cover(v,timber,[0,0,0],nose,.371,.283,.027,.024)
  cover(v,slate,[0,.004,-.032],back,.297,.166,.019,.016)
  cover(v,steel,[0,-.124,.013],nose,.367,.029,.058,.008)
  if(!fine)return
  const x=v.g
  cover(v,label,[-.003,.008,.004],nose,.251,.204,.006,.003)
  cover(v,ivory,[.013,.006,.006],clock(nose,.053),.229,.214,.005,.004)
  for(let j=0;j<8;j++){
    const u=.143+.032*Math.sin(j*2.12)
    x.box(j===3?oxide:gun,[.097-u/2,.066-j*.019,.0066],[u,.003,.002])
  }
  x.box(cast,[0,.101,.009],[.089,.034,.012],.003)
  for(const s of pair){
    screw(v,[s*.154,.109,0],nose,.015)
    screw(v,[s*.123,.068,-.032],back,.014)
  }
  fretting(v,[0,-.124,.013],nose,.281,.014,11,171)
  stamp(v,[0,.04,-.032],back,'CUE 3',.029,ivory)
  journal(v,[0,0,-.035],back,.037)
}

function sealed(a:Yard){
  const {g,fine,tube}=a
  const p:V=[0,0,.034]
  g.turn(shell(a),p,[[.032,0],[.036,.308],[.069,.319],[.094,.299],[.134,.131],[.198,.08],[.246,.062],[.246,.02]],fine?32:12,top)
  g.band(trim(a),p,.051,.078,.328,.3,.005,fine?30:10,top)
  cover(a,shell(a),[0,.589,.13],nose,.284,.269,.198,.049)
  cover(a,slate,[0,.598,.143],nose,.237,.177,.024,.014)
  cover(a,lens,[0,.641,.151],nose,.164,.043,.018,.004)
  for(const s of pair) {
    tube(nickel,[[s*.242,.101,.076],[s*.109,.551,.029],[s*.079,.659,.018],[0,.778,.036]],.016,.046)
    knob(a,[s*.053,.559,.143],nose,.027,-.214*s,s<0?oxide:belt)
    if(!fine)continue
    screw(a,[s*.094,.533,.143],nose,.014)
    for(let i=0;i<4;i++)g.box(steel,[s*.141,.548+i*.031,.024],[.012,.009,.097],.001)
  }
  if(!fine)return
  const panel:V=[0,.594,-.083]
  cover(a,gun,panel,back,.233,.197,.04,.017)
  stamp(a,at(panel,back,0,.057),back,'MUTE',.022,ivory)
  g.band(cast,panel,-.008,.013,.035,0,.003,18,back)
  g.band(oxide,panel,.008,.027,.028,0,.004,18,back)
  for(const s of pair) {
    screw(a,at(panel,back,s*.088,.073),back,.014)
    screw(a,at(panel,back,s*.088,-.073),back,.014)
    g.box(led,at(panel,back,s*.061,-.036,.002),[.013,.01,.005])
  }
  fretting(a,at(panel,back,0,-.072),back,.12,.014,8,338)
  for(let i=0;i<11;i++)g.box(i>8?amber:led,[-.065+.013*i,.641,.152],[.007,i%4?.019:.028,.004])
  for(let j=0;j<16;j++){
    const b=clock(top,j*tau/16)
    g.beam(cast,at(p,b,.134,0,.129),at(p,b,.285,0,.094),.009,.023,.001)
  }
}

function ballast(a:Yard) {
  const {g,fine,tube}=a
  for(const s of pair) {
    const x=.264*s
    // Compression creases run under the two webbing straps.
    const p:V=[x,.103,.003]
    mould(a,fray,p,nose,[[-.274,.047,.033,0,0,.63],[-.239,.122,.063,0,.001,.49],
      [-.17,.113,.074,0,.011,.41],[-.128,.108,.056,0,.009,.48],[-.084,.117,.077,0,.013,.4],
      [.108,.119,.061,0,.009,.46],[.153,.112,.055,0,.005,.42],[.218,.118,.064,0,0,.47],
      [.266,.071,.037,0,-.007,.53]],fine?24:10)
    tube(brassplate,[[x,.066,.189],[x,.232,.154],[s*.084,.405,.067],[0,.738,.034]],.021,.048)
    g.pipe(steel,[x,.082,-.19],[0,.326,.034],.016,fine?14:6)
    for(const z of [-.129,.153]) {
      g.box(belt,[x,.127,z],[.235,.119,.038],.01)
      if(!fine)continue
      g.box(nickel,[x,.189,z],[.059,.009,.047],.003)
      g.box(gun,[x,.192,z],[.034,.008,.032],.002)
      rivet(a,[x,.196,z],top,.006)
    }
  }
  g.band(slate,[0,.201,.034],-.166,.14,.069,0,.005,fine?18:7,top)
  if(fine) {
    for(let i=0;i<8;i++)g.band(i===6?oxide:cast,[0,.125+.023*i,.034],0,.012,.071,.049,.002,14,top)
    tube(cable,[[0,.301,.082],[-.148,.118,.149],[-.121,.082,.279],[.019,.057,.235]],.008,.046)
  }
}

export const microphone=stage(a=>{
  const {g,fine,ice,dust}=a
  if(ice)g.band(dark,[0,0,0],0,seat,.406,0,.01,fine?32:16,top)
  else cover(a,basalt,[0,seat,0],top,dust?.81:.751,dust?.672:.699,seat,dust?.084:.17)
  if(ice)sealed(a)
  else if(dust)ballast(a)
  else score(a)
  const c:V=[-.108,ice?1.534:dust?1.602:1.589,dust?-.224:-.246]
  const head=tilt(a,c,frame)
  grille(head)
  suspension(head)
  pole(a)
  boom(a,c)
  if(fine){
    chip(a,[.089,seat,-.226],top,.046,.021,599)
    slideWear(a,[-.062,seat,-.173],top,.189,.054,802)
    for(const s of pair) {
      const q:V=[s*.224,seat,.235]
      cover(a,dark,at(q,top,0,0,.007),top,.127,.046,.011,.008)
      for(const k of pair)rivet(a,at(q,top,k*.043,0,.007),top,.006)
      fretting(a,at(q,top,0,.012,.007),top,.083,.006,9,s+463)
    }
    for(const s of pair)screw(a,[s*.047,.093,.201],top,.012)
  }
})
