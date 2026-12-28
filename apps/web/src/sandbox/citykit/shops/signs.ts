import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Z, type Coating, type V } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { standardOf } from '../letterpress/measure'

const channel=metal.satin(0x675e50)

// Mote and Wake have vertical as well as horizontal fascia. The separate
// letters have wider dies so that W and M retain their full cap height.
// Keep a shallow metal return, even on the one-piece distance drawing.
export function word(w: Works, text: string, [x,y,z]: V, height: number, m: Coating, fine: boolean) {
  const width=(text.length===1?1.028:text.length*1.05-.25)*height
  const rise=fine?.018:.004
  castText(w.g,standardOf(w),text,width,height,m,Z,(u,v,d)=>[x+u,y+v,z+rise+d],
    rise+.00035,m[2]===70?channel:m,true)
}
