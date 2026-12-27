import { Y } from '../../vessel/geometry'
import { garden, socket } from './fabrication.ts'
import { rill } from './culvert.ts'
import { catchment } from './interception.ts'
import { fissure, verge } from './curbGardens.ts'
import { quarry } from './faultGardens.ts'
import { stockTree } from './transplant.ts'

export const edges=[
  garden('parapet-seam',[2.65,.94,.971],'A planted infill between a retaining wall and the paved walk. Align length across the street.',[.46,.22,.74,.37],fissure,socket('weir',[0,0,0])),
  garden('open-rill',[1.777,3.47,1.131],'A sunken interception strip. Direct roof runoff toward the near grille.',[.49,.44,.74,.33],rill,socket('inlet',[0,.2215,1.258],Y),socket('drain',[0,0,-1.318])),
  garden('fracture-bed',[2.269,2.258,1.13],'Stone pockets over a warm inspection well. Keep the outlet side accessible.',[.43,.41,.75,.56],quarry,socket('well',[0,0,0])),
  garden('junction-verge',[3.35,1.76,1.11],'Curve around a junction opening toward local −Z. Both ends carry feeder openings.',[.43,.38,.67,.46],verge,socket('feed',[0,0,.201])),
  garden('nursery-rootball',[1.927,1.96,2.43],'Tree on a moving skid. Keep the paired fork channels open until transplanting.',[.58,.42,1.18,.42],stockTree,socket('centre-skid',[0,0,0])),
  garden('runoff-basket',[1.427,1.427,.821],'Place beneath a downpipe. Keep the circular strainer accessible for leaf removal.',[.69,.58,.78,.61],catchment,socket('downpipe',[0,.294,0],Y),socket('drain',[0,0,0])),
]
