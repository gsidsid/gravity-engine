import { part } from './part.ts'
import { bulletin } from './broadcast.ts'
import { readerStand } from './fieldMaps.ts'
import { archive } from './manuals.ts'
import { atlas } from './chartCases.ts'
import { charger } from './workshopPower.ts'
import { lineReel } from './cordReels.ts'

export const personal=[
  part('daily-life','traffic-receiver',[.522,.321,.513],
    'Set a tuned receiver beside the bunk. Leave room for its hinge and aerial.',
    [.139,.073,.351,.49],['desk',[0,0,0],[0,-1,0]],bulletin),
  part('daily-life','field-folio',[.697,.415,.489],
    'Orient the open route book toward a work stool. Reserve light above the reading ledge.',
    [.137,.129,.31,.388],['board',[0,0,0],[0,-1,0]],readerStand),
  part('daily-life','maintenance-binders',[.794,.522,.558],
    'Place one row of repair references on a shelf and keep its latch and stops accessible.',
    [.162,.032,.412,.237],['shelf',[0,0,0],[0,-1,0]],archive),
  part('daily-life','chart-quiver',[.496,.361,.837],
    'Park rolled charts by a drawing bench. Reserve vertical withdrawal above the tallest sheet.',
    [.121,.06,.219,.763],['tray',[0,0,0],[0,-1,0]],atlas),
  part('daily-life','tool-cell-cradle',[.434,.36,.662],
    'Park a charged personal tool cell beside a low-voltage outlet with handle clearance above.',
    [.117,.146,.27,.532],['dock',[0,.117,.032],[0,1,0]],charger),
  part('daily-life','extension-line',[.464,.482,.559],
    'Stow the hand-wound service reel under a workbench with clearance for the cranking hand.',
    [.22,.134,.42,.211],['foot',[0,0,0],[0,-1,0]],lineReel),
]
