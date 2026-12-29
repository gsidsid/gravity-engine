import { metal, formedTube } from '../../../port/metalwork'
import { type Rig, bench, bronze, chalk, ebony, edge, flax, grout, gun, jade,
  milk, nickel, oak, pair, pearl, putty, seal, steel, zinc } from './kit'
import { bed, display, overhead, pot, pottingKit } from './stockArbour'

const earth=metal.grit(0x352e22),acqua=metal.ceramic(0x577576)

function irrigation(b:Rig,x:number,w:number){
  const {rod,at,t,box,ice,dry,fine}=b
  const deck=.951,u=x-.173
  bench(b,x,.475,w,deck,.658,ice?putty:zinc)
  box(gun,u,deck+.008,.483,w-.622,.047,.475)
  box(acqua,u,deck+.023,.487,w-.687,.042,.382)
  const tap=dry?bronze:nickel
  formedTube(t,tap,[at(u,.941,.279),at(u,1.497,.279),at(u,1.497,.512),
    at(u,1.409,.512)],.031,.067,fine?11:6)
  rod(zinc,[u,1.36,.512],[u,1.428,.512],.046,9)
  // The dosing column is fed from the overhead run. Its wash return
  // terminates at the basin. The plant frame is separately removable.
  const a=x+w*.5-.304
  rod(ice?zinc:bronze,[a,.947,.312],[a,2.961,.312],.036,11)
  box(steel,a,2.945,.686,.117,.103,1.056)
  for(const y of [1.23,2.462]){
    box(jade,a,y,.239,.244,.152,.299)
    if(fine)b.bolt(a-.076,y,.3885,.012)
  }
  const h=ice?2.04:dry?1.842:1.917
  rod(ice?putty:dry?grout:jade,[a,1.319,.312],[a,h,.312],.139,14)
  for(const y of [1.376,h-.061])rod(tap,[a,y-.022,.312],[a,y+.022,.312],.144,12)
  box(seal,a,1.585,.445,.127,.253,.036)
  box(ice?pearl:milk,a,1.597,.463,.023,.147,.013)
  const stem=x-w*.281
  rod(zinc,[stem,.928,.22],[stem,2.15,.22],.029,9)
  for(const y of [1.164,2.132])box(steel,stem,y,.169,.119,.111,.144)
  box(ice?steel:oak,u,2.143,.204,w-.591,.119,.211)
  if(!fine)return
  for(const s of pair)rod(tap,[u+.189*s,1.091,.231],[u+.189*s,1.091,.337],.036,8)
  box(steel,u,1.089,.219,.487,.096,.073)
  for(let i=0;i<5;i++)box(edge,u-.211+.071*i,.997,.581,.019,.019,.297)
  box(putty,x+w*.311,1.112,.658,.108,.347,.084,.015)
}

function propagation(b:Rig,x:number,w:number,seed:number){
  const {box,rod,ice,dry,fine}=b
  const level=ice?.971:dry?.755:.848
  bench(b,x,.464,w,level,.631,ice?steel:oak)
  box(steel,x,level+.046,.484,w-.161,.143,.476)
  box(earth,x,level+.111,.462,w-.257,.071,.399)
  // Paired upright misting nozzles are fed behind the retained soil.
  const span=w*.468
  const y=ice?2.224:dry?1.957:2.13
  for(const sign of pair){
    const u=x+span*sign
    rod(zinc,[u,level-.023,.26],[u,y+.041,.26],.031,9)
    if(fine)box(steel,u,level+.242,.262,.093,.103,.089)
  }
  rod(ice?steel:bronze,[x-span-.062,y,.266],[x+span+.062,y,.266],.036,11)
  for(const u of [x-.249*w,x+.184*w]){
    box(gun,u,y,.334,.167,.131,.177)
    rod(ice?nickel:bronze,[u,y,.389],[u,y-.116,.389],.033,8)
  }
  bed(b,x,w,level,y,seed)
  if(fine){
    box(ice?pearl:milk,x,y-.028,.308,w*.461,.026,.039)
    const q=x+w*.375
    box(steel,q,level+.086,.716,.214,.102,.036)
    box(chalk,q,level+.09,.734,.161,.066,.019)
  }
}

// One timber potting easel with a roll of wrapping stock and an
// honest empty return tray. Leave space beside it for incoming trays.
function potting(b:Rig,x:number,w:number){
  const {box,ice,dry,rod,fine}=b
  const v=.918
  bench(b,x,.484,w,v,.63,ice?putty:dry?grout:oak)
  const a=x+.246
  box(steel,a,v+.032,.544,.772,.064,.391)
  box(ebony,a,v+.068,.517,.719,.028,.322)
  const q=x-.468
  pot(b,q,v-.002,.467,.167,.714,5+b.p.index)
  pottingKit(b,x,w)
  rod(bronze,[x-.531,1.929,.294],[x+.577,1.929,.294],.043,11)
  rod(flax,[x-.314,1.929,.294],[x+.408,1.929,.294],.166,16)
  for(const s of pair)box(steel,x+.504*s,1.946,.227,.127,.174,.268)
  box(chalk,x+.063,1.698,.442,.657,.455,.022)
  if(!fine)return
  box(oak,x+.076,1.499,.456,.738,.059,.035)
  for(const s of pair)b.bolt(x+.076+.318*s,1.497,.4735,.011)
}

export function florist(b:Rig){
  const {mid,span,p}=b
  const sign=p.scheme===1?-1:1
  const seed=p.index*13+p.word.charCodeAt(0)
  irrigation(b,mid-sign*span*.337,span*.265)
  potting(b,mid+sign*span*.337,span*.257)
  propagation(b,mid,span*.355,seed)
  display(b,mid+sign*span*.33,seed+3)
  pot(b,mid-sign*span*.319,.017,(1.565+p.depth-.18)*.5,.208,1.163,seed+2,true)
  overhead(b,mid,span)
}
