import type { Rig } from './kit'

// A fixed spill is applied once at the bench where a local lamp exists.
// Restrict it to the work piece range, facing the emitter. The packed
// material, charted indoor cover, roughness and illumination stay intact.
export function workLight(b:Rig,first:number,x:number,y:number,z:number,width:number){
  const {pos,norm,tint,finish}=b.t.content()
  const [X,Y,Z]=b.at(x,y,z)
  const span=1/(width*width)
  for(let j=first,i=j*3;i<pos.length;i+=3,j++){
    if(finish[j*2+1]===70)continue
    const dx=X-pos[i],dy=Y-pos[i+1],dz=Z-pos[i+2]
    if(dy<0||dy>2.12)continue
    const incidence=dx*norm[i]+dy*norm[i+1]+dz*norm[i+2]
    if(incidence<=0)continue
    const distance=dx*dx+dy*dy+dz*dz
    const r=dx*dx*span+dz*dz*2.3
    const amount=Math.min(.464,incidence*1.238/Math.sqrt(distance+.036)/(1+.57*dy*dy+r*(1+.72*r)))
    const k=4*j
    tint[k]+=(1-tint[k])*amount*(b.ice?.561:.79)
    tint[k+1]+=(1-tint[k+1])*amount*(b.ice?.584:.566)
    tint[k+2]+=(1-tint[k+2])*amount*(b.ice?.589:.336)
  }
}
