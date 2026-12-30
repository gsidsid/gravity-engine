import { coldBank, dustBank, rainBank } from '../../citykit/rail/expressFixturesRoof'
import type { V } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Metro, boot, brushed, coal, hands, nickel, safety, steel } from './metroStock'

// The Alpine monitor admits daylight between the rain gutters. The
// scuppers run behind the two raised roof intakes at either end.
function rain(m: Metro) {
  const { t, mid, fine } = m
  t.loft(m.trim,[
    [-7.781,0.182,1.111,0.119],[-7.465,0.333,1.344,0.179],
    [7.465,0.333,1.344,0.179],[7.781,0.182,1.111,0.119],
  ],[0,4.802,0])
  const glass=metal.glass(0x254646)
  for(const s of hands) {
    t.box(m.beamCoat,[0,4.633,s*2.079],[18.743,0.199,0.325],mid ? 0.067 : 0)
    t.box(glass,[0,5.133,s*0.609],[12.712,0.074,1.022],mid ? 0.032 : 0)
    t.box(steel,[s*8.113,4.91,0],[2.23,0.731,2.203],mid ? 0.172 : 0)
    if(s>0)t.box(m.skin,[s*8.116,5.29,0],[2.118,0.293,1.973],mid ? 0.11 : 0)
    if (!mid) continue
    t.box(boot,[0,4.725,s*2.076],[18.358,0.05,0.15])
    if(s>0)for(let j=0;j<7;j++)
      t.box(coal,[s*8.141-0.71+j*0.239,5.425,0],[0.137,0.072,1.666])
    if (fine) for(const x of [-8.92,-7.244,7.244,8.92])
      t.pipe(nickel,[x,4.579,s*1.712],[x,4.683,s*2.093],0.063,10)
  }
  for(let j=-3;j<=3;j++)
    t.box(nickel,[j*2.112,5.146,0],[0.124,0.142,2.46],fine ? 0.031 : 0)
  t.box(m.skin,[0,5.217,0],[13.039,0.213,0.307],mid ? 0.054 : 0)
}

// The insulated sleeve closes around the ice train's supply and return
// manifolds. Each removable cartridge sits under an independent lid.
function cold(m: Metro) {
  const { t, mid, fine } = m
  t.loft(m.skin,[
    [-9.486,0.197,1.421,0.129],[-9.082,0.511,1.826,0.279],
    [9.082,0.511,1.826,0.279],[9.486,0.197,1.421,0.129],
  ],[0,4.911,0])
  for(const s of hands) {
    const z=s*1.934
    t.pipe(m.trim,[-8.886,4.789,z],[8.886,4.789,z],0.188,fine ? 20 : 8)
    for(const x of [-8.63,-4.39,0,4.39,8.63]) {
      t.box(m.beamCoat,[x,4.773,z],[0.312,0.416,0.522],mid ? 0.077 : 0)
      if (fine) t.box(brushed,[x,4.768,z+s*0.239],[0.182,0.301,0.103],0.028)
    }
  }
  for(let j=0;j<5;j++) {
    const x=(j-2)*3.511
    t.box(m.beamCoat,[x,5.423,0],[3.341,0.119,2.867],mid ? 0.046 : 0)
    t.box(m.skin,[x,5.508,0],[3.252,0.227,2.754],mid ? 0.094 : 0)
    if(!mid) continue
    for(const s of hands) {
      t.box(m.trim,[x,5.608,s*0.873],[2.788,0.072,0.397])
      if(fine) for(const q of hands)
        t.box(nickel,[x+q*1.168,5.642,s*0.873],[0.16,0.058,0.427],0.018)
    }
  }
}

// Copper uses offset filter banks. The shaded service walk separates
// dust collection from the clean-air return. Two independent skid sizes
// leave the compressor and drop pipes accessible without lifting the hood.
function grit(m: Metro) {
  const { t, mid, fine } = m
  for(const s of hands) {
    t.box(steel,[0,4.626,s*2.032],[18.867,0.174,0.381],mid ? 0.058 : 0)
    const x=s*4.893, z=s*0.317
    const w=s>0 ? 3.31 : 3.957
    t.loft(m.beamCoat,[
      [-w,0.309,1.003,0.132],[-w+0.272,0.54,1.258,0.177],
      [w-0.272,0.54,1.258,0.177],[w,0.309,1.003,0.132],
    ],[x,5.011,z])
    t.box(m.trim,[x,5.518,z],[2*w-0.487,0.185,2.141],mid ? 0.052 : 0)
    t.box(coal,[x,5.133,z+s*1.251],[2*w-0.886,0.473,0.136])
    t.pipe(steel,[x-w,4.823,z-s*1.63],[x+w,4.823,z-s*1.63],0.257,mid ? 16 : 8)
    if (!mid) continue
    for(let i=0;i<3;i++) t.box(nickel,[x,4.993+i*0.117,z+s*1.323],[2*w-1.079,0.058,0.063])
    for(let i=-2;i<=2;i++) {
      const a=x+(w-0.554)*i*0.5
      t.box(m.skin,[a,5.585,z],[0.101,0.112,2.227])
      t.box(nickel,[a,4.836,z-s*1.611],[0.169,0.564,0.571],fine ? 0.047 : 0)
      if (fine) t.box(safety,[a,5.16,z+s*1.323],[0.079,0.462,0.108])
    }
    if (fine) for (const q of hands) {
      const p: V=[x+q*(w-0.747),5.613,z]
      t.box(coal,p,[0.581,0.049,1.372],0.017)
      for(let j=-3;j<=3;j++)
        t.box(brushed,[p[0],5.633,p[2]+j*0.162],[0.432,0.027,0.083])
    }
  }
}

export function roof(m: Metro) {
  if (m.ice) { cold(m); coldBank(m) }
  else if (m.dry) { grit(m); dustBank(m) }
  else { rain(m); rainBank(m) }
}
