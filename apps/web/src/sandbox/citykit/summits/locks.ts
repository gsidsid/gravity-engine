import type { Yard } from '../../urban/admiralty/works'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, trench } from './section'
import { dock, hood, runner, screen, throat } from './duct'

// West pressure lock. The apron camera can see past the partially
// lowered outer curtain to the inner two leaves and the warm vestibule.
function lock(d:Yard) {
  const x=-119
  const rear=throat(d,x,121,131.7,97.7,21.51,73.86,13,6.8,d.hull,trench)
  seat(d,d.spine,[-179,-59,72.04,82,19.76,78.24],4.43)
  for(const s of [-1,1]){
    const p=x+26*s
    pier(d,marine,[p-25.73,p+25.73,82,146.8,rear-.36,32],1.8,.62,
      {front:[[86,134.6,'shutter',1.5],[137,143.6,'view',2]]})
    runner(d,x+54.4*s,84,153,rear-.1,62.13,6.38,d.lip)
    hood(d,p,84.23,32,23)
    // Two tapered-width rails continue across the threshold up to the
    // stop shoe. A second channel takes the return chain and meltwater.
    const r=x+34*s
    seat(d,seal,[r-2.51,r+2.51,81.87,82.42,32.94,76.24],.413)
    seat(d,nickel,[r-.527,r+.527,82.36,82.72,33.12,75.88])
    if(d.mid){
      for(const y of [91,105,119]) {
        coat(d,basalt,[x+47*s-1.34,x+47*s+1.34,y-2.06,y+2.06,31.71,33.43],.47)
      }
      coat(d,rescue,[r-2.27,r+2.27,82.32,83.31,73.42,75.13],.31)
      for(const a of [43,54,65]){
        const z=a+.29*s
        seat(d,basalt,[r-2.16,r+2.16,81.92,82.51,z-.36,z+.36])
      }
    }
  }
  coat(d,trench,[-175,-63,148.44,161.25,rear-.25,60.425],4.2)
  coat(d,d.service,[-171,-67,125.87,154,56.36,64.75],1.88)
  coat(d,nickel,[-171.12,-66.88,125.04,127.31,59.59,65.23],.492)
  for(const s of [-1,1]) {
    hood(d,x+s*38,126.17,65.23,14.2)
    coat(d,s===1?d.hull:chalk,[x+s*38-6.88,x+s*38+6.88,138.24,140.21,64.68,64.98],.46)
  }
  dock(d,x,139.15,64.75,16.63,false)
  if(!d.mid)return
  for(let i=0;i<8;i++) {
    const y=128.29+3.37*i
    for(const s of [-1,1]){
      const q=x+s*31.55
      coat(d,seal,[q-18.61,q+18.61,y-.12,y+.12,64.62,64.801])
    }
  }
  for(const s of [-1,1]) {
    const j=x+44.5*s
    seat(d,basalt,[j-5.1,j+5.1,81.64,85.87,47.32,60.54],1.33)
    coat(d,rescue,[j-4.62,j+4.62,85.71,90.61,47.89,59.93],.86)
    coat(d,seal,[j-4.77,j+4.77,83.67,84.83,60.38,60.88],.14)
    if(!d.fine)continue
    for(let i=0;i<4;i++){
      const z=49.46+2.853*i
      seat(d,d.lip,[j-4.1,j+4.1,90.49,90.85,z-.18,z+.18])
    }
    coat(d,d.service,[j-2.86,j+2.86,86.31,89.47,59.867,60.176],.265)
    coat(d,cold,[j-.772,j+.772,88.73,89.08,60.11,60.24])
  }
}

// The starboard dry-air plant has two replaceable vertical cartridges.
// One is capped by the valve access, one exposes its upper vane bank.
function dryAir(d:Yard) {
  screen(d,84.3,120.7,55.7,87.43,40.87,74.2,d.hull)
  screen(d,153.6,111.35,55.4,68.21,40.77,67.21,d.lip)
  pier(d,d.service,[125.1,182.5,145.63,165.44,40.86,72.43],2.5,.71,
    {front:[[149.6,161.2,'view',1.5]]})
  runner(d,119.04,75.22,167.52,40.94,77.82,10.41,nickel)
  for(const x of [61.28,175.94]){
    coat(d,trench,[x-2.6,x+2.6,72.29,161.57,40.91,77.66],1.6)
    coat(d,rescue,[x-1.44,x+1.44,84.91,140.12,77.52,78.36],.61)
    if(!d.mid)continue
    for(const y of [83.2,112.6,141.5]){
      coat(d,marine,[x-3.45,x+3.45,y-1.12,y+1.12,77.27,78.9],.472)
      if(d.fine)coat(d,d.alum,[x-2.4,x+2.4,y-.218,y+.218,78.77,79.19],.118)
    }
  }
  for(const s of [-1,1])hood(d,119+27*s,168.16,41.21,19)
}

/** Two foundation polygons are copied literally from the flight plate
 * at ±119,−3. Their upper hangar roofs pick up every vertical riser at
 * the same y=212 transfer. Leave the lower passenger hall unobstructed. */
export function locks(d:Yard) {
  for(const s of [-1,1]){
    const x=s*119
    pier(d,basalt,[x-112,x+112,0,72,-92,86],11.38,2.13)
    const back=s<0?22:41.21
    pier(d,d.service,[x-109,x+109,72,170,-88,back],7.64,1.36,{
      rear:[[83,97,'view',9],[118,151,'return',31]],
      east:[[98,116,'office',12]],west:[[79,90],[141,155,'office',8]],
    })
    for(const t of [-1,1]){
      const j=x+t*89
      pier(d,s===t?d.hull:marine,[j-22.5,j+22.5,71.82,170.27,13,81],6.62,1.97)
      if(s===t){
        coat(d,trench,[j-14.16,j+14.16,86.42,153.64,80.63,82.72],3.51)
        coat(d,d.service,[j-13.56,j+13.56,115.29,152.98,82.52,83.53],2.89)
        dock(d,j,135,83.53,16.84,s===1)
        hood(d,j,118.44,83.53,16.67)
        screen(d,j,100.74,24.12,25.33,82.56,85.58,basalt)
      }else{
        runner(d,j,74,166.15,80.88,84.96,13.28,d.alum)
        if(d.mid)for(const a of [-1,1]){
          const q=j+a*10.54
          coat(d,seal,[q-1.76,q+1.76,80.16,161.68,80.83,82.2],1.39)
          coat(d,d.lip,[q-.67,q+.67,87.44,151.13,82.03,82.61],.37)
        }
      }
    }
    // Structural control galleries are cut into solid lintels. There
    // is no false pane across the doors, even at arrival distance.
    pier(d,s===1?d.hull:d.spine,[x-109,x+109,170,212,-87,83.93],8.64,1.34,{
      front:[[176.3,191.6,'view',12.2],[195.1,201.4,'view',38.4]],
      east:[[177.3,190.4,'view',18.7]],west:[[177.3,190.4,'view',18.7]],
      rear:[[182.76,199.52,'office',26]],
    })
    const j=x+61*s
    coat(d,marine,[j-15.7,j+15.7,173.37,193.35,78.73,84.277],2.92)
    hood(d,j,182.66,84.277,16.35,false)
    if(d.mid)for(const a of [-1,1]){
      const u=x+a*80.41
      coat(d,basalt,[u-4.33,u+4.33,196.68,204.62,83.82,85.28],1.071)
      coat(d,nickel,[u-2.49,u+2.49,197.43,203.43,85.11,85.57],.486)
    }
  }
  lock(d)
  dryAir(d)
}
