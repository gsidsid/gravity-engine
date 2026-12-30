import type { PortTheme } from '../../berths/reserve'
import type { Site } from '../../urban/fronts/site'
import { bench } from './supportsKit.ts'

// The service side belongs to a particular tenant. A bakery takes air
// off the right, a kitchen off the left. Baths, clinic and sampling rooms
// have closed insulated branches, while the shops with kilns and lathes
// vent straight up the heavy header. The theatres have acoustic baffles.
type Layout=[plant:'air'|'quiet'|'dust',hand:-1|1,drop:number,reach:number]
const districts:Layout[]=[
  ['air',1,1.39,1.67],['quiet',-1,1.64,2.37],['air',-1,1.75,1.54],
  ['dust',1,2.12,1.83],['quiet',1,1.97,2.23],['air',-1,1.48,2.56],
  ['quiet',-1,1.28,1.6],['air',-1,1.63,1.97],['quiet',1,1.85,2.48],
  ['dust',-1,1.42,2.28],['air',1,1.68,1.64],['dust',1,2.37,1.52],
]

export function layout(b:Site,front=b.front,back=b.back){
  const {ceiling:h,ice,dry,fine,id}=b
  const theme:PortTheme=ice?'ice':dry?'badlands':'alpine'
  const [mode,s,drop,reach]=districts[id]
  const job=bench(b.t,theme,b.plan.hall[s<0?0:1][0]+' overhead',0,0,fine)
  const length=front-back,count=2+Math.ceil(length/12),span=length/count
  const centre=(front+back)*.5
  const cross=front-span*reach
  const low=Math.max(3.905,h-drop)
  const transfer=back+span*(mode==='dust'?1.43:.72)
  return {...job,b,h,theme,length,count,span,centre,front,back,mode,s,cross,transfer,low}
}
export type Run=ReturnType<typeof layout>
