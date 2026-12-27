import { retaining } from './escarpment.ts'
import { mycelium } from './nurseLog.ts'
import { tumbler } from './digesters.ts'
import { mist } from './cloudHarvest.ts'
import { garden, socket } from './fabrication.ts'

export { tumbler }

export const reclaimed=[
  garden('compost-tumbler',[2.344,1.381,1.57],'A side-cranked mixing barrel. Preserve the swing radius on +X. The loading hatch opens toward +Z.',
    [.836,.428,1.553,.491],tumbler,socket('drain',[-.069,0,-.043])),
  garden('bracket-log',[2.116,1.506,1.047],'Hardwood decomposition bed in a damp undercroft or shaded courtyard.',
    [.411,.317,.743,.687],mycelium,socket('drain',[0,0,0])),
  garden('retaining-lifts',[3.235,1.914,1.844],'Terrace the exposed edge of a sloping embankment. Maintain the roots and drippers from +Z.',
    [.67,.18,1.134,.711],retaining,socket('retention-bolt',[.741,0,-.681])),
  garden('mist-harp',[2.761,1.172,3.462],'Face across prevailing fog. Leave room to tension the mesh from behind and inspect its outlet from +Z.',
    [.427,.741,1.137,.541],mist,socket('outlet',[-.729,0,0])),
]
