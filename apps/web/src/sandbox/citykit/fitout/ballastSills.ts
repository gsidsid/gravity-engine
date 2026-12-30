import type { Drawing } from '../../urban/estates/front'
import { Z } from '../../vessel/geometry'
import { bench, hands, brass, iron, nickel } from './supportsKit'
import { type Station, station, drain, mesh, scale, shoe, slag, tar, zinc } from './ballastKit'

type Panel={s:Station;dry:boolean;fine:boolean;hand:number;cap:number;root:number}

// One air well below the projecting machine drawer. Copper uses
// vertical impingement bars ahead of two shallow dust cassettes.
// Range sheds water with folded downward-facing blades under a cowl.
function well({s,dry,fine,hand,cap,root}:Panel){
  const {block,nut,fold}=s
  const w=cap*2
  block(mesh,0,w,.034,.473,root,.034)
  fold(dry?slag:drain,0,w+.062,[[.409,.022],[.423,.229],[.476,.229],[.531,root]],true)
  const side=cap-.089
  for(const k of hands)block(iron,side*k,.157,.053,.439,.021,.169)
  const width=w-.349
  if(!fine){
    if(dry)block(scale,0,.223,.087,.427,.018,.124)
    else fold(zinc,0,width,[[.212,.023],[.231,.112],[.315,.024]])
    return
  }
  block(dry?scale:tar,0,width+.043,.046,.119,.028,.166)
  for(const k of hands){
    nut(zinc,side*k,k===hand?.317:.202,.169,.036)
    block(k===hand?brass:shoe,side*k,.084,.109,.145,.161,.182)
  }
  if(dry){
    const m=Math.max(3,Math.ceil(width/.342))
    for(let i=0;i<m;i++){
      const x=width*((i+.5)/m-.5)
      const p=s.point
      const a=x-.053,b=x+.038
      const l=p(a,.105,.027),r=p(b,.105,.027),c=p(x,.105,.144)
      const L=p(a,.424,.027),R=p(b,.424,.027),C=p(x,.424,.144)
      // The fin penetrates the lower tray and the upper cover plate.
      // Only its two faces are exposed; the trailing edge is buried.
      const faceStock=i===m-1&&hand>0?slag:iron
      s.t.face([l,c,C,L],faceStock,[-1,0,1])
      s.t.face([r,c,C,R],scale,[1,0,1])
    }
  }else{
    for(let i=0;i<3;i++){
      const y=.118+.101*i
      fold(i===0?drain:zinc,0,width+.029,[[y,.021],[y+.011,.145],[y+.028,.151],[y+.104,.024]])
    }
    block(shoe,hand*cap*.254,.064,.097,.434,.067,.178)
  }
}

// Folded return over the duct seam. The fixed section has a smaller
// cover. Its neighbour slides behind the wide pressure saddle.
function joint({s,dry,fine,hand,cap,root}:Panel){
  const {fold,block,nut,nosing}=s
  const split=hand*cap*(dry?.35:.291)
  const coating=dry?slag:drain
  block(tar,split,.306,.042,.487,root,.047)
  for(const k of hands){
    const w=cap-split*k-.068
    const d=k===hand?.135:.106
    const x=split+k*(w*.5+.062)
    fold(k===hand?shoe:coating,x,w,[[.073,root],[.095,d],[.33,d],[.38,root]],true)
    if(fine&&k===hand)nosing(dry?scale:iron,x,.212,w-.183,d-.017,d+.033,hand>0?1:0)
  }
  block(iron,split,.233,.041,.457,.038,.163)
  if(!fine)return
  nut(zinc,split,.369,.163,.029)
  nut(brass,split,.126,.163,.032)
  block(tar,split,.138,.183,.243,.148,.174)
  block(nickel,split+.029*hand,.049,.196,.231,.17,.183)
}

// Protect only real structural fins, not every decorative mullion.
// At distance the selected fin can be shallower, so return the toe
// to the actual backing wall; keep its proud edge in the same place.
function fin(s:Station,dry:boolean,fine:boolean,hand:number,root:number){
  const {block,fold,nut}=s
  const d=dry?1.216:.764
  const foot=dry?scale:iron
  block(foot,0,.46,.013,.175,root,d)
  fold(dry?shoe:drain,0,.422,[[.147,d-.047],[.159,d+.036],[.362,d+.036],[.453,d-.068]],true)
  if(!fine){
    block(shoe,0,.397,.15,.381,root+.002,d-.002)
    return
  }
  block(tar,0,.341,.209,.309,d+.029,d+.066)
  block(zinc,hand*.079,.134,.225,.293,d+.063,d+.082)
  nut(brass,-hand*.102,.263,d+.066,.034,.019)
}

// Works frontages only. All feet stay below the glazing and runners.
// Divide at the actual lease pitch; each side leaves some bare masonry.
export function ballastSill(b:Drawing,side:number,start:number,pitch:number,n:number,fine:boolean){
  if(!b.works||b.cold||pitch<2.995||n*pitch<5.9)return
  const {lease,hot:dry,face}=b
  const service=side===lease.direction
  const {t}=bench(b.g.g,dry?'badlands':'alpine',lease.name+' lug',0,0,fine)
  const rack=Math.floor(n/2)
  const root=fine?-.016:-.177
  const cap=(pitch-.646)/2
  const form=(x:number)=>station(t,[side*(start+x*pitch),0,face+.8895],Z)
  for(let i=0;i<n;i++){
    const s=form(i+.5)
    const hand=((i+lease.name.length)%2?1:-1)*side
    const bay={s,dry,fine,hand,cap,root}
    if(i===rack)well(bay)
    else if(i===0||i===n-1||i===rack+(service?1:-1))joint(bay)
    else if(fine){
      const k=hand*cap*.562
      s.fold(dry?scale:shoe,k,.642,[[.041,root],[.054,.094],[.219,.094],[.237,root]],true)
      s.block(dry?shoe:zinc,k,.522,.091,.164,.077,.117)
    }
    // The loading side shed one packing sleeve and a cut strip at
    // a machine dispatch. No repeated wrappers along the promenade.
    if(fine&&i===rack&&service&&(lease.name==='Hammer Yard'||lease.name==='Boilermakers')){
      const x=side*(cap-.436)
      s.scrap(x,.012,side,true)
      s.fold(dry?slag:drain,x-.123*side,.027,[[0,.36],[.007,.299],[.034,.225],[.076,.151]])
    }
  }
  for(let i=1;i<n;i++){
    if(!(lease.line==='iron'||lease.line==='portico'||i%3===0))continue
    if(i!==rack&&i!==rack+1&&i%3!==1)continue
    fin(form(i),dry,fine,side,root)
  }
}
