import type { Coating,V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import {
  type Metro, boot, brushed, coal, hands, nickel, safety, steel,
} from '../../urban/fleet/metroStock'

export const grate=metal.grate(0x3f494d)
export const rail=metal.satin(0x636f76)
export const soot=metal.grit(0x343532)

// Brake-formed U channel. The small flange faces, the recessed back
// and the exposed end grain belong to one section. A square lip reads
// from the platform even where a radiused bar would lose its shadow.
export function channel(m:Pick<Metro,'t'>, stock:Coating, p:V, n:V, length:number, h:number,
  depth:number, lip:number) {
  const {t}=m
  const [x,y,z]=p,[a,,b]=n,u=length*.5,v=h*.5
  const at=(l:number,d:number,w:number):V=>[x+b*l+a*d,y+w,z-a*l+b*d]
  const row=[[0,-v],[depth,-v],[depth,-v+lip],[lip,-v+lip],
    [lip,v-lip],[depth,v-lip],[depth,v],[0,v]]
  const left=row.map(([d,w])=>at(-u,d,w))
  const right=row.map(([d,w])=>at(u,d,w))
  for(let j=0;j<8;j++) {
    const k=(j+1)%8
    const dx=row[k][1]-row[j][1],dy=row[j][0]-row[k][0]
    const paint=j===3?boot:j===1||j===5?nickel:stock
    t.face([left[j],left[k],right[k],right[j]],paint,[a*dx,dy,b*dx])
  }
  for(const s of hands){
    const end=s<0?left:right
    for(const corners of [[0,1,2,3],[0,3,4,7],[4,5,6,7]])
      t.face(corners.map(i=>end[i]),stock,[s*b,0,-s*a])
  }
}

const town=(m:Metro)=>m.dry?'COP':m.ice?'FST':'RNG'

// P1 and R2 share spare stock. Identify the city and class on the car,
// leaving route numbers to the live destination boards on the platform.
export function headboard(m:Metro,face:number){
  const {t,mid}=m
  t.box(coal,[face+.037,4.111,0],[.026,.218,1.053])
  if(!mid){
    t.box(m.lamp,[face+.053,4.111,0],[.021,.099,.572])
    return
  }
  castText(t,m.theme,town(m),.877,.192,m.lamp,[1,0,0],
    (u,v,w)=>[face+.062+w,4.111+v,-u],.019,rail,true)
}

export function destination(m:Metro,s:number){
  const {t,mid,fine}=m
  if(!mid) {
    t.box(m.lamp,[0,4.267,s*2.523],[2.311,.042,.044])
    return
  }
  t.box(rail,[0,4.28,s*2.542],[3.12,.371,.108])
  t.box(boot,[0,4.281,s*2.592],[2.94,.321,.057])
  const text=(m.ice?'FROST':m.dry?'COPPER':'RANGE')+' EXPRESS'
  castText(t,m.theme,text,2.698,.232,m.lamp,[0,0,s],
    (u,v,w)=>[s*u,4.282+v,s*(2.627+w)],.011,coal,true)
  for(const q of hands) {
    t.box(m.stripe,[q*1.508,4.284,s*2.596],[.062,.221,.037])
    if (fine) t.pipe(nickel,[q*1.51,4.284,s*2.607],[q*1.51,4.284,s*2.623],.019,6)
  }
}

// Low jack shoes sit behind the tread line and end at each door post.
// The wear indicator is on the heavy splice, outside the shoe cavity.
export function threshold(m:Metro,x:number,s:number,w:number){
  const { t,mid,fine }=m
  if(!mid)return
  channel(m,steel,[x,1.249,s*2.39],[0,0,s],w-.106,.175,.143,.028)
  for(const q of hands){
    const u=x+q*(w*.5-.248)
    t.box(coal,[u,1.243,s*2.489],[.286,.223,.119])
    t.box(rail,[u,1.235,s*2.551],[.243,.133,.037])
    t.box(m.ice?m.skin:safety,[u,1.232,s*2.57],[.147,.039,.019])
    if(fine)for(const k of hands)
      t.pipe(brushed,[u+k*.098,1.232,s*2.554],[u+k*.098,1.232,s*2.582],.014,6)
  }
  if(!fine||x!==0)return
  for(const u of [-2.033,0,2.033]){
    t.box(soot,[u,1.25,s*2.474],[.174,.147,.153])
    t.box(nickel,[u,1.249,s*2.55],[.064,.124,.033])
  }
}


// The drawbar passes between two anti-climbers. Separate bolted cartridges
// take small impacts before the load reaches the longitudinal members.
// The centre passage under the bumper remains clear to the 11 m plane.
export function pilot(m:Metro) {
  const { t,ice,dry,mid,fine }=m
  for(const s of hands) {
    const z=s*1.473
    // Continuous load path from the corner posts to the energy absorber.
    t.loft(m.beamCoat,[
      [9.892,.298,.26,.061,.011,s*1.854],
      [10.298,.334,.233,.058,.013,s*1.847],
      [10.522,.267,.204,.049,-.033,s*1.786],
    ],[0,1.371,0])
    if (!ice) {
      // The utility line has a low sacrificial sweeper and a separate
      // grit comb. Range leaves daylight under its raised rain screen.
      const floor=dry?.509:.741
      const y=(1.36+floor)*.5, h=(1.36-floor)*.5
      t.loft(dry?soot:m.trim,[
        [9.912,h,.727,.116,0,z],
        [10.219,h,.738,.116,0,z],
        [10.558,h-.071,.61,.097,-.037,s*1.394],
      ],[0,y,0])
      t.box(boot,[10.561,floor+.149,s*1.39],[.092,.176,1.141])
      if (dry) t.box(rail,[10.607,.621,s*1.382],[.058,.114,1.122])
    }
    if(!mid)continue
    const width=ice?1.225:dry?1.383:1.516
    const x=ice?10.599:10.481
    channel(m,ice?m.trim:steel,[x,1.311,s*1.334],[1,0,0],width,.21,.19,.043)
    for(const q of hands) {
      const v=s*1.334+q*(width*.5-.137)
      t.box(rail,[x-.081,1.294,v],[.331,.249,.133])
      t.box(boot,[x+.158,1.321,v],[.09,.186,.112])
      t.box(brushed,[x+.194,1.313,v],[.047,.127,.078])
      if(fine) t.pipe(steel,[x+.211,1.317,v],[x+.231,1.317,v],.024,6)
    }
    // Replaceable light cassette. The return folds continue behind
    // the washer reservoir and stop just short of the screen gasket.
    t.box(boot,[10.539,1.905,s*1.585],[.107,.313,.743])
    t.box(m.lamp,[10.587,1.976,s*1.585],[.061,.067,.594])
    t.box(safety,[10.588,1.862,s*1.787],[.041,.048,.131])
    t.box(rail,[10.51,2.117,s*1.587],[.172,.043,.686])
    const z0=s*2.161
    t.loft(steel,[
      [10.049,.836,.103,.051,0,s*2.234],
      [10.313,.881,.094,.048,0,s*2.222],
      [10.466,.809,.081,.041,0,z0],
    ],[0,3.019,0])
    t.box(m.skin,[10.454,3.027,z0],[.06,1.396,.114])
    // Return shield for the dry train, heated nozzle for the ice pilot
    // and a separate gutter spout over the Range corner lamps.
    if(dry) {
      t.loft(m.trim,[
        [10.195,.123,.164,.042,0,s*1.939],
        [10.585,.146,.155,.042,0,s*1.943],
        [10.814,.071,.101,.035,.062,s*1.945],
      ],[0,3.874,0])
      for(const y of [.833,.976])
        t.box(nickel,[10.57,y,s*1.385],[.072,.052,.962])
    }else if(ice){
      t.box(m.trim,[10.733,.973,s*1.711],[.089,.198,.122])
      t.beam(nickel,[10.471,2.128,s*2.074],[10.619,2.367,s*1.916],.084,.061)
      t.pipe(boot,[10.601,2.348,s*1.921],[10.653,2.348,s*1.921],.047,10)
    } else {
      t.box(coal,[10.468,2.233,s*2.14],[.098,.221,.203])
      t.box(nickel,[10.534,2.196,s*2.121],[.071,.049,.151])
      t.box(rail,[10.569,1.062,s*1.367],[.076,.084,.808])
    }
    if(!fine) continue
    for (const u of [-.273,0,.273]) {
      const d=s*(1.585+u)
      t.box(steel,[10.604,1.971,d],[.039,.116,.022])
      t.pipe(nickel,[10.514,2.137,d],[10.514,2.154,d],.016,6)
    }
    const side=s*2.18
    for (const y of [2.44,3.712]) {
      t.box(rail,[10.475,y,side],[.059,.114,.141])
      t.pipe(boot,[10.493,y,side],[10.529,y,side],.036,10)
      t.pipe(nickel,[10.525,y,side],[10.537,y,side],.019,6)
    }
  }
}
