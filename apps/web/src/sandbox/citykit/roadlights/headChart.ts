import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'

// These two dimensions are free on unmeasured stock. Keep the actual
// stock, roughness, texture UVs, fitted plates and dynamic light faces.
// The installed draw may contain a deck, a pole and other hardware.
export function headChart(g:Works,theme:PortTheme,lod:number,arms:number,lamps:number){
  const {flats,norm}=g.g,last=flats.length,prior=g.chartStock
  const name=theme==='alpine'?216:theme==='ice'?220:224
  g.chartStock=(p,f)=>{
    prior?.(p,f)
    for(let i=arms;i<last;i++){
      const [a,n]=flats[i],stop=a+n,id=f[4*a+2]
      const optic=i>=lamps&&id===70&&n===4&&norm[3*a+1]<-.999
      if(!optic&&(!lod||!(id===64||id===65||id===66||id===68||id===72||id===74)))continue
      // Across the fold on vertical faces, across the width on caps.
      // The second coordinate always follows the crosshead, right
      // through a sheared stretch on a curved piece of deck.
      const axis=optic||Math.abs(norm[3*a+1])>.94?0:1
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,ok=true
      for(let j=a;j<stop;j++){
        if(f[4*j]||f[4*j+1]||f[4*j+2]!==id){ok=false;break}
        const x=p[3*j+axis],z=p[3*j+2]
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,z);t=Math.max(t,z)
      }
      if(!ok)continue
      const z=(b+t)*.5
      if(optic){
        // All six are independent four-corner quads. Do not insert a
        // triangle, split a lamp, or create an additional light source.
        const tier=Math.abs(z)<4?0:Math.abs(z)<8?1:2
        if(r-l<1||t-b<.8)continue
        for(let j=a;j<stop;j++){
          f[4*j]=name+3+.64*(p[3*j]-(r+l)*.5)/(r-l)
          f[4*j+1]=2*(p[3*j+2]-z)/(t-b)-112-3*tier
        }
      }else{
        if(r-l<.009)continue
        const tag=name+(i>=lamps?2:Math.max(Math.abs(b),Math.abs(t))<1.34?1:0)
        const mid=(l+r)*.5,inv=.64/(r-l)
        for(let j=a;j<stop;j++){
          f[4*j]=tag+(p[3*j+axis]-mid)*inv
          f[4*j+1]=p[3*j+2]-112
        }
      }
    }
  }
}
