import type { Yard } from '../../../urban/admiralty/works'
import { approachHall } from './approach'
import { machine } from './plant'
import { escape } from './stairs'

export { approachHall }
export { cutSlab, girder, loadingFace, shaftFace } from './openings'

export function freightBank(d:Yard) {
  machine(d)
  escape(d)
  approachHall(d,'lower')
  approachHall(d,'upper')
}
