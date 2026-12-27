import { metal } from '../../port/metalwork'
import type { Job } from './fabrication.ts'
import { blue, fir, fired, green, iron, salt, verdigris } from './viaductWorks.ts'
import { cast, gun } from '../mobility/machining.ts'

// Two 16-riser flights. The sixteenth tread belongs to the next landing.
export const base=.048, mid=2.648, high=5.248
export const rise=.1625, run=.278, toe=1.80, turn=toe-15*run, lane=1.18
export const jacket=metal.enamel(0x46504e)
export const concrete=metal.grit(0x73685a)
export const flange=metal.satin(0x494c48)
export const stripe=metal.enamel(0xba8c48)
export const trace=metal.optic(0xe99855)
export const seal=metal.elastic(0x24282a)
export const rain=metal.satin(0x806652)
export const duct=metal.satin(0x78858a)
export const core=metal.carbon(0x38373a)
export const tile=metal.grit(0x746354)

export function stocks({ice,dry,fine}:Job) {
  return {
    frame:ice?blue:dry?iron:green,
    cover:ice?salt:dry?fired:fir,
    trim:ice?duct:dry?cast:verdigris,
    grip:ice?seal:dry?gun:fir,
    cut:fine?.011:0,
  }
}
