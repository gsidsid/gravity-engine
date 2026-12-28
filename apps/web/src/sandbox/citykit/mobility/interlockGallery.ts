import { type Yard, ink, zinc } from '../../urban/admiralty/works'
import { cast, intake, lamp, pad, slab } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { hands, steel } from '../interline/section'
import { basalt, bearing, chalk, fluorine, icebox, rust, sand, seal, tendon, watch } from '../interline/headworksStock'
import type { Arm } from './interlock'
import { weatherLock, hangers, takeUp } from './reader'
import { head } from './interlockDeck.ts'

// The underside of the graded pavement is the load surface. Independent
// level galleries occupy different parts of the volume available below.
function upperPlate(d:Yard){
  pad(d,64,0,59.12,25.84,-3.298,-1.391,2.12,d.spine,.36)
}

function lookout(d:Yard){
  const {box,t,mid,fine}=d
  pad(d,73.413,0,23.743,17.126,-9.148,-2.736,1.626,chalk,.278)
  pad(d,73.413,0,26.418,18.644,-10.191,-8.777,1.991,seal,.317)
  for(const s of hands){
    const wall=s>0?d:inland(d,146.826,0),z=s*10.997
    watch(wall,73.413,-5.633,8.563,19.76,2.712,8)
    box(d.service,72.227,-8.774,z,33.53,2.254,3.233,.368)
    t.beam(chalk,[37.082,-2.639,z],[56.146,-8.688,z],1.779,2.211,.267)
    t.beam(chalk,[91.092,-2.643,z],[86.204,-8.643,z],2.196,2.935,.377)
    tendon(d,[69.817,-2.693,z],[56.174,-8.549,z],.444,steel)
    if(mid)box(d.light,72.226,-9.879,z,24.296,.307,.663)
    if(fine)for(const j of hands)t.pipe(zinc,[72.196+j*14.395,-8.996,z+s*1.481],[72.196+j*14.395,-8.996,z+s*1.839],.49,8)
  }
  watch(returnWall(d,61.5415,0,-1),0,-5.813,0,12.914,2.716,5)
}

function pressure(d:Yard){
  const {box,mid,fine}=d
  pad(d,64,0,57.472,21.718,-8.957,-3.008,1.137,icebox,.523)
  pad(d,64,0,54.074,22.674,-10.264,-8.734,1.972,basalt,.369)
  for(const s of hands){
    const wall=s>0?d:inland(d,128,0)
    for(let j=-2;j<=2;j++){
      const x=64+j*10.526
      slab(wall,[x,-5.972,9.847,6.824,1.523],9.679,12.033,d.hull,.487)
      if(j===0)watch(wall,x,-5.98,12.033,7.138,2.834,4)
      else intake(wall,x,-5.983,12.033,7.196,3.68,6,d.service)
      if(mid)box(fluorine,x,-3.317,s*12.048,6.094,.244,.287)
      if(fine)for(const q of hands)box(steel,x+q*4.181,-5.908,s*12.017,.317,3.698,.257)
    }
  }
  intake(returnWall(d,35.264,0,-1),0,-5.954,0,14.013,3.533,6)
}

function pumps(d:Yard){
  const {box,t,mid,fine}=d
  pad(d,80.118,0,18.836,24.263,-9.742,-2.922,1.448,d.hull,.494)
  for(const s of hands){
    const wall=s>0?d:inland(d,160.236,0)
    watch(wall,80.118,-5.911,12.1315,13.682,2.061,6)
    const z=s*7.683
    t.pipe(rust,[38.684,-6.128,z],[72.261,-6.128,z],3.763,mid?16:8)
    t.pipe(sand,[36.884,-6.128,z],[39.374,-6.128,z],1.97,mid?12:6,3.38)
    t.pipe(cast,[35.539,-6.128,z],[37.041,-6.128,z],1.561,8)
    for(let j=0;j<3;j++){
      const x=43.231+j*11.416
      t.pipe(steel,[x-.589,-6.128,z],[x+.589,-6.128,z],4.043,mid?16:8)
      box(d.lip,x,-4.318,11.479*s,2.494,3.367,2.193)
      if(fine)box(d.feature,x,-4.278,12.542*s,1.783,1.617,.41)
    }
    if(mid)for(const q of hands)t.pipe(q>0?steel:sand,[38.343,-6.918+q*.819,s*11.223],[73.775,-6.918+q*.819,s*11.223],.266,8)
  }
}

// Behind each face of the existing A1 direction sign is a 420 mm
// fastening slot. No new beam crosses its letters or lamp arrows.
function wire(d:Yard){
  const {box,mid}=d
  const x=head
  pad(d,x,14.847,3.913,1.887,.459,17.716,.548,chalk,.377)
  box(seal,x,16.967,14.821,4.33,2.669,2.431,.319)
  box(steel,x,3.817,-14.816,1.318,6.816,1.359)
  box(seal,x,7.073,0,1.111,.976,30.93)
  box(steel,x,9.728,0,.677,.581,29.897)
  for(const [j,z] of [-14.788,-3.023,7.71].entries()){
    const pin=x+(j-1)*.599
    tendon(d,[pin,16.991,14.589],[pin,9.734,z],.161)
    box(d.lip,x,8.469,z,1.146,2.991,.841)
  }
  if(mid){
    box(lamp,x,6.569,0,.589,.132,27.079)
    box(d.service,x,11.869,14.799,2.092,7.686,2.177)
    box(d.light,x,11.949,15.849,.437,6.971,.262)
  }
}

function airlock(d:Yard){
  const {box,mid,fine}=d
  pad(d,79.137,0,29.557,32.687,10.308,12.989,1.647,icebox,.347)
  pad(d,78.631,0,23.217,28.923,12.349,14.673,1.531,basalt,.551)
  for(const s of hands){
    const z=14.976*s
    box(d.spine,79.743,5.791,z,26.533,10.771,1.639)
    const wall=s>0?d:inland(d,159.486,0)
    watch(wall,79.743,6.031,15.7955,21.832,3.341,9)
    for(const x of [66,75.051,84.102,92.579]){
      box(icebox,x,6.492,z,2.139,12.278,2.272,.378)
      if(mid)box(d.feature,x,5.717,s*16.003,1.071,7.339,.425)
      if(fine)for(const h of [4.773,7.221])box(lamp,x,h,s*16.193,.821,.237,.257)
    }
  }
  for(const x of [75.051,84.102,92.579]){
    box(d.service,x,9.92,0,2.397,1.756,30.828)
    box(fluorine,x,9.072,0,1.064,.181,26.641)
  }
  box(basalt,head,8.688,0,.981,4.236,30.93)
  for(let j=-2;j<=2;j++){
    const x=78.579+j*4.424
    box(d.hull,x,14.752,0,3.216,.878,22.881,.214)
    if(mid)box(d.lip,x,15.173,0,1.917,.316,17.162)
  }
}

function hoist(d:Yard){
  const {box,mid,t}=d,x=head
  for(const s of hands){
    const z=s*14.826
    box(steel,x,5.184,z,3.417,9.539,1.886,.334)
    box(rust,x,10.44,z,4.01,5.462,2.313,.482)
    box(rust,x,11.396,s*8.312,2.42,1.86,13.719,.352)
    t.beam(sand,[x,12.929,z],[x,11.726,s*2.659],.493,.599)
    for(const j of hands){
      const a=s*7.22+j*4.593
      box(steel,x,9.966,a,.551,2.82,.791)
      if(mid)box(d.light,x,10.466,a,.781,.335,.559)
    }
    // Paired shallow dust hoods are set back from the sign. Their
    // side arms are tied into an independent pair of heavy cast legs.
    for(const u of [78.123,89.243]){
      box(rust,u,5.226,z,2.327,9.515,1.981,.296)
      box(d.lip,u,9.688,s*9.795,2.152,1.524,10.326)
      box(ink,u,8.987,s*8.737,1.79,.34,7.977)
      if(mid)box(lamp,u,8.753,s*8.737,1.057,.219,7.248)
    }
    for(let i=0;i<5;i++)
      box(i===0?rust:d.hull,76.941+i*3.487,10.889,s*8.924,2.765,1.378,12.267,.293)
    box(sand,83.91,10.284,s*13.769,18.42,1.218,1.847)
    if(mid)bearing(s>0?d:inland(d,head*2,0),x,10.786,15.883,1.183,rust)
  }
}

export function gallery(d:Yard,arm:Arm){
  const wall=arm.s>0?d:inland(d,0,0)
  const face=returnWall(wall,head,0,-1)
  upperPlate(wall)
  if(d.ice){
    pressure(wall)
    airlock(wall)
    weatherLock(face)
  }else if(d.dry){
    pumps(wall)
    hoist(wall)
    takeUp(face)
  }else{
    lookout(wall)
    wire(wall)
    hangers(face)
  }
}
