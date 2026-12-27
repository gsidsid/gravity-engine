// Service grilles sit in a raised gutter outside the pedestrian line.
// The +X interlock accepts the same lifting key on all three systems.
import { metal } from '../../port/metalwork'
import { type V, type Coating, tau } from '../../vessel/geometry'
import { type Job } from './fabrication.ts'
import { type Yard, pair, yard } from '../mobility/coachwork.ts'
import { at, cast, charcoal, clock, dark, die, gun, mix, nickel,
  rect, rivet, screw, shade, steel, top } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { fretting, chip, rust, rand } from '../mobility/yardwear.ts'
import { sector } from '../mobility/sectors.ts'

const wet=metal.glass(0x222c2b),wash=metal.grit(0x3b3c36),pitch=metal.grit(0x282822)
const rusted=metal.grit(0x774936),lead=metal.satin(0x505457),iron=metal.satin(0x353c3c)
const heat=metal.enamel(0x865739),lime=metal.grit(0xaea183),silt=metal.grit(0x664d40)
const zinc=metal.turned(0x788285),blue=metal.ceramic(0x687274),swamp=metal.grit(0x5e593f)

function key(a:Yard,x:number,z:number){
  const {g,n,fine}=a
  const c:V=[x,0,z]
  g.band(gun,c,.061,.126,.076,0,.006,n,top)
  g.turn(steel,c,[[.116,.058],[.126,.065],[.134,.065],[.139,.061],[.139,.051],[.126,.051]],n,top)
  g.band(shade,c,.121,.137,.049,0,.003,n,top)
  g.band(nickel,c,.132,.145,.041,0,.002,8,top)
  g.band(dark,c,.144,.146,.023,0,.0005,4,top)
  if(fine){
    for(const d of pair)rivet(a,[x,.139,z+.055*d],top,.004,cast)
    g.band(gun,c,.145,.1462,.016,0,.0004,4,top)
    fretting(a,[x,.145,z+.032],top,.019,.003,3,326)
  }
}

function bar(a:Yard,x:number,z:number,w:number,l:number,m:Coating,h=.148) {
  const {g,fine}=a
  if(!fine){g.box(m,[x,h-.037,z],[w,.074,l],.004);return}
  g.loft(m,[[h-.074,w*.44,l/2-.009,.006],[h-.062,w*.474,l/2,.006],
    [h-.006,w/2,l/2,.007],[h,w/2-.004,l/2-.005,.005]], [x,0,z],top)
}

/** A heavy slot casting beside a hand-operated comb. The two separate
 * tipping screens expose a wet silt pan below. Wedge slots are widest on
 * their underside so leaf fragments can pass through the grate. */
function rill(a:Yard){
  const {g,fine,n}=a,k=fine?4:1
  die(a,wash,[0,.038,0],top,[[-.863,-.38],[-.717,-.529],[.712,-.529],[.863,-.398],[.863,.4],[.769,.509],[-.717,.509],[-.863,.4]],.038,.032,k)
  die(a,shade,[0,.058,.001],top,rect(1.61,.923),.034,.069,k)
  die(a,wet,[-.051,.064,-.003],top,rect(1.396,.781),.011,.063,k)
  for(const s of pair) {
    const z=s*.419
    g.box(iron,[0,.092,z],[1.474,.096,.092],.012)
    const p:V=[s*.743,.122,0]
    die(a,cast,p,top,rect(.173,.838),.077,.047,k)
    if(fine) {
      die(a,gun,[s*.743,.128,.007],top,rect(.124,.423),.012,.019,2)
      g.box(zinc,[s*.743,.128,.01],[.077,.007,.344],.002)
      for(let j=0;j<10;j++)g.box(pitch,[s*.745,.1314,-.141+.032*j],[.051,.003,.014])
      fretting(a,[s*.682,.038,.491],top,.06,.019,5,s+197)
    }
    key(a,.741*s,.317)
    key(a,.741*s,-.317)
    g.box(gun,[-.129,.092,.221*s],[1.124,.056,.041],.005)
    g.box(lead,[-.172,.131,.376*s],[.925,.062,.037],.005)
    g.pipe(nickel,[-.621,.116,s*.421],[.386,.116,s*.421],.03,n)
    for(let j=0;j<3;j++){
      const x=-.59+.396*j
      g.band(steel,[x,.116,z],-.037,.037,.049,0,.006,n)
      g.box(iron,[x,.112,s*.394],[.065,.057,.104],.006)
      if(fine)screw(a,[x,.165,z],top,.022)
    }
  }
  for(let i=0;i<17;i++){
    const x=-.614+.054*i
    bar(a,x,0,.038,.747,i===5||i===11?lead:iron,.157)
    if(!fine)continue
    for(const j of pair) {
      fretting(a,[x,.157,j*.213],clock(top,1.58),.215,.009,9,39*i+j)
      for(let v=0;v<7;v++) {
        const z=j*(.023+.046*v)
        g.box(j===1&&i===6?heat:steel,[x,.1574,z],[.002,.032,.009],0,clock(top,.19))
      }
    }
    if(i%3===1)chip(a,[x,.157,.019],top,.021,.013,197+i)
  }
  // The locking plate and comb arm overhang the access gap.
  const t:V=[.454,.143,0]
  die(a,gun,t,top,rect(.421,.804),.082,.041,k)
  die(a,lead,[.454,.152,0],top,rect(.395,.775),.017,.044,k)
  die(a,shade,[.454,.158,-.065],top,rect(.336,.538),.011,.036,k)
  for(let j=0;j<8;j++){
    const z=-.284+.061*j
    g.box(j%4===0?iron:cast,[.459,.163,z],[.286,.018,.036],.004)
  }
  const c:V=[.458,0,.274]
  g.band(iron,c,.145,.17,.095,0,.004,n,top)
  g.band(zinc,c,.166,.18,.065,0,.003,n,top)
  g.band(charcoal,c,.178,.183,.03,0,.001,6,top)
  if(!fine)return
  for(const d of pair)for(const j of pair)screw(a,[.454+d*.161,.152,j*.349],top,.023)
  stamp(a,[.587,.152,.267],clock(top,1.571),'SUMP',.026,lime)
  rust(a,[.331,.152,.242],top,.031,.096,494)
  // Waterlogged needles and a feed sticker caught under one end. Each is
  // anchored into the water plane or wrapped around an actual tooth.
  const roll=rand(6761)
  for(let j=0;j<48;j++){
    const x=-.62+roll()*.82,z=(roll()-.5)*.673,r=.018+roll()*.049
    g.pipe(j%5?swamp:rusted,[x,.063,z],[x+r,.071,z+(roll()-.5)*.067],.0028,5,.0007)
  }
  const b=clock(top,.093)
  die(a,lime,[-.347,.16,.24],b,rect(.211,.093),.004,.007,2)
  stamp(a,[-.346,.16,.238],b,'REPAIR',.026,gun)
  chip(a,[-.421,.16,.263],b,.027,.014,77)
}
export function sewer(job:Job) {
  const a=yard(job.w,job.theme,job.fine)
  if(a.ice)thaw(a)
  else if(a.dust){ gritHousing(a); feed(a) }
  else rill(a)
}
/** A heated sluice for the edge of a freight lift. Thaw fluid circles the
 * stainless intake in three nested jackets on the return side. The clear
 * end of the air separator gives the maintenance crew a level check. */
function thaw(a:Yard) {
  const {g,n,fine,tube}=a,k=fine?4:1
  const p:V=[-.244,0,-.009],seg=fine?48:18
  const frost=metal.ceramic(0x9ea4a0),glacier=metal.glass(0x162a2c)
  // A separate cast manifold and circular pit, with no rectangular plinth.
  g.band(lead,p,0,.057,.519,0,.013,seg,top)
  g.band(shade,p,.04,.117,.487,.397,.008,seg,top)
  g.band(glacier,p,.045,.063,.411,0,.006,seg,top)
  die(a,gun,[.399,.077,.015],top,[[-.31,-.377],[.257,-.45],[.441,-.394],[.441,.36],[.307,.442],[-.31,.296]],.072,.049,k)
  die(a,blue,[.473,.109,.015],top,rect(.713,.785),.043,.072,k)
  g.turn(frost,p,[[.1,.297],[.093,.353],[.12,.399],[.14,.39],[.154,.36],
    [.154,.306],[.149,.286],[.122,.277],[.106,.291]],seg,top)
  for(let i=0;i<3;i++){
    const d=i*.029+.395
    sector(a,i===1?zinc:blue,p,top,[[.107,d],[.115,d+.024],[.138,d+.021],[.14,d+.009],[.131,d]],.845,5.512,36)
  }
  for(let i=0;i<10;i++){
    const q=clock(top,(i+.34)*tau/10)
    const v=at(p,q,.336,0,.154)
    g.box(i===2?heat:gun,v,[.017,.062,.043],.005,q)
    if(fine){
      screw(a,at(v,q,0,0,.0085),q,.022,steel)
      fretting(a,at(p,q,.326,.066,.154),q,.032,.012,4,i+266)
      const r=(i+.488)*tau/10
      if(r>1.01&&r<5.36)g.box(cast,at(p,q,.429,0,.134),[.021,.088,.019],.005,q)
    }
  }
  // Closely pitched slats stop skate blades entering the return sump.
  const cover=clock(top,.469)
  for(let i=-7;i<=7;i++) {
    const t=i*.036,run=2*Math.sqrt(.305*.305-t*t)
    g.box(i%6?zinc:cast,at(p,cover,t,0,.123),[.037,.023,run],.003,cover)
    if(fine)for(const s of pair) {
      g.box(iron,at(p,cover,t,run*.22*s,.141),[.003,.013,run*.36],.001,cover)
      fretting(a,at(p,cover,t,run*.42*s,.1415),clock(cover,1.571),run*.095,.006,4,113+s+i)
    }
  }
  for(const t of pair) {
    const z=.222*t
    const X=.266+(.034*t)
    const m=t<0?heat:cast
    tube(m,[[.107,.138,.271*t],[X,.148,z],[.394,.148,z],[.469,.145,z-.059*t],[.739,.134,z-.059*t]],.021,.038)
    for(const x of [.337,.621]) {
      const u=x<.4?z:z-.059*t
      g.band(t<0?steel:zinc,[x,.145,u],-.029,.024,.031,0,.003,8)
      if(fine)for(const s of pair)g.band(dark,[x,.145,u],s*.028-.003,s*.028+.004,.025,0,.001,n)
    }
    // A covered three-way header collects all three jackets. The line
    // enters its side below a pair of replaceable compression seals.
    g.beam(steel,[.038,.128,.322*t],[.152,.13,.263*t],.078,.094,.013)
    g.band(gun,[.147,0,.261*t],.095,.166,.052,0,.007,n,top)
    g.band(zinc,[.147,0,.261*t],.156,.177,.038,0,.002,8,top)
    g.band(shade,[.147,0,.261*t],.174,.179,.022,0,.001,6,top)
    if(fine) {
      g.band(steel,[.727,.135,.163*t],-.029,.018,.034,0,.005,n)
      g.band(iron,[.727,.135,.163*t],.012,.031,.026,0,.003,8)
      chip(a,[.264,.109,-.143*t],top,.041,.065,711+t)
    }
    key(a,.741,.317*t)
  }
  die(a,iron,[.497,.161,0],top,rect(.468,.224),.062,.044,k)
  die(a,cast,[.497,.168,0],top,rect(.452,.209),.011,.038,k)
  die(a,gun,[.422,.172,0],top,rect(.226,.115),.009,.026,k)
  die(a,glacier,[.422,.176,0],top,rect(.206,.092),.009,.022,k)
  g.band(nickel,[.614,0,0],.155,.178,.057,0,.005,n,top)
  g.band(heat,[.614,0,0],.171,.184,.034,0,.002,6,top)
  if(!fine)return
  for(const t of pair){
    for(const s of pair)screw(a,[.497+.193*s,.168,.077*t],top,.017)
    g.box(lead,[.474,.118,t*.308],[.337,.022,.099],.012)
    for(let i=0;i<9;i++)g.box(iron,[.365+.029*i,.129,t*.308],[.016,.009,.074],.004)
    g.band(nickel,[.265,0,.337*t],.106,.155,.03,0,.004,8,top)
    screw(a,[.265,.155,.337*t],top,.022)
    rust(a,[.62,.109,.343*t],top,.03,.057,t+918)
  }
  for(let j=0;j<10;j++)g.box(j===7?heat:frost,[.348+.016*j,.176,.012],[.004,.001,j%2?.014:.026])
  stamp(a,[.408,.176,-.019],top,'FLOW',.022,lime)
}
/** True flighted screw under the centre slot of the desert grit trap.
 * Four edge strips enclose the spiral blade. The crest clears the fixed
 * inspection bridges by 8 mm and the floor of the trough by 6 mm. */
export function feed(a:Yard) {
  const {g,n,fine}=a
  const c:V=[0,.082,0]
  g.band(steel,c,-.733,.734,.018,0,.002,n)
  const run=1.128,pitch=run/9
  const count=9*(fine?21:8)
  const row=(i:number)=>{
    const t=i/count,ang=t*tau*9
    const p=(d:number,r:number):V=>[-.565+t*run+d,.082+Math.cos(ang)*r,Math.sin(ang)*r]
    return {rim:[p(-.006,.016),p(.002,.016),p(.009,.057),p(.002,.057)],
      tangent:[0,-Math.sin(ang),Math.cos(ang)] as V,normal:[0,Math.cos(ang),Math.sin(ang)] as V}
  }
  g.face(row(0).rim,cast,[0,0,-1])
  for(let i=0;i<count;i++){
    const v=row(i),w=row(i+1),r=row(i+.5)
    const edge=r.normal
    const k=pitch/(tau*.037),u=r.tangent
    const outward:V[]=[[0,-edge[1],-edge[2]],[1,-u[1]*k,-u[2]*k],edge,[-1,u[1]*k,u[2]*k]]
    for(let side=0;side<4;side++){
      const j=(side+1)%4
      const tone=[shade,lead,nickel,mix(iron,rusted,.13+.17*Math.cos(i*.16))][side]
      g.face([v.rim[side],v.rim[j],w.rim[j],w.rim[side]],tone,outward[side])
    }
  }
  g.face(row(count).rim,zinc,[0,0,1])
}

/** Burnished louvre banks descend to the central screw from two removable
 * rough-cast shoulders. Drive gear on the right, shaft seal on the left. */
export function gritHousing(a:Yard){
  const {g,fine,n}=a,k=fine?3:1
  g.box(pitch,[0,.0095,0],[1.473,.019,.19],.004)
  for(const d of pair){
    const z=d*.286,x=d*.719
    g.box(gun,[0,.05,.079*d],[1.424,.087,.021],.005)
    const lip:V=[0,.081,.439*d]
    die(a,silt,lip,top,[[-.679,-.084],[.473,-.088],[.662,-.047],[.637,.078],[-.611,.078]],.081,.043,k)
    die(a,iron,[0,.098,.224*d],top,rect(1.424,.294),.043,.029,k)
    die(a,scaleTone,[0,.116,.417*d],top,rect(1.194,.152),.046,.013,k)
    for(let j=0;j<13;j++){
      const xx=(j-6)*.088
      const q=clock(top,d*-.22)
      g.box(j%3?rusted:cast,[xx,.106,z],[.052,.065,.271],.007,q)
      g.box(j%5?lead:steel,[xx+.008,.134,z],[.012,.057,.252],.003,q)
      if(fine) {
        fretting(a,[xx+.008,.14,z],clock(q,1.571),.216,.009,9,j+199*d)
        const p=at([xx+.008,.14,z],q,0,.076*d)
        rivet(a,p,top,.007)
      }
    }
    die(a,gun,[x,.103,.028*d],top,[[-.135,-.316],[-.104,-.386],[.061,-.419],[.123,-.358],
      [.136,.322],[.079,.362],[-.129,.331]],.101,.029,k)
    g.band(dark,[x,.082,0],-.117,.12,.074,0,.007,n)
    g.band(lead,[x,.082,0],-.067,.083,.08,0,.007,n)
    g.band(steel,[x,.082,0],-.031,.041,.081,0,.003,n)
    g.band(dark,[x+.12*d,.082,0],-.009,.011,.059,0,.003,n)
    key(a,d*.741,.317)
    if(fine){
      const plate:V=[x,.117,-.232]
      die(a,steel,plate,top,rect(.179,.193),.027,.018,3)
      stamp(a,plate,top,d<0?'GRIT':'DRIVE',.031,gun)
      for(const j of pair)for(const b of pair)screw(a,[x+.066*j,.117,-.232+.063*b],top,.018)
      chip(a,[x+.01,.117,-.184],top,.066,.017,201+d)
      for(const j of pair){
        g.band(gun,[x+.027*j,.082,0],-.009,.009,.0815,.077,.003,n)
        const c:V=[.537*j,.119,.471*d]
        g.box(iron,c,[.116,.023,.028],.005)
        rivet(a,[c[0],.1305,c[2]],top,.01)
      }
    }
  }
  // Toe guards pin to the two apron rails. No flight crosses a guard.
  for(let i=0;i<5;i++) {
    const x=-.56+.277*i
    g.box(i===3?heat:cast,[x,.157,0],[.051,.02,.231],.004)
    for(const t of pair){
      g.box(gun,[x,.114,t*.094],[.052,.093,.036],.007)
      if(fine)screw(a,[x,.167,t*.095],top,.018,steel)
    }
  }
  if(!fine)return
  const roll=rand(403)
  for(let j=0;j<96;j++){
    const x=((j%32)+roll()*.41-15.74)*.034,z=(Math.floor(j/32)+roll()*.58-1.29)*.045
    g.band(j%5?silt:rusted,[x,0,z],.017,.02+roll()*.003,.002+roll()*.007,0,0,5,top)
  }
}
const scaleTone=metal.satin(0x735947)
