// Small precincts with separate ground and roof-service elevations.
import type { CityExample } from './manifest.ts'

const west=-Math.PI/2,east=Math.PI/2,north=Math.PI
const put=(id:string,x:number,z:number,yaw=0,y=0)=>({id,at:[x,y,z] as [number,number,number],yaw})

export const serviceDecks:CityExample[]=[
  {
    name:'Nursery receiving and propagation',
    host:'Bring a flatbed in from the east and set down the bagged rootball on its skids. Provide a level pad beside the cold sifting rack for unloading seed trays. Run the exchange from the public side of the yard.',
    placements:[
      put('public-space-propagation-yard',-1.36,-2.164),
      put('garden-stratification-sieve',4.991,-3.611),
      put('garden-nursery-rootball',5.836,-.383,east),
      put('garden-seedling-flat',4.524,2.899),
      put('garden-seed-exchange',-4.41,4.993,north),
      put('garden-feed-manifold',-1.716,5.192,north),
      put('garden-hydroponic-wall',1.571,5.292,north),
    ],
  },
  {
    name:'Runoff garden under the expansion joint',
    host:'Bring a downpipe to the removable basket. Connect the water passages with buried drains below the slab and keep the filter sludge port accessible. The rill runs down the centre toward −Z.',
    placements:[
      put('garden-open-rill',0,.148),
      put('garden-runoff-basket',0,4.229),
      put('garden-reed-filter',.118,-3.943),
      put('garden-fracture-bed',-3.462,-.852,east),
      put('garden-parapet-seam',3.741,-2.857,west),
      put('garden-junction-verge',3.544,1.831,west),
    ],
  },
  {
    name:'Sheltered verge and pump roof',
    host:'Seat the retaining wall against an embankment on the north side. A setback roof at Y = 5 m supports the cistern and riser. Connect the outlet below grade behind the rear wall and provide roof access at the ladder head.',
    placements:[
      put('garden-retaining-lifts',-2.431,-2.708),
      put('garden-bracket-log',2.201,-2.536),
      put('garden-pollinator-meadow',.921,1.004),
      put('rooftop-plant-detention-cistern',-3.313,-2.73,0,5),
      put('rooftop-plant-fire-riser',.136,-2.79,0,5),
      put('rooftop-plant-ladder-head',3.54,-2.712,0,5),
    ],
  },
  {
    name:'Weather repeaters at the eastern parapet',
    host:'Use the roof surface as zero. Keep the east edge and both anchor plates accessible for inspection. The clip eye faces the drop along +Z. Keep the interceptor above the remaining plant.',
    placements:[
      put('rooftop-plant-band-repeater',-4.189,-1.651),
      put('rooftop-plant-wind-station',-.562,-1.221),
      put('rooftop-plant-strike-interceptor',4.499,-2.097),
      put('rooftop-plant-obstruction-beacon',4.467,2.129),
      put('rooftop-plant-lifeline-shuttle',-.312,2.782),
    ],
  },
  {
    name:'Exchange roof over the switch desk',
    host:'Provide an enclosed cutover room at grade with an independent switch roof at Y = 4.8 m. Approach the disconnect from the south. Bring the storm alarm supply down into the lobby through a separate conduit.',
    placements:[
      put('kiosk-storm-post',-3.181,.347),
      put('kiosk-shift-call',.936,.1),
      put('rooftop-plant-bus-disconnect',.373,.529,0,4.8),
      put('rooftop-plant-induction-bank',4.29,.234,0,4.8),
      put('rooftop-plant-reserve-stack',-4.259,.219,0,4.8),
    ],
  },
  {
    name:'Condensate plant above the steam main',
    host:'Cut independent shaft openings for air exhaust and smoke relief through a roof at Y = 6 m. Carry the suspended run on its own lower beam. Preserve the smoke hatch opening arc and route the recovery drain behind the service kerbs.',
    placements:[
      put('suspended-utility-smoke-pickup',.106,-.377),
      put('rooftop-plant-smoke-hatch',-4.381,-.61,0,6),
      put('rooftop-plant-acoustic-splitter',-.693,-.355,0,6),
      put('rooftop-plant-heat-recovery-core',3.216,-.441,0,6),
    ],
  },
  {
    name:'Wet trench and temporary crossing',
    host:'Limit the break below the footbridge to 3 m measured along Z. The shield sits on a separate lower trench bed, with the sump pump downstream. Stage the tamper and spoil bin back on the intact south pavement.',
    placements:[
      put('construction-temporary-footbridge',-2.341,0),
      put('construction-trench-shield',1.558,0,east,-1.34),
      put('construction-sump-pump',5.274,-.148,west,-1.34),
      put('construction-impact-tamper',.776,3.581),
      put('construction-rubble-skip',4.197,5.422,north),
    ],
  },
  {
    name:'Repair shift at the viaduct seam',
    host:'Bring a separate process hose from the grout mill to the pump. Support the work light on both jacks. Keep the cutting cart apart from the operator aisle, with the generator on the far side of the bay.',
    placements:[
      put('construction-grout-mill',-4.593,-2.309),
      put('construction-injection-pump',-1.023,-2.474),
      put('construction-floodlight-mast',3.921,-2.066,.331),
      put('construction-cutting-cart',-3.471,2.064,east),
      put('construction-generator-set',3.421,2.859,north),
      put('daily-life-water-holster',-1.297,4.041),
    ],
  },
  {
    name:'Conduit forming and cable pull',
    host:'Fix the bender to the pad beside the drum. Keep a straight approach along +Z from the payout rollers. Feed the tool cell and line reel from an isolated service outlet.',
    placements:[
      put('construction-cable-payout',-3.014,-1.515),
      put('construction-conduit-bender',1.993,-1.324),
      put('daily-life-tool-cell-cradle',3.736,.854),
      put('daily-life-extension-line',2.712,1.028),
      put('suspended-utility-tool-balancer',2.189,.463,0,.518),
    ],
  },
  {
    name:'Curtain wall changeover',
    host:'Park the lifting beam clear of the stillage. Leave the front route open for forks. Position the jack and unloaded skate near the west staging line. This layout represents tools set down before the lift.',
    placements:[
      put('construction-facade-stillage',.477,-2.813),
      put('construction-spreader-beam',1.444,2.372),
      put('construction-toe-jack',-3.571,-1.559),
      put('construction-steering-skate',-3.322,2.467,north),
    ],
  },
]
