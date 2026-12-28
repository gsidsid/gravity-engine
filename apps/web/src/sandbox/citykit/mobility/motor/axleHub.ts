import { metal } from '../../../port/metalwork'
import { tau } from '../../../vessel/geometry'
import type { Wheel } from './axle'

const ring=metal.carbon(0x444745),bell=metal.carbon(0x272b2c),bronze=metal.satin(0xa28d69)
const spun=metal.turned(0xc1beb1),alloy=metal.satin(0x949b98),boss=metal.satin(0x626966)
const phosphate=metal.carbon(0x313633),witness=metal.enamel(0xc4a463)
const plug=metal.carbon(0x15191d),washer=metal.carbon(0x272829),nut=metal.turned(0xb5afa2)
const service=metal.enamel(0xa79d87)

// Captive hex nuts project beyond the turned washer. The dark annular
// counterbore is part of the die. One copper-coloured witness records the
// first stud of a reduction cover without inventing another lamp channel.
function fasteners(q:Wheel) {
  const {model,turn,at,power,core,heavy}=q
  const count=[5,6,10,8,5,8][model]
  const r=heavy?.043:.037
  for(let j=0;j<count;j++){
    const a=(j+.5)*tau/count
    const p=at(.909,core*.731,a)
    turn(washer,[[-.038,r],[.046,r*.93],[.046,r*.562]],6,p)
    turn(j===0&&power?witness:heavy?bronze:nut,
      [[.01,r*.74],[power?.139:.105,r*.692],[power?.139:.105,0]],6,p,true)
  }
}

function centre(q:Wheel) {
  const {model,core,turn,power}=q
  const r=core*.471
  if(model===0||model===4){
    // Fleet centre cap or a spun ring over the estate's sealed bearing.
    turn(model===4?bronze:spun,[[.873,r*.92],[.95,r*1.067],[1.032,r],[1.043,r*.828]],16)
    turn(model===4?phosphate:boss,[[1.043,r*.828],[1.015,r*.715],[1.023,0]],16)
  }else if(model===1){
    // Flush dust shield. A sweeper needs no exposed filler bung.
    turn(ring,[[.874,r],[.933,r*1.045],[1.043,r*.889],[1.047,0]],16)
  }else if(power){
    // Proud reduction carrier on the loaded axles. Leave the oil level
    // plug below the protective shoulder where a kerb cannot catch it.
    turn(model===3?service:boss,[[.891,r],[.972,r*1.09],[1.097,r],[1.128,r*.824]],20)
    turn(alloy,[[1.128,r*.824],[1.128,r*.464],[1.09,r*.418]],20)
    turn(plug,[[1.09,r*.418],[1.09,0]],20)
    turn(bronze,[[1.082,r*.283],[1.11,r*.264],[1.11,0]],6,q.p,true)
  }else{
    // Smaller, smooth cover on the steered end of the same vehicle.
    turn(model===5?service:alloy,[[.878,r],[.964,r*1.06],[1.046,r*.929],[1.056,0]],16)
    turn(ring,[[1.043,r*.564],[1.067,r*.521],[1.067,0]],12)
  }
}

export function drive(q:Wheel) {
  const {model,core,turn,power,fine}=q
  const metal=power?ring:model===4?boss:model===0?phosphate:alloy
  // A dark recess between the back of the brakes and the front flange.
  // The two different lathe pitches engage on a sloping shoulder.
  if(!fine){
    turn(bell,[[.21,core-.032],[.774,core-.023]])
    turn(metal,[[.774,core-.023],[.899,core],[1.03,core-.058],[1.03,0]])
    turn(power?bronze:boss,[[1.012,core*.43],[1.079,core*.415],[1.079,0]],12)
    return
  }
  turn(bell,[[.21,core-.032],[.672,core-.032],[.848,core-.004]])
  turn(metal,[[.727,core-.033],[.849,core+.007],[.909,core-.013],[.909,0]],20)
  centre(q)
  fasteners(q)
}
