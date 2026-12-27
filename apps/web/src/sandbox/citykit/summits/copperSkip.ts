import { metal } from '../../port/metalwork'
import { type Yard, down } from '../../urban/admiralty/works'
import { type V, type Coating, Y, cross, sub } from '../../vessel/geometry'
import { alloy, binder, bloom, brick, casting, ember, fired, oil, slag } from './copperCast'
import { throat } from './duct'
import { basalt, coat, nickel, rescue, seal, seat, trench, web } from './section'

const heat = metal.optic(0xff832d)
const scale = metal.carbon(0x372f2c)
const sides = [-1, 1]

// A pair of sliding shoes on each existing guide. The back jaw bears
// against the channel, the forward jaw against the polished rail cap.
// Both stations fall in the clear intervals between induction teeth.
function truck(d:Yard, x:number, s:number, z:number, upper:boolean) {
  const a = upper ? 525.14 : 419.86, b = upper ? 530.61 : 429.56
  const y = (a + b) / 2
  const jaw = (m:Coating, l:number, r:number, lo:number, hi:number, v:number, f:number, cut:number) => {
    const u=x+s*l, w=x+s*r
    seat(d,m,[Math.min(u,w),Math.max(u,w),lo,hi,z+v,z+f],cut)
  }
  jaw(oil,23.27,35.6-4.22,a,b,-5.38,5.96,1.14)
  jaw(bloom,29.37,37.61,a+.41,b-.38,-6.81,-3.82,.54)
  jaw(alloy,29.21,38.21,a+.34,b-.33,5.27,8.19,.77)
  if (!d.mid) return
  const u = x+s*34.04
  coat(d,trench,[u-3.14,u+3.14,y-1.54,y+1.54,z+7.81,z+8.77],.64)
  coat(d,d.feature,[u-2.18,u+2.18,y-.44,y+.44,z+8.62,z+8.98])
  if (d.fine && z>0) {
    const q = x+s*27.58
    d.t.pipe(d.spine,[q,y,z+5.61],[q,y,z+7.33],1.98,16)
    d.t.pipe(nickel,[q,y,z+7.08],[q,y,z+7.76],1.08,16)
  }
}

// Linear drive at the two full stator pitches under this car. Keep the
// iron face inside the innermost keeper at 27.52 m from the centreline.
function armature(d:Yard, x:number, s:number, z:number, upper:boolean) {
  const u = x+s*22.91
  const y = 325.71 + (upper ? 3 : 2)*60.83
  const a = upper ? y+7.51 : 427.22, b = upper ? 525.36 : y-7.51
  seat(d,slag,[u-1.82,u+1.82,a,b,z-9.76,z+9.76])
  d.t.loft(oil,[[-2.64,8.61,13.19,2.43],[2.64,8.61,13.19,2.43]],[u,y,z])
  if (!d.mid) return
  d.t.loft(bloom,[[-.49,6.97,11.68,1.84],[.49,6.97,11.68,1.84]],[x+s*25.83,y,z])
  if (d.fine) {
    const v = x+s*26.36
    for (const k of sides) seat(d,alloy,[v-.19,v+.19,y-5.16,y+5.16,z+k*8.48-.68,z+k*8.48+.68])
  }
}

// Mill scale closes over the corners first. A recessed incandescent
// seam is visible through breaks in the skin, including from behind.
// The bevel follows the mitres round all four corners at constant depth.
function billet(d:Yard, x:number, y:number, top:boolean) {
  const {t} = d
  const w = top ? 17.24 : 17.88
  const ring = (h:number, inset:number):V[] => {
    const a=x-w+inset, b=x+w-inset, v=-60.74+inset, z=(top?32.14:33.64)-inset
    const k=3.15-(2-Math.SQRT2)*inset, u=y+h
    return [[a+k,u,v],[b-k,u,v],[b,u,v+k],[b,u,z-k],
      [b-k,u,z],[a+k,u,z],[a,u,z-k],[a,u,v+k]]
  }
  let prev = ring(0,1.42)
  t.face(prev,scale,down)
  const fold = (h:number, inset:number, m:Coating) => {
    const next = ring(h,inset)
    for (let i=0; i<8; i++) {
      const j=(i+1)%8
      t.face([prev[i],prev[j],next[j],next[i]],m,cross(Y,sub(prev[j],prev[i])))
    }
    prev=next
  }
  fold(1.42,0,bloom)
  fold(5.17,0,top?slag:fired)
  fold(6.22,1.05,brick)
  fold(7.06,1.05,ember)
  fold(top?8.18:8.96,1.05,heat)
  fold(9.36,1.05,ember)
  fold(10.41,0,fired)
  fold(14,0,top?fired:scale)
  fold(15.42,1.42,bloom)
  t.face(prev,slag,Y)
  if (!d.mid) return
  const z=top?32.14:33.64
  const a=x+(top?-14.08:3.51), b=x+(top?5.61:-12.76)
  web(d,scale,[[a,y+3.69],[a+7.82,y+3.69],[a+7.82,y+7.23],
    [a+6.58,y+8.47],[a+2.86,y+8.47],[a,y+5.61]],z-1.17,z+.27,slag)
  web(d,slag,[[b,y+10.17],[b+2.35,y+7.82],[b+5.41,y+7.82],
    [b+5.41,y+12.67],[b,y+12.67]],z-1.19,z+.16,scale)
}

// The black pressure bar has a real pocket. The four replaceable
// orange keys sit below its raised steel lip, visible from the apron.
function indicator(d:Yard,x:number) {
  const z=throat(d,x,474.75,33.16,8.48,44.13,46.84,1.86,1.17,bloom,seal)
  for (const s of sides) for (const offset of [.13,5.93]) {
    const a=x+s*offset, b=a+s*2.76
    const path:[number,number][]=[[a,472.27],[b,472.27],[b+s*4.96,477.23],[a+s*4.96,477.23]]
    web(d,rescue,s>0?path:path.reverse(),z-.12,46.19,fired)
  }
}

// Two end portals carry the compression beam. Leave the long air space
// between the hydraulic rods open through the entire depth of the load.
function portal(d:Yard, x:number, z:number) {
  const front=z>0
  const anchor=front?37.14:-68.41
  coat(d,basalt,[x-25.32,x+25.32,419.24,429.33,z-5.76,z+5.63],2.19)
  coat(d,oil,[x-25.74,x+25.74,521.68,530.77,z-5.26,z+5.78],2.73)
  coat(d,slag,[x-24.78,x+24.78,469.89,479.43,front?26.86:-75.19,front?44.44:-52.87],2.41)
  for (const s of sides) {
    truck(d,x,s,z,false)
    truck(d,x,s,z,true)
    const u=x+s*23.18
    seat(d,oil,[u-2.58,u+2.58,427.91,525.71,z-4.22,z+4.22],.84)
    const q=x+s*13.71
    d.t.pipe(nickel,[q,479.17,anchor],[q,504.39,anchor],1.46,d.fine?20:12)
    seat(d,bloom,[q-3.53,q+3.53,503.54,522.63,anchor-4.88,anchor+4.88],1.36)
    seat(d,d.service,[q-4.17,q+4.17,502.12,505.93,anchor-5.01,anchor+5.01],1.15)
    if (!d.mid) continue
    const knee:[number,number][]=[[x+s*16.19,522.11],[x+s*21.85,516.45],[x+s*21.85,522.11]]
    web(d,basalt,s>0?knee:knee.reverse(),z-3.51,z+3.71)
    seat(d,alloy,[q-2.48,q+2.48,478.82,481.49,anchor-3.17,anchor+3.17],1.09)
    coat(d,d.lip,[u-1.42,u+1.42,431.7,467.38,z+4.11,z+4.81],.69)
    if (!d.fine) continue
    const v=q+s*3.11
    d.t.pipe(alloy,[v,505.54,anchor+4.33],[v,522.19,anchor+4.33],.38,12)
    for (const y of [433.41,463.89,493.76,510.13]) {
      coat(d,bloom,[u-2.04,u+2.04,y-.91,y+.91,z+3.98,z+5.44],.47)
    }
  }
  if (!front) return
  indicator(d,x)
  casting(d,scale,x,419.79,428.97,36.29,44.26,46.21,1.81,.74)
  for (const s of sides) {
    const u=x+s*10.28
    coat(d,alloy,[u-2.37,u+2.37,420.44,428.23,45.93,47.93],1.18)
    if (d.mid) {
      coat(d,seal,[u-1.43,u+1.43,422.15,426.49,47.61,48.52],.68)
      coat(d,d.feature,[u-1.03,u+1.03,423.79,424.85,48.34,48.83])
    }
  }
}

export function copperSkip(d:Yard,x:number) {
  for (const z of [-70,39]) portal(d,x,z)
  for (const s of sides) {
    const u=x+s*23.1, v=x+s*22.15, w=x+s*21.78
    seat(d,basalt,[u-2.87,u+2.87,419.82,428.87,-71.71,41.18],1.47)
    seat(d,bloom,[v-3.21,v+3.21,471.34,477.63,-63.12,32.18],1.16)
    seat(d,oil,[w-2.84,w+2.84,524.21,529.92,-72.12,42.18],.97)
    for (const z of [-47,16]) {
      armature(d,x,s,z,false)
      armature(d,x,s,z,true)
    }
  }
  // Paired refractory bearers separate the stock for through cooling.
  seat(d,trench,[x-22.73,x+22.73,428.58,431.81,-68,36.23],3.02)
  for (const z of [-55.4,28.46]) {
    seat(d,binder,[x-18.72,x+18.72,431.81,434.11,z-3.06,z+3.06],.63)
    seat(d,brick,[x-17.93,x+17.93,449.53,451.79,z-2.89,z+2.89],.56)
    seat(d,binder,[x-18.18,x+18.18,467.21,470.08,z-2.67,z+2.67],.65)
  }
  billet(d,x,434.11,false)
  billet(d,x,451.79,true)
}
