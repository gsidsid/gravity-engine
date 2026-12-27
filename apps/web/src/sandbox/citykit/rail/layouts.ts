import type { CityExample } from '../manifest.ts'
import { balance, freight, hand, siding, stop, turnout } from './track.ts'

export const railExamples: CityExample[]=[{
  name:'Drift siding and weigh road',
  host:'Set the five removable track panels on one level deck, with the hand trolley behind the loaded wagon. Align the 600 mm track down +Z. Keep the main exit open beyond the turnout. Release the haul line and uncouple before advancing the wagon alone onto the pan.',
  placements:[
    {id:'micro-transit-drift-inspection-trolley',at:[0,0,-balance/2-freight-hand/2],yaw:0},
    {id:'micro-transit-drift-cable-tip-wagon',at:[0,0,-(balance+freight)/2],yaw:0},
    {id:'micro-transit-drift-freight-weighbridge',at:[0,0,0],yaw:0},
    {id:'micro-transit-drift-points-frame',at:[0,0,(balance+turnout)/2],yaw:0},
    {id:'micro-transit-drift-sliding-buffer',at:[siding,0,balance/2+turnout+stop/2],yaw:0},
  ],
  joins:[
    {from:[0,'exit-left'],to:[1,'entry-left']},
    {from:[0,'exit-right'],to:[1,'entry-right']},
    {from:[0,'draw-front'],to:[1,'draw-rear']},
    {from:[1,'exit-left'],to:[2,'entry-left']},
    {from:[1,'exit-right'],to:[2,'entry-right']},
    {from:[2,'exit-left'],to:[3,'entry-left']},
    {from:[2,'exit-right'],to:[3,'entry-right']},
    {from:[3,'siding-exit-left'],to:[4,'entry-left']},
    {from:[3,'siding-exit-right'],to:[4,'entry-right']},
  ],
}]
