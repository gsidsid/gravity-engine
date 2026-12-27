import { metal } from '../../port/metalwork'
import { type Yard, sides, ink, zinc } from '../../urban/admiralty/works'
import { pad, slab, cast, weld, treated, recess, intake } from './armour'

const stone=metal.grit(0x999c92)
const basalt=metal.grit(0x484f50)
const smoke=metal.glass(0x244447)
const seal=metal.elastic(0x182326)
const bents=[163.517,198.253,248.197,286.747]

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
}
