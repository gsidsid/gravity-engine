// The wet-air set carries an exposed booster on rubber mountings. Relief
// plumbing is above the axle and a return lead goes to the rear receiver.
// The fold-out work wing is shallow enough to clear the reel handle.
import { type V, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, gun, nickel, oxide,
  rivet, screw, shade, side, steel, top } from '../mobility/machining.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, frame, grip, hose, linen, oil } from './tooling.ts'
import { chippedEdge, ferric, stain, union, wetBolt } from './repairWear.ts'

const winding=metal.satin(0x996744)
function booster(a:Yard){
  const {g,fine,tube}=a
  const p:V=[.029,.454,-.134]
  cover(a,gun,[.014,.396,-.128],top,.328,.145,.036,.019)
  g.band(frame(a),p,-.162,.119,.069,0,fine?.007:0,fine?24:10)
  cover(a,cast,[.155,.454,-.134],side(1),.13,.137,.093,.021)
  const head:V=[.097,.467,-.134]
  g.band(steel,head,-.022,.153,.049,0,fine?.004:0,fine?16:7,top)
  g.band(coat(a),head,.128,.166,.064,0,fine?.006:0,fine?18:8,top)
  const vent:V=[-.129,.454,-.134]
  g.band(gun,vent,-.018,.033,.072,0,.002,fine?22:8,side(-1))
  g.band(shade,vent,.015,.042,.065,0,fine?.003:0,fine?22:8,side(-1))
  tube(hose,[[-.26,.365,.024],[-.295,.424,-.023],[-.27,.465,-.134],
    [-.162,.465,-.134]],.011,.035)
  tube(winding,[[.097,.62,-.13],[.097,.675,-.13],[.204,.675,-.126],
    [.214,.527,-.126],[.273,.41,-.112],[.273,.346,-.084]],.008,.024)
  if(!fine)return
  union(a,[-.168,.465,-.134],side(-1),.011)
  union(a,[.097,.631,-.13],top,.008)
  for(let i=0;i<9;i++){
    const y=.041+.01*i
    g.band(i===1?ferric:cast,head,y,y+.004,.06,.047,.0007,16,top)
  }
  for(const s of pair){
    for(const t of pair){
      const u:V=[.097+s*.031,.633,-.134+t*.034]
      screw(a,u,top,.015)
      g.pipe(nickel,[u[0],.499,u[2]],[u[0],.621,u[2]],.004,7)
    }
    g.band(stain,p,-.067+s*.071,-.059+s*.071,.073,.06,.001,18)
  }
  const rotor=side(-1)
  for(let i=0;i<12;i++) {
    const t=clock(rotor,i*tau/12)
    g.beam(cast,at(vent,t,.023,.011,.042),at(vent,t,.058,0,.042),.007,.009,.001)
  }
  // A second copper drain crosses the junction block, independent of the
  // pressure pipe. The glass marks the oil sump on the crankcase.
  const q:V=[.154,.454,-.137]
  g.band(brass,q,-.003,.01,.029,.019,.002,18,side(1))
  g.band(oil,q,.004,.008,.021,0,.001,16,side(1))
  g.box(stain,[.163,.451,-.137],[.002,.002,.036],.0004)
  for(const s of pair) wetBolt(a,[.155,.503,-.134+s*.034],side(1),.007,.023,s+118)
  tube(winding,[[.149,.42,-.171],[.194,.42,-.171],[.211,.386,-.156],[.233,.35,-.104]],.0055,.019)
  g.band(nickel,[.203,.568,-.127],-.017,.009,.019,.005,.002,12,top)
}

function toolWing(a:Yard){
  const {g,fine}=a
  // Two riveted hinges with a straight support underneath the tray.
  const z=.303
  cover(a,frame(a),[0,.326,z],top,.447,.159,.019,.016)
  cover(a,shade,[0,.33,z],top,.42,.13,.015,.009)
  cover(a,coat(a),[0,.344,.389],nose,.451,.068,.021,.006)
  for(const s of pair){
    g.box(gun,[s*.215,.345,z],[.018,.062,.16],fine?.004:0)
    g.pipe(steel,[s*.127,.327,.227],[s*.193,.327,.227],.019,fine?14:6)
    g.beam(cast,[s*.174,.291,.222],[s*.161,.316,.357],.019,.032,fine?.002:0)
    if(!fine)continue
    wetBolt(a,[s*.189,.359,.389],nose,.009,.035,615+s)
    wetBolt(a,[s*.224,.354,.348],side(s),.006,.021,711+s)
    rivet(a,[s*.193,.327,.227],side(s),.012)
    g.box(steel,[s*.117,.351,.293],[.007,.052,.12],.002)
  }
  const rasp:V=[-.102,.349,.277]
  g.pipe(nickel,rasp,[.097,.349,.277],.009,fine?12:6)
  if(!fine) {
    g.band(ferric,rasp,-.007,.122,.022,0,0,6)
    g.box(stain,[.166,.348,.312],[.048,.042,.09])
    return
  }
  grip(a,[-.105,.349,.277],side(1),.092,.018,ferric)
  g.band(nickel,rasp,.115,.197,.019,0,.003,18)
  for(let i=0;i<9;i++)g.band(stain,rasp,.121+.008*i,.125+.008*i,.02,.018,.0007,12)
  const roll=rand(831)
  for(let i=0;i<4;i++){
    const len=.111+.031*roll(), x=-.068+(roll()-.5)*.026
    g.beam(i===2?gun:ferric,[x,.334+i*.009,.333],[x+len,.334+i*.009,.348-.01*roll()],.01,.017,.002)
  }
  const tin:V=[-.164,.33,.317]
  g.band(nickel,tin,-.003,.043,.036,0,.002,20,top)
  g.band(gun,tin,.029,.051,.037,.009,.002,18,top)
  g.band(ferric,tin,.044,.052,.034,0,.001,16,top)
  g.band(cast,tin,.04,.057,.021,0,.002,12,top)
  for(let i=0;i<3;i++){
    const q:V=[.162,.329,.263+.039*i]
    g.band(charcoal,q,-.004,.016,.016,0,.002,14,top)
    g.band(i===1?steel:brass,q,.006,.04,.007,0,.0008,12,top)
    g.band(steel,q,.028,.044,.0058,.003,.0003,9,top)
    g.band(gun,q,.025,.032,.009,0,.001,6,top)
  }
  stamp(a,[-.11,.344,.389],nose,'VLC 8',.022,linen)
  for(let i=0;i<4;i++){
    const d=.079+i*.022
    g.box(i===3?oxide:stain,[d,.345,.389],[.002,.012,.039],0,clock(nose,-.41))
  }
  chippedEdge(a,[0,.37,.389],nose,.311,.012,761)
  fretting(a,[0,.318,.389],nose,.359,.006,16,844)
  bleed(a,[-.021,.362,.389],nose,.037,.023,901)
  chip(a,[.026,.351,.389],nose,.027,.014,98)
}

export function rainCart(a:Yard){
  booster(a)
  toolWing(a)
}
