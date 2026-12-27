// A cantilever bed carries the line over the last 4.8 m of the cutting.
// Only the guide line spans the coupling planes. The bed, service walk
// and inspection points stop short so the crews can change a bearing.
import { type V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,clock,dark,die,gun,nickel,rect,rivet,screw,shade,side,steel,top } from './machining.ts'
import { amber,ash,chalk,docket,feet,flake,fleet,scale,tar,tin } from './fleet.ts'
import { rope,towSockets } from './tramline.ts'
import { bleed,fretting,rand,rust } from './yardwear.ts'
import { stamp } from './waybill.ts'
import { skin } from './sectors.ts'

const raw=metal.grit(0x5c4b3c),water=metal.enamel(0x45534c)
const filter=metal.cord(0x73614b),alloy=metal.satin(0x8b9496)
const liner=metal.elastic(0x303734)
function roller(a:Yard,x:number) {
  const {g,fine,m}=a
  const p:V=[x,.218,0],n=fine?20:8
  g.pipe(steel,[x,.218,-.261],[x,.218,.262],.031,n)
  g.turn(liner,p,[[-.152,.028],[-.152,.061],[-.111,.078],[-.058,.084],
    [-.043,.081],[-.019,.065],[.019,.065],[.043,.081],[.058,.084],
    [.111,.078],[.152,.061],[.152,.028]],n,nose)
  for(const s of pair) {
    const b=s>0?nose:back
    g.box(gun,[x,.187,s*.184],[.195,.178,.048],fine?.009:.003)
    g.band(cast,p,.201,.238,.059,.026,.005,n,b)
    g.beam(m.frame,[x,.141,s*.173],[x,.166,s*.36],.086,.095,fine?.011:0)
    if(fine) {
      g.band(m.trim,p,.221,.272,.037,0,.004,8,b)
      g.band(steel,p,.056,.078,.087,.072,.003,19,b)
      g.pipe(m.inlay,[x-.081,.18,s*.214],[x-.082,.304,s*.162],.017,10)
      for(const d of pair)screw(a,at(p,b,d*.066,-.053,.208),b,.019)
    }
  }
}
function support(a:Yard){
  const {g,m,fine}=a
  for(const s of pair) {
    feet(a,[s*1.785,.064,0],.448,.957,.064,.044,gun)
    g.box(steel,[s*1.785,.109,0],[.271,.147,.808],.012)
    const z=s*.328
    g.box(tar,[0,.121,z],[4.379,.129,.185],.013)
    g.box(m.frame,[0,.197,z],[4.336,.061,.226],.008)
    if(fine) {
      const b=s===1?nose:back
      g.box(nickel,[0,.181,s*.44],[4.269,.027,.011],.002)
      for(let j=-6;j<=6;j++){
        const x=.328*j
        rivet(a,[x,.12,s*.4205],b,.017)
        if(j%3===0)bleed(a,[x,.117,s*.4205],b,.043,.061,411+j)
      }
    }
  }
  for(const x of [-1.822,-.602,.612,1.787])roller(a,x)
  rope(a,4.8)
}

function wet(a:Yard) {
  const {g,fine,tube}=a
  // Raised timber strip over one beam. Conduit and chain guards leave the
  // other side available for lifting a damaged line back into its roller.
  const n=21
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*4.116/n
    g.box(i===6?ash:raw,[x,.241,.455],[4.116/n-.012,.092,.487],fine?.005:.001)
    if(fine){
      for(const z of [.294,.612])rivet(a,[x,.287,z],top,.012)
      fretting(a,[x,.287,.459],clock(top,1.571),.28,.024,7,i+93)
    }
  }
  g.box(water,[.055,.161,.616],[4.219,.107,.093],.009)
  tube(steel,[[-2.041,.142,.598],[-2.028,1.292,.596],[2.019,1.289,.593],[2.021,.128,.59]],.036,.083)
  g.pipe(hard,[-2.018,.812,.598],[2.034,.814,.597],.024,fine?14:6)
  for(const x of [-1.819,-.619,.627,1.79]){
    g.beam(water,[x,.152,.596],[x,1.298,.596],.065,.076,fine?.008:0)
    g.beam(steel,[x,.119,.297],[x,.186,.632],.058,.067,fine?.006:0)
    g.beam(cast,[x,.18,-.351],[x,.639,-.32],.057,.079,.005)
    if(fine) {
      const p:V=[x,.519,-.33]
      g.turn(steel,p,[[-.054,0],[-.052,.054],[.047,.049],[.059,0]],12,top)
      for(const y of [.331,1.15])g.box(gun,[x,y,.597],[.097,.113,.097],.01)
    }
  }
  g.pipe(wire,[-1.836,.514,-.349],[1.827,.514,-.346],.018,fine?12:6)
  const sign:V=[.857,.927,.652]
  die(a,water,sign,nose,rect(.633,.296),.061,.023,fine?3:1)
  stamp(a,sign,nose,'LIVE',.118,chalk)
  if(fine)rust(a,at(sign,nose,.164,-.094),nose,.196,.049,821)
  tube(nickel,[[-1.783,.579,-.279],[-1.754,.419,-.479],[-.816,.174,-.504],
    [1.673,.248,-.462],[1.812,.463,-.341]],.029,.086)
  for(const x of [-1.481,-.671,.762,1.391]){
    g.pipe(gun,[x,.087,-.309],[x,.087,-.493],.054,fine?14:6)
    g.band(hard,[x,.136,-.478],-.072,.077,.039,.012,fine?.002:0,fine?12:6,top)
  }
}
const hard=metal.turned(0x736b59)

function covered(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair){
    g.box(m.frame,[0,.374,.337*s],[4.191,.367,.127],.018)
    g.box(liner,[0,.283,.412*s],[4.266,.128,.085],.011)
  }
  for(let i=0;i<5;i++) {
    const x=-1.67+i*.835
    // Reversed rain laps. The spine heater bridges the edge of every lid.
    g.loft(i===2?m.inlay:alloy,[[-.408,.082,.416,.042,.521],[-.386,.102,.433,.062,.551],
      [.262,.134,.418,.071,.58],[.409,.09,.399,.064,.544]],[x,0,0])
    for(const s of pair) {
      const q:V=[x-.22,.417,s*.441],b=s>0?nose:back
      g.box(steel,q,[.081,.137,.257],.01,b)
      if(fine){
        g.box(m.inlay,[x+.216,.411,s*.417],[.053,.297,.091],.009,b)
        for(const d of pair)screw(a,at(q,b,0,.086*d,.0405),b,.026)
        g.box(m.glow,at(q,b,0,0,.046),[.016,.064,.022],.004,b)
        const p:V=[x+.021,.674,.135*s]
        g.box(shade,p,[.044,.095,.247],.009)
      }
    }
  }
  for(const z of [-.129,.129])tube(m.frame,[[-2.174,.204,z],[-2.174,.782,z],
    [2.173,.784,z],[2.181,.201,z]],.041,.132)
  for(const x of [-1.511,-.421,1.081,1.817]){
    g.box(m.frame,[x,.713,0],[.147,.163,.392],.018)
    if(fine)for(const d of pair) {
      g.band(tin,[x,.78,.128*d],-.083,.081,.058,.036,.005,16)
      rivet(a,[x,.7945,.094*d],top,.018)
    }
  }
  if(fine) {
    for(const s of pair){
      const x=s*2.089,b=side(s)
      g.band(cast,[x,.317,0],-.043,.116,.145,.081,.009,22,b)
      g.band(hard,[x,.317,0],.071,.138,.103,.056,.008,24,b)
      g.pipe(gun,[x,.393,0],[x,.51,0],.057,16)
    }
    docket(a,[.214,.411,.457],nose,.512,.096,'HEAT',gun)
    tube(wire,[[-1.877,.497,.461],[-1.423,.401,.476],[-.879,.427,.417],[-.754,.462,.345]],.02,.073)
  }
}

function shadeRun(a:Yard){
  const {g,m,tube,fine}=a
  // The screen follows the pull of a stitched cable at both hems. Each end
  // is open, with removable knock-out cages over the droppers.
  const ridge=(u:number,v:number):V=>[-2.013+4.026*u,
    .462+.669*v-.084*Math.sin(Math.PI*u*3)**2-.063*Math.sin(Math.PI*v),
    .393-.797*v+(.061*Math.sin(21*u)+.014*Math.cos(77*u+4*v))*Math.sin(Math.PI*v)]
  const panels=[filter,metal.cord(0x5e5143),metal.cord(0x685d4e)]
  for(let j=0;j<3;j++){
    const piece=(u:number,v:number)=>ridge((j+.004+.992*u)/3,v)
    skin(a,panels[j],scale,piece,26,10,.018)
    const edge=Array.from({length:11},(_,i)=>ridge(j/3,i*.1))
    tube(tar,edge,.019,.038)
    if(!fine)continue
    const sewn=(u:number,v:number,h:number):V=>{
      const p=piece(u,v)
      return [p[0],p[1]+h*.78,p[2]+h*.64]
    }
    for(const row of [.161,.858]) {
      const edge=Array.from({length:29},(_,i)=>sewn(i/28,row,.001))
      tube(raw,edge,.006,.022)
    }
    if(j!==2) {
      const patch=(u:number,v:number)=>sewn(.148+.09*j+.25*u+.032*v,.219+.166*j+.231*v,.008)
      skin(a,j?filter:tar,scale,patch,15,8,.019)
      for(const t of [0,1]) {
        tube(ash,Array.from({length:16},(_,i)=>patch(i/15,t)),.006,.018)
        tube(ash,Array.from({length:9},(_,i)=>patch(t,i/8)),.006,.018)
      }
    }
    for(const u of [.048,.952])for(let k=0;k<10;k++) {
      const v=.045+k*.099
      g.pipe(steel,sewn(u,v,-.01),sewn(u,v,.012),.011,8)
    }
  }
  const support=[-2.013,-.671,.671,2.013]
  for(const x of support){
    g.beam(flake,[x,.163,-.361],[x,1.135,-.405],.09,.113,fine?.008:0)
    g.beam(steel,[x,.189,.349],[x,1.135,-.402],.063,.073,fine?.005:0)
    g.beam(cast,[x,.21,.391],[x,.45,.404],.083,.072,.007)
    if(!fine)continue
    for(const d of pair) {
      const b=d>0?nose:back
      const p:V=[x,d>0?.396:1.045,d*.442]
      die(a,ash,p,b,rect(.139,.181),.076,.009)
      for(const s of pair)screw(a,at(p,b,0,.047*s),b,.023)
    }
  }
  const noise=rand(19)
  for(const v of [0,1]){
    const edge=Array.from({length:28},(_,i)=>ridge(i/27,v))
    tube(dark,edge,.024,.065)
    if(fine)for(let j=1;j<23;j++){
      const u=j/23
      const p=edge[Math.floor(u*27)]
      g.pipe(noise()>.5?amber:steel,p,ridge(u,v===1?.86:.15),.011,8)
    }
  }
  for(let j=0;j<3;j++){
    const x=support[j]
    g.pipe(m.trim,[x,.274,-.37],[x+1.341,.773,-.399],.026,fine?14:6)
    g.pipe(steel,[x,.743,-.37],[x+1.341,.261,-.385],.022,fine?12:7)
    if(!fine)continue
    const p:V=[x+.698,.552,-.393]
    g.band(flake,p,-.072,.071,.085,0,.008,17,back)
    screw(a,at(p,back,0,0,.071),back,.043)
    const q:V=[x+.686,.271,.413]
    die(a,tar,q,nose,rect(.69,.143),.114,.007)
    for(let k=-5;k<=5;k++)g.box(k===2?amber:ash,at(q,nose,k*.056,0,.002),[.018,.037,.08],.004,nose)
    if(j===0){
      g.box(gun,[x+.615,.373,.41],[.457,.14,.053],.007)
      docket(a,[x+.615,.388,.447],nose,.431,.096,'DUST',flake)
    }
  }
}
export const gallery=fleet('haul-gallery',[4.8,1.466,1.36],{
  use:'Bridge the maintenance trench between a moored ferry and the arrestor. Attach end saddles to the quay and leave headroom to lift a damaged line.',
  clearance:[.14,.37,.86,.94],
  sockets:[...towSockets(4.8),
    {name:'west-shoe',at:[-1.785,0,0],normal:[0,-1,0]},
    {name:'east-shoe',at:[1.785,0,0],normal:[0,-1,0]}],
},a=>{
  support(a)
  if(a.ice)covered(a)
  else if(a.dust)shadeRun(a)
  else wet(a)
})
