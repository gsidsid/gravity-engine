// A captive hand chain drives the portable field gantry. The lower wheel
// is on a slotted idler so the loose side cannot snag the rear stays.
import { type V, type Coating, X, Y, Z, add, cross, mul, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, nose, pair } from '../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, dark, die, gun, nickel, oxide,
  rivet, screw, shade, side, steel, top } from '../mobility/machining.ts'
import { skin } from '../mobility/sectors.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, frame, grip, journal, linen } from './tooling.ts'
import { chippedEdge, ferric, stain, wetBolt } from './repairWear.ts'

const hide=metal.cord(0x674732),apron=metal.cord(0x584a39),backing=metal.cord(0x463c30)
const web=metal.cord(0x4b4439), chain=metal.satin(0x615d53), scale=metal.grit(0x80553c)
const x=-.504, z=-.1745, upper=1.738, lower=.614, r=.084

// Oval links alternate across the width of the chain wheel. Pitch is
// measured between the inward faces of the loops under tension.
function link(a:Yard,p:V,axis:V,wide:V,pitch:number,col:Coating) {
  const {g}=a,up=cross(axis,wide),rise=.0108,gauge=.0038
  const straight=pitch*.5+gauge-rise
  const first=g.pos.length/3
  for(let i=0;i<10;i++){
    const t=((i%5)-2)*Math.PI/4+(i>=5?Math.PI:0)
    const n=add(mul(axis,Math.cos(t)),mul(wide,Math.sin(t)))
    const o=add(add(p,mul(axis,i<5?straight:-straight)),mul(n,rise))
    for(let j=0;j<6;j++){
      const v=tau*j/6
      const norm=add(mul(n,Math.cos(v)),mul(up,Math.sin(v)))
      g.vertex(add(o,mul(norm,gauge)),norm,col)
    }
  }
  for(let i=0;i<10;i++){
    const row=first+i*6,next=first+(i+1)%10*6
    for(let j=0;j<6;j++){
      const k=(j+1)%6
      g.idx.push(row+j,row+k,next+j,row+k,next+k,next+j)
    }
  }
}

function handChain(a:Yard) {
  const {g,fine}=a,h=upper-lower,steps=72,pitch=(2*h+tau*r)/steps
  if(!fine) {
    // Collapse each straight run to one closed steel ribbon. Successive
    // pitch sections keep the alternating flat and turned links visible.
    for(const s of pair){
      const rows:[number,number,number,number][]=[]
      const n=Math.round(h/pitch)
      for(let i=0;i<=n;i++){
        const a=(s>0?i:n-i)%2===0
        rows.push([h*i/n,a?.0135:.004,a?.004:.0135,0])
      }
      g.loft(chain,rows,[x,lower,z+s*r],[Y,Z,X])
    }
    return
  }
  for(let i=0;i<steps;i++){
    const first=i<steps*.5
    const d=(i%(steps*.5)+.52)*pitch
    const s=first?1:-1
    const t=Math.max(0,d-h)/r
    const y=d<h?(first?lower+d:upper-d):(first?upper:lower)+s*r*Math.sin(t)
    const p:V=[x,y,z+s*r*Math.cos(t)]
    const axis=add(mul(Y,s*Math.cos(t)),mul(Z,-s*Math.sin(t)))
    const radial=add(mul(Y,s*Math.sin(t)),mul(Z,s*Math.cos(t)))
    link(a,p,axis,i%2?X:radial,pitch,i===7?brass:i%13===0?ferric:i%3?chain:steel)
  }
}

function drive(a:Yard){
  const {g,fine}=a,b=side(-1),n=fine?28:10
  const p:V=[x,upper,z],q:V=[x,lower,z]
  // Crown lands locate the alternate upright links. Both outside faces
  // have a retaining flange. The high reduction stays at the upper axle.
  g.pipe(cast,[-.411,upper,z],[-.568,upper,z],.024,fine?16:7)
  for(const c of [p,q]) {
    const big=c===p
    const row=big?coat(a):stain
    g.band(gun,c,-.018,.018,fine?.074:.085,0,fine?.004:0,n,b)
    for(const s of pair){
      g.band(s>0?row:cast,c,s*.027-.009,s*.027+.009,big?.104:.092,.032,fine?.003:0,n,b)
    }
    g.band(steel,c,-.042,.047,.041,0,fine?.005:0,fine?16:8,b)
    if(!fine)continue
    for(let i=0;i<14;i++) {
      const u=clock(b,tau*i/14)
      g.box(i%3?chain:cast,at(c,u,.073,0),[.029,.019,.012],.0015,u)
      if(i%2===0)wetBolt(a,at(c,u,.072,0,.036),b,.008,0,285+i)
    }
    g.band(shade,c,.033,.043,.059,.037,.002,24,b)
    g.band(nickel,c,.034,.041,.085,.081,.001,28,b)
    journal(a,at(c,b,0,0,.046),b,.029)
  }
  // The rear mounting and the sliding clevis are inside the chain run.
  g.beam(frame(a),[-.41,.657,-.34],[-.424,.621,z],.044,.036,fine?.005:0)
  g.pipe(steel,[-.405,lower,z],q,.022,fine?16:7)
  cover(a,coat(a),[-.456,.644,z],b,.091,.197,.059,.017)
  handChain(a)
  if(!fine){
    g.band(dark,p,.044,.071,.027,0,0,8,b)
    g.band(nickel,q,.044,.063,.029,0,0,8,b)
    g.beam(oxide,[-.403,1.746,z],[-.431,1.577,-.041],.027,.021)
    return
  }
  g.band(dark,p,.049,.067,.026,0,.003,16,b)
  screw(a,at(p,b,0,0,.067),b,.028)
  g.box(gun,[-.456,.661,z],[.01,.098,.026],.004)
  g.pipe(nickel,[-.43,.698,z],[-.43,.785,z],.01,12)
  g.band(stain,[-.43,.75,z],-.011,.01,.019,.008,.002,6,top)
  screw(a,[-.43,.785,z],top,.019)
  wetBolt(a,[-.456,.711,z],b,.013,.017,382)
  chip(a,[-.456,.577,z],b,.031,.01,208)
  const hold:V=[-.438,1.633,-.106]
  g.beam(steel,hold,[-.403,1.746,z],.024,.028,.004)
  g.pipe(brass,hold,[-.475,1.631,-.109],.017,12)
  g.beam(oxide,hold,[-.431,1.577,-.041],.023,.014,.002)
}
// A replaceable waxed-canvas catch apron stays behind the drop path. A
// bowed top seam is tensioned between the back poles. Two metal retainers
// transfer the weight of the tool roll to the lower tube.
function locker(a:Yard) {
  const {g,fine,tube}=a
  const drape=(u:number,v:number):V=>[
    -.379+.758*u,.842-.56*v-.043*Math.sin(Math.PI*u)*(1-v*.64),
    -.302-.085*v+.011*Math.sin(17*u+.7*v)*Math.sin(.31+2.31*v)]
  skin(a,apron,backing,drape,22,8,.014)
  const points=(n:number)=>Array.from({length:n+1},(_,i)=>drape(i/n,.034))
  tube(web,points(fine?8:4),.014,.032)
  cover(a,frame(a),[-.037,.495,-.277],nose,.588,.271,.095,.024)
  cover(a,hide,[-.037,.489,-.249],nose,.561,.257,.075,.028)
  for(const s of pair){
    const x=s*.366
    // Hold the tube slightly below the top edge of the pocket.
    g.beam(gun,[x,.699,-.314],[.24*s,.481,-.347],.024,.033,fine?.004:0)
    g.pipe(stain,[x,.809,-.311],[s*.412,.803,-.32],.03,fine?14:7)
    g.pipe(cast,[.21*s,.265,-.382],[.21*s,.374,-.361],.024,fine?12:7)
    g.beam(web,[-.037+s*.211,.603,-.256],[-.037+s*.211,.684,-.303],.048,.027,fine?.003:0)
    if(!fine)continue
    const q:V=[x,.818,-.287]
    cover(a,web,q,nose,.061,.063,.043,.009)
    g.band(nickel,q,-.017,.008,.019,.011,.002,16,nose)
    rivet(a,at(q,nose,0,0,.004),nose,.014,brass)
    for(const y of [.338,.535]){
      g.box(gun,[x,y,-.35],[.043,.059,.067],.006)
      wetBolt(a,[x,y,-.3165],nose,.012,.014,645+Math.round(y*17)+s)
    }
  }
  // Exposed handles make the working face readable at street distance.
  const tools=[
    [-.222,-.243,.737],[-.105,-.063,.714],[.032,.014,.769],[.152,.181,.713],
  ]
  for(const [i,[x,k,y]] of tools.entries()){
    const b:V=[x,.566,-.276],e:V=[k,y,-.265]
    g.beam(i%2?cast:gun,b,e,.024,.024,fine?.003:0)
    if(!fine){
      if(i===0||i===3) g.band(steel,e,-.013,.012,.037,.018,0,7,nose)
      else g.pipe(charcoal,e,[k,y+.083,-.265],.023,6)
      continue
    }
    if(i===0||i===3){
      g.band(nickel,e,-.013,.012,.037,.018,.002,18,nose)
      g.band(stain,e,.005,.014,.029,.018,.0015,12,nose)
    }else grip(a,e,top,.083,.023,i===1?charcoal:ferric)
  }
  if(!fine)return
  die(a,backing,[-.037,.566,-.239],nose,[[-.271,.046],[-.241,-.012],[-.173,-.057],
    [.075,-.069],[.239,-.03],[.266,.044]],.031,.012,3)
  for(const s of pair){
    const x=-.037+s*.208
    cover(a,web,[x,.483,-.233],nose,.048,.211,.03,.007)
    cover(a,steel,[x,.486,-.224],nose,.063,.061,.017,.005)
    cover(a,tape,[x,.485,-.221],nose,.048,.048,.009,.004)
    rivet(a,[x,.49,-.221],nose,.008,brass)
    for(let i=0;i<3;i++)rivet(a,[x,.404+i*.018,-.233],nose,.004,stain)
  }
  const badge:V=[-.041,.546,-.232]
  cover(a,scale,badge,nose,.162,.056,.019,.004)
  stamp(a,badge,nose,'08R',.031,linen)
  chippedEdge(a,[-.042,.466,-.249],nose,.297,.063,155)
  fretting(a,[-.024,.584,-.239],nose,.336,.021,18,591)
  bleed(a,[.019,.442,-.249],nose,.055,.027,719)
}
const tape=metal.cord(0x513e2d)

export function dustRig(a:Yard) {
  drive(a)
  locker(a)
  const {g,fine}=a
  for(const s of pair){
    const x=s*.397
    // Side scissor links and an over-centre knee keep the two legs from
    // splaying even after the detachable ground bars have been removed.
    const q:V=[x,.407,.017],b=side(s)
    g.beam(charcoal,[x,.234,-.377],q,.021,.028,fine?.002:0)
    g.beam(cast,q,[x,.229,.369],.023,.027,fine?.002:0)
    g.band(gun,q,-.027,.027,.039,0,fine?.003:0,fine?20:7,b)
    if(!fine){
      g.beam(oxide,q,[x,.531,-.028],.026,.024)
      for(const t of pair)g.band(stain,[s*.413,.094,t*.424],-.038,.017,.035,0,0,8,top)
      continue
    }
    const p=at(q,b,0,0,.027)
    journal(a,p,b,.025)
    g.beam(oxide,q,[x,.511,-.019],.024,.017,.003)
    g.pipe(gun,[x,.488,-.011],[x,.531,-.028],.016,12)
    for(const t of pair){
      const shoe:V=[s*.413,.094,t*.424]
      g.band(stain,shoe,-.038,.017,.035,.017,.002,16,top)
      g.pipe(nickel,at(shoe,b,0,0,-.031),at(shoe,b,0,0,.039),.008,10)
      screw(a,at(shoe,b,0,0,.039),b,.016)
    }
  }
}
