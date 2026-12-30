import { metal } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import type { Yard } from '../../urban/admiralty/works'
import { station } from './ballastKit'
import { hands, iron, steel, seal } from './supportsKit'

const gum=metal.elastic(0x303438),wick=metal.satin(0x7f8581)
const rust=metal.enamel(0x8b5940),shade=metal.satin(0x67564e)
const patina=metal.turned(0x966d48),black=metal.grate(0x303937)
const tube=metal.enamel(0x334953),stone=metal.grit(0x867c67)

// Weather closure on the existing 964 mm knee wall. Leave the last
// 378 mm of each span to the actual steel post. The mating end has a
// narrow expansion gap, so the stop gets an extra-length drip return.
export function eaveApron(d:Yard,hand:number,x:number,pitch:number,service:boolean){
  const w=pitch-.494
  if(w<.84)return
  const b=station(d.t,[x-hand*.178,0,.964],Z)
  const {block,fold,nut}=b
  const dry=d.dry,ice=d.ice,fine=d.fine
  const flashing=ice?steel:dry?patina:wick
  fold(flashing,0,w,[[.768,-.017],[.797,.092],[.843,.102],[.902,-.342]],true)
  if(ice){
    // Sealed insulated foundation with warm air returning along the
    // head. Slots are high, safe from the snow cleared off the walk.
    block(tube,0,w-.038,.353,.738,-.024,.046)
    block(black,0,w-.227,.526,.711,.029,.059)
    if(fine)for(const k of hands){
      fold(steel,0,w-.294,[[.584+k*.048,.044],[.592+k*.048,.095],[.649+k*.048,.045]])
      block(gum,k*(w*.5-.127),.123,.384,.696,.019,.088)
    }
  }else if(service){
    // Removable dirt tray below the intake. A hooked rail and twin
    // support dogs let the tray drop away without moving the frame.
    block(dry?shade:iron,0,w-.182,.179,.719,-.023,.041)
    block(black,0,w-.238,.356,.576,.022,.069)
    fold(wick,0,w-.21,[[.557,.023],[.599,.099],[.663,.03]])
    if(fine){
      b.nosing(dry?rust:iron,0,.272,w-.293,.018,.081,hand<0?0:1)
      for(const k of hands){
        const u=k*(w*.5-.203)
        block(seal,u,.093,.217,.638,.036,.095)
        nut(steel,u,.567,.095,.032)
      }
    }
  }else{
    // The plinth stops before the concrete joint. Only the reveal and
    // a heel plate run continuously across it. No floating decal layer.
    const off=hand*w*.179
    fold(dry?stone:iron,0,w-.015,[[.069,-.011],[.12,.051],[.289,.045],[.334,-.013]],true)
    block(gum,off,.069,.253,.808,-.017,.024)
    if(fine){
      for(const k of hands)block(iron,off+.155*k,.166,.655,.776,-.014,.063)
      nut(steel,off,.469,.024,.042)
      fold(wick,-hand*w*.245,w*.344,[[.687,-.014],[.708,.052],[.763,-.009]],true)
    }
  }
  if(!dry)return

  // Press-braked sun shades land in two cantilever sockets. The open
  // blade spacing follows the transom. Leave the original sight and
  // lamp axes clear behind the lower fold.
  const width=w+.012
  for(let j=0;j<3;j++){
    const y=3.592+j*.476
    fold(j===0?shade:j===1?rust:iron,0,width,
      [[y+.038,-.368],[y-.023,.701],[y+.022,.79],[y+.068,.79],[y+.163,-.368]],true)
    if(j===0||fine)fold(j===0?patina:wick,0,width-.029,[[y+.003,.745],[y+.014,.812],[y+.049,.774]])
  }
  for(const k of hands){
    const u=k*width*.394
    block(iron,u,.087,3.532,4.794,-.341,.124)
    if(!fine)continue
    for(let j=0;j<3;j++){
      const y=3.592+j*.476
      fold(steel,u,.093,[[y-.176,.104],[y+.027,.708],[y+.052,.59],[y-.025,.104]],true)
      nut(steel,u,y+.233,.124,.032)
    }
  }
}
