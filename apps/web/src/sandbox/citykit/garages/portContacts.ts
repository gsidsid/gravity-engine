import type { StationBox } from '../../simulation/sites'
import type { PortTheme } from '../../berths/reserve'
import type { MotorLink } from '../mobility/arterial'
import { portEV, source } from './portPlan.ts'
import { portHouseBoxes } from './portHouseSurvey.ts'

type Seat=[number,number,number,number,number,number]

/** The road's outer face is 15.636 m outboard. Width across the seam
 * is tessellated by the arriving chord, never a second deck surface. */
export function* portSeats(theme:PortTheme):Generator<Seat>{
  yield [-16,16,-18.5,10.364,-1.387,0]
  yield [-16,16,-18.5,10.364,-8.3,-1.387]
  yield [-31.2,-16,-8.21,-5.44,-7.76,-4.16]
  for(const a of [-11.7,-3.9,3.9,11.7])
    yield [a-1.37,a+1.37,-17.98,34.62,-13.53,-1.35]
  yield [-15.85,15.85,-13.31,10.36,-12.34,-7.94]
  // Railing toe, high visibility nosing, reflective end shoes and
  // the dividing island, complete with a recessed direction board.
  yield [-16,16,-18.5,-17.56,0,2.31]
  for(const s of [-1,1]){
    yield [s*15.53-.47,s*15.53+.47,-17.56,10.364,0,2.31]
    yield [s*13.11-.33,s*13.11+.33,10.09,11.8,-.13,2.47]
  }
  yield [-3.26,3.26,.51,9.94,0,.284]
  yield [-2.97,2.97,1.99,9.72,.23,3.92]
  yield [1.41,2.64,9.72,12.67,1.85,3.92]
  const [x,,z]=source
  yield [x-.816,x+.822,z-.73,z+.662,0,3.48]
  yield [x-.809,x+.61,z-2.555,z-.73,2.48,3.459]
  yield [x+.3,x+1.097,z-4.465,z-.35,0,2.526]
  yield* portHouseBoxes(theme)
}

export function* portBoxes(line:MotorLink,theme:PortTheme){
  const ev=portEV(line)
  if(!ev)return
  const {x,y,z,dx,dz}=ev
  for(const [l,r,k,h,lo,hi] of portSeats(theme)){
    const a=(l+r)*.5,b=(k+h)*.5
    const box:StationBox=[x+dx*a-dz*b,z+dz*a+dx*b,(r-l)*.5,(h-k)*.5,y+lo,hi-lo,dx,-dz]
    yield {box}
  }
}
