import { metal } from '../../port/metalwork'
import { type V,type Coating,Y,add,unit,sub,mul,cross } from '../../vessel/geometry'
import { type Yard,nose,pair,up } from '../mobility/coachwork.ts'
import { cast,dark,die,gun,mix,rect,rivet,side,steel } from '../mobility/machining.ts'
import { bleed,chip,fretting,rand } from '../mobility/yardwear.ts'
import { skin } from '../mobility/sectors.ts'
import { stamp } from '../mobility/waybill.ts'
import { slab } from './fabrication.ts'
import { joint } from './marketHallBed.ts'

const rock=metal.grit(0x705648), weather=metal.grit(0x8e7159)
const ash=metal.grit(0x4f443a), chert=metal.grit(0x69594c)
const hem=metal.grit(0x50443c), graphite=metal.grit(0x453d39)
const flint=metal.satin(0x604d3f), ox=metal.enamel(0x79402f), bitumen=metal.grit(0x362c2d)
const ochre=metal.enamel(0xb8813d), green=metal.enamel(0x424f4b)
const clay=metal.ceramic(0xbb936a), cream=metal.ceramic(0xcfc4a6)
const signal=metal.optic(0xe4a761), steelRope=metal.cord(0x343235)
const aramid=metal.grit(0x85634d), carbon=metal.grit(0x484442)
const damask=metal.grit(0x654936), braid=metal.cord(0x9c8060)

// A pair of folded pier heads carry a deep transfer plate. Leave the
// inside of each pier smooth where a cart can scrape it at street grade.
function piers(a:Yard) {
  const {g,fine}=a
  for(const s of pair){
    const x=s*5.041
    for(const [i,z] of [-3.807,-.117,3.948].entries()){
      const d=i===2?.216:.327
      const p:V=[x,0,z]
      const wall=s<0?rock:chert
      slab(g,ash,[x,.186,z],.658,.276,d*2.017,.056)
      g.loft(wall,[[.25,d,.304,.046],[.796,d*.999,.269,.051],
        [1.316,d*.774,.176,.033,-.021,-.062*s],[3.014,d*.694,.134,.052,0,.066*s],
        [3.795,d*.845,.21,.066],[4.566,d*.91,.289,.065],[4.723,d,.289,.044]],p,up)
      const base=z-.019
      g.beam(graphite,[x-.116*s,.712,base],[x+.133*s,3.947,base],.194,.328,.024)
      g.beam(flint,[x,2.814,z],[s*3.653,4.635,z],.281,.238,.012)
      g.beam(joint,[x,3.256,z+.066],[s*3.939,4.671,z+.066],.129,.148,.007)
      g.box(wall,[x-.265*s,4.569,z],[1.127,.418,d*1.882],.059)
      g.box(ash,[x-.398*s,4.717,z+.009],[1.409,.182,d*1.8],.011)
      for(const h of [.578,3.804]){
        g.box(flint,[x,h,z],[.614,.162,d*2.03],.012)
        if(fine)for(const j of pair){
          g.pipe(steel,[x+j*.221,h,z+d*.97],[x+j*.221,h,z+d*1.122],.029,6)
          bleed(a,[x+j*.221,h-.029,z+d*1.015],nose,.045,.034,i*9+j+55)
        }
      }
      // Distinct lines of lost shuttering under the yoke and a
      // cracked layer of old paint floating off the aggregate.
      if(fine){
        for(let k=0;k<5;k++){
          const y=.842+.058*k, v=z+d-(y-.796)*(.226*d+.021)/.52
          g.box(k===3?ochre:graphite,[x-.027*s,y,v],[.337,.019,.017],.003)
        }
        g.box(ox,[x-s*.087,4.54,z+d*.896],[.794,.254,.063],.013)
        const face=z+d*.896+.0315
        stamp(a,[x-s*.087,4.552,face],nose,i===2?'W 22':i===1?'B 7':'P 08',.131,cream)
        chip(a,[x-s*.087-.221,4.453,face],nose,.179,.043,411+i)
      }
    }
    // The dust trap at each leeward wall has stepped blades rather
    // than a back panel. Wind passes through a second offset row.
    const u=s*5.117
    for(const z of [-3.637,-.911])g.box(joint,[u,2.219,z],[.149,4.276,.161],.024)
    for(let j=0;j<11;j++) {
      const z=-3.574+j*.232
      g.beam(j===5?ox:chert,[u-s*.167,.53,z],[u-s*.098,4.402,z+.28],.198,.094,.01)
      if(fine)g.beam(gun,[u+s*.119,.583,z+.031],[u+s*.144,4.377,z+.023],.082,.074,.007)
    }
    for(const h of [.618,2.028,4.346]) {
      g.box(ash,[u-.007*s,h,-2.236],[.346,.141,3.116],.012)
    }
  }
  // Reinforced rear retaining wall with vertical expansion joints.
  g.box(graphite,[0,.274,-3.885],[9.985,.458,.565],.039)
  const roll=rand(881)
  for(let j=-3;j<=3;j++) {
    const x=j*1.381
    g.box(graphite,[x,2.477,-3.919],[1.378,4.267,.325])
    for(let i=0;i<6;i++) {
      const y=.825+i*.69
      const tint=mix(rock,chert,roll())
      g.box(tint,[x,y,-3.884],[1.371,.682,.445],fine?.022:0)
      if(fine) {
        for(const k of pair) {
          const u=x+k*.498
          g.band(ash,[u,y,-3.662],-.008,.006,.041,0,.003,9,nose)
          g.pipe(bitumen,[u,y,-3.66],[u,y,-3.654],.024,8)
          if(roll()<.39)bleed(a,[u,y-.026,-3.6615],nose,.27,.08,Math.round(y*312+u))
        }
        if(roll()<.67)chip(a,[x-.137,y+.239,-3.6615],nose,.643,.12,Math.round(y*813+x))
      }
    }
    if(fine)for(const h of [1.513,3.936]) {
      g.box(joint,[x,h,-4.099],[1.338,.15,.146],.016)
    }
  }
  g.box(ash,[0,4.648,-3.809],[10.218,.538,.481],.036)
}

function sandRail(a:Yard) {
  const {g,fine}=a
  // A patchwork of pre-cast highway sections held by a replacement
  // cap rail. The holes and broad feet face back toward the drain.
  const roll=rand(9932)
  for(let i=-3;i<=3;i++){
    const x=i*1.489,z=3.967
    const finish=i===-2?chert:mix(rock,weather,roll()*.45)
    g.loft(finish,[[5.23,.202,.725,.063],[5.377,.211,.728,.05],[5.632,.122,.714,.051,.047],
      [6.044,.077,.703,.041,.074]],[x,0,z],up)
    g.box(ash,[x,6.046,4.021],[1.401,.061,.186],.013)
    for(const s of pair){
      const u=x+.521*s
      g.box(flint,[u,6.157,4.014],[.062,.347,.083],.008)
      if(fine) {
        g.band(steel,[u,6.283,4.013],-.049,.052,.072,.031,.006,12)
        for(const h of [5.554,5.883]){
          const v=h>5.7?4.126:4.15
          g.pipe(graphite,[u,h,v-.048],[u,h,v+.013],.062,9)
          g.pipe(steel,[u,h,v+.007],[u,h,v+.025],.039,6)
        }
      }
    }
    if(fine) {
      if(i===0||i===2||i===-2) {
        g.box(graphite,[x,5.778,4.135],[.91,.211,.032],.006)
        stamp(a,[x,5.778,4.151],nose,i===0?'KEEP LEFT':'D 07',.098,clay)
      } else {
        for(let j=0;j<4;j++)g.beam(j===2?ochre:ash,[x-.396+j*.22,5.684,4.133],[x-.284+j*.22,5.951,4.117],.025,.104)
      }
    }
  }
  g.pipe(flint,[-5.361,6.283,4.013],[5.361,6.283,4.013],.051,fine?13:6)
  for(const s of pair) {
    const x=s*5.097
    g.box(chert,[x,5.469,-.976],[.272,.452,5.593],.037)
    for(let j=0;j<4;j++){
      g.box(j%2?ox:joint,[x,5.86,-3.536+j*1.735],[.104,1.069,.127],.012)
    }
    for(const h of [5.793,6.031,6.334]) {
      g.pipe(steel,[x,h,-3.706],[x,h,1.778],h>6.27?.052:.024,fine?13:7)
    }
  }
}

export function dustHall(a:Yard){
  piers(a)
  sandRail(a)
  rig(a)
  shades(a)
  leeward(a)
  stack(a)
  weighStation(a)
}
// Four reclaimed pressure spars. Taper and heel socket are common, but
// the heads sit at different levels to induce a twist in the sun sail.
const crown=(u:number,v:number)=>{
  const front=9.417+u*1.454,rear=10.978-u*1.232
  return front+(rear-front)*v-u*(1-u)*(1.794+1.159*v)-v*(1-v)*.874
}
const post=(u:number,v:number):V=>[(u-.5)*10.124,crown(u,v),3.952-7.786*v]
const wire=(u:number,v:number):V=>[(u-.5)*9.922,crown(u,v),3.931-v*7.724]

// Tangent collars at the anchor and asymmetric collector claws supporting
// each span. No stand-alone threaded fasteners in front of the head.
function rig(a:Yard){
  const {g,fine}=a
  for(const u of [0,1])for(const v of [0,1]){
    const [x,h,z]=post(u,v)
    const hand=u===0?-1:1, d=v===0?1:-1
    const p:V=[x,0,z]
    const paint=u===v?ox:flint
    slab(g,ash,[x,5.392,z],.626,.296,.401,.052)
    g.turn(paint,p,[[5.497,0],[5.497,.186],[5.835,.162],[6.785,.119],
      [h-.78,.094],[h-.457,.111],[h+.09,.11],[h+.126,.054],[h+.126,0]],fine?21:9,up)
    for(const y of [5.598,6.778,h-.534,h-.169]) {
      g.band(leadClamp,p,y-.047,y+.04,y<6?.191:.142,.081,.008,fine?18:7,up)
      if(fine)g.box(joint,[x-hand*.093,y,z+.092],[.149,.082,.122],.007)
    }
    g.beam(chert,[x,5.632,z],[x+.101*hand,7.147,z-d*.167],.173,.144,.013)
    // Reinforcement backstay terminates at the socket behind the aisle.
    if(v)g.beam(leadClamp,[x,5.519,z+1.822],[x,h-.278,z],.113,.157,.017)
    else g.beam(leadClamp,[x-.104*hand,6.008,z],[x-.971*hand,h-.187,z-.055],.103,.089,.011)
    const anchor:V=[x-.089*hand,h,z]
    g.band(cast,anchor,-.148,.16,.168,.074,.009,fine?21:9,nose)
    g.band(ox,anchor,-.174,.171,.104,0,.014,fine?17:8,nose)
    g.pipe(steel,[anchor[0],h,z-.2],[anchor[0],h,z+.209],.051,7)
    if(fine) {
      g.band(steelRope,anchor,-.023,.032,.184,.153,0,22,nose)
      for(let i=0;i<8;i++){
        const t=i*Math.PI/4
        rivet(a,[anchor[0]+.129*Math.cos(t),h+.129*Math.sin(t),z+.16],nose,.015)
      }
      g.pipe(steelRope,[x+hand*.136,6.172,z],[x+hand*.082,h-.028,z],.018,7)
      g.band(ox,[x+.081*hand,6.151,z],-.104,.106,.151,0,.011,18,nose)
    }
    const s=side(hand)
    if(fine) {
      g.box(joint,[x+.141*hand,h-.287,z],[.071,.313,.134],.006)
      const c:V=[x+.1765*hand,h-.291,z]
      rivet(a,c,s,.038)
    }
  }
}
const leadClamp=metal.satin(0x534a45)

function shades(a:Yard) {
  const {g,fine}=a
  // Cable spans are sampled at the same knuckles as the fabric. Bevel
  // the collar splices. Keep the extra strands for close inspection.
  function run(m:Coating,t:(u:number)=>V,r:number,n:number){
    const mCount=fine?8:5
    const point=(j:number)=>t(Math.min(1,Math.max(0,j/n)))
    const hoop=(j:number)=>{
      const p=point(j),tangent=unit(sub(point(j+1),point(j-1)))
      const right=unit(cross(tangent,Y)),up=cross(tangent,right)
      const ns=Array.from({length:mCount},(_,i)=>{
        const k=i*Math.PI*2/mCount
        return add(mul(right,Math.cos(k)),mul(up,Math.sin(k)))
      })
      return {ns,tangent,ps:ns.map(q=>add(p,mul(q,r)))}
    }
    let start=hoop(0)
    g.face(start.ps,m,mul(start.tangent,-1))
    for(let i=1;i<=n;i++){
      const end=hoop(i)
      for(let j=0;j<mCount;j++){
        const k=(j+1)%mCount
        g.face([start.ps[j],end.ps[j],end.ps[k],start.ps[k]],m,add(start.ns[j],start.ns[k]),
          [start.ns[j],end.ns[j],end.ns[k],start.ns[k]])
      }
      start=end
    }
    g.face(start.ps,m,start.tangent)
  }
  for(const v of [0,1])run(steelRope,u=>wire(u,v),.043,fine?18:8)
  for(const u of [0,1])run(flint,v=>wire(u,v),.056,fine?18:8)
  const breaks=[0,.146,.294,.515,.672,.843,1]
  for(const s of breaks.slice(1,-1)){
    run(steelRope,v=>wire(s,v),.026,fine?18:6)
    for(const v of [0,1]){
      const p=wire(s,v)
      g.box(flint,p,[.156,.128,.178],.016)
      if(fine){
        g.band(steel,p,-.117,.134,.049,0,.006,9,nose)
        g.band(joint,p,-.089,.092,.084,.038,.008,14)
      }
    }
  }
  // Each unrolled length is cut separately and reefed into its own
  // track. A portion of the third sail is left open over the smoke hood.
  for(let i=0;i<breaks.length-1;i++){
    const l=breaks[i],d=breaks[i+1]-l
    const reef=i===2?.704:i===4?.938:1
    const cloth=(t:number,k:number):V=>{
      const u=l+d*t,v=k*reef
      const q=wire(u,v)
      const billow=Math.sin(Math.PI*t)*Math.sin(Math.PI*k)
      const diag=Math.sin(3.181*t+1.751*k)
      const ruffle=.029*Math.cos(32.51*t+diag)*Math.exp(-4.38*Math.min(k,1-k))
      const slack=.124+(i===0?.114:.062)*diag
      return [q[0]+.025*billow,q[1]-slack*billow-.036*Math.sin(4*t+7*k)*billow+
        ruffle*Math.sin(Math.PI*t),q[2]-.054*Math.sin(Math.PI*t)*(1-k)]
    }
    const fabric=i===1?carbon:i===3?damask:i===4?chert:aramid
    skin(a,fabric,hem,cloth,16,18,.016)
    if(reef<1){
      run(steel,t=>cloth(t,1),.051,fine?12:5)
      if(fine)for(const s of pair){
        const k=s>0?1:0
        g.band(joint,cloth(k,1),-.11,.096,.079,0,.008,15)
      }
    }
    if(!fine)continue
    // A ridge stitch and the torn leading-edge return follow the warp,
    // avoiding a flat overlay that would lift away from the stretched panel.
    for(const t of [.062,.739]){
      run(t<.1?hem:braid,q=>add(cloth(t,q),[0,.012,0]),.014,18)
    }
    run(flint,t=>cloth(t,0),.026,16)
    for(const k of [.116,.5,.819]){
      const q=cloth(k,.013)
      g.band(steel,q,-.047,.048,.043,0,.003,10,nose)
    }
  }
}

function leeward(a:Yard) {
  const {g,fine}=a
  // Independently hinged dust shutters behind the exchange, with a
  // smaller, shaded header above the taller food-drying bay.
  g.box(ash,[0,5.654,-3.816],[10.226,.816,.388],.026)
  for(let i=-2;i<=2;i++){
    const x=i*1.923
    const high=i===-2?8.984:i===1?7.649:8.337
    g.box(i===-1?chert:graphite,[x,(high+5.841)*.5,-3.886],[1.903,high-5.841,.077])
    for(const d of pair) {
      g.box(joint,[x+d*.896,(high+5.843)*.5,-3.833],[.069,high-5.726,.19],.008)
    }
    const n=Math.ceil((high-6)/.197)
    for(let k=0;k<n;k++){
      const y=6+(high-6)*k/n
      g.beam(k%4===1?ash:i===-1?green:flint,[x,y,-3.656],[x,y+.119,-3.848],.051,1.791,.007)
      if(fine)g.box(steel,[x,y-.017,-3.658],[1.747,.043,.046],.006)
    }
    if(fine){
      g.box(ox,[x+.564,high-.354,-3.979],[.364,.331,.121],.023)
      g.pipe(steel,[x+.569,high-.424,-3.947],[x+.569,5.966,-3.947],.029,9)
      for(let j=0;j<4;j++){
        const y=high-.555-j*.394
        g.box(steel,[x+.552,y,-3.982],[.173,.037,.093],.013)
      }
    }
  }
  for(const h of [6.124,7.415]){
    g.pipe(flint,[-5.233,h,-4.042],[5.192,h,-4.042],.107,fine?16:7)
    for(let i=-3;i<=3;i++){
      const x=i*1.451
      g.band(leadClamp,[x,h,-4.042],-.059,.066,.127,0,.011,fine?15:7)
      g.box(joint,[x,h,-3.936],[.037,.047,.202])
    }
  }
}
// The exhaust elbow turns inside the open strip. Leave 450 mm around
// the hot jacket and keep the hood above the garden's service prism.
function stack(a:Yard){
  const {g,fine}=a
  const x=-1.039,z=-2.785,n=fine?28:10
  const p:V=[x,0,z]
  const body=metal.satin(0x706959), coke=metal.grit(0x2a2c2c)
  // The flue is recessed into the precast wall. Two independent ducts
  // serve the lower stalls and the upper plant room.
  for(const [lo,hi] of [[.249,4.961],[5.235,8.947]]){
    g.box(flint,[x,.5*(lo+hi),-3.601],[.813,hi-lo,.324],.044)
    for(let j=0;j<4;j++){
      const y=lo+(hi-lo)*(j+.37)/4
      g.box(ash,[x,y,-3.593],[.839,.062,.344],.01)
      if(fine){
        for(const s of pair) {
          g.box(joint,[x+.318*s,y,-3.434],[.109,.146,.056],.012)
          rivet(a,[x+.318*s,y,-3.406],nose,.021)
        }
        bleed(a,[x+.07*Math.sin(y),y-.046,-3.439],nose,.406,.216,Math.round(583*y))
      }
    }
  }
  g.loft(flint,[[-3.482,.441,.287,.051,0,-.073],[-3.078,.442,.311,.064],[-2.432,.371,.208,.075,0,.016]],
    [x,8.846,0],nose)
  g.band(graphite,p,8.936,9.193,.419,0,.047,n,up)
  // Rolled outer skin and open bore. The inner pipe remains visible
  // below the split draught cap rather than a flat dark disc at the rim.
  g.turn(body,p,[[9.007,.36],[9.252,.388],[9.648,.248],[10.619,.239],[10.843,.311],
    [10.884,.307],[10.884,.262],[10.717,.222],[10.154,.184]],n,up)
  g.turn(coke,p,[[10.154,.184],[9.458,.182],[9.389,0]],n,up)
  for(const [h,r] of [[9.184,.395],[9.57,.293],[10.126,.251],[10.625,.251],[10.847,.325]]){
    g.band(h===10.126?ochre:joint,p,h-.035,h+.035,r+.027,r-.024,.009,n,up)
    if(!fine)continue
    for(let j=0;j<9;j++){
      const t=2*Math.PI*j/9
      const q:V=[x+Math.cos(t)*r,h,z+Math.sin(t)*r]
      g.pipe(steel,q,add(q,[0,.057,0]),.014,6)
    }
  }
  for(const d of pair)for(const s of pair) {
    g.beam(joint,[x+.215*s,10.805,z+.155*d],[x+.245*s,11.08,z+.166*d],.026,.04)
  }
  g.turn(ash,p,[[11.048,.43],[11.082,.431],[11.251,.137],[11.253,0]],n,up)
  g.turn(bitumen,p,[[11.048,.43],[11.089,0]],n,up)
  if(!fine)return
  // Rising seam, clean-out door and one backstay to the bearing wall.
  for(const d of pair){
    const p:V=[x+.143*d,9.683,z+.186]
    g.beam(d>0?cast:ox,p,add(p,[0,.94,-.009]),.034,.028)
  }
  g.beam(steel,[x,10.116,z-.199],[x,8.16,-3.728],.064,.048)
  g.box(dark,[x,8.889,-2.412],[.51,.251,.073],.027)
  g.box(ox,[x,8.89,-2.37],[.407,.198,.026],.019)
  stamp(a,[x,8.89,-2.357],nose,'HOT',.097,cream)
}

function weighStation(a:Yard){
  const {g,fine}=a
  // A long replacement baling press advert on a salvaged timber rail.
  // The jump between the two panels exposes the stiffeners and wiring.
  const enamel=metal.enamel(0x3c4746)
  const x=1.033
  for(const u of [x-2.86,x-.881,x+1.104,x+2.839]){
    g.box(joint,[u,4.91,4.032],[.139,.998,.146],.017)
    if(fine) {
      g.beam(flint,[u,4.432,4.024],[u,4.755,3.555],.075,.097,.009)
      g.box(steel,[u,4.595,4.126],[.153,.128,.062],.017)
      rivet(a,[u,4.595,4.157],nose,.02)
    }
  }
  for(const h of [4.738,5.234])g.box(ash,[x,h,4.068],[6.317,.114,.136])
  const q:V=[x-.758,4.948,4.187]
  const gate:V=[x+2.417,4.958,4.19]
  if(fine){
    die(a,joint,q,nose,rect(4.722,.812),.16,.071,3)
    die(a,ox,add(q,[0,0,.008]),nose,rect(4.661,.744),.019,.057)
    die(a,enamel,gate,nose,rect(1.323,.761),.154,.019)
    stamp(a,[q[0]-.192,4.756,4.195],nose,'SCRAP  AND  SPARES',.127,clay)
    for(let j=-2;j<=2;j++){
      g.box(steel,[x+1.678,4.933+j*.133,4.091],[.169,.037,.073],.004)
    }
    for(const s of pair) {
      for(const d of pair){
        rivet(a,[q[0]+2.201*s,q[1]+.281*d,4.192],nose,.017)
        rivet(a,[gate[0]+.562*s,gate[1]+.261*d,4.19],nose,.021)
      }
      const u=q[0]+2.083*s
      bleed(a,[u,5.254,4.195],nose,.567,.147,720+s)
      fretting(a,[u-.218*s,4.682,4.195],nose,.526,.067,7,891+s)
    }
    chip(a,[q[0]+.839,5.238,4.195],nose,.531,.064,792)
  }else{
    g.box(ox,[q[0],q[1],4.113],[4.722,.812,.164],.02)
    g.box(enamel,[gate[0],gate[1],4.109],[1.323,.761,.162],.019)
  }
  stamp(a,[q[0],5.069,4.195],nose,'WINDING  YARD',.31,cream)
  stamp(a,gate,nose,'22',.472,signal)
  if(fine){
    // Chain-tensioned haul lines at the easterly shade winch.
    const y=8.106
    g.box(ash,[5.01,y,3.901],[.451,.737,.284],.054)
    g.band(leadClamp,[4.937,y,3.889],-.261,.221,.251,0,.014,24)
    for(const s of pair){
      g.band(ox,[4.937,y,3.889],s*.211-.021,s*.211+.021,.302,.139,.009,28)
    }
    for(let j=-4;j<=4;j++) {
      g.band(steelRope,[4.928+j*.042,y,3.889],-.019,.019,.272,.243,.009,18)
    }
    g.pipe(steelRope,[4.781,8.204,4.111],[5.008,10.782,4.036],.024,9)
    g.pipe(steelRope,[4.756,8.217,3.682],[5.008,10.831,3.906],.018,9)
  }
}
