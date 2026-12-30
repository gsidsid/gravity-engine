import { type V, X, Y, Z } from '../../vessel/geometry'
import { type Metro, boot, brushed, coal, hands, heads, nickel, safety, steel } from './metroStock'

function axle(m: Metro, x: number) {
  const { t, mid, fine } = m
  const r=0.504, n=fine ? 40 : mid ? 20 : 12
  t.pipe(coal,[x,r,-2.294],[x,r,2.294],0.146,mid ? 16 : 8)
  for (const s of hands) {
    // 328 mm of turned steel on 440 mm rail heads, centres at ±2.08 m.
    const p: V = [x,r,s*2.08]
    const z: V = [0,0,s]
    t.turn(brushed,p,[
      [-0.179,0],[-0.179,0.453],[-0.164,r],[0.164,r],[0.179,0.437],
    ],n,[z,Y,[-s,0,0]])
    t.turn(steel,p,[[0.179,0.437],[0.101,0.341],[0.101,0.197],[0.193,0.161],[0.193,0]],
      n,[z,Y,[-s,0,0]])
    t.box(m.beamCoat,[x,0.676,s*2.362],[0.543,0.71,0.265],mid ? 0.074 : 0)
    if (!mid) continue
    t.pipe(nickel,[x,r,s*2.454],[x,r,s*2.544],0.161,fine ? 20 : 12)
    t.pipe(coal,[x,r,s*2.527],[x,r,s*2.58],0.109,fine ? 16 : 8)
    if (!fine) continue
    for(let j=0;j<6;j++) {
      const a=j*Math.PI/3,u=x+0.136*Math.cos(a),v=r+0.136*Math.sin(a)
      t.pipe(brushed,[u,v,s*2.538],[u,v,s*2.567],0.019,6)
    }
    for (const q of hands)
      t.box(steel,[x+q*0.277,0.834,s*2.385],[0.073,0.343,0.159],0.023)
  }
}

function bogie(m: Metro, x: number) {
  const { t, mid, fine } = m
  t.box(coal,[x,0.877,0],[3.154,0.497,3.741],mid ? 0.093 : 0)
  for (const s of hands) {
    t.box(steel,[x,0.956,s*2.366],[3.407,0.232,0.314],mid ? 0.041 : 0)
    t.box(m.trim,[x,0.818,s*2.361],[1.256,0.228,0.254],mid ? 0.054 : 0)
    if (!mid) continue
    for (const q of hands) {
      const u=x+q*0.397
      t.pipe(boot,[u,0.461,s*2.379],[u,0.854,s*2.379],0.174,fine ? 16 : 8)
      t.box(coal,[u,0.488,s*2.378],[0.446,0.099,0.429],fine ? 0.024 : 0)
      if(!fine) continue
      for(let k=0;k<4;k++) {
        const y=0.561+k*0.064
        t.pipe(nickel,[u,y,s*2.379],[u,y+0.031,s*2.379],0.188,14)
      }
      t.beam(brushed,[u,0.497,s*2.555],[x+q*0.966,0.841,s*2.477],0.041,0.063)
    }
  }
}

function drawbar(m: Metro, s: number) {
  const { t, fine, mid } = m
  // The draft gear meets its neighbour on the ±11 m planes. All other
  // equipment, including the folded corridor, is short of those planes.
  t.box(steel,[s*9.883,0.826,0],[0.79,0.538,2.107],mid ? 0.097 : 0)
  t.box(boot,[s*10.339,0.871,0],[0.746,0.374,0.815],mid ? 0.072 : 0)
  t.box(brushed,[s*10.716,0.867,0],[0.468,0.237,0.393],mid ? 0.046 : 0)
  t.box(coal,[s*10.906,0.873,0],[0.188,0.489,0.743],mid ? 0.04 : 0)
  if (!mid) return
  for (const q of hands) {
    t.pipe(steel,[s*10.194,0.791,q*0.578],[s*10.791,0.791,q*0.289],0.061,fine ? 10 : 6)
    t.box(safety,[s*10.923,0.894,q*0.376],[0.096,0.126,0.021])
    if (!fine) continue
    t.pipe(nickel,[s*10.706,0.757,q*0.176],[s*10.706,1.023,q*0.176],0.077,12)
    t.pipe(boot,[s*10.204,0.667,q*0.706],[s*10.478,0.592,q*0.456],0.038,8)
    t.pipe(boot,[s*10.478,0.592,q*0.456],[s*10.716,0.747,q*0.138],0.038,8)
  }
}

// Static depots draw the complete train. On an operating line each pair
// of axles runs as a single sprung truck under the fixed body.
export function gear(m: Metro, part: 'complete' | 'body' | 'bogie' = 'complete') {
  const { t, mid, fine } = m
  if (part==='bogie') {
    axle(m,-1.13)
    axle(m,1.13)
    bogie(m,0)
    return
  }
  // Rolled solebar, full-width bearing frames and the centreline linear
  // motor. The reaction plate in the interline deck lies 102 mm below Y0.
  t.loft(steel,[
    [-10.114,0.122,2.171,0.079],[-9.832,0.176,2.433,0.107],
    [9.832,0.176,2.433,0.107],[10.114,0.122,2.171,0.079],
  ],[0,1.203,0],[X,Y,Z])
  if(part==='complete') for (const x of heads) axle(m,x)
  for (const s of hands) {
    if(part==='complete') bogie(m,7.08*s)
    else {
      // 310 mm of overlap for vertical travel at a change of grade.
      t.box(boot,[7.08*s,0.973,0],[1.84,0.412,2.813],mid ? 0.082 : 0)
      if(mid) for(const side of hands)
        t.box(steel,[7.08*s,0.999,1.594*side],[1.572,0.31,0.341],0.038)
    }
    drawbar(m,s)
  }
  t.box(coal,[0,0.774,0],[9.673,0.683,3.821],mid ? 0.117 : 0)
  t.box(boot,[0,0.327,0],[8.271,0.426,1.292],mid ? 0.074 : 0)
  t.box(brushed,[0,0.122,0],[7.816,0.108,0.719],mid ? 0.021 : 0)
  for (const s of hands) {
    for(const x of [-3.198,0,3.198]) {
      t.box(m.beamCoat,[x,0.762,s*2.056],[3.111,0.717,0.642],mid ? 0.083 : 0)
      if (!mid) continue
      t.box(coal,[x,0.738,s*2.396],[2.788,0.446,0.132],fine ? 0.041 : 0)
      for (const h of [-1,0,1])
        t.box(nickel,[x,0.734+h*0.113,s*2.457],[2.59,0.044,0.078])
      if (!fine) continue
      for (const q of hands) {
        t.box(steel,[x+q*0.716,0.753,s*2.468],[0.083,0.53,0.093],0.013)
        t.pipe(brushed,[x+q*0.716,0.949,s*2.50],[x+q*0.716,0.949,s*2.536],0.029,8)
      }
    }
  }
}
