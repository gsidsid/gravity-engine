// Climate structures for the public nursery. The sieve and potting
// surface need clear inspection from +Z even when the shades are down.
import { metal } from '../../port/metalwork'
import { type V, add, unit } from '../../vessel/geometry'
import { type Yard, nose } from '../mobility/coachwork.ts'
import { gun, steel, dark, cast, nickel, back, rivet } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, signs, slab, vertical } from './fabrication.ts'
import { cable, chalk, cord, fold, tint, zinc } from './joinery.ts'
import { copper, slate, salt, oldRed, verdigris, ochre, plate } from './passengerHardware.ts'
import { noise, rust, seep } from './wear.ts'
import { herb, leaf, reed, soil, stem, spiral } from './botany.ts'

const wood=metal.grit(0x6c5741),carbon=metal.grit(0x3c3d34),bark=metal.grit(0x443d2d)
const ivy=metal.grit(0x485330), pale=metal.grit(0x777443), leafBack=metal.grit(0x313729)
const ground=metal.grit(0x615d54), resin=metal.satin(0x697a7d), sand=metal.cord(0x927255)
const clay=metal.grit(0x854d36), sack=metal.cord(0x665440)

// A sodium fitting and its supply loop, including a continuous closed
// return beneath the reflector. Hangers are measured from their carrier.
function lamp(job:Job,x:number,z:number,beam:number,y:number,w:number) {
  const {g,fine,m,ice,dry}=job
  g.loft(gun,[[-w*.5,.069,.146,.031],[-w*.467,.093,.168,.027],
    [w*.467,.093,.168,.027],[w*.5,.069,.146,.031]],[x,y,z])
  g.box(ice?salt:dry?copper:verdigris,[x,y+.089,z],[w*.769,.051,.247],.007)
  g.box(m.glow,[x,y-.089,z],[w*.897,.039,.223],.009)
  job.w.lamp([x,y-.119,z],m.glow[0],1.316,-.578)
  for(const s of signs) {
    const u=x+w*.332*s
    g.pipe(steel,[u,y+.077,z],[u,beam,z],.029,8)
    g.band(cast,[u,beam-.09,z],-.046,.051,.054,0,.008,8,vertical)
    g.box(nickel,[u,y-.037,z],[.037,.197,.343])
  }
  cord(g,cable,[x,beam,z],[x+.27,y+.137,z+.079],[x+.036,y+.113,z-.095],[x+.319,y+.044,z],.019,fine?11:6)
  if(fine)for(let j=-2;j<=2;j++)g.box(steel,[x+j*w*.111,y-.089,z],[.014,.065,.291])
}

// Creepers have found both the trellis wires and the irrigation
// manifold. Each lateral emerges at the centre of an actual trunk ring.
function climber(job:Job,base:V,length:number,heading:number) {
  const {fine}=job
  const n=11
  const joint=(i:number):V=>{
    const u=i/n,p=heading+u*13.63
    return add(base,[.141*Math.sin(p)+.127*u*u*Math.cos(heading),length*u,-.071*Math.cos(p)+.063*u])
  }
  const path=Array.from({length:n+1},(_,i)=>joint(i))
  stem(job,path,path.map((_,i)=>.035-.025*i/n),bark,heading,fine?7:5)
  for(let j=2;j<=n;j++) {
    const root=path[j]
    const angle=heading+spiral*j
    const k=j/n
    const end=add(root,[.296*Math.sin(angle),.087+.097*noise(angle),.179*Math.cos(angle)])
    stem(job,[root,end],[.013,.006],ivy,j+heading,5)
    for(let i=0;i<(fine?5:3);i++){
      const p=angle+i*spiral
      const r=.192+.219*noise(p*7.11)
      const b=add(end,[r*Math.cos(p),r*(.173-.663*noise(heading+i+j)),.71*r*Math.sin(p)])
      leaf(job,end,b,r*(.241+.109*k),tint(j===5||i===2?pale:ivy,.724+.439*noise(angle+i)),
        leafBack,p,.055+.027*noise(p),fine?5:3,.08)
    }
  }
}

export function arbor(job:Job,a:Yard) {
  const {g,fine}=job
  for(const s of signs) {
    const x=2.737*s
    slab(g,ground,[x,.121,-1.511],.501,.176,.663,.096)
    g.box(wood,[x,1.566,-1.522],[.202,2.917,.224],.014)
    g.box(steel,[x,3.047,-.846],[.151,.157,2.213],.014)
    g.beam(cast,[x,1.958,-1.498],[x,3.036,.069],.092,.103)
    for(const h of [.28,1.298,2.109,2.939]){
      g.box(cast,[x,h,-1.513],[.247,.089,.267])
      if(fine)g.pipe(zinc,[x,h,-1.394],[x,h,-1.361],.024,7)
    }
    // Hanging buckets use the outboard tube. A bypass on the left clears
    // the bulk feed filter, which is maintained from the same aisle.
    const bucket:V=[x,1.507,-.314]
    g.turn(verdigris,bucket,[[0,0],[.011,.173],[.069,.193],[.32,.237],[.393,.243],[.401,.229],[.21,.18],[.196,0]],fine?17:10,vertical)
    g.band(soil,bucket,.278,.377,.225,0,0,12,vertical)
    g.band(steel,bucket,.281,.324,.25,.219,.009,11,vertical)
    for(const d of signs)
      g.pipe(gun,[x+.23*d,1.821,-.312],[x+.069*d,3.071,-.327],.014,7)
    herb(job,add(bucket,[0,.363,0]),.398,x,16,1.299)
    a.tube(copper,[[x,3.041,-.094],[x,2.422,-.08],[x,2.422,-.301]],.023,.077)
  }
  // The canopy rails carry the irrigation line and the inspection lights.
  g.box(gun,[0,3.053,-1.366],[5.733,.134,.117],.019)
  g.box(cast,[0,3.094,-.062],[5.828,.139,.119],.014)
  g.pipe(copper,[-2.862,3.102,-.816],[2.838,3.102,-.816],.084,11)
  for(let j=0;j<9;j++){
    const x=(j-4)*.653
    g.box(j===3?cast:wood,[x,3.186,-.874],[.107,.141,2.212],.019)
    g.band(gun,[x,3.103,-.816],-.091,.086,.107,0,.007,10)
    if(fine)g.pipe(nickel,[x,3.229,-.583],[x,3.269,-.583],.021,6)
  }
  for(const s of signs){
    lamp(job,s*1.317,-.057,3.098,2.642,1.861)
    lamp(job,s*1.229,-1.364,3.059,2.761,1.61)
  }
  g.box(verdigris,[-.113,2.943,.027],[.899,.298,.107],.024)
  stamp(a,[-.113,2.945,.0805],nose,'C13',.179,chalk)
  // The shallow roof bed doubles as a biofilter. Roots fill the trough
  // while the trailing growth wraps the open end of the battens below.
  for(const [x,length] of [[-1.426,2.421],[1.741,1.623]]){
    slab(g,carbon,[x,3.237,-.739],length,.136,.466,.088)
    slab(g,soil,[x,3.302,-.736],length-.11,.041,.409,.062)
    g.box(verdigris,[x,3.281,-.502],[length-.073,.138,.041])
    g.box(copper,[x,3.218,-.477],[length-.12,.062,.037])
    const count=x<0?9:6
    for(let j=0;j<count;j++){
      const t=(j+.5)/count-.5
      const u=x+(length-.147)*t
      const root:V=[u,3.313,-.67]
      herb(job,root,.139+.056*noise(j+x),j+x,9,.538)
      if(j%3===1)continue
      const end:V=[u+.073,3.222,-.317]
      const tail:V=[u+.083,2.874-.213*noise(x+j*3.651),-.367+.083*Math.sin(j+x)]
      stem(job,[root,[u,3.392,-.478],end,tail],[.017,.013,.011,.007],ivy,j,5)
      for(let i=0;i<(fine?7:4);i++){
        const angle=spiral*i+x
        const p=i<3?end:tail
        const q=add(p,[.143*Math.sin(angle),-.08-.21*noise(angle+3),.107*Math.cos(angle)])
        leaf(job,p,q,.066,tint(ivy,.733+.611*noise(j*3+i)),leafBack,i+x,.047,fine?5:3,.081)
      }
    }
  }
  for(let j=0;j<8;j++){
    const x=(j-3.5)*.639
    const root:V=[x,.302,-1.792]
    if(j===0||j===2||j===3||j===5||j===7)climber(job,root,2.15+.601*noise(j),j*spiral)
    else herb(job,root,.373+.038*noise(j),j*spiral,13,2.021)
  }
  for(let j=0;j<5;j++){
    const y=.684+j*.493
    g.pipe(gun,[-2.756,y,-1.621],[2.769,y,-1.621],.022,7)
  }
}

// Frost shelter. The back wall sits behind the retained air handlers.
// Warm air descends along the outer cheeks into two heated root troughs.
export function coldHouse(job:Job,a:Yard) {
  const {g,m,fine}=job
  g.box(slate,[0,1.875,-1.627],[5.389,2.984,.094],.027)
  g.box(gun,[0,.414,-1.613],[5.495,.134,.167],.014)
  g.box(gun,[0,3.188,-1.584],[5.53,.249,.284],.037)
  // Hat channels hold the five monitor cassettes clear of the insulated
  // rear skin. The fan flanges have distinct diameters and depths.
  for(const y of [1.671,2.414])g.box(cast,[-1.472,y,-1.536],[2.521,.087,.172],.011)
  for(const [x,y,r] of [[1.964,2.149,.624],[.941,2.42,.263]]){
    const p:V=[x,y,-1.559]
    g.band(dark,p,-.09,.074,r,r*.561,.011,fine?20:11,nose)
    g.band(cast,p,-.039,.038,r*1.127,r*.891,.012,fine?24:12,nose)
    for(const s of signs){
      g.box(resin,[x+r*.697*s,y,-1.553],[.14,r*1.667,.142],.019)
      if(fine)for(const d of signs)rivet(a,[x+r*.697*s,y+r*.766*d,-1.482],nose,.013)
    }
  }
  for(let j=0;j<6;j++){
    const x=(j-2.5)*.886
    g.box(j===3?slate:resin,[x,1.807,-1.694],[.863,2.629,.093],.023)
    g.box(gun,[x,1.864,-1.758],[.728,1.802,.111],.017)
    g.box(j===1?resin:m.glass,[x,2.119,-1.812],[.657,1.171,.042],.014)
    for(let i=0;i<6;i++)g.box(i===4?zinc:cast,[x,1.129+i*.053,-1.821],[.536,.024,.069])
    if(fine){
      g.box(cast,[x,1.775,-1.831],[.673,.043,.039])
      for(const s of signs)g.pipe(nickel,[x+s*.284,1.772,-1.862],[x+s*.284,1.772,-1.82],.016,6)
    }
  }
  // Quick-release propagation channels below the controller row. The
  // front of each channel can drain before the grower lifts out a tray.
  for(const [x,y,width] of [[-1.573,1.294,2.096],[.183,1.859,1.113],[1.827,1.173,1.456]]){
    g.box(slate,[x,y,-1.379],[width,.137,.36],.012)
    g.box(soil,[x,y+.059,-1.349],[width-.083,.053,.231])
    g.box(steel,[x,y-.038,-1.201],[width-.116,.033,.045])
    for(const s of signs){
      const u=x+(width/2-.138)*s
      g.box(cast,[u,y-.046,-1.501],[.079,.251,.212],.011)
      g.beam(steel,[u,y-.179,-1.554],[u,y-.033,-1.226],.043,.043)
      g.box(resin,[u,y,-1.209],[.084,.148,.076])
      if(fine)rivet(a,[u,y,-1.171],nose,.016)
    }
    const n=Math.floor(width/.201)
    for(let j=0;j<n;j++){
      const u=x+.211*(j-(n-1)*.5)
      const p:V=[u,y+.078,-1.342]
      if(y>1.8)reed(job,p,.453+.18*noise(x+j),j+x,8,.282)
      else herb(job,p,.107+.041*noise(y+j),j+x,10,1.217)
    }
  }
  // A common ridge over the return duct supports the collector panes.
  for(let j=0;j<7;j++) {
    const x=(j-3)*.791
    g.beam(j===1||j===5?resin:salt,[x,3.317,-1.828],[x,3.402,-.875],.141,.777)
    g.beam(j===4?slate:m.glass,[x,3.396,-.856],[x,3.169,.532],.097,.772)
    g.beam(steel,[x+.382,3.446,-.929],[x+.382,3.228,.55],.087,.057)
    if(fine) {
      for(const s of signs){
        const u=x+.289*s
        g.box(slate,[u,3.197,.461],[.144,.127,.179],.018)
        rivet(a,[u,3.199,.5505],nose,.017)
      }
    }
  }
  for(const s of signs){
    const x=2.737*s
    slab(g,ground,[x,.121,-1.511],.501,.176,.663,.096)
    g.loft(resin,[[.149,.211,.163,.037],[.628,.173,.126,.019],[2.391,.146,.109,.017],
      [2.788,.317,.134,.039,.16],[3.284,.589,.172,.056,.592]],[x,0,-1.517],vertical)
    // A sealed feed column and two graft trays pin the heated cheek back
    // to the bulkhead. The lower tray on the left clears the supply hose.
    g.box(gun,[x,1.283,-1.311],[.179,1.853,.066],.012)
    g.pipe(copper,[x,.274,-1.248],[x,2.821,-1.249],.054,10)
    for(let i=0;i<4;i++)g.band(steel,[x,.546+.433*i,-1.249],-.048,.051,.076,0,.006,9,vertical)
    const u=2.766*s
    g.box(slate,[u,2.657,-.812],[.198,.161,1.436],.017)
    g.beam(cast,[x,2.521,-1.547],[u,3.324,-.181],.101,.169)
    for(const z of [-.789,-.283]){
      g.pipe(steel,[u,s===1?1.461:1.572,z],[u,2.656,z],.021,8)
      g.band(salt,[u,2.361,z],-.29,.284,.044,0,.009,9,vertical)
    }
    const y=s===1?1.394:1.487
    slab(g,slate,[u,y,-.435],.487,.212,1.112,.071)
    slab(g,soil,[u,y+.091,-.435],.406,.091,1.022,.058)
    g.box(cast,[u,y+.064,.113],[.444,.163,.046],.013)
    g.box(m.signal,[u,y+.071,.137],[.274,.021,.009])
    for(let j=0;j<4;j++){
      const p:V=[u,y+.118,-.799+.238*j]
      herb(job,p,.219+.078*noise(j*s),j+u,11,1.351)
    }
    for(const z of [-.757,-.111]){
      g.beam(gun,[u,y-.012,z],[u+.163*s,2.221,z],.051,.044)
      g.box(cast,[u+.112*s,2.173,z],[.209,.079,.111],.011)
    }
  }
  g.box(slate,[0,3.247,-.841],[5.796,.211,.369],.032)
  g.box(gun,[0,3.095,.463],[5.711,.241,.247],.042)
  g.box(resin,[0,3.124,.571],[5.386,.164,.137],.014)
  for(const s of signs) {
    lamp(job,s*1.362,-.847,3.209,2.841,1.953)
    lamp(job,s*1.43,.431,3.063,2.573,2.022)
    g.box(steel,[s*1.518,3.124,.644],[1.624,.059,.039])
    g.box(m.glow,[s*1.518,3.121,.662],[1.461,.022,.016])
  }
  g.box(gun,[.052,3.103,.654],[.917,.33,.087],.024)
  stamp(a,[.052,3.104,.6975],nose,'C13',.183,salt)
  for(let j=0;j<14;j++){
    const p:V=[(j-6.5)*.355,.305,-1.831]
    reed(job,p,.796+.372*noise(j),spiral*j,10,.196)
  }
  if(fine)plate(a,[2.215,.739,-1.7405],back,.241,'R 3',71)
}

// The dry nursery suspends its shade on an old seed conveyor. The outer
// spar carries the shade past the cutting table while clearing the
// exhaust fan. Fold heights and all exposed edges follow the same cloth.
export function shadeHouse(job:Job,a:Yard) {
  const {g,fine}=job
  const tilt=(x:number)=>3.187-.057*x
  for(const x of [-2.879,-.168,2.968]) {
    const h=tilt(x)
    slab(g,ground,[x,.147,-1.661],.436,.221,.515,.067)
    g.beam(clay,[x,.165,-1.76],[x,h-.119,-1.578],.169,.153,.014)
    g.beam(gun,[x,.186,-1.489],[x,h-.328,-1.967],.11,.094)
    g.beam(steel,[x,h-.468,-1.917],[x,h-.06,.633],.108,.089,.009)
    g.beam(copper,[x,1.86,-1.772],[x,h-.083,.363],.121,.136)
    g.box(cast,[x,h-.152,-1.527],[.244,.293,.377],.049)
    g.pipe(gun,[x,h-.301,-1.64],[x,h-.086,.735],.062,10)
    for(const z of [-1.61,-.374,.53]){
      const y=h-.159+.103*z
      g.box(steel,[x,y,z],[.159,.166,.118])
    }
    if(fine)for(const y of [.719,1.163,1.782])g.box(steel,[x,y,-1.68],[.19,.081,.227])
  }
  for(const [z,y] of [[-1.827,-.36],[-.941,-.248],[.558,-.094]]) {
    g.pipe(z<0?gun:copper,[-3.127,tilt(-3.127)+y,z],[3.144,tilt(3.144)+y,z],.054,10)
  }
  for(let k=0;k<2;k++){
    const lo=k===0?-2.951:-.127,hi=k===0?-.192:3.031
    const span=hi-lo
    const n=fine?16:8
    const corner=(t:number,z:number):V=>{
      const x=lo+span*t
      const drop=Math.sin(t*Math.PI)*(.174+.018*Math.sin(2*z+.3))
      const fold=.042*Math.sin(t*Math.PI*6.4+z*.23+k*.21)
      return [x,tilt(x)-.107+.113*z-drop+fold,z]
    }
    for(let j=0;j<6;j++){
      const z=-1.927+.46*j
      const rows=Array.from({length:n+1},(_,i)=>{
        const t=i/n
        const s=(corner(t+.002,z)[1]-corner(t-.002,z)[1])/(.004*span)
        return {a:corner(t,z),b:corner(t,z+.445),n:unit([-s,1,-.113])}
      })
      const f=tint(k===1&&j===3?clay:k?sack:sand,.897+.183*noise(j+3*k))
      fold(g,f,carbon,rows,.026)
      for(const i of signs){
        const x=i<0?lo:hi
        g.band(gun,[x,tilt(x)-.105+.113*z,z+.012*k],-.048,.051,.069,0,.007,8,nose)
      }
    }
    // Turned hem and storm cord under the leading edge of the cloth.
    const z=.817
    for(let i=0;i<n;i++)g.pipe(k?copper:sack,corner(i/n,z),corner((i+1)/n,z),.022,7)
    const mid=(hi+lo)*.5
    cord(g,cable,[lo,tilt(lo)-.077,.603],[lo+.27,tilt(lo)-.361,.691],
      [hi-.498,tilt(hi)-.578,.627],[hi,tilt(hi)-.074,.573],.017,fine?17:8)
    lamp(job,mid,.553,tilt(mid)-.069,2.38-.063*mid,1.968)
    lamp(job,mid,-.939,tilt(mid)-.245,2.417-.058*mid,1.741)
  }
  // Sprung tension drums carry the outer edges of both shade panels.
  for(const x of [-2.896,-.159,3.019]) {
    const y=tilt(x)
    g.beam(copper,[x,y-.343,-1.959],[x,y-.023,.882],.093,.144)
    const p:V=[x,y-.058,.816]
    g.band(gun,p,-.166,.143,.111,0,.011,11)
    for(const d of signs)g.band(steel,p,.108*d-.016,.108*d+.013,.144,.062,.011,10)
    g.band(oldRed,p,-.051,.044,.127,.093,.008,10)
    g.pipe(steel,[x,y-.131,.821],[x,y-.305,.862],.021,8)
    g.pipe(ochre,[x-.059,y-.305,.862],[x+.058,y-.305,.862],.031,7)
  }
  // The windward filter drains back to the right-hand tank below the fan.
  const u=3.019
  for(const z of [-.938,.413]){
    g.beam(cast,[u,tilt(u)-.173,z],[u,1.571,z-.393],.087,.097)
    g.beam(copper,[u,1.567,z-.393],[2.968,.536,-1.732],.071,.091)
  }
  for(let i=0;i<6;i++){
    const y=1.662+i*.189
    const z=(y-1.571)*.307-.65
    g.beam(tint(i===2?oldRed:clay,.872+.246*noise(i)),[u,y,z-.76],[u,y,z+.787],.143,.091)
    if(fine)g.beam(copper,[u+.041,y-.068,z-.736],[u+.041,y-.068,z+.748],.016,.023)
  }
  g.box(cast,[u,1.579,-.629],[.147,.113,1.564],.014)
  a.tube(copper,[[u,1.586,.081],[3.161,1.121,.022],[3.161,1.114,-1.519],[2.993,1.078,-1.539]],.036,.086)
  // A capillary line waters the bed behind the row of shallow pots.
  g.pipe(oldRed,[-2.838,.717,-1.666],[2.935,.692,-1.678],.069,10)
  for(let j=0;j<12;j++){
    const x=(j-5.5)*.415
    const p:V=[x,.303,-1.771]
    herb(job,p,.249+.085*noise(j),j*spiral,13,2.361)
    g.pipe(gun,[x,.333,-1.716],[x,.71,-1.674],.023,7)
  }
  g.box(gun,[-1.683,1.064,-1.232],[2.027,.146,.331],.014)
  for(const x of [-2.52,-.86]){
    g.beam(copper,[x,.187,-1.672],[x,1.063,-1.235],.069,.071)
    g.beam(steel,[x,.803,-1.375],[x,1.079,-1.134],.041,.056)
  }
  for(let j=0;j<6;j++) {
    const x=-1.686+(j-2.5)*.317,y=1.128
    g.turn(j===1?oldRed:clay,[x,y,-1.234],[[0,.076],[.142,.119],[.22,.143],[.224,.126],[.081,.081],[.081,0]],
      fine?14:8,vertical)
    g.band(soil,[x,y,-1.234],.126,.202,.129,0,0,9,vertical)
    herb(job,[x,1.321,-1.239],.139+.046*noise(j+.774),x,9,1.832)
    if(fine)g.band(j%3===0?ochre:wood,[x,1.301,-1.234],-.02,.027,.146,.122,.006,9,vertical)
  }
  g.box(wood,[-1.51,1.023,-1.084],[.726,.123,.064],.008)
  stamp(a,[-1.51,1.025,-1.052],nose,'C13',.084,chalk)
  if(fine)seep(job,[-1.716,1.063,-1.052],.182,.064,77,rust)
}
