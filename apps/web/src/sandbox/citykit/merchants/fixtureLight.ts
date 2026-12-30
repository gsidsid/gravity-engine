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
