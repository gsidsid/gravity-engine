import { part } from './part.ts'
import { bondStore } from './bondstore.ts'
import { scrip } from './scrip.ts'
import { cases } from './caseworks.ts'

export const brokers=[
  part('shopfront','bond-store',[5.943,4.951,4.476],
    'Place the broker off a transfer platform. Give the bond elevator a protected overhead bay and leave rear right delivery access and a queue line at the shutter.',
    [.573,1.929,2.113,1.417],['bond-door',[2.052,.102,-2.277],[0,0,-1]],bondStore),
  part('shopfront','scrip-exchange',[2.767,1.31,2.73],
    'Install in a guarded fare hall. Provide rear escrow access, a protected feed from the vault and a clear standing place at the payout counter.',
    [.717,1.621,1.718,.663],['safe-feed',[-.234,0,-.051],[0,-1,0]],scrip),
  part('shopfront','case-mender',[3.11,1.431,2.358],
    'Place in the attended luggage hall beside the bonded goods office. Give the workbench 1.7 m rear access to swing the lid and unpack returns.',
    [.631,1.7,1.641,.613],['repair-pad',[-1.148,0,-.047],[0,-1,0]],cases),
]
