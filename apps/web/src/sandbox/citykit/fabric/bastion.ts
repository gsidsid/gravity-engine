import type { V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, sides, ink, zinc, bronze, rib } from '../../urban/admiralty/works'
import { type Panel, pad, jamb, slab, rooms, intake, legend, beacon, screw,
  cast, treated, clinker, safety, lamp, weld, terracotta, identity, recess } from './armour.ts'

const dust=metal.grit(0x71645b)
const dense=metal.grit(0x484644)
const blast=metal.enamel(0x584139)
const anodised=metal.satin(0x97897e)

// Ground pneumatic / heat exchange floor of the ore terminal. The
// whole outboard arm is carried on the pier below; a slot in the upper
// part is occupied by the lift motors, dust dampers and three feed mains.
export function pressure(d:Yard) {
  const {box,mid,fine,t}=d
  // The upper and lower slabs stop on opposite sides of the process
  // floor. Keep the opening deep enough to see the three duct layers.
  pad(d,146,-4,221,224,109,192,17.82,dense,2.834)
  pad(d,139,-2,238,241,111.283,132.713,18.17,cast,3.641)
  pad(d,152,-9,234,227,192,207.68,23.16,clinker,3.121)
  slab(d,[147,156,242,91,[3,22,9,3]],104,112,cast,1.79)
  // A vertical lift cheek ties the upper and lower decks into the
  // tower. Its rear edge reaches through the second core.
  slab(d,[59.5,149.75,58,173.5,[9.946,13.564,7.87,2.86]],43,137.7,dust,1.474,d.lip)
  slab(d,[250.61,151.5,47.6,87,[11.54,20.46,4.75,6.32]],59,136.4,clinker,1.47,d.lip)
  slab(d,[60,61.02,52,18.043,2.981],58.442,136.42,treated,.93)
  // The clearance over the passenger roof is a usable maintenance
  // slot, with a shuttered lift car behind it.
  const frame:Panel=[156.8,163.76,154.69,77.16,[8.87,18.46,11.63,3.221]]
  jamb(d,frame,109.686,33.467,8.47,clinker)
  slab(d,[157,162.1,139.314,64.47,7.35],110,114.412,recess)
  for(const s of sides){
    const x=158.16+58.43*s
    slab(d,[x,164.679,11.58,58.63,2.48],113,133.14,blast,1.981)
    if(mid){
      for(const k of [-1,0,1])
        intake(d,x,166.46+14.31*k,133.04,8.05,10.243,7,anodised)
      for(const a of sides)box(weld,x+4.837*a,164.9,132.97,.796,48.87,1.441)
    }
  }
  // Two banks are offset to leave an uninterrupted hoist well.
  const plant:Panel=[172.74,164.2,67.7,47.8,[6,10,4,3]]
  slab(d,plant,113.87,119.169,treated,1.247)
  for(const k of [0,1]){
    const y=150.09+k*16.347
    intake(d,171.99,y,119.068,56.8,14.246,7+k*3,k?d.hull:weld)
    if(mid){
      const u=170.69+k*5
      slab(d,[u,y+4.86,7.096,6.393,1.18],118.842,122.414,clinker,.464)
      box(d.feature,u,y+4.67,122.455,4.27,1.164,.746)
    }
  }
  slab(d,[173,180.48,62.23,13.16,1.72],118.77,119.543,cast)
  box(cast,173,174.56,120.51,60.677,1.16,3.153)
  box(cast,173,186.261,120.53,60.734,1.327,3.166)
  rooms(d,173,180.48,121.14,61,12.77,14)
  for(let i=0;i<3;i++){
    const x=114+i*8.02
    const z=122.08+(i===1?4.21:0)
    const radius=i===0?3.37:2.714
    const n=fine?28:mid?20:12
    t.pipe(i===0?bronze:weld,[x,132,z],[x,196,z],radius,n)
    if(mid)for(const y of [141.179,158.64,181.48]){
      t.pipe(rib,[x,y-1.12,z],[x,y+1.12,z],radius*1.222,n)
      box(ink,x,y,117.02,5.513,3.74,12.01)
      if(fine)t.pipe(zinc,[x,y+.114,z],[x,y+.549,z],radius*1.241,n)
    }
  }
  slab(d,[144.78,126.83,131.53,13.073,[2.125,4.2,.34,1.47]],109.419,144.14,dense,1.118)
  slab(d,[158.13,197.647,164.24,17.437,[2.96,7.293,.753,2.168]],98.935,145.82,dust,2.75,d.lip)
  // Segmented ceramic armour returns only down the hot side. Large
  // unbroken strips of cast wall remain between the control openings.
  intake(d,59,216,137.599,37.04,14.68,8,cast)
  for(const [x,y,z]of [[39,236.46,115],[257,194.75,117],[206,207.49,71]]){
    beacon(d,x,y,z,1.335)
  }
  if(!mid)return
  plateNumber(d)
  legend(d,'HEAT EXCHANGE',138.442,197.55,145.849,94.18,7.15)
  slab(d,[202,197.39,21.1,8.13,.92],145.627,146.21,cast,.231)
  for(let j=0;j<4;j++) {
    const x=196.08+3.64*j
    box(j===1?lamp:terracotta,x,197.491,146.231,2.461,3.917,.29)
  }
  for(let i=0;i<4;i++) {
    const y=81.13+i*15.846
    slab(d,[57.12,y,34.32,15.23,[1.156,3.32,1,1]],137.55,139.62,
      i===2?d.hull:clinker,.601)
    if(i===1||i===3)intake(d,57.12,y,139.52,23.28,7.43,6)
    else if(fine)for(const s of sides)for(const q of sides)
      screw(d,57.12+13.17*s,y+q*5.09,139.61,.439)
  }
  slab(d,[82.868,134.41,6.341,86.337,1.836],137.135,140.547,cast,.324)
  for(let i=0;i<7;i++){
    box(i===2?safety:weld,82.864,103.171+i*10.275,140.553,4.18,7.984,.59)
  }
  intake(d,249.129,151.413,136.272,21.15,39.273,17)
  slab(d,[249.924,183.897,28,14.244,2.798],135.479,138.99,blast,.613)
  legend(d,'PURGE',249.924,184.388,139.001,20.29,5.35,lamp)
  const a:V=[92.637,142.511,139.619],b:V=[202,142.511,139.619]
  for(const x of [99.823,144.765,187.79])box(clinker,x,137.568,135.436,4.24,10.477,11.773)
  t.beam(ink,a,b,1.81,7.93)
  for(let j=0;j<13;j++){
    const x=95.258+j*8.719
    box(weld,x,144.961,143.447,.444,3.41,.531)
    if(fine){
      box(terracotta,x,142.246,143.52,2.61,.865,.403)
      box(zinc,x,142.432,143.742,1.783,.218,.227)
    }
  }
  for(const y of [144.713,146.37])box(weld,147.639,y,143.43,107.82,.29,.437)
}
// West sorting floor. A double-depth transhipment doorway between two
// independent pressure lobbies. The left shutter is closed for service.
// The right is half open over the conveyor line and mezzanine above.
function berth(d:Yard,x:number,open:boolean) {
  const {t,box,mid,fine}=d
  const h=open?19.61:0
  const frame:Panel=[x,90.45,83.1,48.12,[2.87,2.87,8.175,8.175]]
  slab(d,[x,90,82,46.61,4.81],99.72,104,ink)
  jamb(d,frame,101.7,33.12,3.93,clinker)
  slab(d,[x,90.629+h*.5,74.86,41.44-h,1.735],106.26,129.7,open?cast:blast,1.186)
  if(open){
    // Floor of the recessed dock. The hanging spreader is carried by
    // a transverse rail from the workface to the open loading edge.
    slab(d,[x,70.874,78.45,3.983,.614],101.692,141.335,weld,.477)
    slab(d,[x,85.26,63.71,7.83,1.526],102,107.6,cast)
    rooms(d,x,85.311,109.6,60.73,7.21,21)
    for(const s of sides){
      box(cast,x+22.49*s,85.24,124.31,2.16,2.83,37.29)
      box(lamp,x+22.49*s,83.952,128.41,1.081,.37,10.835)
      box(safety,x+22.49*s,84.861,141.243,3.849,3.735,3.418)
    }
    if(mid){
      box(dense,x,82.539,138.281,48.374,2.691,2.314)
      for(const s of sides){
        const u=x+s*12.75
        t.pipe(zinc,[u,78.353,138.281],[u,82.086,138.281],.31,8)
        box(weld,u,78.06,138.28,2.832,1.294,2.07)
      }
      box(safety,x,77.746,138.224,28.03,.871,2.163)
      for(let j=0;j<4;j++){
        const x0=x-30.29+j*12.42
        pad(d,x0,118.299,10.76,18.57,72.741,77.2+(j===2?2.45:0),1.4,[dense,terracotta,d.hull,weld][j],.31)
        if(fine)for(const s of sides)
          box(cast,x0+3.39*s,74.667,127.413,.616,3.481,.691)
      }
    }
  }
  if(!mid)return
  const base=70.167+h
  const rows=open?4:7
  const step=(110.68-base)/rows
  for(let j=0;j<rows;j++){
    const y=base+step*(j+.5)
    const length=69.446-(j===rows-1?5.274:0)
    slab(d,[x,y,length,step-.237,.563],129.35,130.7,j%3===0?weld:treated,.221)
    if(fine)for(let k=-2;k<=2;k++)box(cast,x+12.812*k,y+.061,130.763,.476,step-.871,.352)
  }
  for(const sign of sides){
    const a=x+sign*31.377
    box(cast,a,91.36+h*.5,131.12,2.837,36.211-h,1.191)
    box(terracotta,a,92.673+h*.5,131.829,1.311,16.27-h*.31,.818)
    const u=x+39.245*sign
    slab(d,[u,88.72,5.632,24.28,.946],134.514,135.562,cast,.331)
    box(open?lamp:d.dim,u,91.5,135.61,1.06,14.22,.431)
    if(fine)for(let j=0;j<7;j++)screw(d,u+sign*1.723,79.16+3.125*j,135.519,.284)
  }
  if(!open) {
    slab(d,[x,93.5,27.72,14.431,1.147],130.66,132.714,cast,.5)
    legend(d,'LOCK',x,93.839,132.739,23.61,7.964,lamp)
  }
}

export function marshalling(d:Yard) {
  const {mid,fine,box,t}=d
  pad(d,-132,-8,267,220,54.022,117.349,19.063,dense,3.687)
  pad(d,-133,2,279,243,114.422,132.417,24.363,clinker,3.912)
  // Counterweight and baggage return. The central conveyor meets the
  // external freight bridge to the west; the higher lane is occupied.
  slab(d,[-135.5,64.14,274.08,12.886,[5.806,5.49,.64,.64]],-101.67,139.53,clinker,1.961)
  slab(d,[-134.9,119.14,265.212,13.413,[4,1,.763,1.18]],92.98,141.172,dust,1.041)
  slab(d,[-171.62,137.13,189.458,24.724,[1.32,4.23,2.91,9.1]],-6.171,118.382,cast,1.03)
  rooms(d,-163.529,136.237,122.69,138.647,18.381,11,false)
  for(const [x,w,h,z] of [[-199.33,74.32,7.67,126.32],[-125.774,71.56,6.33,132.982]]){
    slab(d,[x,149.72,w,h,[.534,2.217,1.638,.734]],78.71,z,clinker,1.35,d.lip)
    if(mid){
      box(rib,x,148.061,z+.018,w*.887,1.79,.671)
      for(let a=-1;a<=1;a++)box(a?safety:lamp,x+a*w*.32,147.884,z+.319,w*.217,.623,.331)
    }
  }
  for(const [x,w,h,y]of [[-251.18,35.64,80.31,100.969],[-141.6,19.26,75.609,94.554],[-24.231,47.519,86.23,97.43]]){
    slab(d,[x,y,w,h,[.618,1.417,3.26,w*.216]],61.13,136.57,clinker,1.194,weld)
    intake(d,x,y+.48,136.42,w*.586,h*.761,Math.round(h/4.61),cast)
  }
  berth(d,-192.664,false)
  berth(d,-91.289,true)
  for(const x of [-252.63,-13.5])beacon(d,x,x<-100?141.046:140.532,114,1.163)
  if(!mid)return
  legend(d,'ORE TRANSFER',-176.638,119.646,141.198,76.6,7.098)
  legend(d,'WEST',-91.373,119.745,141.198,32.83,7.081,safety)
  for(const x of [-238.33,-145.62,-35.361]) {
    box(cast,x,119.261,141.16,2.319,10.81,.489)
    if(fine)for(const dy of [-3,0,3])screw(d,x,119+dy,141.361,.369)
  }
  // A fixed inspection gallery. Crossings terminate on a support,
  // independent of where the overhead freight doors are parked.
  for(const x of [-223,-184,-145,-106,-67,-28]){
    box(weld,x,61.23,141.62,4.089,4.09,8.361)
    if(fine)t.beam(cast,[x,56.52,137.51],[x,63.31,144.3],1.836,1.818)
  }
  box(cast,-129.445,63.72,142.09,226.184,2.786,6.78)
  box(safety,-129.445,64.457,145.449,222.183,.577,.845)
  for(let j=0;j<=34;j++){
    const x=-239.24+j*6.456
    box(j%6===0?safety:weld,x,65.625,145.127,.267,2.362,.286)
  }
  box(zinc,-129.49,66.707,145.116,220.69,.223,.267)
  if(fine)box(weld,-129.49,65.843,145.097,220.53,.171,.18)
}
// Two enamelled stencil numerals. The centre of the zero is open to the
// concrete and the seven is cut from two separate blanks.
function plateNumber(d:Yard){
  const {t,box}=d
  const z=138.712
  slab(d,[56.7,176.5,45.47,47.023,[2.74,8.362,1.186,3.279]],137.36,z,dense,.539)
  jamb(d,[47.54,178.71,14.73,23.838,3.67],z-.06,.379,2.903,identity)
  slab(d,[65.883,189.12,14.935,3.268,.316],z-.085,z+.299,identity)
  const a:V=[70.767,187.742,z+.121],b:V=[61.117,167.527,z+.121]
  t.beam(identity,a,b,3.076,.479)
  box(weld,54.651,159.827,z+.073,31.89,1.682,.651)
  box(safety,43.133,159.847,z+.328,7.471,1.53,.658)
  if(d.fine)for(const x of [39.53,74.346])for(const y of [163.76,194.848])screw(d,x,y,z-.035,.399)
}
