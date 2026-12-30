import { fixtureLight } from '../fixtureLight'
import { metal } from '../../../port/metalwork'
import { type Rig, gun, nickel, pair, steel } from './kit'

// Machined edges stay bare. The grey film on cast parts is a powder coat:
// polished steel has little diffuse return inside the shaded cabinet.
export const cream=metal.enamel(0xdbd2b7),aluminium=metal.enamel(0x9daaaa)
export const oxideRed=metal.enamel(0xa14127),resin=metal.carbon(0x344045)
export const safety=metal.enamel(0xc68938),marine=metal.enamel(0x257475)
export const amber=metal.optic(0xc68240),mint=metal.optic(0x80c3ac)
const white=metal.optic(0xd8cbb0),polar=metal.optic(0xbccfcb)

// Direct light from a finite bar over the bench plus the small bounce
// under its reflector. This colours the new solids once, in the worker.
// Use the closest point along the lamp so that long runs stay continuous.
// Never tint a lens, lamp or gasket, or change metalness or cover flags.
export function pool(b:Rig,start:number,x:number,y:number,z:number,width:number){
  const {pos,norm,tint,finish}=b.t.content()
  const response=fixtureLight(b.g,start)
  const [X,Y,Z]=b.at(x,y,z)
  const half=width*.492
  const red=b.ice?.92:1,green=b.dry?.81:.921,blue=b.ice?1:b.dry?.595:.752
  for(let i=start,j=3*i;j<pos.length;i++,j+=3){
    const coat=finish[2*i+1]
    if(norm[j+1]<-.82||coat===70||coat===71||coat===67||coat===75)continue
    const dy=Y-pos[j+1],dz=Z-pos[j+2]
    if(dy<0||dy>2.174||dz<-.148)continue
    const run=X-pos[j],dx=run>half?run-half:run< -half?run+half:0
    const r2=dx*dx+dy*dy+dz*dz,cos=(norm[j]*dx+norm[j+1]*dy+norm[j+2]*dz)/Math.sqrt(.017+r2)
    if(cos<-.17)continue
    const front=Math.max(0,norm[j+2])
    const falloff=1/(1+.41*r2+2.1*dx*dx)
    const light=Math.min(.76,falloff*(.056+1.16*Math.max(0,cos)+.26*front))
    response[i-start]=(b.ice?1:-1)*Math.round(127*light)
    const k=i*4
    // Preserve paint chroma and the black point on deep flutes.
    const peak=Math.max(tint[k],tint[k+1],tint[k+2])
    const size=light*Math.min(.868,peak*1.45)
    tint[k]+=(1-tint[k])*red*size
    tint[k+1]+=(1-tint[k+1])*green*size
    tint[k+2]+=(1-tint[k+2])*blue*size
  }
}

// A folded cutoff on the street side keeps the wearer of a loupe out
// of the direct beam. All fittings are above the pedestrian gauge.
export function taskLamp(b:Rig,start:number,x:number,y:number,width:number){
  const {box,ice,dry,fine,rod}=b
  const z=ice?1.199:1.128
  const runoff=dry?safety:ice?aluminium:cream
  pool(b,start,x,y-.06,z,width-.16)
  for(const side of pair){
    const u=x+side*(width*.5-.142)
    box(steel,u,y+.03,(z+.08)*.5,.054,.061,z-.11)
    box(runoff,u,y+.045,.144,.117,.178,.092)
    if(fine){
      rod(nickel,[u,y+.107,.172],[u,y+.051,z-.269],.012,7)
      b.bolt(u,y+.084,.19,.011)
    }
  }
  box(gun,x,y,z,width,.092,.216)
  box(runoff,x,y+.013,z+.108,width+.027,.087,.032)
  box(ice?polar:white,x,y-.054,z+.016,width-.13,.023,.122)
  if(fine){
    box(nickel,x,y-.033,z+.12,width-.027,.012,.023)
    for(const side of pair)box(steel,x+side*(width*.5-.021),y-.019,z,.052,.098,.224)
  }
}
