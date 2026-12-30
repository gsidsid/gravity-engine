import { metal } from '../../../port/metalwork'
import { type Rig, bronze, chalk, ebony, edge, gun, linen, milk, nickel, oil, pair,
  pearl, seal, steel, up, zinc } from './kit'
import { workLight } from './stockLight'

const card=metal.grit(0xb28456),cork=metal.grit(0x755135),oxide=metal.enamel(0xa24c2b)
const pale=metal.ceramic(0xbfbaa0),ink=metal.grit(0x323743),flax=metal.cord(0xa29870)

// Removable return carrier with nested stamped sheets. The leading
// wall stops below the slot. Folded edges wrap into the two side rails.
function carrier(b:Rig,x:number,w:number,clean:boolean){
  const {box,rod,plate,fine,ice,dry}=b
  const skin=clean?zinc:ice?steel:dry?ebony:b.field
  const width=Math.min(w-.346,.831)
  box(gun,x,.648,.489,width-.032,.081,.481)
  for(const s of pair){
    const a=x+s*(width*.5-.029)
    box(skin,a,.847,.471,.049,.411,.512)
    box(edge,a,.999,.469,.064,.053,.533)
    plate(zinc,a,.701,.716,.079,.109,.062,.013)
  }
  box(skin,x,.832,.26,width-.028,.386,.051)
  box(skin,x,.744,.708,width-.04,.198,.064)
  box(skin,x,.962,.711,width-.043,.077,.066)
  for(const s of pair)box(skin,x+s*width*.317,.882,.714,width*.27,.161,.053)
  box(ice?nickel:bronze,x,.836,.735,width-.076,.027,.042)
  if(clean){
    box(chalk,x,.803,.471,width-.132,.25,.312,.026)
    box(flax,x,.991,.439,width-.216,.154,.296,.019)
    box(steel,x+.134,1.064,.46,.066,.044,.282)
  }else{
    const n=fine?5:3
    for(let j=0;j<n;j++){
      const u=x+.024*Math.sin(j*1.7),v=.334+.289*j/n
      const h=.43-.058*(j%3)
      box(j%2===1?card:linen,u,.687+h*.5,v,width-.141,h,.049,.009)
      if(fine)box(j%2===1?ink:oxide,u+.093,.684+h,v,.103,.033,.054)
    }
  }
  if(!fine)return
  box(linen,x-.086,.764,.738,.237,.078,.014)
  box(ink,x-.112,.769,.746,.091,.012,.009)
  for(const s of pair)rod(zinc,[x+s*.296,.722,.722],[x+s*.296,.722,.759],.017,8)
}

function wrapping(b:Rig,x:number,w:number){
  const {box,t,at,rod,fine}=b
  const r=.153
  box(steel,x,.666,.409,w,.107,.37,.013)
  for(const s of pair){
    const a=x+s*(w*.5-.061)
    box(ebony,a,.881,.422,.058,.418,.361)
    box(zinc,a,1.018,.491,.063,.143,.221)
  }
  rod(steel,[x-w*.5,.952,.447],[x+w*.5,.952,.447],.032,9)
  rod(card,[x-w*.5+.116,.952,.447],[x+w*.5-.116,.952,.447],r,17)
  const span=w*.5-.153
  t.loft(pale,[[.727,.013,span-.016,0,.653],[.823,.008,span,0,.609],
    [.989,.011,span,0,.593]],at(x,0,0),up)
  box(gun,x,.786,.629,w-.092,.053,.066)
  if(fine){
    box(nickel,x,.762,.654,w-.099,.034,.026)
    box(oxide,x-.168,.803,.658,.105,.076,.036)
  }
}

export function stockroom(b:Rig,x:number,w:number,clean:boolean){
  const first=b.t.pos.length/3
  const {box,p,fine,ice}=b
  // In a deep dispatch room the wrapping stand shares the shelf with
  // a tray of consignment slips. Leave a clear packing bay beside it.
  const wide=!clean&&w>2.262
  const a=wide?x-p.hand*w*.186:x
  carrier(b,a,w,clean)
  if(wide)wrapping(b,x+p.hand*w*.219,Math.min(w*.327,1.231))
  const rail=w-.411
  box(steel,x,1.976,.593,rail,.081,.216)
  box(ice?pearl:milk,x,1.939,.653,rail-.168,.033,.081)
  const v=x+p.hand*Math.min(w*.21,.552)
  box(cork,v,1.477,.138,.426,.648,.096)
  box(steel,v,1.728,.192,.129,.121,.051)
  box(linen,v,1.442,.192,.361,.506,.024)
  box(gun,v,1.654,.21,.149,.037,.031)
  if(fine){
    box(oil,v,1.543,.208,.231,.063,.018)
    for(let j=0;j<5;j++)box(j===1?oxide:ink,v-.017,1.466-.041*j,.206,
      j===4?.119:.244,.012,.007)
    b.bolt(v,1.751,.2175,.014)
  }
  workLight(b,first,x,1.929,.687,rail*.546)
}

// A positive latch, register block and ribbed transport slide are
// recessed into the existing parcel-return shutter.
export function latch(b:Rig,x:number,y:number){
  const {box,rod,ice,fine}=b
  for(const s of pair){
    const u=x+s*.388
    box(steel,u,y+.059,.493,.046,.55,.071)
    box(ice?nickel:bronze,u,y-.116,.531,.073,.077,.022)
    if(fine)rod(gun,[u,y-.116,.535],[u,y-.116,.549],.017,7)
  }
  box(seal,x,y-.207,.498,.67,.131,.046)
  if(fine)for(let j=-2;j<=2;j++)box(edge,x+.131*j,y-.289,.592,.037,.018,.163)
}
