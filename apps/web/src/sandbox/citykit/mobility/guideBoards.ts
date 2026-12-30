import type { Road } from '../../urban/motorways/section'
import type { Route } from '../../urban/motorways/timetable'
import type { Plan } from '../orbits/survey'

export type Reading='R1'|'R2'|'LIFT'|'EXIT'
export type Board=[out:Reading,back:Reading]

/** A crossbar serves both carriageways. Read forward from its actual
 * chainage on each side. Only an opening the driver can enter in the
 * same direction belongs on the approach sign. Any other bank is a
 * through movement until the signed lift at the end of this avenue. */
export function guideBoards(paths:readonly Route[],plan:Plan){
  const boards=new Map<Road,Map<number,Board>>()
  const inner=new Set(plan.loops[0]?.joints)
  for(const {road,lifts,intervals} of paths){
    const entries=plan.joins.get(road)
    const steps=new Map<number,Board>()
    const reading=(i:number,hand:number):Reading=>{
      let left=1550,code:Reading=lifts?'LIFT':'EXIT'
      if(!entries)return code
      for(const [j,q] of entries){
        if(q.hand!==hand)continue
        const ahead=hand*((intervals[j]+intervals[j-1])*.5-intervals[i])
        if(ahead<110||ahead>left)continue
        left=ahead
        code=inner.has(q)?'R1':'R2'
      }
      return code
    }
    for(let i=0;i<road.length;i++)if(road[i][4]===1)
      steps.set(i,[reading(i,1),reading(i,-1)])
    boards.set(road,steps)
  }
  return boards
}
