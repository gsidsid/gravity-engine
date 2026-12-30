import type { Works } from '../../port/kit'

// Only optically sheltered merchandise gets this term. Tables, vases and
// gear teeth sit well inside a single cell of the site irradiance volume.
// The room drawing knows which lamp hangs over each piece and which shelf
// blocks it. Record that integral while we still have the metric vertices.
// Negative values are tungsten and positive values are cold task lighting.
// It shares the spare panel height on covered stock (-2). Measured faces,
// roof charts, optics, weathered pavement and the metal finish are untouched.
export function fixtureLight(g:Works,first:number){
  const prior=g.chartStock
  const response=new Int8Array(g.g.pos.length/3-first)
  g.chartStock=(positions,panel)=>{
    prior?.(positions,panel)
    for(let j=0,k=first*4;j<response.length;j++,k+=4){
      if(!response[j]||panel[k+1]!==0)continue
      const tag=panel[k],stock=panel[k+2]
      if(tag!==-2&&tag!==0&&tag!==-1)continue
      if(stock<64||stock>74||stock===70||stock===71)continue
      panel[k]=-2
      panel[k+1]=response[j]/127
    }
  }
  return response
}

// Diffuse return in the opaque surface pass. Use the actual finish after
// texture, wear and AO, and a broad specular lobe on the turned hardware.
// No new texture, light list or draw call. Keep the sign and window paths
// separate, including their direct contributions to the fog.
export const fixtureSurface=String.raw`
#if defined(PORT_FACE) && defined(DIFFUSE) && !defined(MOTOR_TRACTION)
  if(fitted.x< -1.99 && fitted.x> -2.01 && abs(fitted.y)>.002 &&
     abs(fitted.y)<1.01 && fitted.z>=63.9 && fitted.z<74.1 && kindOut<1.5) {
    vec3 source=fitted.y<0.?vec3(1.,.704,.414):vec3(.76,.907,1.);
    float polish=metal*(.24+.52*rough);
    vec3 stockLight=albedo*(1.-.77*metal)+polish*mix(vec3(.07),albedo,.67);
    glow+=stockLight*source*(.76*abs(fitted.y)*(.39+.61*ao));
  }
#endif
`
