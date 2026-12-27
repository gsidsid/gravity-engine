// A spring-applied, power-to-release rope arrestor. In the displayed
// maintenance state the paired linings meet the tow line. An inspection
// gauge and the throw of the lever stay accessible from the +Z walk.
import { type Axes,type V,tau,X,Y,Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,clock,dark,die,gun,nickel,ram,rect,rivet,screw,steel,top } from './machining.ts'
import { amber,ash,docket,feet,flake,fleet,primer,scale,tar } from './fleet.ts'
import { sector } from './sectors.ts'
import { gauge } from './waybill.ts'
import { fretting,rust } from './yardwear.ts'
import { shock } from './suspension.ts'
import { rope,towSockets } from './tramline.ts'

const lining=metal.grit(0x432f25),red=metal.enamel(0x793b30),swan=metal.satin(0x7b8284)
const axle:Axes=[X,Y,Z]
function jaws(a:Yard) {
  const {g,fine,m}=a
  const p:V=[0,.317,0]
  rope(a,1.86)
  feet(a,[0,.062,0],1.391,.773,.062,.033,tar)
  g.loft(gun,[[-.644,.038,.281,.019,.091],[-.424,.071,.241,.021,.123],
    [.428,.071,.244,.026,.123],[.649,.039,.271,.019,.088]])
  for(const s of pair) {
    const b=s===1?nose:back
    const t=s===1?0:Math.PI
    sector(a,lining,p,axle,[[-.433,.029],[-.435,.068],[.433,.068],[.433,.029]],t-1.324,t+1.324,18)
    sector(a,cast,p,axle,[[-.401,.056],[-.41,.088],[.406,.088],[.403,.056]],t-1.25,t+1.25,16)
    const y=.317+.113*s
    g.box(m.frame,[0,y,0],[.959,.104,.395],fine?.009:.004)
    g.box(steel,[0,y,.201],[.734,.081,.017],.004)
    const z=s*.319
    for(const d of pair){
      const q:V=[d*.547,.281,z]
      g.box(a.ice?m.inlay:scale,q,[.166,.436,.111],fine?.017:0)
      g.beam(cast,[d*.538,.106,z],[d*.389,.411,s*.176],.09,.091,.006)
      g.pipe(steel,[d*.461,.146,s*.159],[d*.631,.505,s*.309],.037,fine?14:6)
      if(!fine)continue
      const land=at(q,b,0,0,.067)
      die(a,gun,land,b,rect(.127,.252),.034,.011)
      for(const k of pair)screw(a,at(land,b,0,k*.079),b,.032)
      const roll:V=[d*.69,.317,s*.102]
      g.pipe(hard,at(roll,top,0,0,-.073),at(roll,top,0,0,.079),.056,18)
      g.band(amber,roll,-.054,-.031,.059,.048,.003,18,top)
      g.beam(m.trim,at(roll,top,0,0,-.069),[d*.483,.089,s*.148],.061,.067,.006)
    }
    if(fine){
      for(let j=-3;j<=3;j++)rivet(a,[.096*j,y,.2095],nose,.011)
      rust(a,[.022,y+.022,.2095],nose,.167,.021,s+824)
    }
  }
}
const hard=metal.turned(0x5c5449)

function springBank(a:Yard) {
  const {g,fine,m}=a
  for(const s of pair){
    const x=s*.462
    g.beam(steel,[x,.281,-.303],[x,.944,-.096],.162,.166,fine?.013:.005)
    const p:V=[x,.699,.049]
    shock(a,at(p,top,0,0,-.26),at(p,top,0,0,.197),.076,m.trim,8)
    g.box(cast,[x,.849,-.054],[.211,.179,.234],.015)
    if(fine){
      const c:V=[x,.853,.091]
      die(a,tar,c,nose,rect(.148,.108),.045,.011)
      for(const d of pair)screw(a,at(c,nose,d*.043,0),nose,.028)
      g.beam(m.trim,[x,.31,.33],[x,.763,.15],.042,.052,.006)
    }
  }
  g.box(gun,[0,.933,-.046],[1.228,.124,.361],.017)
  const cam:V=[0,.699,.118]
  g.turn(red,cam,[[-.264,0],[-.262,.123],[-.186,.174],[.058,.183],[.091,.147],[.091,0]],fine?29:9,nose)
  g.pipe(cast,[0,.449,.09],[0,.961,.09],.077,fine?17:8)
  g.band(steel,cam,.078,.13,.094,.042,.005,fine?20:8,nose)
  g.pipe(nickel,[0,.702,.204],[0,.707,.319],.046,fine?14:6)
  g.beam(scale,[0,.708,.299],[-.656,1.096,.307],.062,.057,fine?.007:0)
  g.pipe(dark,[-.537,1.021,.306],[-.761,1.153,.309],.045,fine?16:7)
  if(!fine)return
  docket(a,[0,.931,.148],nose,.463,.094,'RESET',gun)
  for(let i=0;i<9;i++) {
    const q=clock(nose,i*tau/9)
    screw(a,at(cam,q,.119,0,.091),q,.022)
  }
  // Cast telltale with a mechanical stop at the end of the travel.
  sector(a,ash,cam,nose,[[.115,.241],[.115,.279],[.146,.279],[.146,.241]],1.973,3.06,14)
  for(const v of [2.083,2.389,2.683,2.961]){
    const q=clock(nose,v)
    g.box(v===2.683?amber:steel,at(cam,q,.259,0,.146),[.013,.027,.011],.001,q)
  }
  g.beam(steel,at(cam,clock(nose,2.08),.27,0,.133),[0,.919,.032],.033,.028,.004)
  g.pipe(amber,[-.254,.739,.196],[-.236,.777,.319],.019,12)
  rust(a,[.314,.995,-.014],top,.148,.177,684)
  // Split oil cups and the bridge retaining bolts sit above the springs.
  for(const s of pair){
    const q:V=[s*.456,.992,-.062]
    g.turn(cast,q,[[-.035,.071],[.009,.086],[.023,.073],[.025,.042],[.063,.04],[.069,0]],20,top)
    g.band(hard,q,.052,.083,.047,0,.005,8,top)
    for(const d of pair) {
      screw(a,at(q,top,.105*d,0,.003),top,.032)
      rivet(a,at(q,top,.042*d,.13,.003),top,.014)
    }
    a.tube(hard,[at(q,top,0,.027,.043),[s*.431,1.078,-.202],[s*.403,.967,-.329],
      [s*.269,.451,-.322],[s*.236,.423,-.178]],.019,.051)
    const slot:V=[s*.456,.934,.143]
    die(a,ash,slot,nose,rect(.265,.071),.018,.006)
    for(let i=-4;i<=4;i++)g.box(i===1?amber:gun,at(slot,nose,.026*i,0),[.011,.042,.009],.001)
  }
}

function glycol(a:Yard) {
  const {g,m,fine,tube}=a
  for(const s of pair) {
    const x=s*.539
    g.box(m.frame,[x,.534,0],[.223,.273,.699],.018)
    g.box(m.inlay,[x,.693,.018],[.189,.107,.639],.021)
    g.pipe(steel,[x,.259,-.317],[x,.875,-.221],.071,fine?18:7)
    if(!fine)continue
    const q:V=[x,.541,.363]
    die(a,cast,q,nose,rect(.167,.183),.04,.012)
    for(let j=0;j<3;j++)
      g.box(j===1?amber:tar,at(q,nose,0,.047-j*.049,.005),[.104,.017,.022],.003)
    tube(m.trim,[[x,.291,-.248],[x,.487,.187],[x,.83,.215],[x-.255*s,.906,.111],[x-.341*s,.912,.011]],.029,.08)
  }
  // Gas accumulator and banked plate heater share an insulated cover.
  const c:V=[-.099,.478,-.024],n=fine?32:10
  g.turn(m.frame,c,[[-.054,0],[-.047,.257],[.061,.303],[.559,.298],[.68,.218],[.687,0]],n,top)
  g.band(swan,c,.095,.579,.306,.209,.026,n,top)
  g.band(gun,c,.315,.395,.322,.291,.007,n,top)
  g.pipe(steel,at(c,top,0,0,.63),at(c,top,0,0,.832),.128,n)
  g.band(m.inlay,c,.727,.806,.179,.106,.009,n,top)
  g.box(m.frame,[.294,.745,.054],[.297,.431,.464],.024)
  for(let j=0;j<6;j++)
    g.box(j===0?swan:cast,[.311,.61+.056*j,.18],[.329,.034,.335],.004)
  gauge(a,[-.096,.883,.306],nose,.127)
  if(!fine)return
  for(const y of [.147,.493]) {
    g.band(m.inlay,c,y-.026,y+.024,.317,.279,.008,n,top)
    for(let i=0;i<12;i++){
      const q=clock(top,tau*i/12)
      rivet(a,at(c,q,.317,0,y),[q[1],q[2],q[0]],.014)
    }
  }
  const inlet:V=[-.099,1.31,-.024]
  g.band(gun,inlet,-.032,.031,.098,.019,.006,24,top)
  g.band(hard,inlet,-.019,.029,.041,0,.004,8,top)
  for(let i=0;i<7;i++)screw(a,at(inlet,clock(top,i*tau/7),.074,0,.031),top,.018)
  for(const s of pair) {
    const tap:V=[s*.538,.859,-.214]
    g.turn(hard,tap,[[-.042,.036],[-.019,.081],[.009,.078],[.015,.04],[.024,.051],[.032,0]],18,top)
    g.band(tar,tap,.019,.05,.047,0,.003,8,top)
    tube(nickel,[tap,[s*.531,.976,-.196],[s*.423,1.012,-.225],[-.104,1.031,-.193]],.017,.055)
  }
  g.box(cast,[-.097,.623,.269],[.291,.154,.17],.012)
  docket(a,[-.097,.618,.367],nose,.246,.103,'BAR',gun)
  tube(wire,[[.308,.862,-.073],[.321,1.114,-.14],[-.027,1.213,-.107],[-.094,1.218,-.09]],.037,.099)
}

function rockfall(a:Yard) {
  const {g,m,fine,tube}=a
  // Static balance weight on the long side of a bell crank, with a
  // rearm cylinder beneath the raised short end.
  const c:V=[.184,.776,-.068]
  g.beam(oxide,[.329,.431,-.042],c,.232,.261,.011)
  g.beam(steel,[.536,.343,-.296],[.18,.784,-.149],.109,.114,.008)
  g.pipe(hard,[.184,.776,-.279],[.184,.776,.217],.104,fine?21:7)
  g.beam(flake,[-.719,.632,.083],[.623,.867,.083],.127,.123,.011)
  g.pipe(steel,[-.215,.459,.08],[-.215,.723,.081],.062,fine?16:8)
  g.band(gun,c,.198,.263,.158,.077,.011,fine?21:8,nose)
  g.band(m.trim,c,.249,.303,.092,0,.008,fine?14:7,nose)
  for(let j=0;j<4;j++) {
    const x=-.466-.084*j
    g.box(j===1?ash:tar,[x,.672+.177*(x+.473),.039],[.078,.283,.417],.013)
  }
  g.pipe(steel,[-.777,.671,.121],[-.331,.68,.124],.041,fine?15:6)
  ram(a,[.536,.406,.317],[.646,.872,.061],.067,primer,fine?6:0)
  g.box(gun,[.634,.854,.055],[.192,.129,.269],.009)
  tube(steel,[[-.684,.301,-.294],[-.76,.93,-.298],[.671,1.161,-.214],[.683,.295,-.296]],.037,.072)
  if(!fine)return
  const p:V=[-.597,.643,.258]
  die(a,scale,p,nose,rect(.307,.164),.051,.006)
  docket(a,at(p,nose,0,0,.012),nose,.291,.114,'80 KG',gun)
  g.pipe(hard,[-.796,.617,-.071],[-.287,.701,-.068],.027,14)
  for(const z of [-.074,.086]){
    g.band(steel,[-.76,.64,z],-.051,.014,.043,0,.004,8)
    g.pipe(primer,[-.823,.64,z],[-.781,.639,z],.022,9)
  }
  g.band(hard,c,.276,.321,.067,.027,.005,12,nose)
  for(let i=0;i<6;i++)rivet(a,at(c,clock(nose,tau*i/6),.052,0,.321),nose,.008)
  rust(a,[.327,.811,.1445],nose,.126,.038,506)
  const shoulder:V=[.199,.765,.214]
  for(let i=0;i<7;i++)screw(a,at(c,clock(nose,tau*i/7),.124,0,.263),nose,.023)
  tube(wire,[shoulder,[.241,.917,.234],[.473,1.096,.187],[.649,.843,.116]],.021,.084)
  g.pipe(amber,[.627,.864,.16],[.628,.859,.303],.046,14)
  fretting(a,[-.102,.721,.1445],clock(nose,.171),.41,.042,11,82)
}
const oxide=metal.grit(0x6c4a35)

export const brake=fleet('overspeed-brake',[1.86,1.024,1.346],{
  use:'Place in line with the ferry tractor on the same floor. Keep the lever, balancing mass and emergency reset accessible.',
  clearance:[.22,.33,.753,.59],
  sockets:[...towSockets(1.86),{name:'footing',at:[0,0,0],normal:[0,-1,0]}],
},a=>{
  jaws(a)
  if(a.dust)rockfall(a)
  else if(a.ice)glycol(a)
  else springBank(a)
})
