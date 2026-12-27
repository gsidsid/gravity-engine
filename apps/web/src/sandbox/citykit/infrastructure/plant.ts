import { X, Z } from '../../vessel/geometry.ts'
import { asset } from '../asset.ts'
import { down, signs, socket } from './stock.ts'
import { condenser } from './roofs/packs.ts'
import { cyclone } from './roofs/separators.ts'
import { heliostat } from './roofs/arrays.ts'

export const plant = [
  asset('rooftop-plant','rooftop-plant-counterflow-condenser',[4.35,2.28,2.27],{
    mount:'roof', use:'Set over a structural beam pair. Keep the exhaust cones clear of windows and adjacent decks.',
    clearance:[.51,.75,1.11,2.47],
    sockets:[
      socket('liquid',[-2.051,.672,1.039],Z),socket('vapour',[2.051,.672,1.039],Z),
      ...signs.flatMap(s=>signs.map(b=>socket('isolator-'+(s<0?'l':'r')+(b<0?'b':'f'),[s*1.718,0,b*.676],down))),
    ],
  },condenser),
  asset('rooftop-plant','rooftop-plant-cyclone-trap',[3.28,1.97,4.66],{
    mount:'roof', use:'Face the bin toward a service walkway. Connect the rectangular intake on the right and vent upwards.',
    clearance:[.86,.45,1.32,1.86],
    sockets:[socket('intake',[1.4145,3.374,.376],X),socket('hopper',[-.241,0,-.118],down)],
  },cyclone),
  asset('rooftop-plant','rooftop-plant-selective-heliostat',[4.56,2.93,3.23],{
    mount:'roof', use:'Place on a flat curb with an unobstructed sunward arc. Allow the azimuth table to turn.',
    clearance:[.58,1.435,1.435,.831],
    sockets:[socket('azimuth-foot',[0,0,0],down)],
  },heliostat),
]

