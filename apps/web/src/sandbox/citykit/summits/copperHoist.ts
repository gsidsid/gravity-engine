import type { Yard } from '../../urban/admiralty/works'
import { basalt, coat, nickel, seal, seat, trench } from './section'
import { throat } from './duct'
import { alloy, bloom, brick, casting, fired, oil, slag } from './copperCast'

// The two skips run on the outside of the furnace. The independent
// lifting well between them stays open. All fittings lie in the depth
// of the old insulated jacket, between the pier and the armour lip.
export function hoist(d:Yard,x:number,west:boolean) {
  const {t,mid,fine}=d
  const a=throat(d,x,249.185,56.67,183.45,54.11,73.83,8.72,4.39,slag,seal)
  const y=west?207.63:260.82
  const pulley=311.83,n=fine?28:mid?20:12
  // Two rail webs with a machined running edge. The spring shoes wrap
  // around the rail heads where the skip is actually parked.
  for(const s of [-1,1]){
    const u=x+18.81*s
    coat(d,basalt,[u-2.26,u+2.26,166.81,328.33,a-.29,63.71],1.23)
    coat(d,alloy,[u-1.16,u+1.16,168.14,326.11,63.38,66.81],.57)
    for(const v of [y-14.62,y+14.62]){
      coat(d,bloom,[u-3.88,u+3.88,v-4.52,v+4.52,63.89,72.39],1.64)
      if(mid)coat(d,nickel,[u-2.36,u+2.36,v-.843,v+.843,72.11,72.94],.41)
    }
    if(!mid)continue
    for(const h of [185.12,236.58,293.84]){
      if(Math.abs(y-h)<19.7)continue
      const b=u+3.34*s
      coat(d,slag,[b-2.35,b+2.35,h-3.49,h+3.49,a-.16,68.59],1.11)
      if(fine)coat(d,d.lip,[b-.87,b+.87,h-1.87,h+1.87,68.38,69.36],.44)
    }
  }
  // A grooved sheave carried between a rear bearing and the overhead
  // motor case. The two falls enter the top of the lifting yoke.
  t.pipe(oil,[x,pulley,a-.27],[x,pulley,59.74],13.86,n)
  t.pipe(bloom,[x,pulley,59.13],[x,pulley,65.38],11.43,n)
  t.pipe(alloy,[x,pulley,65.14],[x,pulley,66.48],12.27,n)
  t.pipe(trench,[x,pulley,66.27],[x,pulley,67.15],9.81,n)
  t.pipe(d.feature,[x,pulley,66.91],[x,pulley,72.67],4.72,n)
  for(const s of [-1,1]){
    const q=x+11.82*s
    t.pipe(nickel,[q,y+21.47,62.08],[q,pulley+.71,62.08],.97,12)
    coat(d,d.service,[q-2.04,q+2.04,y+19.15,y+24.51,59.51,66.37],1.13)
  }
  casting(d,fired,x,316.22,337.14,45.66,55.11,77.57,5.78,1.46)
  casting(d,oil,x,160.26,177.89,45.27,55.02,75.29,4.81,1.68)
  coat(d,d.feature,[x-13.25,x+13.25,170.55,173.28,74.95,76.21],.91)

  casting(d,slag,x,y-19.63,y+20.73,34.41,60.22,72.09,5.36,1.36)
  coat(d,alloy,[x-14.89,x+14.89,y+18.38,y+22.61,59.19,72.84],1.15)
  if(west){
    // Laminated iron ballast. Retainers bear on both ends of the stack.
    for(let j=-2;j<=2;j++){
      const h=y+j*6.19
      coat(d,j===1?brick:bloom,[x-14.18,x+14.18,h-2.79,h+2.79,71.81,75.66],1.15)
    }
    for(const s of [-1,1]){
      const q=x+s*8.75
      coat(d,oil,[q-1.76,q+1.76,y-16.73,y+16.73,74.92,77.39],.83)
    }
  }else{
    // A separate discharge door, held shut by a pair of sliding dogs.
    casting(d,brick,x,y-15.96,y+14.58,29.31,71.87,76.41,4.97,1.21)
    for(const s of [-1,1]){
      const q=x+s*10.06
      coat(d,d.feature,[q-2.11,q+2.11,y-15.37,y-6.18,75.05,77.53],1.23)
      if(mid)coat(d,slag,[q-1.31,q+1.31,y-12.43,y-10.53,77.27,77.83],.47)
    }
  }
  if(!mid)return
  coat(d,seal,[x-14.07,x+14.07,323.38,331.87,77.27,77.99],1.67)
  for(let i=-2;i<=2;i++){
    const q=x+i*4.81
    coat(d,d.lip,[q-1.25,q+1.25,324.21,331.05,77.76,78.31],.86)
  }
  if(fine)for(const s of [-1,1]){
    const q=x+s*6.98
    t.pipe(alloy,[q,pulley,66.98],[q,pulley,68.54],1.11,12)
  }
}

// Mate to the open west berth at (-91.289, 72.865, 141.335).
// Cantilever the nose past the fixed floor on two captive runners,
// below the spreader, above the inspection rail and clear of the bins.
export function shuttle(d:Yard) {
  const x=-91.289
  for(const s of [-1,1]){
    const q=x+s*13.64
    seat(d,trench,[q-2.11,q+2.11,69.28,73.41,129.03,148.47],.84)
    coat(d,d.feature,[q-1.76,q+1.76,70.28,72.28,148.19,148.91],.48)
    const u=x+s*18.04
    seat(d,oil,[u-1.42,u+1.42,72.94,75.89,128.51,147.69],.79)
  }
  seat(d,basalt,[x-18.71,x+18.71,72.49,73.94,128.39,148.16],1.94)
  seat(d,seal,[x-16.29,x+16.29,73.71,74.16,128.96,147.34],.91)
  for(let i=0;i<6;i++){
    const z=130.42+i*3.02
    if(d.mid)d.t.pipe(i===5?bloom:alloy,[x-16.71,74.39,z],[x+16.71,74.39,z],.894,12)
    else seat(d,alloy,[x-16.32,x+16.32,73.88,75.16,z-.73,z+.73])
  }
  coat(d,fired,[x-10.16,x+10.16,71.34,73.82,147.63,148.89],.84)
}
