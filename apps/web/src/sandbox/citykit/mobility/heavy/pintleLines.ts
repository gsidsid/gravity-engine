import { type Rig, signs } from '../../../motorpool/shop'
import { formedTube, metal } from '../../../port/metalwork'
import { deck, long, dark, stove, lip, iron, bronze, oil, amber, head, panel } from './pintleKit'

// Service channel above the port drive. Three ports emerge from a sealed
// floor, make swept bends and land in a tee block ahead of the cab.
export function leadTray(r:Rig){
  const t=r.g.g,paint=metal.enamel(r.trim)
  panel(r,deck,[-.805,1.721,-.36],paint,.732,3.574,.249,.099,.022)
  if(r.near){
    t.box(oil,[-.805,1.718,-.395],[.633,.026,3.274])
    for(const s of signs)t.box(iron,[-.805+s*.332,1.733,-.416],[.028,.046,3.208])
  }
  for(let j=0;j<3;j++){
    const x=-1.019+.214*j
    const shell=j===2?(r.frost?amber:bronze):oil
    if(!r.near){
      t.box(shell,[x,1.839,-.449],[.116,.126,3.083])
      continue
    }
    formedTube(t,shell,[[x,1.706,-2.006],[x,1.861,-2.006],
      [x,1.861,1.108],[x,1.701,1.108]],.057,.094,10)
    for(const z of [-2.006,1.108]){
      t.turn(iron,[x,1.724,z],[[-.016,.086],[.025,.086],[.041,.07],[.041,.051]],10,deck)
      t.turn(j===2?bronze:stove,[x,1.861,z<0?-1.863:.956],
        [[-.034,.052],[-.034,.067],[-.019,.072],[.023,.072],[.036,.057]],10,long)
    }
  }
  for(const z of [-1.674,-.52,.748]){
    t.box(dark,[-.805,1.763,z],[.668,.101,.139])
    for(const s of signs)t.box(iron,[-.805+s*.32,1.834,z],[.063,.213,.081])
    t.box(r.copper?bronze:lip,[-.805,1.932,z],[.721,.041,.101])
    if(!r.near)continue
    for(const s of signs)head(r,[-.805+s*.319,1.9525,z],deck,.019,dark)
    for(const s of signs)t.box(stove,[-.805+s*.108,1.861,z],[.041,.146,.087])
  }
  // On ice, insulation closes over the pressure and return hoses.
  // The ochre heat tracing remains accessible on the inboard side.
  if(r.frost){
    for(const [z,d] of [[-1.097,1.066],[.114,1.181]]){
      panel(r,deck,[-.914,1.971,z],metal.ceramic(r.ivory),.457,d,.179,.067,.027)
      if(r.near){
        t.box(iron,[-.92,1.973,z],[.019,.014,d-.101])
        for(const s of signs)t.box(stove,[-.912,1.971,z+s*(d*.5-.081)],[.416,.019,.059])
      }
    }
  }else if(r.copper){
    // Sacrificial sand deflectors sit on two higher rails. Their open
    // centres let sand fall through before it can collect at the coupler.
    for(const s of signs)t.box(bronze,[-.805+s*.291,1.964,-.454],[.043,.046,2.546])
    for(const z of [-1.432,-1.188,-.944,-.193,.051,.295]){
      t.beam(metal.enamel(r.paint),[-1.124,1.995,z],[-.489,1.995,z+.112],.032,.131)
      if(r.near)t.beam(iron,[-1.124,2.006,z+.056],[-.489,2.006,z+.168],.021,.019)
    }
  }
}
