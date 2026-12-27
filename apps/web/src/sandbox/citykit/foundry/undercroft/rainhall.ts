// Elevated Alpine housing on a rain arcade. The thinnest visible wall
// is the replaceable infill. Stepped concrete piers and the sloping deck
// above it carry the upper storey. Each scupper discharges through the
// shadow gap under the public route.
import { add, Y, Z, type V } from '../../../vessel/geometry'
import { metal, formedTube, gland } from '../../../port/metalwork'
import { type Bench } from '../../market/craft.ts'
import { alloy, carbon, lateral, shade, sides, socketHead, steel, tau, vertical } from '../form.ts'
import { cast, basalt, slag } from '../mineral.ts'
import { scuff, weep, weld } from '../wear.ts'
import {
  aft, amber, anchor, asphalt, bearing, black, bronze, chalk, down, dropSeat, fire,
  front, iron, ivory, lane, lead, left, mark, rear, right, slab, span, stations, walk,
} from './site.ts'

const algae=metal.enamel(0x34423d)
const blackened=metal.satin(0x313331)
const cedar=metal.grit(0x735344)
const corbels=[-3.614,0,3.614]

function feet(b:Bench){
  const {g,fine}=b
  // Paired cap slabs. Side joints finish against the replaceable nosings.
  g.loft(asphalt,[
    [-2.368,4.199,.156,.016,0,.156],[-1.889,4.22,.183,.014,0,.183],
    [.851,4.218,.162,.012,0,.203],[2.368,4.179,.13,.019,0,.221],
  ],[0,0,0],front)
  walk(b,span)
  for(const x of stations){
    const p:V=[x,.364,-.906]
    g.box(slag,p,[3.52,.111,1.237],.014)
    g.box(asphalt,[x,2.03,-1.991],[3.458,3.448,.676],.017)
    riser(b,x)
    for(const s of sides){
      const u=x+s*1.302
      g.box(blackened,[u,1.967,-1.185],[.123,3.175,.274],.011)
      g.box(iron,[u,1.926,-1.045],[.134,2.933,.049],.007)
      if(fine)for(let j=0;j<6;j++){
        const pos:V=[u,.629+.523*j,-1.0205]
        socketHead(g,pos,Z,.018)
        if(j%2===0)weep(g,pos,[.016,-.281,0],Z,.083,j+3*s)
      }
    }
  }
  for(const [i,x] of corbels.entries()){
    const p:V=[x,0,-.592]
    cast(g,i===1?basalt:slag,[x,1.911,-.438],front,1.019,3.602,1.994,fine,
      {lot:i*59+7,ties:[2,6],batter:[.125,.199],pitch:.128})
    cast(g,slab,[x,2.01,-2.519],aft,.717,3.417,.529,fine,
      {lot:i*39+4,batter:[-.025,.072],ties:[1,4],pitch:.135})
    const depth=i===1?.539:.614
    g.loft(basalt,[
      [.267,depth,.157,.011],[.49,depth-.01,.164,.017],
      [.831,.409,.168,.019],[1.28,.338,.149,.016],
    ],p,vertical)
    g.box(blackened,[x,1.209,-.433],[.647,.137,.166],.012)
    g.loft(iron,[
      [-1.779,.423,.267,.043],[-.222,.369,.224,.027,-.039,.011],
      [.274,.312,.217,.026,-.042,.033],[1.127,.269,.129,.023,-.014,.188],
      [2.007,.156,.107,.011,-.008,.211],
    ],[x,i===1?4.138:3.634,0],front)
    // Exterior splayed fins take the wind load into two separate feet.
    if(i!==1){
      const s=i===0?-1:1
      g.loft(slab,[
        [.134,.316,.279,.023],[.818,.208,.248,.017,.108*s,-.025],
        [2.519,.107,.114,.017,.238*s,.088],[3.83,.171,.196,.021,.241*s,.294],
      ],[x,0,2.157],vertical)
      // The steel bearing is bedded between the corbel return and the
      // fin. Its wider top plate disappears under the concrete deck.
      const crown:V=[x+s*.204,3.91,1.871]
      g.box(iron,crown,[.439,.24,.553],.028)
      g.box(black,add(crown,[0,.134,0]),[.457,.105,.579],.013)
      g.box(lead,add(crown,[0,.195,0]),[.607,.046,.641],.006)
      if(fine)for(const t of sides){
        anchor(b,add(crown,[t*.147,-.007,.2765]),Z,.022)
        const ear=add(crown,[t*.252,.139,0])
        g.box(blackened,ear,[.085,.083,.294],.011)
        socketHead(g,add(ear,[0,-.0415,0]),down[0],.024)
      }
      const shoe:V=[x,.453,2.167]
      g.box(blackened,shoe,[.683,.237,.64],.026)
      for(const t of sides)anchor(b,add(shoe,[.251*t,0,.32]),Z,.029)
    }
  }
  const cap:V=[0,4.023,-.023]
  g.loft(basalt,[
    [-2.437,4.173,.294,.053,0,.014],[-1.98,4.22,.313,.047,0,.025],
    [-.452,4.161,.278,.023,0,.104],[.113,4.041,.123,.019,0,.14],
    [2.133,3.999,.117,.031,0,.19],[2.468,3.912,.083,.017,0,.226],
  ],cap,front)
  for(const x of corbels)g.box(asphalt,[x,4.454,-1.784],[.914,.642,1.093],.046)
  for(const x of stations)g.box(slab,[x,4.536,-1.815],[2.631,.37,1.005],.031)
  // Two weather decks split at the gutter beam on the seam.
  for(const s of sides){
    const x=s*2.038
    g.box(algae,[x,4.439,.607],[4.012,.207,3.659],.021)
    g.box(iron,[x,4.517,2.428],[4.047,.153,.218],.014)
    for(let i=0;i<6;i++){
      const u=x-1.759+i*.678
      g.beam(lead,[u,4.521,-1.291],[u-.012,4.558,2.429],.071,.05,.006)
    }
  }
  g.box(black,[0,4.409,.651],[.166,.408,3.624],.016)
  g.box(lead,[0,4.015,lane],[.154,.262,.352],.014)
  dropSeat(b,[0,bearing,lane])
}

export function rainhall(b:Bench){
  feet(b)
  sill(b)
  rain(b)
  mains(b)
  apron(b)
}

// Two pieces of curb have been replaced with a stand-off grate to
// reach a sluice. At the opening a tubular guard bridges the joint.
function sill(b:Bench){
  const {g,fine}=b
  const studs=[-3.278,-1.956,-.432,.411,1.829,3.237]
  const z=2.056
  const rail=metal.satin(0x736c61)
  g.box(algae,[0,.386,2.198],[6.779,.174,.39],.015)
  g.box(iron,[0,.494,2.334],[6.678,.109,.112],.009)
  // Open channel, the grate stops at each end casting.
  g.box(blackened,[0,.35,1.932],[6.713,.074,.208],.005)
  if(fine)for(let i=0;i<94;i++){
    const x=-3.28243+i*.0705
    g.box(i%17===6?iron:lead,[x,.394,1.921],[i===57?.018:.034,.039,.167],.003)
  }
  else for(const pos of [1.871,1.965])g.box(lead,[0,.397,pos],[6.59,.036,.031])
  for(const [i,x] of studs.entries()){
    const side=i<3?-1:1
    const p:V=[x,0,z]
    g.loft(blackened,[
      [.349,.082,.117,.015,0,-.067],[.636,.068,.088,.008,0,-.053],
      [1.161,.032,.057,.005,0,.027],[1.478,.042,.042,.008,0,.036]
    ],p,vertical)
    g.box(iron,[x,.44,2.273],[.222,.203,.249],.018)
    if(fine){
      for(const s of sides)socketHead(g,[x+.073*s,.407,2.3975],Z,.013)
      g.box(lead,[x,1.467,z-.036],[.118,.086,.12],.01)
      weld(g,[x-.029,1.423,z+.011],[x+.029,1.423,z+.011],Z,.005,43+i)
    }
    if(i===2||i===3)continue
    const start=x-side*.033,end=studs[i-side]+side*.037
    const c:V=[(start+end)/2,.871,2.292]
    const width=Math.abs(end-start)
    // Panels stop short of the sill. The battered head sheds water and
    // exposes the inner tie rod between each re-cast.
    cast(g,i%2?slag:slab,c,front,width,.731,.192,fine,
      {lot:53+4*i,ties:[3,2],pitch:.159,batter:i===4?[.22,.042]:[.045,.098]})
    g.loft(blackened,[[-width*.458,.021,.104,.006],[width*.447,.021,.104,.006]],
      [c[0]-.019,1.25,2.158],lateral)
    if(fine){
      const markZ=2.293
      const m=add(c,[.129*side,-.213,-.00027])
      scuff(g,m,add(m,[.318*side,.036,0]),Z,.017,2+i,asphalt)
      g.box(i===1?fire:iron,[c[0],1.013,markZ],[.263,.083,.013],.003)
      mark(b,[c[0],1.013,markZ+.0065],i<2?'SW 1'+i:'SW '+i,.041)
    }
  }
  const rails=fine?16:8
  g.pipe(rail,[-3.38,1.494,z-.036],[3.344,1.494,z-.036],.043,rails)
  g.pipe(blackened,[-3.343,1.31,z+.002],[3.331,1.31,z+.002],.027,rails)
  for(const x of [-3.298,-.417,1.812,3.264]){
    g.band(lead,[x,1.494,z-.036],-.052,.052,.059,.04,.004,rails,lateral)
  }
  // Sluice hatch with a captive finger bar and a pinned latch.
  g.box(carbon,[0,.882,2.17],[.832,.637,.073],.014)
  for(const sign of sides)g.box(iron,[.336*sign,.851,2.21],[.037,.707,.079],.005)
  const count=fine?12:5
  for(let i=0;i<count;i++){
    const c:V=[0,.611+i*.548/(count-1),2.234]
    g.loft(shade(algae,.948+.177*Math.sin(i)),[
      [-.375,.015,.026,.0025],[.375,.015,.026,.0025],
    ],c,lateral)
    if(fine)g.box(lead,add(c,[0,-.013,.017]),[.738,.006,.027],.001)
  }
  g.box(fire,[.213,.859,2.281],[.093,.286,.062],.007)
  formedTube(g,rail,[[.213,.762,2.297],[.213,.762,2.403],[.213,.956,2.403],[.213,.956,2.299]],.016,.039,rails)
  for(const s of sides)g.band(lead,[.213,.859+.097*s,2.301],0,.041,.031,0,.003,rails,front)
  if(fine){
    const shaft:V=[-.247,.934,2.272]
    g.band(black,shaft,-.029,.046,.051,0,.004,16,front)
    g.band(bronze,shaft,.044,.062,.037,0,.003,13,front)
    g.box(blackened,add(shaft,[0,.003,.063]),[.032,.008,.006])
    for(let i=0;i<5;i++){
      const x=-.422+.174*i
      g.band(i===3?bronze:lead,[x,.539,2.389],-.07,.078,.028,.012,.003,14,lateral)
    }
    g.pipe(black,[-.508,.539,2.389],[.485,.539,2.389],.015,10)
    for(const s of sides){
      const y=1.494
      scuff(g,[1.911*s,y+.043,2.018],[2.228*s,y+.043,2.022],Y,.014,11,alloy)
      weep(g,[1.914*s,.41,2.393],[.012,-.066,0],Z,.027,31)
    }
  }
}


// The primary scupper drops at the west end. A forward-facing bronze
// rodding cap can be opened without reaching past the parapet.
function rain(b:Bench){
  const {g,fine}=b, n=fine?22:9
  const p:V=[-3.248,0,2.174]
  const drain=metal.satin(0x785848)
  g.turn(drain,p,[[.293,.079],[1.698,.079],[1.713,.086],[1.768,.086],[1.798,.079],
    [3.629,.079],[3.706,.136],[3.745,.14],[3.997,.14],[4.065,.189],[4.34,.189]],n,vertical)
  const top=add(p,[0,4.191,.038])
  g.loft(blackened,[
    [-.314,.162,.096,.016,0,.021],[-.162,.195,.195,.023],
    [.133,.247,.236,.034,-.022,-.018],[.231,.257,.259,.024,-.032,-.019],
  ],top,vertical)
  g.box(iron,[-3.281,4.324,2.492],[.574,.181,.108],.012)
  g.box(lead,[-3.281,4.355,2.548],[.519,.049,.024],.005)
  for(const [i,y] of [1.587,2.198,3.433].entries()){
    const c=add(p,[0,y,0])
    g.band(i===0?bronze:black,c,-.036,.036,.111,.074,.006,n,vertical)
    const x=-3.493-i*.035
    g.beam(algae,[x-.26,y,2.145-.061*i],add(c,[-.021,0,-.012]),.071,.089,.005)
    if(!fine)continue
    g.band(iron,c,-.023,.023,.117,.108,.002,n,vertical)
    g.box(lead,add(c,[.108,.001,.024]),[.081,.059,.084],.006)
    anchor(b,add(c,[.127,.001,.066]),Z,.013)
    socketHead(g,[x-.096,y,2.19-.037*i],Z,.019)
    for(const s of sides)
      g.band(iron,c,.036*s-.007,.036*s+.007,.103,.076,.003,n,vertical)
  }
  const rod=add(p,[0,1.89,.097])
  g.band(drain,rod,-.096,.056,.081,0,.009,n,front)
  g.band(blackened,rod,.034,.074,.099,.052,.005,n,front)
  g.band(bronze,rod,.067,.103,.076,0,.007,8,front)
  g.box(lead,add(rod,[0,0,.116]),[.046,.046,.034],.007)
  if(fine){
    for(let j=0;j<5;j++){
      const a=j*tau/5
      socketHead(g,add(rod,[.086*Math.cos(a),.086*Math.sin(a),.074]),Z,.009)
    }
    for(const s of sides)socketHead(g,[-3.281+.226*s,4.311,2.546],Z,.013)
    for(const y of [.72,2.753,3.711]){
      const c=add(p,[0,y,0])
      gland(g,c,Y,y<3?.079:.13,18)
    }
    scuff(g,[-3.322,4.326,2.546],[-3.478,4.285,2.546],Z,.014,77,alloy)
  }
  // End webs carry the weight of a full gutter back to the roof plates.
  for(const s of sides){
    const x=s*2.019
    g.box(blackened,[x,4.372,2.451],[4.004,.176,.136],.014)
    g.box(lead,[x,4.289,2.513],[4.011,.044,.042],.005)
    for(let i=0;i<5;i++){
      const u=x-1.738+i*.806
      if(u< -2.94)continue
      g.loft(i===3?lead:iron,[
        [2.09,.037,.065,.005,0,4.316],[2.423,.037,.136,.004,0,4.338],
        [2.552,.034,.12,.005,0,4.364],
      ],[u,0,0],front)
      if(fine){
        socketHead(g,[u,4.422,2.552],Z,.014)
        weep(g,[u,4.42,2.552],[.006,-.14,0],Z,.041,i+71)
      }
    }
  }
  // Smaller high-level return. It can still convey meltwater when
  // the main downpipe is blocked, keeping it off the public floor.
  const u=3.309
  formedTube(g,algae,[[u,4.418,2.415],[u,3.746,2.415],[u,3.746,-.861],[u,3.423,-.861]],
    .063,.176,n)
  g.box(blackened,[u,4.227,2.417],[.243,.273,.213],.023)
  g.band(drain,[u,4.124,2.415],-.069,.022,.1,.058,.006,n,vertical)
  for(let i=0;i<3;i++){
    const z=i*.904-.207
    const c:V=[u,3.746,z]
    g.band(lead,c,-.039,.039,.085,.061,.005,n,front)
    g.box(iron,[u,3.93,z],[.063,.362,.065],.005)
    if(fine)socketHead(g,[u,3.911,z+.0325],Z,.014)
  }
  if(fine){
    gland(g,[u,3.746,.901],Z,.063,18)
    gland(g,[u,3.974,2.415],Y,.063,18)
  }
}

// Recessed bus bars and numbered isolation covers remain visible when a
// tenant has moved out. A fixture bears on the long centre spine at rear.
function riser(b:Bench,x:number){
  const {g,fine}=b
  const side=x<0?-1:1
  g.box(black,[x,1.966,rear-.274],[2.729,3.219,.347],.014)
  const sideX=x+side*.031
  g.box(iron,[sideX,1.967,rear-.069],[.314,3.106,.138],.013)
  for(const t of sides){
    const u=sideX+.675*t
    const lower=t<0?.76:.927
    const stock=x*t<0?algae:shade(algae,1.11)
    for(const [i,[a,z]] of [[.431,lower],[lower+.053,2.881],[2.911,3.479]].entries()){
      const c:V=[u,(a+z)*.5,rear-.081]
      g.box(i===0?blackened:stock,c,[.983,z-a,.123],.012)
      if(!fine)continue
      for(const s of sides){
        const anchorPoint=add(c,[s*.419,(z-a)*.5-.051,.0615])
        socketHead(g,anchorPoint,Z,.011)
        if(i===1)weep(g,anchorPoint,[0,-.328,0],Z,.045,t+41)
      }
    }
    const bus=add([u,lower+.026,rear],[0,0,-.058])
    g.box(bronze,bus,[1.061,.016,.075],.003)
    const female:V=[u,1.069,rear-.022]
    g.box(blackened,female,[.65,.094,.024],.003)
    g.box(iron,add(female,[0,0,.013]),[.171,.077,.012],.002)
    if(fine){
      for(let k=0;k<6;k++){
        const pos=add(female,[.13+.032*k,0,.015])
        g.box(k===1?fire:lead,pos,[.024,.042,.01])
      }
      mark(b,add(female,[0,0,.019]),t<0?'600':'200',.035)
      scuff(g,add(female,[-.448,.389,.0025]),add(female,[-.237,.314,.0025]),Z,.021,6)
      for(const s of sides)g.box(blackened,[u+s*.364,2.967,rear-.018],[.115,.07,.021],.003)
    }
  }
  // Protected vents on the service side. The rain laps slope down and out.
  const hx=x-side*.369
  g.box(blackened,[hx,2.261,-2.386],[1.318,2.38,.162],.018)
  g.box(carbon,[hx,2.258,-2.469],[1.204,2.244,.055],.008)
  const n=fine?21:9,pitch=2.146/n
  for(let i=0;i<n;i++){
    const c:V=[hx,1.18+pitch*i,-2.485]
    const length=i===11?.583:.562
    g.loft(i===8?lead:iron,[
      [-.101,length,.012,.003,0,-.31*pitch],[.031,length,.013,.003,0,.302*pitch],
    ],c,front)
    if(fine&&i%2===0)g.box(blackened,add(c,[0,-.286*pitch,-.101]),[1.14,.016,.021],.002)
  }
  const xx=x+.534*side
  for(const i of [0,1]){
    const u=xx+.231*side*i
    const c:V=[u,0,-2.437]
    const r=i?.044:.071
    g.pipe(i?black:drainage,add(c,[0,.216,0]),add(c,[0,4.124,0]),r,fine?18:8)
    for(const y of [.681,2.733,3.497]){
      const q=add(c,[0,y,0])
      g.box(blackened,add(q,[0,0,.082]),[.203,.088,.139],.007)
      g.band(lead,q,-.037,.037,r+.022,r-.004,.005,fine?14:8,vertical)
      if(fine){
        for(const s of sides){
          const brace=add(q,[s*.088,-.008,.016])
          g.box(iron,brace,[.049,.064,.087],.005)
          socketHead(g,add(brace,[0,0,-.0435]),aft[0],.011)
        }
      }
    }
    if(fine)gland(g,add(c,[0,1.129+.339*i,0]),Y,r,15)
  }
  // Lockable low-level isolation trunk dives down through the slab.
  const m:V=[x,.655,-2.438]
  g.box(iron,m,[2.358,.419,.254],.029)
  g.box(algae,add(m,[-.164*side,0,-.126]),[1.831,.342,.04],.01)
  if(fine){
    for(let i=0;i<6;i++){
      const at=add(m,[side*(.687-.338*i),-.099,-.146])
      socketHead(g,at,aft[0],.012)
      if(i%2===0)weep(g,at,[.022,-.055,0],aft[0],.029,i)
    }
  }
}
const drainage=metal.satin(0x765647)


// The two tenancies draw from the same current limiter. The old amber
// strip at the east end stays on emergency power after the lamps go out.
function mains(b:Bench){
  const {g,fine}=b
  const now=metal.turned(0xa4a18d)
  const run=metal.cord(0x333533)
  g.box(iron,[0,3.594,-.862],[7.473,.246,.297],.016)
  for(const [i,x] of stations.entries()){
    const foot:V=[x,3.471,-.737]
    g.box(blackened,foot,[2.581,.087,.209],.009)
    g.box(i===0?amber:ivory,add(foot,[0,-.007,.106]),[2.313,.039,.012],.003)
    const lamp:V=[x,3.776,.413]
    for(const s of sides){
      const y=add(lamp,[.69*s,.147,.002])
      g.loft(lead,[
        [-.118,.053,.052,.005],[-.02,.036,.034,.004],[.239,.036,.034,.003],
      ],y,vertical)
      g.box(black,add(y,[0,-.086,-.003]),[.161,.107,.317],.009)
      if(fine)anchor(b,add(y,[0,-.082,.1555]),Z,.016)
    }
    g.box(algae,lamp,[1.813,.108,.279],.008)
    g.box(blackened,add(lamp,[0,-.073,0]),[1.847,.062,.291],.008)
    for(const s of sides){
      const tube=add(lamp,[0,-.113,.059*s])
      g.band(i===1&&s<0?amber:ivory,tube,-.81,.81,.036,0,.004,fine?16:6,lateral)
      for(const dir of sides)g.band(lead,tube,.82*dir-.029,.82*dir+.029,.042,.026,.004,fine?16:6,lateral)
    }
    formedTube(g,run,[[x+.433,3.637,-.884],[x+.433,3.842,-.884],
      [x+.433,3.842,.415],[x+.433,3.758,.415]],.026,.067,fine?12:6)
    if(fine){
      for(let j=0;j<10;j++){
        const u=x-.785+.174*j
        formedTube(g,now,[[u,3.718,.286],[u,3.596,.286],[u,3.596,.54],[u,3.718,.54]],.008,.033,7)
      }
      for(const s of sides){
        for(let k=0;k<4;k++){
          const c=add(foot,[s*(.149+k*.308),0,.106])
          g.box(lead,add(c,[0,0,.006]),[.038,.081,.023],.002)
          socketHead(g,add(c,[0,.012,.0175]),Z,.006)
        }
      }
    }
  }
  // Flush alarm cabinet, an age-darkened timber latch and steel break cover.
  const p:V=[-.019,1.732,-.394]
  g.box(blackened,p,[.544,.728,.176],.02)
  const c=(x:number,y:number,z:number)=>add(p,[x,y,z])
  g.box(fire,c(0,0,.086),[.505,.689,.041],.011)
  g.box(black,c(-.009,.056,.109),[.409,.388,.033],.009)
  g.box(metal.glass(0x352822),c(-.009,.056,.124),[.371,.351,.019],.006)
  g.box(cedar,c(-.014,-.263,.131),[.315,.069,.064],.01)
  g.box(amber,c(.135,.176,.136),[.032,.032,.006],.002)
  mark(b,c(-.024,-.009,.1335),'BREAK',.055,chalk)
  mark(b,c(-.024,.063,.1335),'FIRE',.046,chalk)
  mark(b,c(-.014,-.263,.163),'PULL',.039,chalk)
  if(fine){
    for(const s of sides)for(const t of sides)socketHead(g,c(.208*s,.301*t,.1065),Z,.01)
    for(const s of sides){
      g.box(iron,c(.154*s,-.263,.122),[.052,.099,.057],.006)
      scuff(g,c(.02*s,-.284,.163),c(.099*s,-.29,.163),Z,.008,11+s,slab)
    }
    weep(g,c(-.208,.301,.1065),[.006,-.236,0],Z,.032,78)
  }
  for(const j of [0,1,2]){
    const u=-.216+.087*j,r=j===0?.028:.017
    g.pipe(j===0?drainage:run,[u,1.992,-.373],[u,3.557,-.373],r,fine?14:6)
    const header:V=[u,3.532,-.567]
    if(j===0)g.box(blackened,add(header,[.101,0,.032]),[.46,.168,.43],.012)
    if(fine)gland(g,[u,2.221+.049*j,-.373],Y,r,12)
  }
  for(const y of [2.361,3.211]){
    g.box(iron,[-.108,y,-.398],[.381,.052,.137],.006)
    if(fine)for(const s of sides)anchor(b,[-.108+.156*s,y,-.3295],Z,.011)
  }
  // Massive cast return on the left, cut back towards the wet floor.
  for(const s of sides){
    const x=s*4.127
    const coord=s===-1?left:right
    cast(g,s===1?slag:basalt,[x,1.949,-1.611],coord,1.673,3.47,.374,fine,
      {ties:[3,4],pitch:.168,lot:75+s,batter:s===1?[.048,.299]:[.317,.058]})
    const band:V=[x,2.714,-1.658]
    g.box(iron,band,[.103,.427,1.171],.009)
    if(fine){
      for(let k=0;k<10;k++){
        const q=add(band,[.056*s,.019,-.429+k*.095])
        g.box(k===1?fire:blackened,q,[.036,.264,.041],.004)
      }
      for(const t of sides)anchor(b,add(band,[.0515*s,-.014,.508*t]),coord[0],.014)
    }
  }
  // Beneath the street a returned edge and five splayed shear keys.
  g.box(blackened,[0,.201,2.354],[7.119,.224,.084],.019)
  for(let i=0;i<5;i++){
    const x=(i-2)*1.604
    g.loft(i===2?lead:iron,[
      [-1.764,.143,.058,.016,0,.061],[.028,.107,.047,.011,0,.093],
      [1.784,.127,.081,.015,0,.125],[2.406,.168,.086,.012,0,.171],
    ],[x,0,0],front)
    if(fine)for(const s of sides)socketHead(g,[x+.092*s,.173,2.406],Z,.021)
  }
  const addr:V=[2.083,4.089,2.396]
  g.box(blackened,addr,[1.876,.449,.112],.019)
  g.box(lead,add(addr,[0,.014,.048]),[1.789,.402,.041],.013)
  g.box(algae,add(addr,[0,.014,.073]),[1.742,.364,.017],.006)
  mark(b,add(addr,[-.576,.019,.0815]),'81',.257)
  mark(b,add(addr,[.269,.066,.0815]),'WEST RISE',.111)
  mark(b,add(addr,[.176,-.071,.0815]),'REGISTER 06',.06)
  if(fine){
    g.box(fire,add(addr,[-.28,.011,.083]),[.084,.329,.009],.002)
    for(const s of sides)for(const t of sides){
      const f=add(addr,[.817*s,.012+.137*t,.0815])
      socketHead(g,f,Z,.012)
      if(t>0)weep(g,f,[.011,-.203,0],Z,.044,17+s)
    }
  }
}

// Snow wire and one double-lapped repair plate. The runoff edge wraps
// over the joint. The panel can be lifted without removing adjacent ribs.
function apron(b:Bench){
  const {g,fine}=b
  const repair:V=[-1.777,4.562,.046]
  g.box(blackened,repair,[.587,.062,1.549],.014)
  g.box(lead,add(repair,[0,.036,0]),[.541,.035,1.511],.009)
  const cable=metal.elastic(0x352e27)
  for(const s of sides){
    const pos:V=[1.999*s,4.599,1.931]
    g.pipe(steel,add(pos,[-1.884,0,0]),add(pos,[1.886,0,0]),.019,fine?12:6)
    for(let j=0;j<5;j++){
      const c=add(pos,[-1.732+.841*j,0,0])
      g.box(iron,add(c,[0,-.033,0]),[.069,.156,.059],.006)
      if(fine)g.band(blackened,c,-.055,.055,.033,.014,.004,12,lateral)
    }
  }
  // The service lead goes around the raised patch, with spring clips
  // at both ends to keep the gasket under compression.
  const a=repair[0],z=repair[2]
  formedTube(g,cable,[[a,4.524,z-.61],[a,4.762,z-.61],
    [a,4.762,-1.487],[-.16,4.762,-1.487],[-.16,4.57,-1.487]],.017,.069,fine?12:6)
  if(fine){
    const stem=add(repair,[0,.063,-.61])
    g.band(bronze,stem,-.039,.02,.044,.008,.005,8,vertical)
    for(const s of sides)for(let k=0;k<4;k++){
      const anchor=add(repair,[.223*s,.0535,-.693+.462*k])
      socketHead(g,anchor,Y,.012)
      if(k===2)scuff(g,anchor,add(anchor,[-.089*s,0,.067]),Y,.026,67)
    }
    for(let i=0;i<6;i++){
      const x=-1.637+.274*i
      g.box(lead,[x,4.748,-1.487],[.049,.093,.093],.009)
    }
    scuff(g,add(repair,[-.16,.0535,.326]),add(repair,[.134,.0535,.451]),Y,.017,41,blackened)
  }
}
