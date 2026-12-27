import { part } from './part.ts'
import { line } from './line.ts'
import { storm } from './storm.ts'
import { laundry } from './laundry.ts'

export const district=[
  part('kiosk','district-line',[1.577,1.359,2.612],
    'Open toward an emergency muster point or hospital court. Keep voice access and rear line inspection clear.',
    [.31,.57,1.721,.45],['comms-conduit',[0,0,-.22],[0,-1,0]],line),
  part('kiosk','storm-post',[1.268,1.348,2.869],
    'Give the hazard indicator an exposed corner with unobstructed airflow. Leave access to the filters and acknowledgement key.',
    [.51,.57,1.26,.91],['alarm-pair',[0,0,-.104],[0,-1,0]],storm),
  part('kiosk','shift-wash',[1.488,1.267,2.103],
    'Place between the shift checkpoint and a changing room. Reserve the front for a hamper and the right for equipment access.',
    [.76,.52,1.54,.53],['drain',[0,0,-.179],[0,-1,0]],laundry),
]
