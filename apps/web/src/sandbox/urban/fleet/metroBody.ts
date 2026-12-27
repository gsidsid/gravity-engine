import type { V } from '../../vessel/geometry'
import { label } from '../../port/legends'
import { plate } from './bodyworkShell'
import {
  type Metro, boot, brushed, coal, cover, hands, nickel, safety, steel, windowWell,
} from './metroStock'

// A paired sliding plug door on each flank. The clamp line falls exactly
// between the leaves. Registration marks on the floor are 1.35 m over
// the rail head, with a 2.04 m open passage between the jambs.
function boarding(m: Metro, x: number, s: number) {
  const { t, mid, fine } = m
  const at = (u: number, h: number, d: number): V => [x+u,h,s*d]
  cover(m,coal,at(0,2.701,2.384),2.314,2.951,0.288,0.121)
  t.box(brushed,at(0,1.302,2.519),[2.202,0.096,0.407],mid ? 0.02 : 0)
  for (const q of hands) {
    const u = q*0.524
    cover(m,m.trim,at(u,2.713,2.536),1.027,2.752,0.137,0.071)
    windowWell(m,at(u,3.061,2.606),[s,0,0],0.732,m.ice ? 1.067 : 1.308,0.105,false,true)
    if (!mid) continue
    t.box(m.stripe,at(u,1.594,2.611),[0.919,0.117,0.053])
    t.box(coal,at(q*1.087,2.684,2.547),[0.079,2.707,0.141])
    t.box(m.lamp,at(q*1.087,2.789,2.613),[0.029,1.416,0.031])
    if(!fine) continue
    cover(m,steel,at(u,1.963,2.607),0.807,0.373,0.049,0.053)
    t.pipe(coal,at(q*0.192,2.188,2.594),at(q*0.192,2.188,2.678),0.081,16)
    t.pipe(safety,at(q*0.192,2.188,2.671),at(q*0.192,2.188,2.688),0.047,16)
    for (const hand of hands) {
      const z = u+0.353*hand
      t.pipe(nickel,at(z,1.966,2.625),at(z,1.966,2.651),0.024,6)
    }
  }
  cover(m,m.skin,at(0,4.161,2.494),2.384,0.274,0.299,0.076)
  t.box(m.lamp,at(0,4.103,2.647),[1.773,0.041,0.054])
  if (!mid) return
  t.box(boot,at(0,2.713,2.57),[0.033,2.763,0.094])
  if (!fine) return
  plate(m,label.door,at(-s*0.524,1.958,2.637),0.479,0.114,0.052,[s,0,0])
  for (let i=-4;i<=4;i++) t.box(steel,at(i*0.208,1.349,2.687),[0.149,0.013,0.059])
}

function bay(m: Metro, s: number, start: number, end: number, count: number, driving = false) {
  const { t, mid, fine, dry, ice } = m
  const pitch=(end-start)/count
  const h=driving ? 3.203 : ice ? 3.129 : dry ? 3.031 : 3.04
  const height=driving ? 1.203 : ice ? 1.158 : dry ? 1.286 : 1.569
  const width=pitch-(ice ? 0.411 : dry ? 0.503 : 0.319)
  for(let i=0;i<count;i++) {
    const x=start+(i+0.5)*pitch
    const at=(u:number,y:number,z:number): V => [x+u,y,s*z]
    windowWell(m,at(0,h,2.235),[s,0,0],width,height,ice ? 0.139 : dry ? 0.201 : 0.107,driving)
    if (dry) {
      // Side intake screens and deep eyebrow, keeping the lower third
      // of the glass clear of the external load rails.
      cover(m,m.trim,at(0,3.877,2.429),pitch-0.029,0.23,0.523,0.067)
      t.box(m.beamCoat,at((pitch-0.061)/2,3.043,2.381),[0.133,2.059,0.303])
      if (mid) {
        t.box(coal,at(0,2.246,2.334),[width+0.143,0.18,0.234])
        t.box(brushed,at(0,2.253,2.452),[width,0.024,0.044])
      }
    } else if (ice) {
      cover(m,m.skin,at(0,2.315,2.329),pitch-0.096,0.252,0.313,0.048)
      if(mid) {
        t.box(coal,at(0,2.275,2.484),[width,0.048,0.039])
        t.box(nickel,at(0,3.942,2.345),[pitch-0.126,0.133,0.292])
      }
    } else if(mid) {
      t.box(m.trim,at(0,2.144,2.365),[pitch-0.091,0.076,0.167])
      t.box(nickel,at(0,3.937,2.356),[width+0.173,0.061,0.251])
    }
    if (!fine) continue
    const seam = (pitch-0.046)*0.5
    t.box(coal,at(seam,1.746,2.415),[0.021,0.478,0.04])
    for (const k of hands) {
      const u=seam-0.079
      t.pipe(brushed,at(u,1.757+k*0.109,2.396),at(u,1.757+k*0.109,2.451),0.029,8)
    }
  }
}

function body(m: Metro) {
  const { t, cab, dry, ice, mid, fine } = m
  // A longitudinal spine with a step back at the true glazing plane.
  // Both cast end shoulders keep their 45-degree return in the far batch.
  t.loft(m.skin,[
    [-10.068,0.368,2.198,0.117],[-9.851,0.427,2.421,0.116],
    [9.811,0.427,2.421,0.116],[10.071,0.357,2.193,0.117],
  ],[0,1.708,0])
  t.loft(m.beamCoat,[
    [-10.041,1.137,2.117,0.088],[-9.843,1.19,2.251,0.105],
    [9.827,1.19,2.251,0.105],[10.044,1.124,2.106,0.088],
  ],[0,3.059,0])
  t.loft(m.skin,[
    [-10.109,0.226,2.193,0.122],[-9.862,0.318,2.459,0.136],
    [9.783,0.318,2.459,0.136],[10.089,0.251,2.184,0.142],
  ],[0,4.284,0])

  for (const s of hands) {
    for (const x of [-5.324,5.324]) boarding(m,x,s)
    bay(m,s,-9.773,-6.597,dry ? 1 : 2)
    bay(m,s,-4.041,4.041,ice ? 5 : dry ? 4 : 3)
    bay(m,s,6.597,9.688,cab ? 1 : dry ? 1 : 2,cab)
    for (const [x,w] of [[-8.216,3.192],[0,8.117],[8.216,3.192]]) {
      t.box(m.trim,[x,1.473,s*2.422],[w,0.219,0.109])
      if (!mid) continue
      t.box(m.stripe,[x,1.584,s*2.438],[w-0.077,0.047,0.063])
      t.box(steel,[x,4.315,s*2.438],[w-0.046,0.186,0.159])
      t.box(m.lamp,[x,4.273,s*2.519],[w*0.657,0.041,0.033])
    }
    if (!mid) continue
    for (const q of hands) {
      const x=q*7.972
      cover(m,coal,[x,1.839,s*2.438],1.368,0.317,0.091,0.061)
      plate(m,cab && q>0 ? label.interlock : label.transit,[x,1.843,s*2.49],1.075,0.246,0.24,[s,0,0])
      if (!fine) continue
      t.box(steel,[q*9.732,3.008,s*2.317],[0.089,2.064,0.281],0.024)
      for (const y of [2.066,3.98])
        t.box(m.stripe,[q*9.733,y,s*2.418],[0.174,0.217,0.203],0.029)
    }
  }
}

function corridor(m: Metro, s: number) {
  const { t, mid, fine } = m
  // Telescopic gangway terminating in a darker docking gasket. A joined
  // pair leaves only the working travel between the end plates.
  t.box(coal,[s*10.117,2.803,0],[0.436,3.189,3.311],mid ? 0.159 : 0)
  t.box(boot,[s*10.57,2.812,0],[0.703,2.979,2.744],mid ? 0.101 : 0)
  const n=fine ? 6 : mid ? 4 : 2
  for (let j=0;j<n;j++)
    cover(m,steel,[s*(10.344+0.512*j/(n-1)),2.816,0],2.861,3.064,0.064,0.127,true)
  cover(m,coal,[s*10.908,2.829,0],2.704,2.971,0.136,0.132,true)
  if (!mid) return
  cover(m,boot,[s*10.97,2.787,0],2.489,2.717,0.039,0.097,true)
  for(const q of hands) {
    t.box(m.trim,[s*10.051,2.978,q*1.879],[0.224,2.804,0.299],fine ? 0.047 : 0)
    t.box(m.lamp,[s*10.162,3.816,q*1.877],[0.064,0.211,0.069])
    if(fine)
      t.pipe(nickel,[s*10.136,1.786,q*1.794],[s*10.136,3.384,q*1.794],0.038,12)
  }
}

function drivingEnd(m: Metro) {
  const { t, dry, ice, mid, fine } = m
  t.loft(m.trim,[
    [9.747,1.555,2.377,0.264],[10.204,1.555,2.337,0.271],
    [10.389,1.363,2.145,0.239],
  ],[0,2.923,0])
  const count = ice ? 3 : 2
  for(let j=0;j<count;j++){
    const z=(j-(count-1)*0.5)*(ice ? 1.313 : 1.925)
    windowWell(m,[10.379,dry ? 3.147 : 3.055,z],[0,0,-1],
      ice ? 0.971 : 1.641,dry ? 0.878 : ice ? 1.262 : 1.487,dry ? 0.159 : 0.127,true)
    if (!fine) continue
    const h=dry ? 2.786 : ice ? 2.539 : 2.432
    t.beam(boot,[10.491,h,z-0.383],[10.491,h+0.074,z+0.367],0.037,0.031)
    t.beam(nickel,[10.489,h+0.043,z+0.058],[10.454,h-0.196,z+0.342],0.039,0.042)
  }
  cover(m,steel,[10.379,4.161,0],4.002,0.338,dry ? 0.611 : 0.404,0.091,true)
  const face = dry ? 10.681 : 10.58
  cover(m,boot,[face,4.137,0],2.074,0.247,0.09,0.047,true)
  t.box(m.lamp,[face+0.043,4.14,0],[0.038,0.098,1.661])
  if (mid) plate(m,label.transit,[face+0.068,4.141,0],0.785,0.177,0.51,[0,0,-1])
  for (const s of hands) {
    const z=s*1.584
    cover(m,coal,[10.413,1.915,z],0.861,0.426,0.264,0.088,true)
    t.box(m.lamp,[10.554,1.981,z],[0.086,0.081,0.635])
    t.box(safety,[10.563,1.865,z+s*0.204],[0.054,0.072,0.161])
    if (ice) {
      // A two-piece slush deflector leaves the drawbar and the
      // full-width steering region of the leading truck unobstructed.
      t.loft(m.skin,[
        [10.047,0.442,0.839,0.143,0,s*1.376],
        [10.319,0.449,0.876,0.151,0,s*1.376],
        [10.728,0.34,0.659,0.107,-0.118,s*1.223],
      ],[0,0.934,0])
    }
    if(!fine) continue
    t.box(brushed,[10.531,1.819,z-s*0.13],[0.054,0.066,0.279])
    for(const q of hands)
      t.pipe(nickel,[10.521,1.861,z+q*0.334],[10.566,1.861,z+q*0.334],0.023,8)
  }
  cover(m,m.beamCoat,[10.284,1.473,0],4.114,0.392,0.428,0.132,true)
  if (mid) {
    cover(m,coal,[10.407,1.937,0],1.914,0.473,0.143,0.073,true)
    for (let j=0;j<4;j++)
      t.box(brushed,[10.482,1.811+j*0.083,0],[0.039,0.037,1.724])
  }
}

export function shell(m: Metro) {
  body(m)
  corridor(m,-1)
  if (m.cab) drivingEnd(m)
  else corridor(m,1)
}
