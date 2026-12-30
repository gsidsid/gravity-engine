import { brake, diode } from '../../motorpool/shop'
import { roadPane } from './cabin'
import { label } from '../../port/legends'
import { metal } from '../../port/metalwork'
import { add, mul, type V, X, Y, Z } from '../../vessel/geometry'
import { iron, steel, seal, sides, pane, fibre } from './schedule'
import { press, plate } from './bodyworkShell'
import { type Camp, amber, black, campLamps, flange, oxide, rubbed, zinc } from './bodyworkCampFrame'

type Pane = [V, V, V, V]
const mix = (a: V, b: V, t: number) => add(mul(a, 1-t), mul(b,t))

// The two halves of the screen can be replaced separately in the field.
// A steel retaining strip rolls into the seal around each individual pane.
function screen(v: Camp, outline: Pane, n: V, flank = false, open = false) {
  const { t, fine } = v
  const at = (u: number, h: number, d: number) =>
    add(mix(mix(outline[0],outline[1],u),mix(outline[3],outline[2],u),h),mul(n,d))
  let prior = outline
  const recess = (a: number, b: number, d: number, paint: typeof steel) => {
    const p: Pane = [at(a,b,d),at(1-a,b,d),at(1-a,1-b,d),at(a,1-b,d)]
    for (let j=0;j<4;j++) {
      const k=(j+1)%4
      t.face([prior[j],prior[k],p[k],p[j]],paint,n)
    }
    prior=p
  }
  recess(0.04,0.069,0,v.paint)
  if (fine) {
    recess(0.058,0.099,0.009,rubbed)
    recess(0.073,0.121,-0.021,seal)
  }
  const p = prior
  const drop = open && fine && v.theme === 'alpine'
  const sheet = drop ? [mix(p[0],p[3],0.516),mix(p[1],p[2],0.516),p[2],p[3]] : p
  roadPane(v, sheet, n, flank, 6 + v.job)
  if (!fine) return
  if (drop) t.beam(zinc,sheet[0],sheet[1],0.022,0.023)
  if (!flank) {
    t.beam(black,at(0.181,0.797,0.003),at(0.882,0.703,0.003),0.021,0.017)
    t.beam(steel,at(0.594,0.735,0.004),at(0.347,1,-0.008),0.021,0.023)
  }
}

export function cab(v: Camp) {
  const { carrier: rig, lip, t, mid, fine, paint, side } = v
  const a = rig ? 0.334 : -0.543
  const d = rig ? 2.976 : 1.219
  const x = rig ? -0.107 : 0
  const w = rig ? 1.011 : 0.914
  const r = w-0.076
  const y = lip+(rig ? 0.228 : 0.112)
  const h = rig ? 2.614 : 1.926
  const l = a+0.079, k = d-(rig ? 0.271 : 0.404)
  const rear = a-0.086, nose = rig ? 3.428 : 2.593
  press(v,paint,[
    [rear,0,lip-0.038,side-0.114,0.169],
    [rear+0.085,0,lip+(rig ? 0.037 : -0.032),side,rig ? 0.211 : 0.177],
    [d-0.027,0,lip+(rig ? 0.037 : -0.032),side,rig ? 0.218 : 0.184],
    [d+0.243,0,lip-0.018,side-0.036,0.132],
    [nose,0,lip-0.046,side-0.094,0.091],
  ],0.484)
  const gap = v.stations.at(-1)!-v.radius-0.234
  t.box(paint,[0,lip-0.284,(gap+rear)*0.5],[side*1.953,0.477,gap-rear-0.058],mid ? 0.073 : 0)
  const low = (s: number, z: number): V => [x+s*w,y,z]
  const high = (s: number, z: number): V => [x+s*r,h,z]
  for (const s of sides) {
    screen(v,[high(0,k),high(s,k),low(s,d),low(0,d)],Z)
    const p = rig ? 1.213 : -0.028
    screen(v,[high(s,l),high(s,p),low(s,p-0.033),low(s,a)],[s,0,0],true)
    screen(v,[high(s,p),high(s,k),low(s,d),low(s,p-0.033)],[s,0,0],true,s>0)
    if (!mid) continue
    const u = s*(side-0.004)
    const z = (gap+rear)*0.5
    const size = gap-rear-0.139
    t.box(black,[u,lip-0.274,z],[0.078,0.462,size],fine ? 0.027 : 0)
    t.box(s>0 && !rig ? v.spare : paint,[u+s*0.036,lip-0.257,z],
      [0.052,0.377,size-0.078],fine ? 0.022 : 0)
    t.box(zinc,[u+s*0.014,lip-0.533,z],[0.158,0.087,size+0.041],fine ? 0.019 : 0)
    t.box(iron,[x+s*(r-0.132),h+0.102,(l+k)*0.5],[0.067,0.081,k-l+0.198])
    if (!fine) continue
    t.box(rubbed,[u+s*0.066,lip-0.185,rear+0.352],[0.022,0.053,0.23],0.008)
    for (let j=0;j<7;j++)
      t.box(seal,[u+s*0.064,lip-0.494,z+(j-3)*size*0.129],[0.056,0.019,0.083])
    plate(v,rig ? label.cargo : label.identity,[u+s*0.068,lip-0.311,z+0.119],
      0.437,0.108,0.036,[0,0,-s])
    const joint: V=[x+s*(r+0.035),h-0.157,k+0.067]
    const mirror: V=[s*(v.width-0.104),h-0.291,k-0.137]
    t.box(iron,joint,[0.083,0.152,0.148],0.024)
    t.beam(steel,joint,mirror,0.038,0.041)
    t.box(black,mirror,[0.168,rig ? 0.314 : 0.157,0.113],0.036)
    t.box(pane,[mirror[0],mirror[1],mirror[2]-0.053],[0.131,rig ? 0.275 : 0.119,0.018],0.006)
  }
  // Rear bulkhead and window guards close the cab against loose tools.
  t.face([high(-1,l),high(1,l),low(1,a),low(-1,a)],flange,[0,0,-1])
  t.loft(paint,[
    [l-0.11,r-0.052,0.039,0.023],
    [l+0.021,r+0.045,0.069,0.031],
    [k-0.057,r+0.045,0.069,0.033],
    [k+0.126,r-0.023,0.035,0.021],
  ],[x,h+0.037,0],[Z,X,Y])
  t.box(v.spare,[x,h+0.022,k+0.103],[r*2.01,0.071,0.215],fine ? 0.026 : 0)
  const rail = rig ? 1.847 : -0.229
  t.box(iron,[x,h+0.115,rail],[1.077,0.083,0.195],fine ? 0.018 : 0)
  t.box(amber,[x,h+0.153,rail+0.04],[0.993,0.075,0.148],fine ? 0.014 : 0)
  if (rig) {
    // A high intake along the unoccupied edge of the offset cab.
    t.box(black,[1.012,2.096,0.682],[0.264,1.308,0.427],mid ? 0.048 : 0)
    t.box(v.spare,[1.024,2.684,0.697],[0.299,0.234,0.474],mid ? 0.042 : 0)
    if (mid) for (let i=0;i<6;i++)
      t.box(zinc,[1.152,2.113+0.073*i,0.693],[0.048,0.03,0.365])
  } else {
    t.box(black,[0,1.234,1.798],[1.268,0.089,0.709],mid ? 0.039 : 0)
    t.box(v.spare,[0,1.273,1.803],[1.212,0.061,0.639],mid ? 0.021 : 0)
    if (mid) for (const s of sides) for (let i=0;i<4;i++)
      t.box(iron,[s*0.388,1.301,1.639+i*0.108],[0.345,0.017,0.052])
  }
  if (!fine) return
  for (const s of sides) {
    const u=x+s*0.394
    t.box(fibre,[u,y+0.086,a+0.417],[0.451,0.284,0.214],0.038)
    t.box(fibre,[u,y+0.322,a+0.384],[0.427,0.358,0.127],0.042)
    t.box(seal,[u,y+0.541,a+0.366],[0.264,0.129,0.138],0.027)
    t.box(iron,[u,h-0.034,(k+l)/2],[0.113,0.116,k-l-0.124],0.031)
    t.box(metal.optic(0xb9aa8c),[u,h-0.09,(k+l)/2],[0.067,0.018,k-l-0.323])
  }
  const dash = d-0.407
  t.box(black,[x,y+0.096,dash],[w*1.705,0.224,0.302],0.046)
  t.box(pane,[x-0.382,y+0.187,dash-0.144],[0.414,0.132,0.049],0.014)
  t.pipe(steel,[x-0.382,y+0.115,dash-0.061],[x-0.382,y+0.174,dash-0.398],0.032,10)
  t.box(seal,[x-0.382,y+0.174,dash-0.394],[0.329,0.073,0.077],0.017)
}

export function bars(v: Camp) {
  const { t, rig, mid, fine, side, end, job, radius } = v
  const [u,y,front,back] = campLamps[job]
  for (const s of sides) {
    const z = s>0 ? front : back
    const stem = s*(end-0.231)
    t.box(iron,[0,y-0.052,stem],[side*2.093,0.618,0.274],mid ? 0.073 : 0)
    t.box(flange,[0,y-0.243,s*(end-0.163)],[side*2.124,0.213,0.258],mid ? 0.061 : 0)
    t.box(black,[0,y+0.047,s*(end-0.124)],[side*1.113,0.224,0.117],mid ? 0.033 : 0)
    for (const q of sides) {
      const x = q*u
      t.box(black,[x,y,z-0.068*s],[0.422,0.223,0.126],mid ? 0.035 : 0)
      for (const k of [-1,0,1]) {
        const c=x+q*0.118*k, h=k===1 ? 0.053 : 0.038
        const p: V[]=[[c-0.05,y+h,z],[c+0.05,y+h,z],[c+0.05,y-h,z],[c-0.05,y-h,z]]
        rig.skin(k===1 ? 0xff9321 : s>0 ? 0xa3d8e7 : 0xe4482b,p,[0,0,s],
          k===1 ? 9 : s>0 ? diode : brake)
        for (const d of sides) t.box(zinc,[c,y+d*h,z-s*0.007],[0.104,0.009,0.021])
      }
      if (!mid) continue
      t.box(oxide,[q*side*0.54,y-0.232,s*(end-0.069)],[0.152,0.173,0.124],fine ? 0.024 : 0)
      if (!fine) continue
      t.pipe(steel,[q*side*0.54,y-0.231,s*(end-0.046)],[q*side*0.54,y-0.231,s*(end-0.002)],0.043,10)
      for (const k of sides)
        t.box(iron,[x+k*0.068,y,z-0.002*s],[0.012,0.151,0.024])
    }
    if (!mid) continue
    if (s>0) {
      for (let i=0;i<4;i++)
        t.box(rubbed,[0,y-0.023+i*0.049,end-0.062],[side*0.937,0.021,0.018])
      if (fine)
        t.box(v.spare,[0,radius+0.061,end-0.251],[0.741,0.143,0.279],0.037)
    } else if (fine)
      plate(v,label.identity,[0,y+0.04,-end+0.059],0.532,0.13,0.12,[-1,0,0])
  }
}
