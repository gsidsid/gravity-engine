import { type Car, sides } from '../../../urban/fleet/schedule'
import { type V, sub, mul, add } from '../../../vessel/geometry'
import { brake } from '../../../motorpool/shop'
import { metal } from '../../../port/metalwork'
import { press } from './pressingDie'
import { headUnit } from './ordoProjector'
import { black, sheet } from './die'
import { stopMask } from './ordoStops'

const wine=metal.glass(0x541d20)

// Tailgate hinge enclosure with a real high stop light. The channel
// follows the curved edge of the rear screen instead of riding on it.
function upright(b:Car,q:number){
  const station=[
    [.82,.887,-2.304,.061,.033],[.83,.958,-2.216,.064,.057],
    [.822,1.023,-2.151,.058,.064],[.789,1.156,-2.069,.051,.069],
    [.739,1.364,-1.927,.047,.079],[.694,1.471,-1.836,.052,.066],
    [.683,1.528,-1.801,.052,.051],[.674,1.573,-1.754,.042,.04],
  ]
  const loc=([x,y,z]:number[],u:number,d:number):V=>[q*(x+u),y,z+d]
  // Sweep the foot under the quarter belt rather than ending the
  // post as a raw overhang above the lens on the low detail body.
  const root=[[.812,.829,-2.269,.071,.024],[.817,.864,-2.295,.07,.032]]
  const frame=[...root,...station].map((a,i)=>{
    const w=a[3],d=a[4]
    const throat=i===0?.19:i===1?.21:i===2?.26:i===3?.404:.54
    const swell=i<2?.018:i===2?.013:i===3?.002:0
    return [loc(a,-w,.129),loc(a,-w,-d*.69),loc(a,-w*throat,-d),
      loc(a,w*throat,-d),loc(a,w,-d*.76),loc(a,w+swell,-d*.27),
      loc(a,w*.842,.036),loc(a,w*.328,.117)]
  })
  // Along the pillar is up and forward. Crosswise is increasing
  // half-width. Their cross product looks aft on the positive side.
  press(b,b.ink,frame,q,0,2)
  press(b,b.ink,frame.slice(0,3),q,2,3)
  press(b,black,frame.slice(2),q,2,3)
  press(b,b.ink,frame,q,3,7)
  for(let j=2;j<=4;j++){
    const row=(i:number)=>{
      const a=station[i],k=.013
      return [loc(a,-k,-a[4]-.004),loc(a,k,-a[4]-.004)]
    }
    const [a,c]=row(j),[d,e]=row(j+1)
    b.rig.skin(0xf8441e,[a,c,e,d],[0,.4,-1],brake)
    for(const [p,r] of [[a,d],[c,e]]){
      const hint=mul(sub(c,a),p===a?-1:1)
      sheet(b,wine,p,r,add(r,[0,0,.009]),add(p,[0,0,.009]),hint)
    }
  }
}

export function ordoLights(b:Car,s:number){
  for(const q of sides){
    if(s>0)headUnit(b,q)
    else{stopMask(b,q);upright(b,q)}
  }
}
