import { fixtureLight } from '../fixtureLight'
import { metal } from '../../../port/metalwork'
import { type Rig, gun, pair, steel } from './kit'

export const linenLamp=metal.optic(0xe9ca99),porchLamp=metal.optic(0xa9d7e2)
export const smoke=metal.carbon(0x25272a),ivory=metal.enamel(0xcac3a8)
export const biscuit=metal.grit(0xd1ba93),saffron=metal.enamel(0xd59b3a)

// A new lamp only owns the range drawn under it. A neighbouring alcove
// or a cabinet behind a solid partition never borrows its illumination.
export function lit(b:Rig,first:number,x:number,y:number,z:number,width:number){
  const {t,ice,dry}=b
  const {pos,norm,tint,finish}=t.content()
  const [X,Y,Z]=b.at(x,y,z)
  const response=fixtureLight(b.g,first),half=width*.5
  const red=ice?.784:1,green=dry?.803:ice?.927:.879,blue=ice?1:dry?.602:.698
  for(let i=first,j=i*3;j<pos.length;i++,j+=3){
    const kind=finish[i*2+1]
    if(kind<64||kind>74||kind===67||kind===70||kind===71)continue
    const dy=Y-pos[j+1],dz=Z-pos[j+2]
    if(dy<0||dy>2.37||dz<-.16||norm[j+1]<-.66)continue
    const lateral=X-pos[j]
    const dx=lateral>half?lateral-half:lateral< -half?lateral+half:0
    const r2=.021+dx*dx+dy*dy+dz*dz
    const cosine=(dx*norm[j]+dy*norm[j+1]+dz*norm[j+2])/Math.sqrt(r2)
    if(cosine<-.132)continue
    const reflected=.056+.229*Math.max(0,norm[j+2])
    const exposure=Math.min(.84,(1.29*Math.max(0,cosine)+reflected)/(1+.414*r2+1.84*dx*dx))
    response[i-first]=(ice?1:-1)*Math.round(exposure*127)
    const k=4*i
    const lift=exposure*Math.min(.77,1.308*Math.max(tint[k],tint[k+1],tint[k+2]))
    tint[k]+=(1-tint[k])*red*lift
    tint[k+1]+=(1-tint[k+1])*green*lift
    tint[k+2]+=(1-tint[k+2])*blue*lift
  }
}

// Adjustable bridge track. Its supply hangers go all the way into the
// roof steel and its street-side visor shields a passing pedestrian.
export function track(b:Rig,first:number,x:number,y:number,z:number,width:number){
  const {ice,dry,box,fine}=b
  lit(b,first,x,y-.045,z,width-.106)
  for(const side of pair){
    const u=x+side*width*.36
    box(steel,u,(3.191+y)*.5,z-.014,.02,3.191-y,.027)
    if(fine)box(gun,u,3.115,z-.015,.063,.116,.078)
  }
  box(gun,x,y,z,width,.073,.162)
  box(ice?ivory:dry?saffron:smoke,x,y+.014,z+.075,width+.036,.089,.04)
  box(ice?porchLamp:linenLamp,x,y-.043,z-.005,width-.081,.027,.11)
}
