import { metal } from '../../port/metalwork'
import { type V, add } from '../../vessel/geometry'
import { type Stand, card, charcoal, felt, iron, ivory, leather, ochre,
  sizes, wine, worktop } from './merchStand'
export { pantry } from './refectoryFood'

const glaze=metal.ceramic(0x57827b),soil=metal.grit(0x4b3724)
const blade=metal.grit(0x708c51),leaf=metal.grit(0x4c7149),sage=metal.grit(0x9ba46d)

// Each little plant has a folded midrib and two differently facing
// blades. The stem begins below the visible soil line. Vary the spread
// and arrangement rather than stamping a single greenhouse silhouette.
function plant(q:Stand,x:number,h:number,z:number,scale:number,index:number) {
  const {t,round,dry,ice,at}=q
  const r=.222*scale,y=.338*scale
  const pot=ice?ivory:dry?ochre:index%2?glaze:wine
  round(pot,x,h,z,[[-.009,.74*r],[y*.74,.951*r],[y*.77,1.048*r],[y,1.048*r],[y,.883*r],[y*.783,.85*r]])
  round(soil,x,h,z,[[y*.84,.932*r],[y*.91,0]],12)
  const base=at(x,h+y*.827,z),leaves=dry?7:10
  for(let j=0;j<leaves;j++) {
    const a=index*1.273+j*2.397
    const u=Math.cos(a),v=Math.sin(a),reach=(.169+.17*(j%4)/3)*scale
    const high=(.421+.092*(j%5)+(j<3?.237:0))*scale*(dry?.661:1)
    const width=(j<4?.097:.056)*scale
    const root=add(base,[.17*u*reach,0,.17*v*reach])
    const spine=add(base,[u*reach*.44,high*.68,v*reach*.44])
    const tip=add(base,[u*reach,high,v*reach])
    for(const s of sizes){
      const side:V=add(spine,[v*width*s,-.083*scale,-u*width*s])
      const m=j%4===0?sage:s>0?leaf:blade
      t.face([root,spine,side],m,[.12*u,.19,1])
      t.face([side,spine,tip],m,[.12*u,.19,1])
    }
  }
}

export function nursery(q:Stand) {
  const {w,box,seed,ice,paint}=q,h=.406
  worktop(q,h,5,q.dry?leather:felt)
  const top=h+(ice?.447:.329)
  box(iron,0,(h+top)*.5,-1.18,w*.926,top-h+.028,.397)
  box(paint,0,top,-1.169,w*.947,.081,.492)
  for(let i=-2;i<=2;i++){
    const scale=1.09+.181*((seed+i+4)%3)
    plant(q,i*w*.184,top+.04,-1.141,scale,seed+i)
  }
  for(let i=-2;i<=2;i++){
    const a=(i+.048)*w*.175
    if((i+seed+7)%3===0){
      // A shallow propagation tray with three separate seed plugs.
      box(charcoal,a,h+.052,-.647,.88,.116,.401)
      for(let j=-1;j<=1;j++)plant(q,a+j*.266,h+.111,-.648,.495,i+j+seed)
    }else plant(q,a,h,-.621,.703+(i%2)*.117,i+seed+3)
    if(i%2===0)card(q,a-.221,h-.047,-.338,ivory)
  }
}

