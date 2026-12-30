import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { braces, castings, sides } from './plan'
import { stock } from './survey'
import { lamphouse } from './lamphouses'
import { amber, black, cast, door, frame, nickel, plate, type Shop, window } from './shop'

const stone = metal.grit(0x56524a)
const hatching = metal.enamel(0xa18b5d)
const bronze = metal.satin(0x896e5f)
const smoked = metal.glass(0x292526)
const heat = metal.turned(0xb69a83)

export function blocks(q: Shop, street=q) {
  const {t,m,lod,fine,id,climate}=q
  for(const p of castings(id)){
    const y=p.rings[0][0]
    if(y>=22)lamphouse(q,p)
    else (y>0?street.t:t).loft(m[p.m],p.rings,[p.x,0,p.z],[Y,X,Z])
  }
  for (const a of sides) for (const b of sides) {
    // The delivery doors face the active carriageway. On two of the
    // blocks their swept area continues through the paired upper locks.
    const gate = a===b
    const x=a*30.5, z=b*28.5
    const {box}=frame(q,b>0?Math.PI:0,x,0,z)
    box(black,0,7.4,12.74,18.69,12.03,.48)
    box(door,0,6.5,13.01,14.74,11.82,.31)
    box(m.stanchion,0,13.13,13.13,21.04,2.81,1.18,.27)
    for(const side of sides) {
      box(cast,side*9.03,7.26,13.11,2.41,11.56,1.45)
      box(gate?m.band:stone,side*9.03,6.84,13.858,1.64,9.57,.183)
    }
    // The service gallery on the transverse street is recessed behind
    // a folded screen and an outward-draining sill.
    const cross=frame(q,-a*Math.PI*.5,x,0,z)
    cross.box(m.lining,0,8.55,15.61,20.58,9.37,.63)
    cross.box(window,0,9.92,16.02,19.77,4.85,.44)
    cross.box(m.stanchion,0,6.73,16.48,21.05,1.22,1.62)
    box(black,0,8.97,-12.65,23.69,8.89,.4)
    if (!lod) continue
    for(let i=-3;i<=3;i++) {
      cross.box(i===0?m.band:plate,i*3.08,9.71,16.31,.29,5.94,.77)
      box(i===0?cast:plate,0,6.37+i*1.31,13.21,14.27,.18,.23)
    }
    box(black,0,1.4,13.065,.28,2.67,.22)
    box(nickel,0,12.92,13.736,10.54,.34,.097)
    box(black,0,13.62,13.781,6.64,.47,.137)
    for(const h of sides){
      box(gate?amber:nickel,h*2.53,13.61,13.86,.98,.18,.083)
      box(black,h*10.87,4.1,12.7,.72,2.12,.66)
      box(plate,h*10.87,4.31,13.04,.53,1.21,.071)
      if(fine){
        box(amber,h*10.87,4.62,13.092,.22,.083,.047)
        box(nickel,h*10.87,3.91,13.1,.24,.29,.115)
        for(const y of [3.24,5.19])box(hatching,h*9.03,y,13.954,1.41,.207,.063)
      }
    }
    if (q.theme==='alpine') {
      for(const h of sides) t.beam(climate,cross.at(h*7.67,3.6,15.94),cross.at(h*10.04,5.97,15.94),.52,.62)
      cross.box(cast,0,13.03,16.36,19.88,.52,1.87)
    } else if(q.theme==='ice'){
      cross.box(climate,0,12.86,16.57,20.55,.89,1.28)
      for(const h of sides) cross.box(cast,h*6.32,9.83,16.65,.49,6.11,1.01)
    } else {
      for (const y of [10.65,11.56,12.47])cross.box(climate,0,y,16.54,20.06,.25,1.73)
    }
    // Outboard exchange face. Its strips are fixed to the machinery
    // wall even where the circular lane stops short of the corner.
    for(let i=0;i<(fine?8:4);i++)
      box(i%3?cast:climate,0,5.26+i*(fine ? .99 : 2.04),-12.93,22.03,fine ? .35 : .64,.46)
    if(fine)for(const h of sides)for(const i of [-1,0,1]){
      box(nickel,h*(4.87+i*4.53),8.65,-13.23,.166,7.71,.204)
    }
  }
  for(let i=0;i<4;i++) exchanger(q, i*Math.PI*.5)
}

// The 1.75 m inspection aisle runs between the lift lane and the four
// optical service chests. The interchangeable vehicle-side envelope is
// fixed, while the plant behind each service door is climate-specific.
function exchanger(q: Shop, angle: number) {
  const {t,m,theme,lod,fine,climate}=q
  const f=frame(q,angle)
  const at=f.at(0,0,27.33)
  t.loft(m.lining,[
    [21.98,8.92,3.06,.66],[23.21,8.92,3.06,.66],
    [23.68,8.45,2.59,.53],[26.74,8.45,2.59,.53],[27.28,7.91,2.05,.47],
  ],at,[Y,f.axes[0],f.axes[2]])
  if(theme==='alpine'){
    // Deep catch gutter, overflow mouths and exposed return manifold.
    f.box(climate,0,27.24,28.61,15.91,.45,2.61,.13)
    f.box(m.stanchion,0,26.87,30.01,16.41,.59,.58)
    if(!lod)return
    t.pipe(bronze,f.at(-7.18,25.17,30.05),f.at(7.18,25.17,30.05),.304,fine?20:12)
    for(const h of sides) {
      f.box(black,h*5.71,26.83,30.33,2.07,.35,.16)
      t.pipe(plate,f.at(h*6.68,22.62,30.16),f.at(h*6.68,26.84,30.16),.31,fine?20:12)
      for(const x of [2.61,5.37])f.box(nickel,h*x,25.19,30.02,.29,.98,.91)
    }
    if(fine)for(let j=0;j<6;j++)f.box(plate,-6.75+j*2.65,27.48,28.83,.124,.115,1.94)
  }else if(theme==='ice'){
    // Sloped insulated covers separate the two heater banks. Rigid
    // conductors lie under the raised copper inspection comb.
    for(const h of sides){
      f.box(climate,h*4.13,25.39,29.95,7.67,3.08,1.19,.34)
      f.box(m.band,h*4.16,27.34,28.91,6.94,.52,1.45,.13)
      if(!lod)continue
      f.box(black,h*4.13,25.13,30.557,5.12,1.64,.146)
      for(let j=-2;j<=2;j++)f.box(heat,h*4.13+j*.88,25.17,30.65,.37,1.39,.139)
      if(fine)for(const y of [24.62,25.61])f.box(nickel,h*4.13,y,30.72,4.51,.105,.088)
    }
  }else{
    // Intake slots face downward, sheltered by a replaceable grit lip.
    f.box(climate,0,27.11,29.41,16.78,.81,2.08,.297)
    f.box(m.band,0,27.52,29.06,13.06,.36,1.26,.109)
    if(!lod)return
    for(const h of sides) {
      f.box(black,h*4.08,25.24,30.02,7.38,2.43,.307)
      for(let i=0;i<(fine?5:3);i++)f.box(door,h*4.08,24.28+i*(fine ? .44 : .88),30.31,7.07,.19,.69)
      if(fine)for(const j of sides)f.box(cast,h*4.08+j*2.72,25.17,30.64,.18,2.33,.18)
    }
  }
}

// A short induction tube behind the focal glass. The aperture below
// is the actual rim in metres used by the light volume renderer.
export function optic(q: Shop) {
  const {t,id,m,lod,fine,lens}=q
  const {height:y,aperture}=stock[id], r=aperture/2
  const n=lod?64:32
  const p=(i:number,d:number,h:number):V=>[d*Math.sin(i*2*Math.PI/n),y+h,d*Math.cos(i*2*Math.PI/n)]
  const ring=(inner:number,outer:number,h:number,k:number,surface:Coating,wall=false)=>{
    for(let i=0;i<n;i++){
      const a=p(i,inner,h), b=p(i+1,inner,h), c=p(i+1,outer,k), d=p(i,outer,k)
      t.face([a,b,c,d],surface,wall?[a[0],0,a[2]]:Y)
    }
  }
  ring(r+1.76,r+1.76,-2.52,-.78,m.lining,true)
  ring(r+1.76,r+1.24,-.78,-.26,m.armour)
  ring(r+1.24,r+.14,-.26,-.26,nickel)
  ring(r+.14,r,-.26,-.09,black)
  ring(r,r-.49,-.09,0,lens)
  ring(r-.49,r-1.2,0,-.26,smoked)
  // The outer shutter leaves sweep in to the stop without crossing
  // the clear iris. A dark interleaf exposes the sense of rotation.
  ring(r-1.2,r-1.53,-.26,-.27,black)
  ring(r-1.53,r-1.8,-.27,-.14,id==='serevin'?bronze:plate)
  const blades=id==='serevin'?8:16
  const twist=n*(id==='tenrib'?-.0625:.0625)
  for(let i=0;i<n;i++){
    const a=p(i,r-1.8,-.14),b=p(i+1,r-1.8,-.14)
    const c=p(i+1+twist,r*.43,-.77),d=p(i+twist,r*.43,-.77)
    const joint=i%(n/blades)===0
    const leaf=id==='vaulsh'?cast:id==='serevin'?smoked:plate
    t.face([a,b,d],joint?m.lining:window,Y)
    t.face([b,c,d],joint?leaf:window,Y)
  }
  ring(r*.43,r*.406,-.77,-.39,cast)
  ring(r*.406,r*.38,-.39,-.35,heat)
  ring(r*.38,r*.318,-.35,-.51,black)
  ring(r*.318,r*.283,-.51,-.24,lens)
  ring(r*.283,r*.211,-.24,-.12,smoked)
  ring(r*.211,r*.186,-.12,-.08,nickel)
  for(let i=0;i<n;i++)
    t.face([p(i,r*.186,-.08),p(i+1,r*.186,-.08),[0,y,0]],lens,Y)
  if(!lod)return
  for(let j=0;j<16;j++) {
    const {box}=frame(q,Math.PI*j/8)
    box(j%4?plate:m.band,0,y-.208,r+.76,j%4?1.01:2.17,.26,.681)
    if(fine)for(const h of sides)box(black,h*.295,y-.064,r+.76,.141,.073,.263)
  }
}

// Independent buttress shoes with pearl shells and narrow rose glass.
// Fin returns are solid at both ends. Water runs down the copper flute.
export function sanctuary(q: Shop) {
  const {t,m,lens,lod,fine}=q
  for(const h of sides){
    for(const b of sides){
      const x=h*17.15,z=b*8
      t.box(bronze,[h*20.966,64.48,z],[.5,39.44,5.13])
      t.box(m.lining,[h*21.21,65.83,z],[.32,35.73,3.87])
      t.box(m.jacket,[h*21.372,65.81,z+b*1.01],[.26,34.92,.77])
      if(lod){
        t.box(smoked,[h*21.38,66.03,z-b*.52],[.172,34.18,1.21])
        for(const y of [49.94,81.55]){
          t.box(nickel,[h*21.449,y,z-b*.52],[.12,1.38,1.38])
          t.box(lens,[h*21.526,y,z-b*.52],[.08,.53,.94])
        }
        t.box(m.stanchion,[x,89.85,b*10.67],[4.05,5.86,.35],.15)
        t.box(m.jacket,[x,90.27,b*10.847],[2.91,4.71,.22],.089)
      }
      if(fine)for(const y of [39.46,47.35,63.11,75.49]){
        t.box(plate,[h*(y<41?22.64:20.967),y,z+b*3.13],[.21,.17,1.44])
      }
    }
    for(const d of sides){
      t.box(bronze,[d*6.31,48.41,h*20.74],[1.42,26.59,.52])
      t.box(m.jacket,[d*5.92,49.38,h*21.01],[.63,24.13,.27])
    }
    t.box(m.lining,[0,57.9,h*20.83],[6.16,38.42,.32])
    t.box(smoked,[0,58.04,h*21.04],[4.51,36.02,.26])
    // The clean cassette and empty return travel independently in
    // the bronze guides. Their stops are between the existing sensors.
    const car=h>0?55.986:67.651
    for(const k of sides)t.box(bronze,[k*2.643,57.981,h*21.027],[.367,36.875,.329])
    t.box(m.band,[0,car,h*21.168],[4.069,5.012,.121])
    t.box(m.jacket,[0,car+.088,h*21.219],[3.583,4.198,.073])
    t.box(smoked,[0,car+.616,h*21.254],[2.974,1.627,.052])
    if(!lod)continue
    for(const k of sides) {
      t.box(plate,[k*2.257,car,h*21.185],[1.047,2.569,.138])
      t.box(bronze,[k*.564,car-.852,h*21.252],[.962,.208,.064])
    }
    for(let j=0;j<6;j++){
      t.box(bronze,[0,41.41+j*5.84,h*21.18],[4.91,.21,.169])
      if(j%3===0)t.box(lens,[0,41.96+j*5.84,h*21.2],[2.16,.287,.17])
    }
  }
}

// A removable furnace cassette suspended between four unpainted
// lifting posts. Each crosshead takes a separate roller train.
export function winch(q: Shop) {
  const {t,m,lod,fine}=q
  for(let i=0;i<4;i++){
    const f=frame(q,i*Math.PI*.5)
    f.box(plate,0,62.71,10.65,13.92,41.14,.93)
    f.box(m.lining,0,64.17,11.81,4.07,6.31,3.19,.44)
    for(const h of sides){
      f.box(black,h*14.27,65.29,19.09,5.3,31.5,.42)
      f.box(nickel,h*14.27,64.73,19.48,1.27,32.82,.74)
      f.box(m.band,h*14.27,81.69,19.82,6.56,4.36,1.13)
      f.box(cast,h*14.27,46.66,19.95,5.53,3.74,.87)
      const x=h*7.36
      f.box(m.armour,x,86.16,14.595,7.58,7.78,5.91,.63)
      // Underhung cable block. Each pressure cheek and the drum cover
      // closes within the original winch housing, ahead of the ram.
      f.box(black,x,86.21,17.543,5.758,5.914,.184)
      f.box(plate,x,86.39,17.669,3.984,4.62,.268)
      for(const k of sides)f.box(m.band,x+k*2.297,86.168,17.721,.728,5.114,.486)
      if(lod) {
        for(let j=-2;j<=2;j++)f.box(cast,x,86.296+j*.768,17.86,3.268,.481,.229)
        t.pipe(nickel,f.at(h*5.26,40.42,11.13),f.at(h*5.26,87.46,11.13),.71,fine?20:12)
        t.pipe(m.band,f.at(h*3.53,42.46,11.21),f.at(h*3.53,79.64,11.21),.54,fine?16:12)
      } else {
        f.box(nickel,h*5.26,63.94,11.13,1.42,47.04,1.42)
        f.box(m.band,h*3.53,61.05,11.21,1.08,37.18,1.08)
      }
      for(const y of [46.63,63.11,77.32])f.box(cast,h*4.62,y,11.3,5.04,1.13,2.22)
      for(const [ax,ay,bx,by,depth] of braces)
        t.beam(m.stanchion,f.at(h*ax,ay,depth),f.at(h*bx,by,depth),1.49,1.45)
    }
    f.box(m.lining,0,99.35,23.48,23.71,2.91,.33)
    f.box(m.band,0,99.58,23.69,21.6,1.79,.23)
    if(!lod)continue
    for(let j=-3;j<=3;j++)f.box(plate,j*2.79,99.58,23.807,.16,1.21,.133)
    if(fine){
      for(const y of [46.54,81.83])for(const h of sides){
        for(const j of [-1,0,1])f.box(black,h*14.27+j*1.67,y,20.366,.55,1.84,.29,.077)
      }
    }
  }
}

// Offset observation slit, heavy cast returns and narrow shutter gaps.
// The only exposed scarlet light is the charge interlock near the head.
export function bastion(q: Shop) {
  const {t,m,lod,fine,lens}=q
  for(let i=0;i<4;i++){
    const f=frame(q,i*Math.PI*.5)
    f.box(window,0,43.81,20.62,19.7,2.26,.33)
    f.box(m.band,-4.11,50.04,22.23,11.2,1.14,.392)
    f.box(black,0,89.93,21.29,18.61,4.41,.49)
    f.box(m.stanchion,0,90.31,21.449,16.08,2.65,.383)
    f.box(window,0,90.566,21.653,10.923,1.294,.117)
    f.box(plate,0,89.708,21.68,11.138,.371,.183)
    if(i%2){
      f.box(m.lining,0,66.68,26.03,12.71,12.58,.61)
      f.box(m.band,-4.89,66.63,26.39,1.59,11.94,.38)
    }else{
      // The protected transom bears on the two jambs. Both the blast
      // hatch and its separate bypass are recessed below the original
      // sill so a servicing lift cannot mask the observation slit.
      f.box(cast,0,74.543,17.44,14.66,4.604,.88)
      f.box(m.lining,0,68.53,17.298,14.591,8.07,.558)
      f.box(m.armour,-2.698,68.406,17.604,8.354,7.271,.312)
      f.box(black,4.375,68.44,17.599,4.844,7.209,.255)
      f.box(plate,4.35,68.487,17.721,3.823,6.437,.188)
      f.box(m.stanchion,-2.644,70.694,17.763,7.761,1.764,.209)
      if(lod){
        f.box(m.lining,-2.64,68.245,17.763,6.46,2.537,.137)
        f.box(m.band,4.332,70.914,17.821,2.817,.482,.086)
        for(const s of sides)f.box(plate,-2.64+s*2.38,68.241,17.827,.451,3.148,.084)
        if(fine)for(let j=-1;j<=1;j++)f.box(black,4.35,67.821+j*.873,17.817,2.96,.442,.105)
      }
      f.box(window,0,74.01,17.93,13.38,2.76,.46)
      f.box(m.armour,0,76.08,18.39,15.94,1.79,2.6)
    }
    if(!lod)continue
    for(const h of sides){
      f.box(m.armour,h*7.04,44.09,20.72,.61,3.58,.81)
      f.box(m.lining,h*6.48,90.05,21.76,1.19,2.64,.244)
      f.box(lens,h*6.48,90.69,21.89,.64,.41,.17)
      f.box(plate,h*3.391,90.538,21.73,.392,1.58,.144)
    }
    for(let j=0;j<5;j++){
      if(i%2)f.box(plate,1.13,62.17+j*2.24,26.36,7.41,.61,.48)
      else f.box(m.stanchion,-5.08+j*2.54,73.93,18.19,.29,3.48,.33)
    }
    if(fine){
      for(const h of sides)for(const d of sides)
        t.beam(nickel,f.at(h*5.71,51.49+d*1.49,22.286),f.at(h*8.21,51.49+d*3.99,22.286),.151,.216)
    }
  }
}
