import type { Lines } from '../../urban/pavement/lines'
import { hands, mix, palette, type Paint } from '../../urban/pavement/surface'
import { lane, wheel } from './approachWear'

const white=12.09
const border=11.76

// A split heat-welded bar in the incoming lane. Both the rough kerf and
// the 390 mm white marking are inlaid. Abrasion leaves the same edges
// as clean paint so this does not move the legal stopping point.
export function stopPlate(d:Lines,p:Paint,fine:boolean) {
  const ice=p===palette('ice'),dust=p===palette('badlands')
  const cream=mix(p.paint,p.asphalt,ice?.027:dust?.086:.048)
  const light=mix(cream,p.track,ice?.328:dust?.41:.312)
  const dark=mix(cream,p.asphalt,ice?.62:dust?.71:.644)
  d.stroke([white,-5.29],[white,-.24],.39,cream)
  d.stroke([border,-5.29],[border,-.24],.084,p.trim)
  for(const h of hands){
    const z=-lane+h*wheel
    const r=h<0?.339:.304
    d.cut([[white-.195,z-r+.023],[white+.195,z-r],[white+.195,z+r],
      [white-.195,z+r-.068]],light)
    if(!fine)continue
    d.stroke([border,z-r*.89],[border,z+r*.72],.084,mix(p.trim,p.asphalt,.474))
    // Thermal welds break into separate fillets under the tyre instead
    // of replacing the whole bar with two clean dark rectangles.
    const chips=h<0?5:4
    for(let j=0;j<chips;j++){
      const v=z-r*.76+(j+.46)*(1.37*r/chips)
      const a=white-.195+(j%2?.083:0)
      const b=white+.195-(j%2?0:.027*(1+j%3))
      const w=(ice?.016:dust?.026:.02)+.007*(j%2)
      d.cut([[a,v-w],[b-.031,v-w*.58],[b,v+w*.18],[a+.046,v+w]],dark)
    }
    if(ice){
      // Narrow inserts show the ends of the snowplough-safe heated tape.
      const u=h<0?-5.069:-.454
      d.stroke([white-.131,u],[white+.127,u],.078,p.trim)
    }else if(dust){
      const u=h<0?-4.796:-.652
      d.stroke([white-.147,u],[white+.151,u],.054,mix(p.trim,p.track,.526))
    }
  }
}
