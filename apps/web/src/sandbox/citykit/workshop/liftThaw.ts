// An enclosed lead screw squeezes meltwater out of the boots as they
// travel. Recovered heat feeds separate drying nozzles on the shoes.
import { type V, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, pair, nose } from '../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, dark, gun, nickel, oxide, rivet,
  screw, shade, side, steel, top } from '../mobility/machining.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'
import { coat, cover, frame, hose, linen } from './tooling.ts'
import { chippedEdge, stain, union, wetBolt } from './repairWear.ts'

const sea=metal.enamel(0x465962),felt=metal.cord(0x3d4140),salt=metal.grit(0x919894)
const wick=metal.cord(0x886043)

// Vacuum-jacketed separator with a dip sump, piped to the blowers below
// and a dry return routed across the top of the screw carriage.
function separator(a:Yard){
  const {g,fine,tube}=a,p:V=[.388,.685,-.285],n=fine?24:9
  g.turn(sea,p,[[-.375,0],[-.375,.041],[-.327,.079],[-.304,.103],
    [.249,.103],[.29,.082],[.31,.054],[.317,.043],[.317,0]],n,top)
  g.band(coat(a),p,-.219,.201,.108,.098,fine?.007:0,n,top)
  g.band(nickel,p,.297,.356,.041,0,fine?.003:0,fine?16:7,top)
  g.band(gun,p,-.407,-.339,.046,0,fine?.003:0,fine?18:7,top)
  for(const s of pair){
    const y=.676+s*.231
    g.beam(cast,[.093,y,-.348],[.374,y,-.327],.053,.069,fine?.006:0)
    g.band(dark,p,s*.232-.022,s*.232+.022,.111,.096,fine?.004:0,n,top)
  }
  tube(felt,[[.388,.322,-.287],[.388,.219,-.287],[.366,.181,-.132],[.308,.171,-.107]],.026,.05)
  tube(wick,[[.388,1.028,-.285],[.388,1.168,-.285],[.347,1.398,-.337],
    [.285,1.656,-.334],[.178,1.716,-.296],[.109,1.716,-.296]],.024,.067)
  if(!fine)return
  union(a,[.388,1.038,-.285],top,.023)
  for(const s of pair) {
    const y=.685+s*.231
    g.band(steel,p,s*.232-.013,s*.232+.013,.116,.106,.002,28,top)
    cover(a,gun,[.388,y,-.159],nose,.083,.059,.037,.009)
    for(const k of pair)wetBolt(a,[.388+k*.023,y,-.159],nose,.01,.015,663+2*s+k)
    const q:V=[.388+s*.054,.683,-.192]
    g.pipe(nickel,at(q,nose,0,-.161),at(q,nose,0,.161),.012,10)
    for(const d of pair){
      g.band(stain,q,.143*d-.013,.143*d+.013,.018,.008,.003,12,top)
    }
  }
  const face:V=[.388,.701,-.171]
  cover(a,gun,face,nose,.076,.282,.03,.012)
  cover(a,metal.glass(0x273439),[.388,.741,-.168],nose,.064,.184,.018,.011)
  for(let i=0;i<11;i++) {
    g.box(i===8?oxide:i<5?nickel:sea,[.387,.672+i*.014,-.168],[.037,.006,.003],.001)
  }
  stamp(a,[.388,.62,-.171],nose,'JKT',.018,linen)
  screw(a,[.388,.582,-.171],nose,.016)
  chip(a,[.382,.596,-.171],nose,.033,.009,644)
  for(let j=0;j<8;j++){
    const q=clock(top,j*tau/8)
    g.box(cast,at(p,q,.082,.001,.283),[.044,.021,.027],.002,q)
  }
  for(let i=0;i<4;i++)g.band(charcoal,[.388,1.099,-.285],i*.015,.009+i*.015,.028,.021,.002,18,top)
  for(const y of [.29,.314]){
    g.band(cast,[.388,y,-.285],-.006,.006,.051,.039,.001,16,top)
  }
  // Lead and moisture line are held apart by two-clamp saddles.
  g.beam(steel,[.144,1.412,-.313],[.341,1.412,-.338],.027,.031,.003)
  const q:V=[.342,1.412,-.338]
  g.band(gun,q,-.024,.024,.039,.016,.003,16,top)
}

function knives(a:Yard){
  const {g,fine,tube}=a
  for(const s of pair) {
    const x=s*.318,b=side(-s)
    const foot:V=[x,.196,-.162]
    const throat:V=[s*.213,.514,-.041]
    tube(sea,[foot,[x,.315,-.173],[x,.431,-.114],
      [s*.297,.514,-.041],throat],.033,.056)
    g.loft(frame(a),[[-.067,.043,.036,.007],[-.029,.074,.025,.008],
      [.009,.083,.021,.005]],throat,b)
    g.band(steel,foot,-.051,.067,.047,0,fine?.005:0,fine?14:7,top)
    if(!fine)continue
    const p=at(throat,b,0,0,.014)
    cover(a,shade,p,b,.151,.033,.021,.006)
    for(let i=0;i<7;i++)g.box(i===5?a.m.glow:nickel,at(p,b,(i-3)*.021,0),
      [.004,.013,.021],.001,b)
    g.pipe(cast,[x,.273,-.173],[x,.365,-.14],.038,14)
    for(const y of [.286,.342]){
      const z=-.173+(y-.273)*.358
      g.band(stain,[x,y,z],-.009,.009,.041,.024,.001,15,top)
    }
    const pivot:V=[s*.359,.336,-.153]
    cover(a,steel,pivot,side(s),.065,.05,.03,.006)
    wetBolt(a,pivot,side(s),.011,.013,863+s)
    const q:V=[x,.178,.115]
    g.pipe(gun,at(q,nose,-.043,0),at(q,nose,.043,0),.013,10)
    rivet(a,at(q,side(s),0,0,.043),side(s),.009,brass)
  }
}
function canopy(a:Yard) {
  const {g,fine,tube}=a
  // Ice-shedding returns stand proud of the glass and terminate in
  // rolled gutters behind the handlebar plane.
  for(const s of pair){
    const x=.205*s
    g.pipe(frame(a),[x,1.775,-.056],[x,1.775,.217],.026,fine?16:8)
    g.pipe(cast,[x,1.775,-.056],[.127*s,1.717,-.34],.028,fine?16:8)
    if(!fine)continue
    const p:V=[x,1.775,.217]
    g.band(dark,p,-.022,.01,.033,0,.004,16,nose)
    g.band(nickel,p,-.008,.017,.021,.011,.001,16,nose)
    rivet(a,[x,1.775,.227],nose,.009)
    g.box(salt,[x,1.803,.068],[.013,.019,.194],.003)
    g.beam(steel,[.132*s,1.613,-.323],[.174*s,1.746,.081],.036,.026,.003)
    g.box(gun,[.138*s,1.638,-.312],[.057,.077,.068],.009)
    wetBolt(a,[.1665*s,1.638,-.312],side(s),.015,.017,176+s)
    for(let j=0;j<6;j++){
      const z=-.211+j*.029
      const q:V=[s*.173,1.758,z]
      g.box(stain,q,[.017,.036,.017],.003)
    }
  }
  // Feed line down the return side of the screw column.
  tube(hose,[[-.129,1.693,-.328],[-.222,1.627,-.33],[-.233,1.291,-.354],
    [-.236,.77,-.29],[-.279,.374,-.277],[-.317,.207,-.179]],.014,.042)
  if(!fine)return
  for(const s of pair){
    const x=s*.228
    g.box(gun,[x,1.322,-.347],[.061,.042,.059],.011)
    g.pipe(cast,[x,1.322,-.347],[.111*s,1.322,-.347],.013,12)
    screw(a,[s*.2585,1.322,-.347],side(s),.017)
  }
  const p:V=[0,1.672,-.262]
  cover(a,gun,p,nose,.173,.117,.021,.011)
  cover(a,sea,[0,1.673,-.255],nose,.158,.102,.019,.009)
  for(let i=0;i<5;i++)g.box(steel,[0,1.639+.014*i,-.255],[.11,.009,.012],.001)
  for(const x of [-.064,.064])screw(a,[x,1.674,-.255],nose,.012)
  fretting(a,[.037,1.789,.231],nose,.168,.009,13,816)
}

export function recovery(a:Yard) {
  separator(a)
  knives(a)
  canopy(a)
  if(!a.fine)return
  const {g}=a
  for(const s of pair) {
    const x=s*.313,b=side(s)
    wetBolt(a,[s*.357,.084,-.117],b,.014,.046,s+511)
    bleed(a,[s*.357,.107,.183],b,.049,.019,s+871)
    chippedEdge(a,[s*.357,.047,.011],b,.594,.027,s+47)
    chippedEdge(a,[s*.137,.782,-.326],clock(b,.5*Math.PI),.251,.014,175+s)
    bleed(a,[s*.357,.081,-.221],b,.027,.046,778+s)
    for(let j=0;j<4;j++){
      const q:V=[x,.173,.055+j*.02]
      g.box(salt,q,[.087,.012,.013],.002)
    }
  }
}
