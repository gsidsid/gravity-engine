import type { Yard } from '../../urban/admiralty/works'

// Only the outward faces of the two leaves, measured from the car sill.
// The airport car takes baggage trolleys. The smaller street lift has
// narrower laminated panels, a lower ceiling and a shallower cabin.
export function cabinPanes(d:Yard,start:number,x:number,y:number,street=false){
  const {pos,norm,finish,uv}=d.t.content()
  const band=(d.ice?14:d.dry?15:13)+(street?3:0)
  for(let i=start;i<pos.length/3;i++){
    if(finish[i*2+1]!==71||norm[3*i+2]<.999)continue
    uv[2*i]=-7-(pos[3*i]-x)*.3
    uv[2*i+1]=band+.5+(pos[3*i+1]-y-(street?1.591:1.751))*.545
  }
}
