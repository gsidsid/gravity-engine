import type { Yard } from '../../urban/admiralty/works'
import { type V, type Coating, Z, tau, mul, add } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { axis, ash, lining, copper, forged, mandrel } from './hullStock'

const tungsten=metal.turned(0x675249)
const ceramic=metal.ceramic(0x454140)
const char=metal.grit(0x2c2c2f)
const iridium=metal.satin(0x655f59)

// The clamped thermal tiles are cut on two concentric pitch circles.
// Their side returns disappear into the cold inner casting. Expansion
// gaps expose the graphite behind them even in the distant mesh.
function tile(d:Yard,x:number,y:number,a:number,z:number,h:number,m:Coating) {
  const u:V=[Math.cos(a),Math.sin(a),0],v:V=[-u[1],u[0],0]
  const edge=(z:number,s:number,k:number):V=>{
    const r=z-250+k
    return add([x,y,z],add(mul(u,r*Math.cos(.116)),mul(v,s*r*Math.sin(.116))))
  }
  const q=(e:number)=>[edge(z,-1,e),edge(z,1,e),edge(h,1,e),edge(h,-1,e)]
  const face=q(-1.09),back=q(.72)
  d.t.face(face,m,[-u[0],-u[1],1])
  const normals=[mul(Z,-1),v,Z,mul(v,-1)]
  for(let j=0;j<4;j++){
    const k=(j+1)%4
    d.t.face([face[j],face[k],back[k],back[j]],j===2?tungsten:char,normals[j])
  }
}

export function liner(d:Yard,x:number,y:number,n:number) {
  const turn=mandrel(d,x,y,n)
  // An inset channel takes the locks for the sacrificial lip.
  turn(forged,[[323,53.9],[327,49.9],[327,49.1],[326.38,48.48]])
  turn(ash,[[326.38,48.48],[326.38,46.63]])
  turn(iridium,[[326.38,46.63],[327,46.01],[327,45.8],[324.2,43]])
  turn(char,[[324.2,43],[305,43],[304,44],[294,44]])
  turn(lining,[[294,44],[271,21],[266,21]])
  turn(tungsten,[[298.71,44.31],[298.71,43.51],[297.64,42.44],[296.21,42.44],[296.21,44.31]])
  turn(copper,[[285.1,35.61],[285.1,33.51],[283.46,31.87],[283.46,33.99]])
  turn(iridium,[[273.06,23.74],[273.06,21.76],[271.39,20.09],[269.84,20.09],[269.84,21.33]])
  const offset=x<axis?4:0
  for(let i=0;i<24;i++){
    const a=i*tau/24,index=i+offset
    tile(d,x,y,a,285.69,293.23,index%8===1?iridium:index%3?ceramic:ash)
    tile(d,x,y,a,273.64,282.89,index%8===2?tungsten:index%2?char:ceramic)
    if(!d.mid)continue
    const u:V=[Math.cos(a),Math.sin(a),0],v:V=[-u[1],u[0],0]
    const pin=(z:number):V=>add([x,y,z],mul(u,47.43))
    d.t.pipe(forged,pin(326.16),pin(326.92),.82,8)
    // Straight expansion keys in the cool exit band.
    const at=add([x,y,305.51],mul(u,42.83))
    d.t.box(i%3?ash:tungsten,at,[12.91,1.54,1.08],.24,[Z,v,u])
    if(d.fine&&i%2===0){
      const pin=add([x,y,319.35],mul(u,42.77))
      d.t.pipe(iridium,add(pin,mul(u,.75)),add(pin,mul(u,-.41)),1.23,8)
    }
  }
}
