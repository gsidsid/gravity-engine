import { asset, type CityAsset } from '../asset.ts'
import { chargeSeat, shoe } from './overhead/contact.ts'
import { marine } from './overhead/drum.ts'
import { polarFeed } from './overhead/pantograph.ts'
import { slip } from './overhead/saddle.ts'

import { ashSeat } from './overhead/breech.ts'
import { rainAsh } from './overhead/auger.ts'
import { frostAsh } from './overhead/frostline.ts'
import { dryAsh } from './overhead/dryline.ts'

import { soundMount } from './overhead/wave.ts'
import { reedBank } from './overhead/reeds.ts'
import { lineArray } from './overhead/stack.ts'
import { chopper } from './overhead/rotor.ts'

export const overhead: CityAsset[] = [
  asset(
    'suspended-utility',
    'utility-foundry-gantry-charge',
    [3.68, 1.744, 5.88],
    {
      mount: 'suspended',
      underside: 2.78,
      clearance: [0.33, 0.65, 1.14, 0],
      use: 'Hang from the freight soffit at 5.88 m. Put the vehicle receiver below the offset charge shoe and keep the front open for a lift. Allow 2.60 m for through traffic.',
      sockets: [
        { name: 'ceiling-feed', at: chargeSeat(-1), normal: [0, 1, 0] },
        { name: 'ceiling-return', at: chargeSeat(1), normal: [0, 1, 0] },
        { name: 'collector', at: shoe, normal: [0, -1, 0] },
      ],
    },
    (w, theme, fine) => {
      if (theme === 'alpine') marine(w.g, fine)
      else if (theme === 'ice') polarFeed(w.g, fine)
      else slip(w.g, fine)
    },
  ),
  asset(
    'suspended-utility',
    'utility-foundry-cinder-shunt',
    [7.68, 2.72, 6.88],
    {
      mount: 'suspended',
      underside: 3.76,
      clearance: [0, 0.57, 1.14, 0],
      use: 'Bridge a 7.68 m utility slot. Both 300 mm bores centre on y 5.55 m and z −0.066 m. Register the flanges by their upper rims. Reserve the front for maintenance and keep vehicles below 3.60 m.',
      sockets: [
        { name: 'sling-left', at: ashSeat(-1), normal: [0, 1, 0] },
        { name: 'sling-right', at: ashSeat(1), normal: [0, 1, 0] },
        { name: 'inlet-rim', at: [-3.84, 5.77, -0.066], normal: [-1, 0, 0] },
        { name: 'outlet-rim', at: [3.84, 5.77, -0.066], normal: [1, 0, 0] },
      ],
    },
    (w, theme, fine) => {
      if (theme === 'alpine') rainAsh(w.g, fine)
      else if (theme === 'ice') frostAsh(w.g, fine)
      else dryAsh(w.g, fine)
    },
  ),
  asset(
    'suspended-utility',
    'utility-foundry-district-sounder',
    [5.76, 3.66, 7.22],
    {
      mount: 'suspended',
      underside: 4.06,
      clearance: [0.67, 0.81, 1.78, 0],
      use: 'Straddle a transit cut with the sounder below a 7.22 m soffit. Aim +Z along the approaches, leave room to pull the drivers forward and keep the lane below 3.90 m clear.',
      sockets: [
        { name: 'left-hanger', at: soundMount(-1), normal: [0, 1, 0] },
        { name: 'right-hanger', at: soundMount(1), normal: [0, 1, 0] },
      ],
    },
    (w, theme, fine) => {
      if (theme === 'alpine') reedBank(w.g, fine)
      else if (theme === 'ice') lineArray(w.g, fine)
      else chopper(w.g, fine)
    },
  ),
]
