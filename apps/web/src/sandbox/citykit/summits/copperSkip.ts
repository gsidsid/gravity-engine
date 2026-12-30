import { metal } from '../../port/metalwork'
import { skipInspection } from '../fitout/skip'
import { type Yard, down } from '../../urban/admiralty/works'
import { type V, type Coating, Y, cross, sub } from '../../vessel/geometry'
import { alloy, binder, bloom, brick, casting, fired, oil, slag } from './copperCast'
import { dock, throat } from './duct'
import { basalt, coat, nickel, rescue, seal, seat, trench, web } from './section'

const heat = metal.optic(0xe3631a)
const embers = metal.optic(0x8e2e0e)
const slate = metal.carbon(0x364245)
const signal = metal.optic(0xffbc71)
const ceramic = metal.ceramic(0xa8a08b)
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
  fold(7.34,1.05,embers)
  fold(top?8.23:8.42,1.05,heat)
  fold(9.36,1.05,embers)
  fold(10.41,0,fired)
  fold(14,0,top?fired:scale)
  fold(15.42,1.42,bloom)
  t.face(prev,slag,Y)
  screens(d,x,y,top?32.14:33.64,top)
}

// Each bloom rides inside an insulated tray. Only the broken slot
// between the upper and lower banks of refractory tiles exposes hot
// metal. Stagger the tile joints across the slit to stop heat loss.
function screens(d:Yard,x:number,y:number,z:number,top:boolean) {
  const {mid,fine,t}=d
  const r=top?13.78:14.51
  for (const s of sides) {
    const hi=s>0
    const n=hi?6:7,step=2*r/n
    const base=hi?12.85:2.46
    const frame=hi?oil:scale
    coat(d,frame,[x-r-.16,x+r+.16,y+base-1,y+base+.94,z-.31,z+.43],.34)
    for(let i=0;i<n;i++){
      const l=x-r+i*step+.064, b=l+step-.128, k=(i*5+(top?3:0)+(hi?2:0))%7
      const edge=y+7.77+s*(.37+.135*(k%3)+.71*(k===2||k===6?1:0))
      const lo=hi?edge:y+base+.156, h=hi?y+base-.086:edge
      const out=z+.56+(k%3)*.087
      const m=k===2?brick:k===5?slag:(i+Number(top))%3===0?fired:scale
      casting(d,m,(l+b)/2,lo,h,b-l,z-1.14,out,hi?.44:.34,.188)
      if (!mid)continue
      const v=y+base+s*.062
      coat(d,bloom,[l+.281,b-.27,v-.542,v+.46,z+.314,z+.836],.239)
      // Iron clamp and a bolted retention bar below the face of each tile.
      const u=l+.86
      coat(d,oil,[u-.295,u+.295,v-.63,v+.514,z+.693,z+1.027],.092)
      if(!fine)continue
      for(const j of [u,b-.811]) {
        const bolt=j===u?z+.98:z+.762
        t.pipe(alloy,[j,v,bolt],[j,v,bolt+.224],.193,12)
        t.pipe(scale,[j,v,bolt+.185],[j,v,bolt+.261],.092,12)
      }
      if(k===4||k===1){
        const at=edge+1.03*s
        coat(d,brick,[l+.48,b-.62,at-.258,at+.148,out-.077,out+.061],.076)
      }
    }
  }
  // Two hooked skid rails retain the refractory tiles at the ends.
  for(const s of sides){
    const q=x+(r+.45)*s
    seat(d,slag,[q-.643,q+.643,y+1.312,y+14.193,z-1.017,z+1.26],.286)
    if(mid)for(const a of [y+3.7,y+11.69])
      coat(d,alloy,[q-.787,q+.787,a-.532,a+.533,z+1.038,z+1.617],.252)
  }
}

// A narrow inspection gallery clips to the crosshead. Side cylinders,
// grease ports and fasteners follow the bearings on the guide shoes.
// A stencilled car number can be read from a transfer bridge.
function gallery(d:Yard,x:number) {
  const {mid,fine,t,lip}=d
  const backing=throat(d,x,475.97,37.66,5.87,44.28,46.09,1.19,.528,bloom,seal)
  const foot=471.115
  seat(d,oil,[x-24.81,x+24.81,470.19,foot,43.77,48.186],.61)
  seat(d,bloom,[x-24.8,x+24.8,foot-.092,foot+.144,44.12,48.212],.32)
  if(mid)dock(d,x,475.91,backing+.022,3.61,true)
  for(const s of sides) {
    const u=x+s*10.61
    // Split plenum. Three slats per panel seat in the rack back.
    coat(d,slag,[u-7.124,u+7.124,473.948,477.995,backing-.114,44.872],.349)
    for (let j=-1;j<=1;j++) {
      const v=475.97+1.234*j
      coat(d,j===1?d.lip:oil,[u-6.511,u+6.511,v-.43,v+.381,44.78,45.392],.269)
      if(fine)coat(d,alloy,[u-6.34,u+6.34,v+.218,v+.346,45.283,45.474])
    }
    // Warning marks flank the access deck clear of the moving bearing.
    const q=x+s*21.334
    coat(d,scale,[q-1.819,q+1.819,473.243,476.152,44.12,45.13],.39)
    for(const a of [-1.62,-.24]){
      const b=q+a
      web(d,rescue,[[b,474.07],[b+.686,474.07],[b+1.938,475.322],[b+1.252,475.322]],45.038,45.298,fired)
    }
    for(let k=0;k<4;k++) {
      const a=x+s*(3.1+6.224*k)
      coat(d,slate,[a-.511,a+.511,469.514,470.55,42.493,47.688],.261)
    }
    if(!mid)continue
    for(const a of [-4.68,.89,4.861]){
      const v=u+a
      coat(d,basalt,[v-.32,v+.32,473.82,478.032,45.063,45.638],.149)
      if(fine)for(const y of [474.29,477.561])
        t.pipe(alloy,[v,y,45.53],[v,y,45.794],.118,12)
    }
    const rod=x+s*13.71
    for(const y of [483.1,499.26]) {
      t.pipe(oil,[rod,y-.56,37.14],[rod,y+.52,37.14],1.782,16)
      t.pipe(alloy,[rod,y-.112,37.14],[rod,y+.175,37.14],1.86,16)
    }
    // The hydraulic pipe breaks into the outer bracket at each end.
    const line=x+s*20.54
    t.pipe(bloom,[line,479.18,42.163],[line,521.89,42.163],.351,12)
    for(const y of [481.683,498.115,518.776]) {
      const v=x+s*21.667
      coat(d,oil,[v-1.821,v+1.821,y-.517,y+.504,41.26,43.86],.349)
      coat(d,bloom,[v-.911,v+.911,y-.328,y+.31,43.702,44.18],.107)
    }
  }
  if(!mid)return
  const outer=47.973
  const post=foot+1.506
  // A full height safety rail at the front edge continues around the
  // guide cheeks and terminates on the fixed edge of the press.
  for(const h of [foot+.824,post]){
    coat(d,h===post?alloy:slate,[x-24.41,x+24.41,h-.071,h+.071,outer-.085,outer+.085])
    for (const s of sides){
      const q=x+24.32*s
      seat(d,lip,[q-.081,q+.081,h-.064,h+.064,44.162,outer+.034])
    }
  }
  for(let j=-9;j<=9;j++) {
    const u=x+j*(24.32/9)
    seat(d,j%3===0?alloy:oil,[u-.088,u+.088,foot+.066,post+.013,outer-.0855,outer+.0865])
    if(fine&&j%3===0) {
      coat(d,bloom,[u-.232,u+.232,foot-.686,foot+.316,outer-.286,outer+.374],.098)
      t.pipe(alloy,[u,foot-.22,outer+.249],[u,foot-.22,outer+.474],.103,12)
    }
  }
  for(const j of [-2,-1,0,1,2]) {
    const u=x+8.54*j
    coat(d,oil,[u-2.71,u+2.71,472.727,473.283,44.117,45.67],.217)
    coat(d,j===0?signal:ceramic,[u-1.99,u+1.99,472.84,473.088,45.611,45.741],.047)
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
  gallery(d,x)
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
  skipInspection(d,x)
}
