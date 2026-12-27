import { Y } from '../../vessel/geometry'
import { garden, socket } from './fabrication.ts'
import { stormwater } from './watershed.ts'
import { harvest } from './grow.ts'
import { bank } from './pollinators.ts'

export const gardenExamples = [
  garden('stormwater-tree-ring',[3.78,3.7,3.57],
    'Place in a plaza with surface runoff. Keep the front seat clear and allow service access to the collector.',
    [1.5,1.5,1.5,1.2],stormwater,socket('collector',[0,0,0]),socket('seat',[0,.485,1.564],Y)),
  garden('hydroponic-wall',[2.66,1.08,2.4],
    'Public herb harvest wall. Connect a recirculating supply through the base.',
    [.5,.38,1.52,.6],harvest,socket('feed',[-1.12,0,0]),socket('drain',[1.12,0,0])),
  garden('pollinator-meadow',[4,1.48,1.58],
    'Plant as a long edge facing a sunny pedestrian corridor. Leave a flight path before the nesting tubes.',
    [.62,.41,1.4,1.2],bank,socket('capillary-feed',[0,0,0])),
]
