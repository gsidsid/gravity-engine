// Outdoor handling plant. The cast frames, hydraulic brightwork and
// moulded seals use the same finish families as the terminal's pressure
// doors. Only the optical glass and specialised stock need their own masks.
import { Y, Z, type Coating, type Axes } from '../../vessel/geometry'
import type { Region } from '../engineering'

export const across: Axes = [Z, Y, [-1, 0, 0]]
export const web: Coating = [0x41494e, 0.442, 21],
  steel: Coating = [0x747979, 0.382, 21],
  rim: Coating = [0xa5a199, 0.298, 21],
  seal: Coating = [0x181e20, 0.682, 22],
  chrome: Coating = [0x8d9797, 0.231, 24],
  tread: Coating = [0x494b46, 0.594, 54],
  glass: Coating = [0x304851, 0.129, 50],
  caution: Coating = [0xecad41, 0.414, 51],
  serial: Coating = [0x1c2527, 0.44, 52],
  voltage: Coating = [0xe9ab43, 0.486, 53],
  wire: Coating = [0x464744, 0.436, 55],
  cladding: Coating = [0x767975, 0.58, 32],
  intake: Coating = [0x373c3c, 0.52, 33],
  lamp: Coating = [0xd2f1ff, 0.27, 7],
  amber: Coating = [0xff9223, 0.32, 7],
  stop: Coating = [0xff3e17, 0.44, 6],
  rubber: Coating = [0x292a27, 0.73, 22],
  brass: Coating = [0xc09a69, 0.299, 21]

export const fleet: Record<Region, { paint: Coating; trim: Coating; pier: Coating; floor: Coating }> = {
  alpine: {
    paint: [0xcf8138, 0.383, 21],
    trim: [0xbcbeb5, 0.373, 21],
    pier: [0x606766, 0.441, 21],
    floor: [0x666960, 0.77, 56],
  },
  ice: {
    paint: [0xc8d3d7, 0.381, 21],
    trim: [0xcc5027, 0.404, 21],
    pier: [0x566d7c, 0.42, 21],
    floor: [0x656e73, 0.757, 56],
  },
  badlands: {
    paint: [0xb05b39, 0.502, 21],
    trim: [0xddb47f, 0.471, 21],
    pier: [0x75695b, 0.537, 21],
    floor: [0x726559, 0.801, 56],
  },
}
