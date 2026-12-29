import { metal } from '../../port/metalwork'
import { type V } from '../../vessel/geometry'
import { type Bench, pair, seal, soot, zinc } from '../tenants/workbench'
import { ash, milk, nickel, steel, vertical, warm } from './diningRoom'
import { lightfall } from './diningLightfall'
import type { DiningRoom } from './diningPlan'

const iron=metal.satin(0x383b3b),exhaust=metal.grit(0x47453e),gum=metal.elastic(0x302921)
const pipe=metal.turned(0x93613d),clad=metal.satin(0x737269),insulation=metal.cord(0x584630)
const porcelain=metal.ceramic(0xadab8a),safety=metal.enamel(0x924630),steeple=metal.turned(0x948469)

// Water-jacketed soup kettle with a split lid over a fixed yoke. The
// filler, tilt axis, handwheel, outlet bib and recessed pilot all sit
// inside the clear staff walk measured from the back wall.
function copper(b:Bench,x:number){
  const {t,box,at,view,fine}=b,n=fine?16:10
  const k=b.dry?pipe:b.ice?clad:steeple
  box(iron,x,.151,.413,2.153,.27,.529)
  box(steel,x,.487,.382,2.209,.548,.561)
  box(soot,x,.469,.653,2.132,.251,.099)
  box(clad,x,.775,.416,2.21,.094,.693)
  box(iron,x,1.489,.106,2.194,1.457,.118)
  box(exhaust,x,1.446,.163,2.112,1.318,.087)
  box(soot,x,1.15,.213,2.083,.587,.057)
  const u=x-.156,p=at(u,0,.503)
  t.turn(k,p,[[.815,0],[.825,.131],[.908,.249],[1.153,.271],
    [1.329,.267],[1.344,.284],[1.372,.284],[1.38,.249],[1.337,.203],[1.32,0]],n,vertical)
  t.turn(steeple,p,[[1.349,.251],[1.386,.263],[1.454,.148],[1.46,0]],n,vertical)
  // Insulated lift handle. Two saddles keep fingers clear of the hot dome.
  for(const s of pair){
    const grip=u+s*.105
    t.pipe(steeple,at(grip,1.436,.514),at(grip,1.527,.514),.016,7)
    t.pipe(iron,at(grip,1.446,.514),at(grip,1.467,.514),.029,8)
  }
  box(ash,u,1.529,.514,.266,.047,.053,.009)
  for(const s of pair){
    const a=u+.374*s
    box(iron,a,.982,.499,.133,.374,.162)
    t.pipe(zinc,at(u+s*.214,1.157,.512),at(u+s*.494,1.157,.512),.067,n)
    box(nickel,a,.906,.581,.092,.108,.026)
  }
  t.pipe(pipe,at(u,1.011,.712),at(u,1.011,.812),.031,n)
  box(iron,u,1.058,.796,.133,.033,.035)
  const v=x+.682
  box(steel,v,.991,.434,.588,.366,.419)
  box(soot,v,1.001,.646,.5,.268,.053)
  t.pipe(nickel,at(v-.079,1.014,.662),at(v-.079,1.014,.683),.103,n)
  t.pipe(porcelain,at(v-.079,1.014,.678),at(v-.079,1.014,.689),.079,n)
  t.beam(iron,at(v-.082,1.013,.691),at(v-.038,1.053,.691),.009,.012)
  t.pipe(steeple,at(v+.119,.975,.647),at(v+.119,.975,.715),.037,n)
  box(safety,v+.119,.977,.718,.094,.024,.026)
  box(iron,v,1.189,.424,.603,.055,.431)
  const a=at(v,1.201,.419)
  t.turn(b.ice?pipe:clad,a,[[0,0],[0,.114],[.176,.161],[.182,.157],
    [.182,.134],[.031,.101],[.024,0]],n,vertical)
  t.pipe(ash,at(v+.021,1.211,.392),at(v+.208,1.616,.297),.016,7)
  t.pipe(nickel,at(v+.054,1.214,.422),at(v+.218,1.551,.483),.012,7)
  const feed=x-.908
  t.pipe(pipe,at(feed,.782,.274),at(feed,1.863,.274),.031,7)
  t.pipe(nickel,at(feed,1.844,.274),at(u,1.844,.302),.027,7)
  t.pipe(steel,at(u,1.86,.303),at(u,1.608,.373),.018,7)
  if(fine){
    t.pipe(pipe,at(feed,1.274,.256),at(feed,1.274,.418),.026,8)
    t.band(safety,at(feed,1.274,0),.387,.419,.121,.098,.004,13,view)
    t.pipe(iron,at(feed-.112,1.274,.403),at(feed+.112,1.274,.403),.012,6)
    for(let i=0;i<7;i++)box(clad,x-.916+.099*i,.462,.7,.044,.191,.031)
    box(steel,x+.527,.475,.707,.874,.152,.036)
    b.wear(x+.549,.498,.725,.723,.085,9,26)
    for(const s of pair)t.pipe(zinc,at(x+.508+.338*s,.467,.723),at(x+.508+.338*s,.467,.735),.022,6)
  }
  // Deep baffle hood and twin clipped sleeves drawn into the high trunk.
  box(soot,x,2.094,.449,2.265,.196,.771)
  box(steel,x,2.142,.799,2.336,.218,.117)
  box(iron,x,2.124,.856,2.129,.099,.044)
  box(steeple,x,2.217,.87,2.277,.031,.052)
  box(warm,x,2.002,.638,1.862,.044,.118)
  t.loft(exhaust,[[2.178,1.116,.378,.018],[2.683,.613,.239,.022,0,.063]],at(x,0,.431),vertical)
  for(const s of pair){
    t.beam(steel,at(x+s*1.091,2.21,.803),at(x+s*.593,2.655,.611),.051,.035)
    box(iron,x+.317*s,2.764,.359,.523,.284,.47)
  }
}

function basin(b:Bench,x:number){
  const {box,t,at,fine}=b
  box(soot,x,.089,.409,1.402,.151,.523)
  box(clad,x,.504,.389,1.499,.727,.577)
  box(iron,x,.504,.671,1.461,.656,.092)
  for(const s of pair){
    const u=x+s*.356
    box(exhaust,u,.506,.724,.681,.618,.049)
    box(nickel,u,.689,.751,.296,.044,.042)
  }
  box(steel,x,.885,.425,1.543,.101,.699)
  box(soot,x+.176,.934,.43,.713,.032,.441)
  box(zinc,x,1.363,.131,1.538,.983,.131)
  t.pipe(pipe,at(x+.152,.906,.207),at(x+.152,1.436,.207),.027,8)
  t.pipe(clad,at(x+.152,1.41,.187),at(x+.152,1.41,.458),.023,8)
  t.pipe(nickel,at(x+.152,1.362,.453),at(x+.152,1.433,.453),.034,8)
  box(iron,x,2.188,.303,1.514,.767,.453)
  box(soot,x,2.161,.532,1.428,.581,.065)
  box(milk,x,1.812,.494,1.116,.038,.089)
  for(const s of pair){
    const u=x+s*.346
    box(b.dry?ash:steel,u,2.146,.566,.667,.505,.048)
    box(zinc,u-s*.217,2.023,.593,.158,.036,.044)
    if(fine)box(ash,x+.155+s*.133,1.017,.251,.107,.18,.123)
  }
  if(fine)for(let j=0;j<5;j++)box(nickel,x-.651+j*.078,.939,.463,.028,.018,.414)
}

// Sweep one open skin along the wire. At each clamp the tangent is
// horizontal and both spans terminate at the same cross section. The
// other sections turn with the sag, with no overlap on the inside bend.
function insulated(b:Bench,u:number,d:number,sag:number,h:number){
  const {at,t}=b,r=h?.029:.042,steps=b.fine?5:3
  const ring=(j:number)=>{
    const f=j/steps,x=u+f*d,y=2.596-sag*4*f*(1-f),z=1.157+.059*h
    const slope=j&&j<steps?4*sag*(2*f-1)/d:0
    const a=1/Math.hypot(1,slope)
    return Array.from({length:6},(_,i)=>{
      const c=a*Math.cos(Math.PI*i/3),s=Math.sin(Math.PI*i/3)
      const n:V=[-slope*c,c,s]
      return {n,p:at(x+r*n[0],y+r*n[1],z+r*n[2])}
    })
  }
  let last=ring(0)
  for(let j=1;j<=steps;j++){
    const next=ring(j)
    for(let i=0;i<6;i++){
      const q=(i+1)%6,a=last[i],c=last[q],v=next[i],w=next[q]
      t.face([a.p,c.p,w.p,v.p],h?insulation:gum,a.n,[a.n,c.n,w.n,v.n])
    }
    last=next
  }
}

// Service tray along the room, behind the pendants. Insulated loops
// span between hangers at unequal pitches. A slimmer copper feed rises
// over the pass, paired clips at the beam joints retain both lines.
function tray(b:Bench){
  const {at,t,box,fine}=b
  const hooks=[-19.894,-17.594,-15.35,-11.525,-9.948,-7.661]
  box(iron,-13.782,2.828,.559,12.653,.298,.548)
  box(zinc,-13.741,2.692,.829,12.536,.052,.063)
  t.pipe(pipe,at(-19.98,2.563,1.078),at(-7.589,2.563,1.078),.042,8)
  for(const [j,x] of hooks.entries()){
    box(ink,x,2.875,1.045,.081,.662,.078)
    box(zinc,x,2.65,.727,.152,.072,1.202)
    box(iron,x,2.832,.602,.13,.373,.645)
    box(clad,x,2.566,1.094,.095,.133,.187)
    if(!j)continue
    const u=hooks[j-1],d=x-u
    for(let h=0;h<(fine?2:1);h++)insulated(b,u,d,.17+.059*h+.009*j,h)
  }
  if(fine){
    // The return at the entrance terminates in a bolted switchbox.
    box(iron,-7.628,2.642,.244,.4,.632,.303)
    box(zinc,-7.624,2.679,.406,.351,.316,.053)
    box(safety,-7.693,2.712,.437,.086,.142,.039)
    t.pipe(gum,at(-7.594,2.568,1.08),at(-7.594,2.716,.351),.044,7)
    t.pipe(pipe,at(-19.963,2.569,1.077),at(-19.963,2.492,.295),.043,7)
    t.pipe(steel,at(-19.963,2.525,.305),at(-19.963,2.144,.305),.053,8)
  }
}

const ink=metal.carbon(0x363330)

// The plenum fits the same lintel and depth as the street air intake.
// An accessible filter door and two cowled fans break the long strip
// of parallel louvres visible above the steam-room windows.
function intake(b:Bench,p:DiningRoom){
  const {box,t,at,view,fine}=b
  const a=p.start+p.sign,w=p.end-a,x=-(a+w*.5)
  box(exhaust,x,3.721,1.173,w-.067,.955,2.344)
  const u=x-1.669
  box(ink,u,3.706,2.352,3.625,.807,.146)
  for(const s of pair){
    const v=u+s*.849,n=fine?16:10
    t.pipe(soot,at(v,3.713,2.397),at(v,3.713,2.451),.351,n)
    t.band(clad,at(v,3.713,0),2.418,2.526,.386,.317,.009,n,view)
    t.pipe(zinc,at(v,3.713,2.446),at(v,3.713,2.498),.089,n)
    const spokes=fine?7:5
    for(let i=0;i<spokes;i++){
      const a=i*Math.PI*2/spokes,c=Math.cos(a),s=Math.sin(a)
      t.beam(i%2?iron:steel,at(v+c*.067,3.713+s*.067,2.461),
        at(v+c*.311-s*.079,3.713+s*.311+c*.079,2.48),.086,.029)
    }
    box(iron,v,3.712,2.506,.041,.712,.035)
    if(fine)box(zinc,v,3.719,2.508,.715,.029,.021)
  }
  const v=x+1.284
  box(soot,v,3.713,2.354,1.963,.818,.171)
  box(b.dry?ash:steel,v,3.722,2.449,1.833,.734,.113)
  for(const s of pair)box(clad,v-.621*s,3.731,2.509,.036,.672,.032)
  box(ink,v,3.795,2.498,.387,.146,.049)
  box(pipe,v-.091,3.793,2.522,.086,.063,.023)
  const q=x+2.947
  box(soot,q,3.706,2.361,1.106,.645,.117)
  for(let j=0;j<5;j++)box(iron,q,3.469+j*.115,2.424,1.072,.059,.104)
  for(const k of [x-3.574,x+.115,x+2.341,x+3.566])
    box(zinc,k,3.718,2.392,.092,.877,.256)
  box(seal,x,3.324,2.347,w-.202,.093,.121)
}

export function steamWorks(b:Bench,p:DiningRoom){
  let first=b.t.pos.length/3
  copper(b,-8.684)
  lightfall(b,first,-8.684,1.986,.637,1.027)
  first=b.t.pos.length/3
  basin(b,-10.636)
  lightfall(b,first,-10.636,1.774,.503,.792)
  tray(b)
  intake(b,p)
}
