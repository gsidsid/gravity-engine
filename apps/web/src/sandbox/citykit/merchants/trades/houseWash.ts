import type { Rig } from './kit'

// A shielded strip in a till soffit. Bake its spill on the fitted return
// only, leaving the glass and the lamp materials to the street renderer.
// Points beyond the edges of the lens fall off with distance to its ends.
export function downlight(b:Rig,first:number,x:number,y:number,z:number,span:number){
  const {t,at,ice,dry}=b
  const {pos,norm,tint,finish}=t.content()
  const [X,Y,Z]=at(x,y,z)
  const rgb=ice?[.36,.5,.65]:dry?[.82,.4,.18]:[.79,.543,.243]
  for(let i=first,j=first/3;i<pos.length;j++,i+=3){
    const dy=Y-pos[i+1],dz=Z-pos[i+2]
    if(dy<=0||dy>1.32||dz<0||dz>.373||finish[j*2+1]===70)continue
    const toward=X-pos[i]
    const dx=Math.sign(toward)*Math.max(0,Math.abs(toward)-span*.5)
    const dot=dx*norm[i]+dy*norm[i+1]+dz*norm[i+2]
    if(dot<=0)continue
    const r2=.014+dy*dy+dz*dz+dx*dx
    const gain=Math.min(.54,1.37*dot*dy/(r2*(1+4.21*r2+dx*dx*27)))
    for(let k=0;k<3;k++){
      const n=j*4+k
      tint[n]+=(1-tint[n])*gain*rgb[k]
    }
  }
}
