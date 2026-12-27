import { metal } from '../../port/metalwork'
import { type V, type Coating, cross, sub } from '../../vessel/geometry'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, slab, cast, weld, treated, recess, intake } from './armour'

const stone=metal.grit(0x999c92)
const basalt=metal.grit(0x484f50)
const smoke=metal.glass(0x244447)
const seal=metal.elastic(0x182326)
const bents=[163.517,198.253,248.197,286.747]
const bronze=metal.satin(0x866b49)
const plateBronze=metal.satin(0x715745)
const schist=metal.grit(0x394444)
const jade=metal.enamel(0x335451)

// A transverse stone saddle bears on each of the two deep rain troughs.
// The load runs through the 45 degree knee, clear of the glass on either
// side. A narrow exposed steel strap holds the joint at the crown.
function bridge(d:Yard,z:number,terminal:boolean) {
  const {box,t,mid,fine}=d
  box(stone,0,19.963,z,30.847,2.431,3.366,.284)
  if(terminal)slab(d,[0,16.118,37.411,5.742,[.29,.29,2.709,2.709]],z-.628,z+.668,smoke)
  for(const s of sides) {
    t.beam(stone,[s*14.36,19.96,z],[s*19.707,14.613,z],2.853,3.21)
    box(basalt,s*20.394,14.876,z,5.136,2.411,5.227,.312)
    box(cast,s*6.318,16.337,z,1.807,5.128,1.291)
    if(!mid)continue
    box(weld,s*13.84,21.103,z,1.477,.458,3.711)
    box(d.service,s*20.823,16.114,z,2.447,.698,4.247)
    box(d.lip,s*20.953,16.442,z,1.622,.318,3.78)
    for(const q of sides) {
      const p=z+q*1.59
      t.beam(d.lip,[s*15.066,19.72,p],[s*19.001,15.785,p],.786,.307)
      box(d.spine,s*11.271,20.073,z+q*1.674,4.906,.472,.22)
      if(fine) {
        box(zinc,s*12.783,20.149,z+q*1.782,1.383,.124,.117)
        box(weld,s*6.318,16.764,z+q*.664,.529,3.277,.237)
      }
    }
  }
  if(mid)box(d.feature,0,20.21,z+1.691,9.236,.429,.217)
}

// Three unequal spans of solar glass. Half-depth glazing bars lie
// under the leading counter-flashing, so the long panes read first.
function lantern(d:Yard,a:number,b:number,index:number) {
  const {box,t,mid,fine}=d
  const z=(a+b)*.5,D=b-a-.571
  box(index===1?d.sheen:smoke,0,18.79,z,29.152,.364,D)
  for(const s of sides) {
    t.beam(smoke,[s*14.39,18.802,z],[s*18.961,14.231,z],.353,D+.117)
    box(cast,s*14.434,18.869,z,1.174,1.277,D+.237)
    box(treated,s*6.298,18.96,z,1.21,.871,D+.348)
    if(mid){
      box(zinc,s*14.504,19.502,z,.574,.176,D-.47)
      box(ink,s*6.318,18.492,z,.833,.266,D-.61)
    }
  }
  const n=[4,6,5][index]
  for(let i=1;i<n;i++){
    const p=a+i*(b-a)/n
    box(cast,0,18.986,p,28.949,.532,.674)
    if(!mid)continue
    for(const s of sides)
      t.beam(weld,[s*14.443,18.941,p],[s*18.954,14.43,p],.617,.512)
    if(fine)box(d.lip,0,19.256,p,27.661,.119,.269)
  }
  if(fine)for(const s of sides)for(const q of sides)
    box(seal,s*(q<0?3.097:10.451),18.953,z,.182,.136,D-.563)
}

// An open catch basin either side of the arcade. Skimming weirs feed
// the three paired downpipes on the crossheads. The longer west basin
// carries a grit trap immediately behind the approach marker.
function catchment(d:Yard,s:number) {
  const {box,mid,fine}=d
  const west=s<0, end=west?299.611:283.842, start=161.345
  const x=west?-31.41:28.19,W=west?19.46:13.444
  const z=(start+end)*.5,D=end-start
  pad(d,x,z,W,D,13.752,14.803,2.517,basalt,.218)
  box(recess,x,14.812,z,W-3.117,.198,D-3.916)
  for(const q of sides) {
    const u=x+q*(W*.5-.762)
    box(stone,u,15.077,z,1.339,1.491,D-4.128)
    if(mid)box(d.lip,u,15.804,z,.786,.21,D-5.533)
  }
  const p=west?293.43:169.66
  slab(d,[x,15.376,W-2.82,2.689,.671],p-5.296,p+4.973,d.spine,.176,d.lip)
  intake(d,x,15.651,p+4.973,W-5.164,1.729,7)
  if(!mid)return
  for(const a of [174.731,220.49,279.636]){
    if(!west&&a<190)continue
    box(weld,x,14.971,a,W-2.439,.416,3.584)
    box(ink,x,15.155,a,W-3.171,.223,2.914)
    if(fine)for(let k=-4;k<=4;k++)
      box(zinc,x+k*(W-4.828)*.107,15.257,a,.275,.174,2.664)
  }
  const steps=west?9:7
  for(let k=0;k<steps;k++){
    const a=start+7.922+k*(D-15.784)/(steps-1)
    if(Math.abs(a-p)<6.2)continue
    box(d.alum,x,14.957,a,W-1.978,.421,.979)
    if(fine)for(const q of sides)
      box(d.service,x+q*(W*.5-.786),15.857,a,1.523,.403,1.18)
  }
}

// A cast vault under the receiving trough. Its deep splay catches light
// from the ticket hall and the two adjacent rails. There is one continuous
// closed shell from the edge of the beam into the acoustic bed at the back.
function coffer(d:Yard,s:number,a:number,b:number,deep:boolean) {
  const west=s<0, x=west?-24.424:21.479, z=(a+b)*.5
  const A=west?8.612:6.936,B=(b-a)*.5
  const arris=Math.min(B*.594,deep?3.237:2.615)
  const lo=deep?10.962:11.346, rise=12.371
  const ring=(y:number,t:number):V[]=>{
    const u=A-t,v=B-t,k=arris-(2-Math.SQRT2)*t
    return [[x-u+k,y,z+v],[x+u-k,y,z+v],[x+u,y,z+v-k],[x+u,y,z-v+k],
      [x+u-k,y,z-v],[x-u+k,y,z-v],[x-u,y,z-v+k],[x-u,y,z+v-k]]
  }
  let rim=ring(12.759,0)
  d.t.face(rim,schist,[0,1,0])
  function turn(y:number,t:number,m:Coating) {
    const row=ring(y,t)
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      const normal=cross(sub(row[j],rim[j]),sub(rim[k],rim[j]))
      d.t.face([rim[j],rim[k],row[k],row[j]],m,normal)
    }
    rim=row
  }
  turn(lo+.274,0,schist)
  turn(lo,.274,stone)
  if(d.mid) {
    turn(lo,.498,stone)
    turn(lo,.608,bronze)
  }
  turn(lo,.846,stone)
  turn(rise-.164,.846+rise-lo-.164,deep?d.hull:basalt)
  turn(rise,.846+rise-lo,seal)
  d.t.face(rim,deep?jade:schist,[0,-1,0])
  if(!d.mid)return
  const u=A-(.846+rise-lo),v=B-(.846+rise-lo)
  const n=deep?5:3
  for(let j=0;j<n;j++){
    const p=x+u*.274*(j-(n-1)*.5)
    d.box(j===0||j===n-1?cast:weld,p,12.237,z,.348,.367,2*v-.834)
    if(d.fine)d.box(j===0||j===n-1?bronze:d.lip,p,12.046,z,.201,.118,2*v-1.124)
  }
  // The access bridge stands proud of the blades at each end, seated
  // on their lower flange. Let the diagonal reveals run through.
  if(deep)for(const q of sides) {
    d.box(cast,x,12.019,z+q*(v-.857),u*1.372,.171,.412)
    if(d.fine)d.box(zinc,x,11.944,z+q*(v-.857),u*.826,.088,.153)
  }
}

// A second glazing line rises almost six metres above the passenger
// lights. Each pair of knees follows a real transverse roof bar. The
// existing lights sit outside the reveals, clear of the lower sills.
function throat(d:Yard,j:number) {
  const {box,t,mid,fine}=d
  const a=bents[j],b=bents[j+1],z=(a+b)*.5,D=b-a
  const n=[4,6,5][j]
  for(const s of sides) {
    box(smoke,5.479*s,16.322,z,.31,4.772,D-1.478)
    box(jade,5.341*s,14.089,z,.616,.676,D-1.589)
    if(mid) {
      box(bronze,5.059*s,14.414,z,.147,.213,D-1.973)
      box(treated,5.337*s,17.818,z,.468,.346,D-1.769)
    }
  }
  for(let i=1;i<n;i++) {
    const p=a+i*D/n,high=i===Math.ceil(n*.5)
    const width=high?1.042:.658
    const transom=Math.abs(p-279.636)>2.33 // The final crosshead replaces this one.
    box(high?basalt:cast,0,18.279,p,6.892,.989,width+.124)
    for(const s of sides) {
      box(high?stone:basalt,s*5.257,14.691,p,.984,3.686,width+.246)
      t.beam(high?stone:d.hull,[s*5.216,16.126,p],[s*3.061,18.281,p],.842,width)
      // Interrupted stone transoms between the inner light and the
      // parallel service strip. Leave both channels open underneath.
      if(transom)slab(d,[s*9.127,12.107,4.966,1.217,[.573,.573,.081,.081]],
        p-.473,p+.478,high?stone:basalt,mid?.082:0,d.lip)
      if(!mid)continue
      box(cast,s*5.174,13.243,p,1.242,.512,width+.533)
      box(bronze,s*4.611,13.223,p,.177,.316,width+.324)
      if(high){
        if(transom)box(d.feature,s*8.917,11.492,p,2.166,.148,.696)
        box(d.lip,s*2.705,17.782,p,1.273,.239,width-.186)
      }
      if(fine){
        box(weld,s*4.791,15.106,p,.169,2.723,width*.543)
        for(const q of sides)box(zinc,s*5.236,13.393,p+q*(width*.5+.264),.775,.092,.126)
      }
    }
  }
}

// Catch-pit on the outside of the structural pier. Leave two open
// channels for the existing copper leaders and their angled ferrules.
// The stone fins spring from the original footing. The central glass
// inspection slot sits between the drains behind the clean-out cover.
function cistern(d:Yard,s:number,z:number) {
  const {box,mid,fine}=d
  for(const q of sides) {
    const p=z+q*2.276
    pad(d,s*35.736,p,1.247,1.279,1.298,8.836,.246,stone,.144)
    box(schist,s*36.318,5.182,p,.227,6.296,.793)
    if(mid){
      box(bronze,s*36.426,5.33,p,.097,5.624,.447)
      if(fine)for(const h of [3.253,6.986])
        box(weld,s*36.402,h,p,.162,.191,.842)
    }
  }
  box(basalt,s*35.914,8.899,z,.907,1.095,5.873)
  box(cast,s*35.587,4.869,z,.623,7.174,1.236)
  box(smoke,s*35.931,5.288,z,.237,5.668,.888)
  box(plateBronze,s*35.861,2.018,z,1.028,1.274,4.153)
  if(!mid)return
  box(seal,s*36.346,2.081,z,.184,.743,3.741)
  box(d.lip,s*36.304,8.812,z,.269,.538,4.764)
  for(const q of sides) {
    box(jade,s*36.008,5.378,z+q*.463,.266,5.539,.167)
    box(cast,s*36.418,8.806,z+q*1.147,.135,.273,1.658)
  }
  if(fine){
    for(let k=-3;k<=3;k++)box(d.lip,s*36.437,2.11,z+k*.491,.096,.486,.18)
    for(let k=0;k<9;k++)box(k%3?bronze:zinc,s*36.039,3.356+k*.527,z-.156,.097,.064,k%3?.326:.493)
  }
}

export function rainHall(d:Yard) {
  for(const s of sides){
    d.box(cast,s*19.413,14.76,225,2.719,1.976,127.787)
    catchment(d,s)
  }
  for(const [j,z] of bents.entries()){
    bridge(d,z,j===0||j===bents.length-1)
    if(j)lantern(d,bents[j-1],z,j-1)
  }
  // Close the passenger throat behind the last glass span.
  pad(d,0,292.156,14.456,10.54,13.813,14.829,1.637,treated,.174)
  slab(d,[0,15.264,13.721,1.941,.491],288.312,295.725,d.hull,.172,d.lip)
  intake(d,0,15.372,295.725,10.957,1.481,7)
  for(let j=0;j<3;j++)throat(d,j)
  for(const s of sides){
    for(const z of [174.731,220.49,279.636])cistern(d,s,z)
    coffer(d,s,163.941,172.017,false)
    coffer(d,s,177.192,197.284,true)
    coffer(d,s,199.076,217.957,false)
    coffer(d,s,222.961,239.044,true)
    coffer(d,s,239.917,255.104,false)
    coffer(d,s,256.735,276.928,true)
  }
  coffer(d,-1,282.133,301.482,false)
}
