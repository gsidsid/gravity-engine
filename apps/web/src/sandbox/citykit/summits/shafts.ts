import type { Yard } from '../../urban/admiralty/works'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, trench, web } from './section'
import { dock, hood, runner, screen, throat } from './duct'

// A 250 m travelling lift on the lee side of the frost shield. The rails
// sit 53 m forward of the rear pressure bulkhead. Their motor pockets,
// moving cabin, counterweights and brake tracks stay at every distance.
function carrier(d:Yard) {
  const x=-142.5
  const rear=throat(d,x,348,70.53,255.74,-18.64,48.17,16,6.15,marine,seal)
  for(const s of [-1,1]){
    const q=x+s*25.44
    runner(d,q,236,461,rear-.17,38.17,5.07,nickel)
    const guide=q-s*4.15
    seat(d,basalt,[guide-1.28,guide+1.28,230.3,464,-16.54,-8.13])
    seat(d,d.service,[q-2.39,q+2.39,359,432.86,23.71,43.21],1.33)
    coat(d,rescue,[q-1.73,q+1.73,388.31,423.61,43.07,43.87],.94)
    // Headstock ropes into the two lifting lugs. They come down the
    // open shaft in front of the guide beams, clear of the shutter.
    for(const j of [-1,1]) {
      const u=x+s*15.37+j*1.27
      seat(d,j<0?nickel:basalt,[u-.43,u+.43,331.27,448.82,23.341,24.21])
    }
    coat(d,basalt,[q-1.73,q+1.73,250.72,288.51,35.75,43.35],1.137)
    if(!d.mid)continue
    for(const h of [257,337,366,400,433]) {
      const a=q-s*3.46
      coat(d,s===1?d.hull:d.spine,[a-2.59,a+2.59,h-.838,h+.838,-17.35,16.31],.317)
    }
  }
  coat(d,basalt,[x-25.42,x+25.42,445,461.37,-17.27,44.21],3.8)
  screen(d,x,453.06,28,13.73,44.05,47.17,trench)
  // The maintenance cabin rides on a separate load frame. Its wall is
  // cut for two lights and a weather shutter below the operator.
  coat(d,d.spine,[x-26,x+26,275.41,283.67,-12.24,45.97],2.846)
  pier(d,marine,[x-21.63,x+21.63,283.67,326.4,-9.57,44.84],3.83,.911,
    {front:[[287.3,308,'shutter',2.3],[312,322,'view',1.2]]})
  coat(d,d.hull,[x-24.1,x+24.1,326.4,334.71,-8.81,46.29],2.19)
  coat(d,rescue,[x-19.97,x+19.97,277.1,281.56,45.89,46.59],1.17)
  hood(d,x,330.37,46.29,21.72,true)
  if(!d.mid)return
  for(const s of [-1,1]){
    const u=x+s*17.31
    coat(d,d.lip,[u-1.01,u+1.01,284,317.36,44.1,45.85],.57)
    coat(d,cold,[u-.665,u+.665,289,300.21,45.69,46.28],.262)
  }
  // The bottom landing is partly in shadow. A small sacrificial bumper
  // stands proud of the gate, beyond the reach of the moving cabin.
  coat(d,trench,[x-28.31,x+28.31,217.19,226.44,38.54,62.57],2.2)
  for(const s of [-1,1])hood(d,x+16*s,221.76,62.57,13.62,false)
}

function west(d:Yard) {
  pier(d,d.hull,[-218.4,-177,212,484,-74,73],6.2,1.84,{
    front:[[245,281,'return',3],[370,387],[391,400],[444,457]],
    west:[[251,265,'view',18],[308,329,'office',12],[332,350,'view',12],[407,469,'return',41]],
    rear:[[265,302,'return',5],[382,399]],
  })
  pier(d,marine,[-108,-64,212,484,-67,71.74],6.51,1.53,{
    east:[[286,307,'office',16],[391,403],[418,429]],
    rear:[[243,269,'office',4],[354,408,'return',7]],
  })
  pier(d,basalt,[-191.3,-92.83,211.88,484.27,-76.27,-18],5.17,.912,{
    rear:[[236,271,'return',15],[293,306],[357,378,'office',5],[422,438,'view',20]],
  })
  carrier(d)
  const j=-85.7
  // A continuous porcelain jacket covers the inner shear wall. There
  // are real scuppers between its courses. The paired low strips locate
  // the freight lane for the operators at the lower landing.
  for(const [a,b] of [[221,352.49],[355.42,456.2]]){
    coat(d,chalk,[j-12.87,j+12.87,a,b,71.44,74.81],4.72)
    coat(d,basalt,[j-5.68,j+5.68,a+5.74,b-5.74,74.46,75.21],2.17)
    runner(d,j,a+7.63,b-7.63,75.04,76.86,6.49,d.lip)
  }
  coat(d,rescue,[-209.25,-186.47,306.21,337.61,72.72,74.18],3.49)
  dock(d,-197.86,322,74.18,13.77,false)
  if(!d.mid)return
  for(const x of [-213.1,-182.18]) {
    coat(d,basalt,[x-1.72,x+1.72,230.14,472.21,71.24,74.64],.89)
    if(!d.fine)continue
    for (const y of [271,299,357,416,445]) {
      coat(d,nickel,[x-1.27,x+1.27,y-.43,y+.43,74.53,74.957])
    }
  }
}

// Starboard flight control. Separate risers leave a tall slot of visible
// sky for pressure relief. A small cross passage serves the bearing crews.
function east(d:Yard) {
  pier(d,chalk,[62,101,212,484,-72.73,73.2],6.47,1.44,{
    front:[[237,253],[321,358,'return',6],[395,406],[411,422]],
    east:[[288,310,'office',29],[373,385,'view',16]],
    rear:[[281,318,'office',4],[375,388]],
    west:[[318,341,'office',26],[379,394,'view',13]],
  })
  pier(d,marine,[134,208,212,484,-69.6,61.4],8.4,1.74,{
    front:[[229,275,'return',8],[295,311],[315,331,'office'],[337,346],[423,439],[444,464,'office']],
    west:[[278,302,'office',27],[362,379],[431,445,'view',24]],
    rear:[[268,282,'view',5],[346,393,'return',4],[451,470]],
    east:[[403,416,'view',14],[419,436,'office',14],[449,470,'return',12]],
  })
  pier(d,d.hull,[197,218.72,211.8,397.35,-44,37.93],4.17,1.09,{
    east:[[239,256,'office',8],[314,341,'return',19],[370,384]],
  })
  coat(d,d.spine,[89,145,227.42,246.73,-60.14,53.63],4.27)
  pier(d,basalt,[90,144,442.41,459.73,-46,31.53],2.41,.74,{front:[[446.23,454.17,'view',12.4]]})
  // Three staggered guide rails pass behind the occupied cross passage.
  for(const x of [122.2,125.46,128.72]) {
    seat(d,x<123?nickel:d.service,[x-1,x+1,244,446,12.41,15.81],.42)
    if(!d.mid)continue
    for(const y of [263.14,302.57,364.26,417.66]){
      seat(d,basalt,[x-1.36,x+1.36,y-.942,y+.942,11.53,16.45])
    }
  }
  // A sacrificial pale blade juts from the otherwise blue dispatch
  // rooms. Its stepped lower end stops above the outside compressor.
  web(d,d.hull,[[192,224],[204,224],[215,235],[215,383],[207,391],[192,391]],53.56,67.91)
  runner(d,201.41,237,378.94,67.81,70.97,9.1,d.spine)
  coat(d,d.service,[145.44,185.67,363.83,408.18,60.83,65.11],4.23)
  dock(d,165.56,388.7,65.11,23.13,true)
  hood(d,165.56,370.27,65.11,26.72)
  if(!d.mid)return
  for(const y of [289.37,353.44,416.28]) {
    coat(d,nickel,[141.66,193.67,y-.847,y+.847,60.97,62.64],.484)
    if(!d.fine)continue
    for(const x of [148.77,172.67,189.5]){
      coat(d,seal,[x-1.54,x+1.54,y-.65,y+.65,62.43,62.99],.384)
    }
  }
}

export function shafts(d:Yard) {
  west(d)
  east(d)
}
