import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { X, Y, Z } from '../../vessel/geometry'
import { brass, felt, gun, hands, iron, nickel, oxide, seal, steel } from './supportsKit.ts'
import { type Run, layout } from './traversePlan.ts'
import { crossover } from './traverseWire.ts'
import { indicator } from './traverseBoard.ts'

const zinc=metal.satin(0x77817a)
const airBox=metal.enamel(0x899591),lead=metal.satin(0x525e62)

// The existing steelwork and measured lamps stay put. The hollow track
// opposite the exhaust header takes data and power. Its open side faces
// the aisle, with landing plates at each conduit crossing.
function track(a:Run){
  const {b,h,centre,back,front,length,fine,t,box,s,mode,count,span}=a
  const {ice,dry,p,light,woodwork}=b
  const girder=ice?p.flank:b.id>=9?p.frame:woodwork
  for(const k of hands){
    box(p.dark,k*2.738,h-.091,centre,.461,.196,length)
    if(fine)t.pipe(ice?nickel:dry?brass:steel,[k*3.413,h-.143,back],[k*3.413,h-.143,front],.117,8)
  }
  box(iron,-s*2.938,h-.261,centre,.128,.363,length-.117)
  box(felt,-s*2.698,h-.412,centre,.616,.068,length-.187)
  if(fine){
    for(let j=0;j<2;j++){
      const x=-s*(2.498+j*.223)
      t.pipe(j?(dry?oxide:p.trim):seal,[x,h-.309,back+.112],[x,h-.309,front-.112],j?.091:.076,7)
    }
    box(steel,-s*2.401,h-.403,centre,.057,.156,length-.414)
  }
  for(let j=0;j<=count;j++){
    const z=back+span*j
    box(girder,0,h-.134,z,b.side*2+.13,.317,.268)
    if(fine){
      for(const k of hands){
        box(steel,k*3.413,h-.121,z,.411,.35,.177)
        box(p.rib,k*3.901,h-.133,z,.336,.379,.35)
      }
      box(gun,-s*2.697,h-.303,z,.689,.375,.152)
      if(j>0&&j<count)box(zinc,-s*2.568,h-.414,z,.537,.182,.124)
    }
    if(!fine&&j!==0&&j!==count)continue
    const x=j%2?-1.114:1.114
    if(fine){
      // Seated reflector with a dark lip outside the diffuser.
      box(mode==='quiet'?brass:iron,x,h-.277,z,2.652,.091,.228)
    }
    box(light,x,h-.298,z,2.528,.057,.153)
    if(j%2&&fine)b.g.lamp([x,h-.396,z],light[0],1.851,-1)
  }
}

// Folded supply trunk with a local widening upstream of the filter
// drawer. The toe is removable. Brackets clear the overhead light bays.
function freshAir(a:Run){
  const {s,front,back,h,box,t,fine,transfer,span,count,b}=a
  const x=s*2.79,wide=b.ice?.436:.393,skin=b.ice?airBox:b.dry?zinc:lead
  const heat=b.ice?.113:.041
  t.loft(skin,[
    [back+.061,.332,.221,.037,0,-.334],
    [transfer-1.735,.332,.221,.037,0,-.334],
    [transfer-1.106,wide,.31+heat*.5,.059,0,-.408-heat*.5],
    [transfer+1.144,wide,.31+heat*.5,.059,0,-.408-heat*.5],
    [transfer+2.094,.317,.218,.042,0,-.319],
    [front-.053,.317,.218,.042,0,-.319],
  ],[x,h,0],[Z,X,Y])
  box(iron,x,h-.734-heat,transfer,2*wide+.049,.111,2.117)
  if(!fine)return
  for(let i=0;i<=count;i++){
    const z=back+i*span
    const deep=Math.abs(transfer-z)<2.173
    box(gun,x,h-(deep?.475:.346),z,deep?.937:.713,deep?.652+2*heat:.531,.087)
  }
  box(zinc,x,h-.786-heat,transfer,.735,.047,2.039)
  box(felt,x,h-.813-heat,transfer-.185,.544,.037,1.517)
  for(let i=0;i<6;i++){
    const z=transfer-.826+i*.252
    // Face the vanes into the intake, with a recessed black return.
    t.beam(steel,[x-.285,h-.825-heat,z],[x+.285,h-.861-heat,z],.082,.042)
  }
  box(b.ink,x,h-.809-heat,transfer+.777,.371,.039,.186)
  for(const k of hands)box(gun,x+k*.295,h-.825-heat,transfer+.704,.063,.077,.324)
  const z=front-span*.58
  box(steel,x,h-.547,z,.539,.093,1.826)
  box(felt,x,h-.587,z,.422,.052,1.719)
  box(lead,x,h-.612,z,.064,.062,1.746)
}

// Lined attenuators for the book room, workrooms and cinemas. Split the
// long stretch into two sound traps with free air behind their battens.
function attenuator(a:Run){
  const {s,box,h,b,transfer,front,length,centre,span,fine}=a
  const x=s*2.829
  box(lead,x,h-.267,centre,.466,.398,length-.171)
  for(const z of [transfer,front-.614*span]){
    box(iron,x,h-.409,z,.664,.536,3.346)
    box(felt,x,h-.646,z,.812,.177,3.458)
    if(fine){
      for(const k of hands){
        box(b.woodwork,x+k*.406,h-.561,z,.096,.443,3.602)
        box(brass,x+k*.399,h-.773,z,.119,.047,3.563)
      }
      for(let i=0;i<5;i++)box(i===2?b.ink:b.woodwork,x-.271+i*.135,h-.728,z,.053,.143,3.352)
      for(const k of hands)box(gun,x,h-.512,z+1.711*k,.883,.593,.101)
    }
  }
}

// The round extraction line has an enlarged expansion can, draw bands,
// a drop-out pocket and a bolted clean-out cap on its lower half.
function collector(a:Run){
  const {h,s,b,front,back,t,box,span,transfer,fine,count}=a
  const x=s*2.804,y=h-.423,skin=b.dry?oxide:b.ice?steel:gun
  t.pipe(lead,[x,y,back+.036],[x,y,front-.017],.276,fine?12:7)
  for(let i=0;i<=count;i++){
    const z=back+i*span
    box(iron,x,h-.298,z,.519,.447,.271)
    if(fine)t.pipe(skin,[x,y,z-.059],[x,y,z+.059],.311,12)
  }
  t.turn(skin,[x,y,transfer],[[-1.331,.242],[-1.081,.418],[1.147,.418],[1.433,.251]],
    fine?14:8,[Z,X,Y])
  if(!fine)return
  for(const k of hands){
    const z=transfer+k*.904
    t.pipe(steel,[x,y,z-.06],[x,y,z+.06],.443,14)
    box(gun,x+s*.34,h-.358,z,.16,.572,.127)
  }
  const z=transfer+.236
  t.pipe(gun,[x,y-.228,z],[x,y-.619,z],.233,11,.178)
  t.pipe(steel,[x,y-.603,z],[x,y-.667,z],.244,11)
  t.pipe(iron,[x,y-.659,z],[x,y-.684,z],.188,11)
  for(const k of hands)box(brass,x+k*.163,y-.619,z,.064,.248,.086)
  box(oxide,x,y-.703,z,.338,.054,.049)
}

export function traverse(b:Site,front=b.front,back=b.back){
  const a=layout(b,front,back)
  track(a)
  if(a.mode==='dust')collector(a)
  else if(a.mode==='quiet')attenuator(a)
  else freshAir(a)
  crossover(a)
  indicator(a)
}
