import { type Yard, ink, sides, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { legend, slab, weld } from '../../fabric/armour'
import { chalk, cold, marine, rescue, sodium, trench } from '../../summits/section'
import { access, stationNumber } from '../rangespan/joinery'
import { returnWall } from '../reveal'

const track=metal.wheelpath(0x394349),dark=metal.asphalt(0x313b3f)
const step=metal.footway(0x666e6c),drain=metal.grate(0x37434b),stripe=metal.stripe(0xc3a56a)

// Maintain the boarding edge and original running height. Separated
// heel plates, baggage routes and grated drains meet at a common drain
// bed. The uppermost painted surface never passes rail level.
export function platform(d:Yard,s:number) {
  const {box,mid,fine}=d
  d.g.heatedFloor(()=>{
    box(marine,s*72,-582.13,-102,45,3.21,204,.59)
    box(dark,s*72,-580.518,-102,41.946,.671,203.957)
    box(step,s*53.694,-580.187,-102,5.388,.154,204)
    box(sodium,s*53,-580.1,-98,.62,.15,188)
    for(const u of [57.161,77.226,90.746])
      box(drain,s*u,-580.189,-102,1.107,.205,203.66)
    for(let j=0;j<12;j++){
      const z=-8.5-j*17
      box(j%4?step:d.lip,s*61.197,-580.191,z,6.688,.142,16.806)
      box(track,s*70.619,-580.195,z,11.708,.158,16.819)
      box(j%3?dark:step,s*83.917,-580.211,z,11.721,.184,16.792)
      box(stripe,s*65.437,-580.096,z,.341,.082,13.771)
      if(!mid)continue
      box(j%2?chalk:stripe,s*75.842,-580.092,z+.217,.389,.066,15.542)
      for(const k of sides)box(trench,s*(70.574+k*2.122),-580.09,z,.819,.075,16.321)
      for(let k=-2;k<=2;k++){
        box(d.lip,s*57.16,-580.066,z+k*3.13,.899,.067,.541)
        if(fine)box(ink,s*90.745,-580.054,z+k*3.18,.932,.077,.317)
      }
      if(j%3===1){
        box(rescue,s*83.907,-580.095,z-4.16,9.63,.074,1.216)
        box(chalk,s*83.893,-580.09,z-2.814,9.564,.088,.548)
        for(let i=-2;i<=2;i++)
          box(step,s*(83.892+i*1.681),-580.09,z+1.846,.813,.089,5.172)
      }
      if(fine)for(const k of sides)for(let i=-2;i<=2;i++)
        box(rib,s*(61.171+k*2.896),-580.082,z+i*3.229,.364,.083,.71)
    }
  })
}

// These service faces occupy the first metre inside the old cheek.
// Recessed hatches, ticket readers and the extinguishing station provide
// scale beneath the high frost screen without shrinking the open bore.
function wicket(d:Yard,slot:number) {
  const {box,t,mid,fine}=d
  slab(d,[0,-574.663,18.882,9.744,.953],-.105,.296,d.spine,.081,d.lip)
  slab(d,[1.843,-574.49,12.511,3.608,.354],.241,.501,ink,.079)
  for(let i=-1;i<=1;i++){
    const u=1.835+i*3.929
    box(d.glass,u,-574.472,.534,3.666,2.992,.105)
    box(cold,u,-573.26,.592,3.257,.149,.089)
    if(mid)box(d.lip,u,-574.477,.586,.126,3.112,.089)
  }
  box(weld,1.84,-576.369,.531,12.517,.196,.723)
  access(d,-6.431,-580.11,.194,slot===0?'DECK':'AIR')
  box(trench,1.63,-570.987,.346,13.544,1.526,.335)
  legend(d,slot===0?'FREIGHT OFFICE':'CONTROL',1.637,-570.963,.532,11.421,1.127,chalk)
  if(!mid)return
  for(const s of sides){
    const x=1.482+s*3.512
    box(d.service,x,-578.392,.454,1.075,2.592,.394,.047)
    box(ink,x,-577.815,.653,.778,.783,.226)
    box(d.light,x,-577.831,.787,.602,.398,.091)
    if(fine)for(let i=0;i<3;i++)box(zinc,x,-578.63-i*.186,.66,.61,.083,.142)
  }
  const u=6.888
  box(rescue,u,-578.241,.417,1.856,2.81,.443,.056)
  box(ink,u,-578.43,.664,1.516,2.111,.187)
  for(const k of sides){
    const a=u+.356*k
    t.pipe(rescue,[a,-579.28,.782],[a,-577.966,.782],.213,10)
    t.pipe(zinc,[a,-578.056,.784],[a,-577.747,.784],.087,8)
  }
  box(chalk,u,-577.106,.644,1.281,.26,.134)
}

export function cheek(d:Yard,s:number) {
  const {box,t,mid,fine}=d
  const q=96.2*s
  box(marine,q,-571,-104,6.2,21,174)
  for(let i=0;i<7;i++){
    const z=-22-i*25
    box(weld,s*97,-545,z,7.6,68,7.2,.96)
    box(cold,s*93.5,-536,z,.85,28,2.2)
    box(d.light,s*93.16,-566,z,1.41,.64,17.9)
    if(i===6)continue
    const a=returnWall(d,93.1*s,z-12.5,s>0?-1:1)
    if(i===0||i===4)wicket(a,i)
    else{
      slab(a,[0,-574.382,19.843,9.796,1.234],-.232,.377,trench,.103,d.lip)
      stationNumber(a,i,0,-574.464,.377,6.138)
      for(const k of sides) {
        a.box(d.spine,k*7.632,-574.613,.516,2.741,7.349,.469)
        if(mid)for(let j=-2;j<=2;j++)
          a.box(j===1?d.feature:d.lip,k*7.636,-574.611+j*1.223,.781,2.244,.487,.231)
      }
    }
    // The framing for the chain curtain is fixed to the original
    // reinforced abutment. On the approach each portal remains distinct.
    slab(a,[0,-540.311,18.571,28.64,2.061],-1.248,-.389,ink,.274,d.lip)
    for(const k of sides){
      a.box(i===2?marine:d.hull,k*4.244,-540.027,-.257,7.657,24.891,.793,.217)
      if(mid)a.box(d.service,k*4.233,-539.848,.142,2.527,21.15,.376)
      if(fine)a.box(zinc,k*4.217,-532.647,.35,1.765,4.117,.173)
    }
  }
  // Live and return circuits, with copper collars and individual hangers.
  for(const y of [-558.53,-562.572]){
    t.pipe(y< -560?d.lip:marine,[s*93.83,y,-195],[s*93.83,y,-12],.944,mid?12:8)
    for(let i=0;i<7;i++){
      const z=-22-i*25
      t.pipe(i===3?rescue:weld,[s*93.834,y,z-1.518],[s*93.834,y,z+1.518],1.317,10)
    }
  }
}

// Low-profile services tucked between the existing tie beams rather
// than hanging below them into the clear rail and flight envelope.
export function ceiling(d:Yard){
  const {box,t,mid,fine}=d
  for(const s of sides){
    t.pipe(weld,[s*74,-514.478,-198],[s*74,-514.478,-9],1.285,mid?12:8)
    for(let i=0;i<5;i++){
      const z=-33.5-31*i
      box(d.spine,s*36.67,-514.182,z,63.812,1.426,19.44,.422)
      box(d.service,s*36.77,-514.839,z,51.134,.81,15.253)
      box(ink,s*36.88,-515.289,z,40.16,.539,9.781)
      for(const k of sides)box(d.lip,s*36.874,-515.464,z+k*3.748,37.356,.816,.932)
      if(mid)for(let j=-4;j<=4;j++)
        box(j===0?sodium:d.spine,s*(36.743+j*4.332),-515.536,z,1.236,.469,5.736)
      if(fine)for(const k of sides)
        box(zinc,s*63.985,-514.972,z+k*7.366,5.817,.724,1.319)
    }
  }
}
