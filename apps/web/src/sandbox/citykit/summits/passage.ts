import type { Yard } from '../../urban/admiralty/works'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, trench, web } from './section'
import { hood, screen } from './duct'

/** The clear hole has 45° snipes only where the shear enters the two
 * floorplates. The front and rear stiffeners are independent weldments.
 * Nothing in the occupied storeys follows the sloping cut. */
function knees(d:Yard) {
  for(const s of [-1,1]){
    const face=(path:[number,number][]):[number,number][]=>s<0?path:
      path.map(([x,y]):[number,number]=>[-x,y]).reverse()
    web(d,marine,face([[-76,437],[-62,437],[-15,484],[-15,488],[-76,488]]),-59,56.3)
    web(d,nickel,face([[-72,445],[-63,445],[-25,483],[-25,485],[-72,485]]),55.98,62.14)
    web(d,trench,face([[-64,454],[-61,454],[-36,479],[-64,479]]),61.81,63.56)
    web(d,s<0?d.hull:d.spine,face([[-82,211.53],[-27,211.53],[-27,215],[-65,253],[-82,253]]),-46.2,48.79)
    web(d,marine,face([[-72,213],[-35,213],[-66,244],[-72,244]]),48.17,54.18)
    if(!d.mid)continue
    web(d,rescue,face([[-61,461],[-58,461],[-45,474],[-48,474]]),63.32,64.074)
    for(const x of [29.7,45.2]){
      const a=s*x
      seat(d,seal,[a-2.44,a+2.44,480.73,484.81,-53.44,53.72],.86)
    }
  }
}

export function passage(d:Yard) {
  knees(d)
  pier(d,trench,[-211.23,204.61,484,500,-65.14,65.73],10.41,1.76)
  // A long pressurised transport spine under a separately sealed cable
  // way. A cut between them admits light above the occupied gallery.
  pier(d,marine,[-96.24,74.1,500,540,-48.28,56.21],6.46,1.43,{
    front:[[505,520,'view',5],[523.72,534.4,'view',5]],
    rear:[[508.5,530.33,'office',12]],
  })
  pier(d,d.hull,[-99,78,547.5,570.48,-37.15,43.66],4.48,1.17,{
    front:[[555.13,562.88,'view',11]],
  })
  for(const x of [-71,-20,41]){
    seat(d,d.service,[x-4.39,x+4.39,539.64,548.17,-34.51,37.15],1.68)
  }
  // A steel sleeve carries the lands on each side. The cutout is
  // confined to the centre span, beneath the 582 m flight reserve.
  pier(d,d.spine,[-212.51,-83.14,499.86,574,-67.48,66.71],9.37,1.42,{
    front:[[516.47,536.14,'view',7],[542.62,554.47,'office',7]],
    rear:[[519.48,555.74,'return',25]],
    west:[[515.47,532.14,'view',12],[539,557.6,'office',12]],
  })
  pier(d,marine,[61.46,203.84,499.72,574,-66.91,62.43],8.18,1.73,{
    front:[[508,523.36,'view',10],[555,567.24,'view',7]],
    rear:[[507,524],[542,563.77,'office',12]],
    east:[[519.47,532.16,'view',12],[538.35,560.57,'return',29]],
  })
  screen(d,119.24,539.24,68.22,23.66,62.31,66.84,basalt)
  // Segmented extraction pipes below the travellers. The bright metal
  // hot rib follows the joints in the dark expansion housing.
  coat(d,basalt,[-99.1,77.65,486.37,497.51,65.32,68.18],3.17)
  coat(d,rescue,[-92.31,72.59,489.36,493.33,67.98,68.61],1.54)
  for(const x of [-73.11,-11.26,49.76]){
    coat(d,trench,[x-3.88,x+3.88,486.71,498.26,67.84,69.48],1.47)
    if(d.mid)coat(d,cold,[x-1.86,x+1.86,495.41,496.37,69.26,69.63],.25)
  }
  // The cladding at each piston knuckle follows its line of load into
  // the haunches. Keep the centre of the observation ribbon clear.
  for(const x of [-84.81,65.19]){
    coat(d,chalk,[x-8.64,x+8.64,487.47,570.29,37.14,68.34],4.32)
    coat(d,d.service,[x-3.84,x+3.84,504.71,565.76,68.19,69.11],1.6)
    if(!d.mid)continue
    for(const y of [514.21,550.72,554.8,558.88]){
      coat(d,nickel,[x-2.66,x+2.66,y-.661,y+.661,68.96,69.83],.354)
    }
  }
  // Exposed hot-water main and its two offset maintenance tracks.
  for(const z of [-19,14]) {
    seat(d,basalt,[-88.42,65.31,570.17,575.74,z-6.11,z+6.11],2.1)
    seat(d,nickel,[-88,64.52,575.56,579.36,z-4.46,z+4.46],1.81)
    if(!d.mid)continue
    for(let i=0;i<8;i++){
      const x=-77.44+i*18.81
      seat(d,i===0||i===7?marine:d.service,[x-.68,x+.68,574.28,580.61,z-6.47,z+6.47])
    }
  }
  if(!d.mid)return
  for(const x of [-50.38,24.1]){
    hood(d,x,542.14,37,13.64)
    // The hood stands on its own service riser within the pressure gap.
    seat(d,trench,[x-7.61,x+7.61,539.85,544.14,24.21,37],1.18)
  }
  for(const z of [-43.8,-11.75,23.65,47.59]){
    seat(d,basalt,[-44.8,44.8,481.79,484.52,z-2.13,z+2.13])
    if(d.fine)seat(d,nickel,[-39.7,39.7,481.54,481.98,z-.812,z+.812])
  }
}
