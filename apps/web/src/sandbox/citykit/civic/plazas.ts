import { thermalSeat } from './shadedRest.ts'
import { stoneBench } from './meridians.ts'
import { type Job, place, socket, space } from './fabrication.ts'
import { Y } from '../../vessel/geometry'
import { orrery } from './dialCourt.ts'
import { pavilion } from './layover.ts'

import { backline } from './backline.ts'
import { rig } from './rigging.ts'
import { bandshell } from './bandshell.ts'
import { bleacher, stageFloor } from './seating.ts'
import { approach, grade } from './hardscape.ts'

function forum(job: Job) {
  approach(job,true)
  stageFloor(job)
  if(job.ice) {
    for(const [x,z,a] of [[-.006,1.482,0],[-2.951,.937,.391],[-1.847,3.291,.09]]) {
      thermalSeat(place(job,[x,.037,z],Math.PI-a),[0,0,0])
    }
  } else if(job.dry) {
    stoneBench(place(job,[0,0,-1.46]),-1.043,-.103)
    stoneBench(place(job,[0,0,-.197]),-.821,.356)
  } else for(let i=0;i<2;i++) {
    const r=3.068+i*1.238
    bleacher(job,[0,0,-1.401],r,-1.034,-.301,i===0?4:5)
    bleacher(job,[0,0,-1.401],r,.117,.348,i===0?1:2)
  }
  bandshell(job)
  rig(job)
  backline(job)
}

export const publicExamples = [
  space('astronomical-court',[9.8,9.8,4.992],
    'A gathering place around a brass astrolabe, a three-cell transit instrument or a water clock driven by a 24-cell wheel. Route traffic around the dial.',
    [1.9,1.9,2.4,1.2],orrery,socket('drive',[0,0,-.241]),socket('console',[0,.856,1.664],Y)),
  space('waiting-pavilion',[8.74,4.839,4.22],
    'Sheltered layover for a tower lobby or upper concourse. The front strip is a through route.',
    [1.36,.52,2.1,.78],pavilion,socket('lighting',[3.319,0,-.889]),socket('drain',[-3.319,0,-.889])),
  space('performance-forum',[11.32,9.86,5.32],
    'Community stage with a shallow right-hand ramp and two banks of seating. Connect the approach at the front.',
    [1.3,.94,2.61,1.1],forum,socket('stage-centre',[0,.3205,-1.703],Y),
    socket('ramp',[2.596,grade,4.397],Y),socket('audio-feed',[-3.212,0,-2.861])),
]
