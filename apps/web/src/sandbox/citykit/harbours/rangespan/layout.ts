import { interval, type Volume } from '../plan'

// All levels use the gate datum. +Z looks down the approach, +X is the
// outgoing city line. The bed of the express is flush at the service joint.
export const metro = { end:3520, centre:-1490, bed:-416, tracks:[-1498,-1482] }
export const turnouts = [1020, 1710, 2350, 3260]
export const fingers = {
  'long arresting pier': { x:-3340, end:358, top:306 },
  'inshore arrester': { x:-2140, end:-438, top:216 },
}
export type Finger = typeof fingers[keyof typeof fingers]

// Pier head, seat and the axis of the two cantilever knees. The approach
// fingers need the throw along Z. The railway spreads its loads across X.
export type Seat = [x:number, z:number, top:number, lengthways:boolean]
export const seats:Record<string,Seat> = {
  'outboard saddle': [-3340,-590,84,true],
  'inshore saddle': [-2140,-984,22,true],
  'damping station': [-3240,-1900,-33,false],
  'weather bearing': [-1910,-1900,-33,false],
  'slip bearing': [-1340,-1900,-33,true],
  'rear anchorage': [-3020,-2490,-33,false],
  'rear transfer': [-1690,-2490,-33,false],
  'north exchange': [1140,-1650,22,false],
  'north traction': [2210,-1650,22,false],
  'training arm': [3080,-1650,22,true],
  'arrival lift': [2350,-1320,22,false],
}

// Keep the supports independent of their decks in the streaming survey.
// Each 45-degree arm is split at three stations, leaving the city visible
// on the inside of the fork. The masonry core carries the lift machinery.
function bearing([x,z,y,along]:Seat):Volume[] {
  const roots:Volume[]=[[x,z,85,86,-689,y+2]]
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const r=s*(89+i*58), b=y-203+i*58, t=i===2?y+2:b+99
    roots.push(along?[x,z+r,58,55,b-13,t]:[x+r,z,55,58,b-13,t])
  }
  return roots
}

function finger({x,end,top}:Finger) {
  const back=-1540
  return [
    interval(x-350,x+350,back,end,top-114,top+.7),
    interval(x-304,x+304,back,end-42,top-170,top-112),
    interval(x-241,x+241,back,end-128,top===306?82:20,top-167),
    ...[-1,1].map(s=>interval(x+269*s-58,x+269*s+58,back+90,end-125,top,top+76)),
    interval(x-180,x+180,back+55,back+153,top,top+28),
  ]
}

// The volume schedule is shared with the anchorages survey. Split around
// the open keel, both clerestories, the train doors and the two-track cut.
export const spans = {
  'weather table':[
    interval(-3510,-970,-2740,-1520,86,302.7),
    interval(-3440,-1050,-2680,-1590,-35,89),
    interval(-1350,-1060,-1580,-1284,42,134),
    interval(-1580,-1070,-2560,-1890,302,496),
    interval(-1560,-1150,-2490,-2060,490,541),
  ],
  'crosswind works':[
    interval(-3450,-3020,-2190,-1700,301,691),
    interval(-2040,-1590,-2190,-1700,301,691),
    interval(-3610,-1450,-2200,-1680,679,785),
    interval(-3450,-2060,-2130,-1730,782,824),
    interval(-2000,-1640,-2150,-1740,782,872),
    interval(-1900,-1730,-2050,-1810,871,901),
  ],
  'long arresting pier':finger(fingers['long arresting pier']),
  'inshore arrester':finger(fingers['inshore arrester']),
  'valley stores':[
    interval(-3380,-1240,-1846,-1684,-456,-365),
    interval(-2850,-2420,-1820,-1690,-368,-307),
    interval(-2130,-1710,-1810,-1700,-368,-310),
  ],
  'express table':[
    interval(640,3410,-2052,-1054,143,320.5),
    interval(890,3190,-1940,-1190,20,146),
    interval(3380,4160,-1660,-1080,192,320.5),
    interval(3260,3980,-1610,-1170,151,195),
  ],
  'glacier line':[
    interval(850,4030,-1153,-1081,320,323),
    interval(878,1060,-1148,-1084,322,360),
    interval(3780,4010,-1148,-1084,322,355),
    interval(2540,3070,-1139,-1118,322,339),
    interval(2411,2448,-1195,-1085,334,350),
    interval(2378,2448,-1118,-1087,322,352),
  ],
  'express concourse':[
    interval(830,3420,-1430,-1158,515,633),
    ...turnouts.map(x=>interval(x-111,x+111,-1420,-1165,320,520)),
    interval(750,966,-1240,-838,569,630),
    interval(924,1360,-1400,-1190,631,684),
    interval(2220,2490,-1390,-1200,631,707),
    interval(2290,2450,-1360,-1230,706,769),
  ],
  'weather vanes':[
    interval(870,3070,-1900,-1700,320,531),
    interval(762,3160,-1970,-1660,528,609),
    ...[1020,2350,2950].map(x=>interval(x-87,x+87,-1700,-1410,532,600)),
    interval(1010,1980,-1930,-1710,607,641),
    interval(2560,3000,-1930,-1710,607,657),
  ],
  'metro platforms':[
    interval(1100,metro.end,-1590,-1390,-460,metro.bed),
    interval(1100,metro.end,-1590,-1512,metro.bed,-386),
    interval(1100,metro.end,-1468,-1390,metro.bed,-386),
    interval(1100,1180,-1512,-1468,metro.bed,-386),
    interval(1100,metro.end,-1590,-1390,-390,-360),
  ],
  'metro entrances':[
    interval(1140,1530,-1583,-1396,-361,-309),
    interval(2140,2520,-1580,-1376,-361,-288),
    interval(2900,3230,-1570,-1398,-361,-317),
  ],
  ...Object.fromEntries(Object.entries(seats).map(([name,seat])=>[name,bearing(seat)])),
} satisfies Record<string,Volume[]>
