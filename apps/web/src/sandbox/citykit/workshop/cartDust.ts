// Drylands repair rig. Twin returnable bottles, a drop-out coarse sand
// pot in front of the pleated cartridge, and a covered patch wallet tied
// to the carrier rails. The head is protected from grit by a sprung hood.
import { type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, back, brass, cast, charcoal, clock, die, gun, nickel, oxide,
  rivet, screw, shade, side, steel, top } from '../mobility/machining.ts'
import { sector } from '../mobility/sectors.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, frame, hose, linen } from './tooling.ts'
import { chippedEdge, ferric, stain, tallow, wetBolt } from './repairWear.ts'

const hide=metal.cord(0x624530),tape=metal.cord(0x414939),dust=metal.grit(0x967453)
const scuffed=metal.cord(0x76533a),tubeMetal=metal.satin(0x8c694d)

function pack(a:Yard){
  const {g,fine,tube}=a
  const b=back
  cover(a,frame(a),[0,.631,-.338],b,.555,.208,.04,.022)
  cover(a,hide,[0,.622,-.4],b,.459,.268,.103,.026)
  for(const s of pair){
    const x=.146*s
    g.beam(gun,[s*.283,.59,-.278],[s*.181,.618,-.333],.05,.03,fine?.004:0)
    if(!fine)continue
    g.beam(tape,[x,.743,-.321],[x,.753,-.389],.011,.046,.002)
    g.beam(tape,[x,.742,-.407],[x,.505,-.404],.009,.049,.001)
    g.beam(tape,[x,.509,-.398],[x,.491,-.337],.011,.048,.002)
    const p:V=[x,.571,-.411]
    cover(a,gun,p,b,.064,.048,.017,.006)
    cover(a,steel,[x,.573,-.413],b,.056,.037,.009,.003)
    g.box(tallow,[x,.571,-.413],[.041,.026,.007],.001)
    rivet(a,[x,.571,-.4165],b,.007,brass)
    for(let j=0;j<3;j++)rivet(a,[x,.516+j*.012,-.408],b,.003,stain)
    for(let j=0;j<9;j++){
      const q:V=[s*.217,.526+j*.021,-.398]
      g.box(stain,q,[.009,.01,.006],0,clock(b,.37))
    }
    tube(tape,[[s*.282,.665,-.285],[s*.257,.676,-.354],[s*.219,.69,-.382]],.014,.017)
  }
  if(!fine)return
  die(a,scuffed,[0,.71,-.405],b,[[-.218,.038],[-.194,-.026],[-.071,-.066],
    [.102,-.058],[.207,-.024],[.22,.039]],.043,.015,3)
  const badge:V=[-.012,.706,-.41]
  cover(a,tallow,badge,b,.131,.041,.012,.003)
  stamp(a,badge,b,'SEALS',.019,linen)
  chippedEdge(a,[.015,.663,-.405],b,.19,.019,468)
  cover(a,hide,[0,.575,-.411],b,.153,.079,.028,.018)
  fretting(a,[0,.548,-.411],b,.098,.011,8,197)
  for(const x of [-.058,.058])rivet(a,[x,.596,-.411],b,.007,stain)
  // The spine bears on the frame tubes rather than the cylinders.
  for(const y of [.361,.896]){
    g.box(gun,[0,y,-.306],[.588,.039,.031],.004)
    for(const s of pair) {
      wetBolt(a,[s*.269,y,-.3215],b,.012,0,717+s)
      g.box(stain,[s*.21,y,-.322],[.031,.032,.006],.002)
    }
  }
}

function sandPot(a:Yard){
  const {g,fine,tube}=a
  const p:V=[.104,.23,.111]
  g.turn(coat(a),p,[[-.032,0],[-.032,.051],[-.018,.06],[.008,.06],[.023,.055],
    [.077,.059],[.095,.073],[.12,.067],[.121,.046],[.121,0]],fine?26:9,top)
  g.band(charcoal,p,.086,.11,.076,.062,fine?.004:0,fine?24:9,top)
  g.band(tubeMetal,p,.051,.059,.063,.049,0,fine?22:9,top)
  g.band(stain,p,-.014,.013,.063,.046,0,fine?22:9,top)
  cover(a,frame(a),[.045,.222,.153],top,.431,.191,.043,.024)
  const shield:V=[.043,.208,.252]
  cover(a,gun,shield,nose,.429,.076,.04,.011)
  g.pipe(cast,[.185,.29,.101],[.277,.29,.101],.041,fine?16:7)
  g.pipe(ferric,[.244,.297,.102],[.241,.215,.096],.038,fine?16:7)
  tube(tape,[[.148,.313,.102],[.22,.316,.106],[.233,.324,.069],
    [.207,.406,.051],[.156,.448,.029]],.013,.022)
  if(!fine)return
  g.band(dust,p,.01,.017,.061,.051,.0009,24,top)
  for(let j=0;j<4;j++){
    const q=clock(top,j*Math.PI*.5+.754)
    g.pipe(nickel,at(p,q,.061,0,.002),at(p,q,.068,0,.113),.004,8)
    g.band(gun,at(p,q,.068,0,.109),-.006,.007,.008,0,.001,6,top)
  }
  const cup:V=[.104,.265,.172]
  cover(a,shade,cup,nose,.039,.033,.015,.005)
  cover(a,metal.glass(0x493829),[.104,.266,.176],nose,.027,.025,.009,.005)
  g.box(brass,[.104,.261,.176],[.022,.003,.002])
  for(const s of pair)g.box(stain,[.076+s*.117,.214,.252],[.078,.027,.006],.001)
  for(let i=0;i<6;i++){
    const z=.244+.003*(i%2),x=.026*i-.002
    g.box(cast,[x,.207,z],[.015,.042,.026],.003)
  }
  for(const s of pair)wetBolt(a,[.043+s*.191,.214,.252],nose,.011,.026,841+s)
  stamp(a,[-.042,.214,.255],nose,'SEP',.016,linen)
  chippedEdge(a,[.041,.182,.252],nose,.342,.009,648)
  for(let i=0;i<5;i++)g.band(steel,[.205+i*.014,.29,.101],-.003,.003,.047,.035,.0007,16)
  const b=side(1)
  g.band(gun,[.272,.29,.101],-.006,.012,.043,0,.003,18,b)
  screw(a,[.284,.29,.101],b,.027,brass)
  for(const s of pair) {
    const x=s*.167
    const p:V=[x,.355,-.047]
    cover(a,frame(a),p,nose,.116,.044,.029,.008)
    stamp(a,p,nose,s<0?'88':'29',.022,dust)
    bleed(a,[x+.017,.368,-.047],nose,.021,.027,545+s)
  }
}
// Open dust shield. The high edge is sprung away from the hose and
// the flexible lower apron stops grit entering the rear rotary union.
export function dustGuard(a:Yard,p:V) {
  const {g,fine,tube}=a
  sector(a,tape,p,nose,[[-.102,.184],[-.09,.196],[.109,.193],[.135,.18],
    [.132,.173],[-.092,.173]],.758,2.197,21)
  for(const t of [.789,2.163]){
    const q=clock(nose,t)
    g.pipe(nickel,at(p,q,.182,0,-.122),at(p,q,.182,0,.146),.009,fine?14:6)
    g.beam(cast,at(p,q,.182,0,-.121),at(p,nose,0,0,-.116),.019,.023,fine?.002:0)
  }
  const pressure:V=[.128,.882,.037]
  tube(frame(a),[[.211,.727,.004],[.236,.797,.007],[.223,.877,.004],
    [.148,.905,.008],[.029,.914,.004],[-.036,.874,.007],[-.036,.791,.006],
    [-.021,.745,.007]],.011,.034)
  if(!fine)return
  for(const z of [-.063,.085]) {
    sector(a,ferric,p,nose,[[z-.011,.189],[z-.008,.198],[z+.009,.198],[z+.012,.189]],.87,2.096,16)
  }
  sector(a,steel,p,nose,[[.109,.177],[.12,.194],[.135,.189],[.141,.177],[.134,.171]],.81,2.15,19)
  for(const t of [.788,1.417,1.89,2.164]) {
    const b=clock(nose,t)
    rivet(a,at(p,b,.181,0,t===.788||t===2.164?.146:.14),b,.006,brass)
  }
  for(const x of [.019,.077,.13,.187]){
    g.pipe(gun,[x,.906-.14*x,.004],[x,.853,.004],.005,7)
  }
  cover(a,gun,pressure,nose,.094,.033,.034,.004)
  stamp(a,pressure,nose,'REG',.019,linen)
  chip(a,[.154,.872,.037],nose,.017,.006,607)
  for(const s of pair) {
    const q:V=[.167*s,.945,-.058]
    g.beam(tape,q,[.167*s,.865,-.038],.018,.057,.003)
    rivet(a,q,nose,.006,oxide)
  }
}

export function dryCart(a:Yard){
  pack(a)
  sandPot(a)
  const {g,fine,tube}=a
  tube(hose,[[.277,.257,.099],[.296,.344,.068],[.317,.359,.012],
    [.324,.403,-.11],[.28,.419,-.145]],.012,.034)
  if(!fine)return
  for(const s of pair){
    const x=s*.27
    cover(a,gun,[x,.226,-.011],top,.064,.107,.023,.008)
    wetBolt(a,[s*.258,.192,.1695],nose,.009,.005,73+s)
    chippedEdge(a,[s*.236,.191,.1695],nose,.035,.006,472+s)
    g.box(stain,[x,.221,.091],[.036,.021,.038],.003)
  }
}

export function beadLock(a:Yard,p:V){
  const {g}=a
  g.band(tubeMetal,p,.094,.107,.158,.144,.002,36,nose)
  for(let j=0;j<9;j++){
    const q=clock(nose,.11+2*j*Math.PI/9)
    rivet(a,at(p,q,.151,0,.107),q,.005)
  }
}
