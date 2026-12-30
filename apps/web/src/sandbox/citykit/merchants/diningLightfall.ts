import { fixtureLight } from './fixtureLight'
import type { Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, pair, seal, zinc } from '../tenants/workbench'

const opal=metal.optic(0xf0c487),pearl=metal.optic(0xffe0bd)
const shadow=metal.satin(0x343331),blade=metal.turned(0x927150)
const {min,sqrt}=Math

// Material-space approximation of a diffuse bounce. Apply once, on the
// room worker, to just the surfaces below this fixture. Preserve all
// stock, roughness, weather flags, back faces and optical emitters.
export function lightfall(b:Bench,first:number,x:number,y:number,z:number,wide:number,wall=false){
  const {pos,norm,tint,finish}=b.t.content()
  const pool=fixtureLight(b.g,first)
  const [X,Y,Z]=b.at(x,y,z)
  const scale=1/(wide*wide),cold=b.ice
  for(let j=first,k=j*3;j<pos.length/3;j++,k+=3){
    if(finish[j*2+1]===70)continue
    const dx=X-pos[k],dy=Y-pos[k+1],dz=Z-pos[k+2]
    if(dy<0)continue
    const r2=dx*dx+dz*dz
    const incidence=norm[k]*dx+norm[k+1]*dy+norm[k+2]*dz
    if(incidence<=0)continue
    const rho=r2*scale,fall=1/(1+rho*(1.18+rho))
    // Thin horizontal diffusers have a wide lower fan, shuttered at the
    // top lip. Retain a cool penumbra on the far edge of the upholstery.
    const inv=1/sqrt(r2+dy*dy+.029)
    const q=wall?(1.28*incidence*inv+.38)*min(1,dy*8.2)/(1+dy*dy):
      1.086*incidence*inv/(.74+.184*dy*dy)
    const power=min(.946,q*fall)
    pool[j-first]=-Math.round(127*power)
    const a=j*4
    tint[a]+=.51*power*(1-tint[a])*(cold?.702:.776)
    tint[a+1]+=.51*power*(1-tint[a+1])*(cold?.564:.521)
    tint[a+2]+=.51*power*(1-tint[a+2])*(cold?.373:.269)
  }
}

// Slotted acoustic lining opposite the entrance. The jointless face has
// a few extra vertices across the washer's fan. No additive sheets, new
// draw calls or lights following the viewer across the pavement.
export function welcome(b:Bench,x:number,w:number,liner:Coating,frame:Coating){
  const {t,at,box,lod,fine,view}=b
  box(shadow,x,1.38,.116,w,2.173,.096)
  if(!lod){
    box(liner,x,1.361,.163,w-.093,1.924,.034)
    box(frame,x,2.404,.237,w+.012,.096,.241)
    box(opal,x,2.358,.271,w*.61,.028,.092)
    return
  }
  const h=2.347,half=w*.5-.047
  const first=t.pos.length/3
  const step=fine?6:4,levels=fine?[.372,.988,1.526,1.867,2.138,2.283,h]:[.372,1.419,1.993,2.232,h]
  const atWall=(i:number,y:number)=>at(x+half*(i*2/step-1),y,.179)
  for(let i=0;i<step;i++)for(let j=1;j<levels.length;j++){
    const a=levels[j-1],c=levels[j]
    t.face([atWall(i,a),atWall(i+1,a),atWall(i+1,c),atWall(i,c)],liner,view[0])
  }
  // Four extrusions retain the panel in front of the dark rear bed.
  for(const s of pair){
    box(frame,x+s*half,1.37,.171,.044,2.06,.052)
    box(seal,x+s*(half-.023),1.368,.184,.014,1.97,.032)
  }
  box(frame,x,.357,.167,w-.036,.061,.104)
  box(frame,x,2.381,.241,w-.024,.094,.263)
  box(shadow,x,2.35,.284,w-.097,.057,.138)
  box(b.ice?pearl:opal,x,2.318,.288,w*.613,.024,.085)
  if(fine){
    box(blade,x,2.337,.352,w-.115,.058,.022)
    for(const s of pair){
      const a=x+s*(half-.092)
      box(zinc,a,2.371,.169,.074,.239,.059)
      box(shadow,a,2.429,.259,.063,.041,.172)
    }
  }
  lightfall(b,first,x,2.369,.34,.364*w,true)
}
