import type { CityExample } from '../manifest.ts'

/** A double main travels through the stations in order, then returns on
 * the other line. Socket normals follow the physical mating faces. */
function couple(flow: 'post' | 'feed', numberOfSections:number): CityExample['joins'] {
  const reverse=flow==='post'?'bypass':'return'
  return Array.from({length:numberOfSections-1},(_,i):NonNullable<CityExample['joins']>=>[
    {from:[i,flow+'-out'],to:[i+1,flow+'-in']},
    {from:[i+1,reverse+'-out'],to:[i,reverse+'-in']},
  ]).flat()
}

const turn=Math.PI/2
export const infrastructureExamples: CityExample[]=[
  {
    name:'High return crossing and sediment sump',
    host:'Carry the central valve gallery on a 6.22 m soffit between the two freestanding crossings. Fit a drain to the purge at X = 2.697 m and keep maintenance aisles on both sides.',
    placements:[
      {id:'suspended-utility-stay-siphon',at:[-9.972,0,0],yaw:0},
      {id:'suspended-utility-twin-isolator',at:[-2.583,0,0],yaw:0},
      {id:'suspended-utility-differential-meter',at:[.114,0,0],yaw:0},
      {id:'suspended-utility-sediment-drain',at:[2.697,0,0],yaw:0},
      {id:'suspended-utility-stay-siphon',at:[9.972,0,0],yaw:0},
    ],
    joins:couple('feed',5),
  },
  {
    name:'Undercroft post switch and recovery line',
    host:'Hang the run from a 5.2 m deck. Continue the two perpendicular branches at X = ±1.022 m and leave access beneath the jam hatch.',
    placements:[
      {id:'suspended-utility-pneumatic-post',at:[0,0,9.247],yaw:turn},
      {id:'suspended-utility-pulse-reservoir',at:[0,0,3.39],yaw:turn},
      {id:'suspended-utility-four-way-sorter',at:[0,0,0],yaw:turn},
      {id:'suspended-utility-capsule-arrester',at:[0,0,-2.9],yaw:turn},
      {id:'suspended-utility-pneumatic-post',at:[0,0,-8.267],yaw:turn},
    ],
    joins:couple('post',5),
  },
  {
    name:'Service tunnel wash and inspection bay',
    host:'Set a 4.6 m soffit under the 5.15 m roof deck. Place the gate at Z = 4.4 m. Provide a wash drain at X = 3.5 m and route the roof screen outlet to a separate stormwater pipe.',
    placements:[
      {id:'suspended-utility-height-limiter',at:[0,0,6.92],yaw:0},
      {id:'suspended-utility-door-curtain',at:[0,0,4.4],yaw:0},
      {id:'suspended-utility-deluge-head',at:[-1.061,0,2.32],yaw:0},
      {id:'suspended-utility-deluge-head',at:[1.061,0,2.32],yaw:0},
      {id:'suspended-utility-inspection-pendant',at:[0,0,-.42],yaw:0},
      {id:'construction-twin-drum-roller',at:[0,0,-.42],yaw:0},
      {id:'suspended-utility-wash-reel',at:[3.5,0,-.42],yaw:-turn},
      {id:'construction-diamond-jointer',at:[-3.16,0,-.55],yaw:0},
      {id:'rooftop-plant-pressure-booster',at:[-1.417,5.15,-.6],yaw:0},
      {id:'rooftop-plant-expansion-vessel',at:[1.417,5.15,-.6],yaw:0},
      {id:'rooftop-plant-catchment-tray',at:[-1.533,5.15,4.4],yaw:0},
      {id:'rooftop-plant-debris-screen',at:[1.533,5.15,4.4],yaw:0},
    ],
    joins:[
      {from:[2,'main-out'],to:[3,'main-in']},
      {from:[8,'pressure-out'],to:[9,'pressure-in']},
      {from:[10,'runoff'],to:[11,'collector']},
    ],
  },
]
