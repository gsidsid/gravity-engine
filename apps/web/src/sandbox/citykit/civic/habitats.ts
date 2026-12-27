import { garden, socket } from './fabrication.ts'
import { cordon } from './fanWalls.ts'
import { arbor } from './vineCrossings.ts'

export { arbor }

export const verticalGardens=[
  garden('wire-espalier',[3.27,.933,2.398],'A training screen between allotments with under-bed drip supply. Pick from the open +Z side.',
    [.31,.36,1.36,.637],cordon,socket('root-water',[0,0,0])),
  garden('vine-gate',[4.034,2.09,3.57],'Keep the clear centre on the walking line. The raised beds and service valves belong outside it.',
    [.621,1.49,1.66,.461],arbor,socket('inlet',[1.549,0,0]),socket('return',[-1.549,0,0])),
]
