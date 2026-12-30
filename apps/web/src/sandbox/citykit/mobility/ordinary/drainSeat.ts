import { type Coating, unit } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Shop, boot, edge, mill, zinc } from './steel'

const cast=metal.carbon(0x292f31), mud=metal.grit(0x695444)
const hard=metal.turned(0x85847a), oxide=metal.satin(0x725040)
type Point=[z:number,y:number]
export type Fold=[z:number,y:number,finish:Coating]

// Press a partial panel against the same curve facets as the full road.
// A returned cover closes both ends back into its bed. The continuous
// coping has no caps at its cross joints and remains exactly 440 mm wide.
export function length(a:Shop,l:number,r:number,start:Point,rows:Fold[],closed=false){
  const {t,side,s,curve}=a
  let [z,y]=start
  for(const [v,h,m] of rows){
    const n=unit([0,v-z,s*(y-h)])
    const run=(i:number,j:number)=>t.face(
      [side(i,y,z),side(j,y,z),side(j,h,v),side(i,h,v)],m,n,[n,n,n,n])
    let x=l
    if(curve)for(const cut of curve.rows){
      if(cut.x>=r)break
      if(cut.x>x){run(x,cut.x);x=cut.x}
    }
    run(x,r)
    if(closed){
      const root=start[0]
      for(const i of [l,r]){
        const p=[side(i,y,z),side(i,h,v)]
        if(v!==root)p.push(side(i,h,root))
        if(z!==root)p.push(side(i,y,root))
        t.face(p,cast,[i===l?-1:1,0,0])
      }
    }
    z=v;y=h
  }
}

// Longitudinal waterway behind the base of the centre barrier. Alternate
// between faces so opposing slots never open on the same cross joint.
// The edge of the outer kerb and the wet tray retain the same end cut.
export function scuppers(a:Shop,cuts:number[]){
  const {t,ice,dry,fine,p,side}=a
  let end=-18
  const wall=(r:number)=>length(a,end,r,[.399,.341],[[.399,.218,p.flank]])
  for(let i=1;i<cuts.length-1;i++){
    if((i+(a.s>0?1:0))%2)continue
    const x=cuts[i], half=ice?.314:dry?.216:.263,l=x-half,r=x+half
    wall(l)
    const z=ice?.317:.293, lip=ice?hard:dry?oxide:mill
    length(a,l,r,[.399,.341],[[z,.339,cast],[z,.224,boot],[.399,.218,dry?mud:lip]])
    for(const u of [l,r])t.face([side(u,.341,.399),side(u,.339,z),
      side(u,.224,z),side(u,.218,.399)],mill,[u===l?1:-1,0,0])
    if(fine){
      // A galvanised catch comb stands clear of the back. The bars
      // land in both rebates with 6 mm left for the bent lower lip.
      for(const k of [-1,0,1])
        t.box(k===0?lip:hard,side(x+half*k*.55,.278,.368),[.019,.124,.077])
      t.box(dry?oxide:ice?zinc:hard,side(x,.332,.394),[half*2+.107,.027,.041])
      t.box(dry?mud:mill,side(x-.041,.232,.391),[half*2+.154,.033,.049])
    }
    end=r
  }
  wall(18)
}

// Narrow drip return on the external face, between clamp plates. Each
// end lies under a ferrule or folds back into the skin of the extrusion.
export function gutter(a:Shop,points:number[]){
  if(!a.fine)return
  const paint=a.dry?oxide:a.ice?zinc:mill
  let l=-17.83
  for(const r of [...points,17.83]){
    length(a,l,r,[13.035,1.291],[[13.055,1.276,edge],[13.055,1.261,paint],
      [13.035,1.242,boot]])
    l=r
  }
}
