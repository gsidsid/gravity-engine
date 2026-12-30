import type { Yard } from '../../urban/admiralty/works'
import { pad, recess } from '../fabric/armour'
import { hands, rim, steel } from './section'
import type { StayForm } from './staySurvey.ts'
import { basalt, saddle } from './stayStock.ts'

// Plate bearings sit in the two recessed soffits of the actual chord.
// The girder at the pier is deeper because it picks up both trunnions.
export function transoms(d:Yard,{count,station,level,span,rise}:StayForm){
  const {box,mid,fine,t}=d
  for(let i=1;i<=count;i++){
    const end=i===count,x=end?span:station(i),h=end?rise:level(x)
    pad(d,x,0,end?7.712:3.136,end?42.284:41.772,h-(end?13.116:12.012),
      h-(end?8.87:8.764),end?1.337:.849,basalt,.263)
    for(const s of hands){
      pad(d,x,s*7.55,end?6.213:2.532,3.017,h-9.542,h-7.373,.385,saddle,.141)
      if(!mid)continue
      box(steel,x,h-8.631,s*7.521,end?6.83:2.825,.327,3.262,.079)
      box(recess,x,h-(end?12.137:11.149),s*(end?20.831:20.453),end?4.77:1.78,.483,1.37,.07)
      if(fine)for(const j of hands){
        const x0=x+j*(end?3.65:1.453)
        box(d.lip,x0,h-10.278,s*12.652,.423,1.122,12.435,.075)
        t.pipe(rim,[x0,h-10.181,s*17.92],[x0+j*.316,h-10.181,s*17.92],.287,8)
      }
    }
  }
}
