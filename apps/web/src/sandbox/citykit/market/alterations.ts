import { part } from './part.ts'
import { stitchHouse } from './stitchhouse.ts'
import { cobbler } from './lasts.ts'
import { dye } from './dyer.ts'

export const alterations=[
  part('shopfront','stitch-loft',[5.237,4.313,3.788],
    'Place in a cloth market with a rear loading aisle. Bring rolls through the left door, collect hems from the front right.',
    [.47,1.69,1.59,.86],['cloth-delivery',[-1.568,.102,-1.957],[0,0,-1]],stitchHouse),
  part('shopfront','sole-repair',[3.087,1.454,2.184],
    'Fit to a transit underpass opening with room behind for a repair stool. Leave the press side open for pickup.',
    [.412,1.239,1.411,.57],['sole-stud',[0,0,-.088],[0,-1,0]],cobbler),
  part('shopfront','dye-house',[3.43,1.617,2.347],
    'Insert in a drained textile arcade. Preserve exhaust space over the rollers, service access at rear and a glazed public approach.',
    [.52,1.39,1.51,.57],['dye-waste',[0,0,.076],[0,-1,0]],dye),
]
