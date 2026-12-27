import { type V, X, Y, Z } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { label } from '../../port/legends'
import { alloy, iron, steel, seal, sides, tyre } from './schedule'
import { plate, press } from './bodyworkShell'
import { type Camp, amber, black, flange, gasket, oxide, rubbed, sand, zinc } from './bodyworkCampFrame'

// Field repairs follow the exposed outer face, inside the two hinge
// lines. Two colours of stock show where the original skin has worn
// through to the folded edge of a salvaged panel.
function patch(v: Camp, x: number, y: number, z: number) {
  const { t, rig } = v
  const s = Math.sign(x)
  rig.cheek(oxide[0],s,x,[
    [z-0.179,y+0.041],[z-0.132,y+0.088],[z+0.164,y+0.088],
    [z+0.164,y-0.037],[z+0.114,y-0.087],[z-0.179,y-0.087],
  ],0.024,0.005)
  t.box(rubbed,[x,y-0.057,z-0.033],[0.008,0.009,0.257])
  for (const q of sides) for (const k of sides) {
    const a = y+0.047*q, b = z+0.12*k
    t.pipe(zinc,[x-s*0.007,a,b],[x+s*0.009,a,b],0.012,6)
  }
}

function spareWheel(v: Camp) {
  const { t, mid, fine } = v
  const p: V = [0.271,1.217,-1.744]
  t.turn(tyre,p,[
    [-0.078,0.195],[-0.078,0.394],[-0.027,0.458],[0.154,0.458],
    [0.213,0.382],[0.213,0.228],[0.162,0.195],[-0.078,0.195],
  ],fine ? 36 : mid ? 20 : 12,[Y,Z,X])
  t.turn(zinc,p,[[0.161,0.207],[0.147,0.126],[0.111,0.062],[0.111,0]],
    mid ? 16 : 8,[Y,Z,X])
  t.pipe(iron,[p[0],1.132,p[2]],[p[0],1.468,p[2]],0.035,mid ? 12 : 8)
  t.box(v.spare,[p[0],1.418,p[2]],[0.794,0.058,0.077],fine ? 0.021 : 0)
  if (!fine) return
  for (let j=0;j<8;j++) {
    const a=j*Math.PI/4
    const pt = (y:number): V => [p[0]+0.11*Math.cos(a),y,p[2]+0.11*Math.sin(a)]
    t.pipe(black,pt(1.338),pt(1.367),0.022,8)
  }
}

// Light field survey truck. A clamped spare, two assay cases, a foldaway
// sampling boom, a long side locker and a hinged tailgate fill the bed.
export function survey(v: Camp) {
  const { t, mid, fine, paint } = v
  t.box(flange,[0,1.078,-1.644],[2.031,0.157,2.08],mid ? 0.044 : 0)
  for (const s of sides) {
    const x = s*0.969
    t.box(paint,[x,1.299,-1.668],[0.159,0.404,2.023],mid ? 0.043 : 0)
    t.box(zinc,[x,1.489,-1.641],[0.18,0.061,2.062],fine ? 0.021 : 0)
    t.box(v.spare,[x,1.507,-0.789],[0.116,0.803,0.176],mid ? 0.027 : 0)
    if (!mid) continue
    for (const z of [-2.505,-1.84,-1.196,-0.799])
      t.box(iron,[s*1.053,1.323,z],[0.052,0.334,0.062],fine ? 0.012 : 0)
    if (!fine) continue
    for (const z of [-2.212,-1.508])
      t.box(rubbed,[s*1.039,1.411,z],[0.041,0.037,0.282])
    for (const z of [-2.51,-0.835]) {
      t.pipe(steel,[x,1.523,z-0.068],[x,1.523,z+0.068],0.017,8)
      for (const hand of sides)
        t.pipe(steel,[x,1.48,z+hand*0.059],[x,1.567,z+hand*0.059],0.013,8)
    }
    plate(v,label.cargo,[s*1.055,1.289,-1.502],0.413,0.088,0.07,[0,0,-s])
  }
  t.box(black,[0,1.829,-0.792],[1.967,0.127,0.121],mid ? 0.031 : 0)
  t.box(v.spare,[0,1.301,-2.583],[1.854,0.378,0.106],mid ? 0.033 : 0)
  t.box(black,[-0.581,1.293,-1.716],[0.543,0.322,1.404],mid ? 0.046 : 0)
  t.box(sand,[-0.581,1.463,-1.713],[0.529,0.079,1.393],mid ? 0.018 : 0)
  for (const s of sides) {
    t.box(s>0 ? oxide : zinc,[s*0.32,1.273,-0.968],[0.553,0.28,0.343],mid ? 0.038 : 0)
    if (mid) {
      t.box(iron,[s*0.32,1.421,-0.968],[0.549,0.081,0.328],0.018)
      t.box(gasket,[s*0.32,1.454,-0.968],[0.087,0.053,0.344])
    }
  }
  spareWheel(v)
  // Folding mast anchored to the locker. The receiver can be removed
  // without unloading the sample cases or disturbing the wheel clamp.
  t.box(oxide,[-0.607,1.552,-1.237],[0.172,0.194,0.314],mid ? 0.029 : 0)
  t.box(iron,[-0.608,1.548,-2.189],[0.214,0.163,0.176],mid ? 0.029 : 0)
  t.pipe(alloy,[-0.607,1.632,-0.993],[-0.607,1.632,-2.253],0.067,mid ? 16 : 8)
  t.pipe(gasket,[-0.607,1.632,-2.174],[-0.607,1.632,-2.365],0.113,mid ? 16 : 8)
  if (!fine) return
  if (v.theme === 'badlands') patch(v,1.058,1.265,-2.174)
  for (const z of [-1.378,-1.899])
    t.pipe(black,[-0.607,1.632,z-0.042],[-0.607,1.632,z+0.042],0.081,14)
  for (const s of sides) {
    t.box(iron,[s*0.711,1.157,-2.64],[0.239,0.074,0.072],0.017)
    t.pipe(steel,[s*0.636,1.163,-2.676],[s*0.811,1.163,-2.676],0.027,10)
    t.box(black,[s*0.781,1.403,-2.635],[0.104,0.093,0.063],0.015)
  }
  plate(v,label.identity,[0,1.325,-2.643],0.747,0.168,0.039,[-1,0,0])
}

function workshop(v: Camp) {
  const { t, mid, fine } = v
  // A dark back wall and a physical recess leave the near face open.
  // The field bench, parts drawers and two hose drums sit under a hood.
  t.box(black,[0.61,1.868,-1.66],[0.078,0.929,2.379],mid ? 0.018 : 0)
  t.box(zinc,[0.893,1.71,-1.667],[0.563,0.079,2.282],mid ? 0.013 : 0)
  t.box(v.spare,[0.892,1.49,-1.679],[0.519,0.381,2.251],mid ? 0.037 : 0)
  t.box(iron,[0.87,2.352,-1.65],[0.741,0.122,2.565],mid ? 0.033 : 0)
  for (const z of [-2.321,-1.508]) {
    t.pipe(oxide,[0.576,2.014,z],[0.912,2.014,z],0.192,mid ? 20 : 8)
    t.pipe(steel,[0.895,2.014,z],[0.945,2.014,z],0.219,mid ? 20 : 8)
    t.pipe(black,[0.936,2.014,z],[1.006,2.014,z],0.073,mid ? 16 : 8)
    if (!fine) continue
    for (let i=0;i<6;i++)
      t.pipe(gasket,[0.648+i*0.041,2.014,z],[0.677+i*0.041,2.014,z],0.201,20)
    for (let j=0;j<6;j++) {
      const a=j*Math.PI/3
      t.pipe(flange,[0.938,2.014+0.139*Math.cos(a),z+0.139*Math.sin(a)],
        [0.95,2.014+0.139*Math.cos(a),z+0.139*Math.sin(a)],0.046,10)
    }
  }
  if (!mid) return
  t.box(metal.optic(0xc6b189),[1.047,2.288,-1.659],[0.081,0.033,1.852])
  for (const z of [-2.372,-1.678,-0.984]) {
    t.box(black,[1.149,1.531,z],[0.067,0.269,0.633],fine ? 0.01 : 0)
    if (!fine) continue
    for (const y of [1.467,1.596]) {
      t.box(v.paint,[1.176,y,z],[0.049,0.099,0.593],0.008)
      t.box(zinc,[1.2,y+0.017,z],[0.022,0.032,0.293])
    }
  }
  if (!fine) return
  // The retracted test line runs from the rear drum to the manifold
  // in the bench, with a strain relief at each end of the hose.
  formedTube(t,seal,[
    [0.974,2.014,-2.321],[1.096,2.014,-2.321],[1.096,1.834,-2.321],
    [1.096,1.834,-1.876],[1.096,1.722,-1.876],
  ],0.021,0.049,10)
  t.pipe(amber,[1.096,1.724,-1.876],[1.096,1.788,-1.876],0.043,12)
  t.pipe(steel,[0.984,2.014,-2.321],[1.028,2.014,-2.321],0.04,10)
  for (const z of [-1.058,-0.852,-0.647]) {
    t.pipe(steel,[0.781,1.723,z],[0.781,2.145,z],0.071,12)
    t.pipe(black,[0.781,2.127,z],[0.781,2.197,z],0.049,10)
    t.pipe(amber,[0.781,2.181,z],[0.781,2.211,z],0.059,10)
  }
}

function crane(v: Camp) {
  const { t, mid, fine } = v
  const x = -0.487
  t.turn(iron,[x,0,-0.477],[
    [2.234,0],[2.234,0.407],[2.403,0.407],[2.445,0.346],
    [2.544,0.346],[2.559,0.303],[2.559,0],
  ],fine ? 28 : mid ? 16 : 8,[Y,Z,X])
  for (const s of sides) {
    t.box(v.spare,[x+s*0.202,2.711,-0.495],[0.134,0.413,0.484],mid ? 0.063 : 0)
    t.box(iron,[x+s*0.192,2.521,-2.978],[0.084,0.373,0.139],mid ? 0.017 : 0)
  }
  t.pipe(rubbed,[x-0.32,2.777,-0.538],[x+0.32,2.777,-0.538],0.104,mid ? 16 : 8)
  t.box(flange,[x,2.71,-1.736],[0.326,0.246,2.963],mid ? 0.048 : 0)
  t.box(v.paint,[x,2.962,-1.721],[0.411,0.29,2.764],mid ? 0.039 : 0)
  t.box(iron,[x,3.093,-1.604],[0.283,0.104,2.331],mid ? 0.014 : 0)
  t.box(v.white,[x,3.141,-0.659],[0.228,0.096,0.381],mid ? 0.023 : 0)
  t.pipe(steel,[x-0.251,2.796,-3.061],[x+0.251,2.796,-3.061],0.129,mid ? 20 : 8)
  if (!mid) return
  for (const s of sides) {
    t.pipe(black,[x+0.203*s,2.943,-0.644],[x+0.203*s,2.943,-2.639],0.029,fine ? 12 : 8)
    for (const z of [-0.73,-1.477,-2.576])
      t.box(zinc,[x+s*0.217,2.944,z],[0.061,0.108,0.077],fine ? 0.018 : 0)
  }
  if (!fine) return
  t.pipe(gasket,[x,2.548,-3.134],[x,2.766,-3.134],0.027,10)
  t.box(oxide,[x,2.509,-3.131],[0.161,0.108,0.149],0.022)
  for (const s of sides) {
    t.pipe(alloy,[x+s*0.227,2.796,-3.061],[x+s*0.279,2.796,-3.061],0.063,12)
    plate(v,label.lift,[x+s*0.208,3.034,-1.945],0.423,0.081,0.042,[0,0,-s])
  }
}

// Crane truck, deployed for hose and pump repairs. The driver's side
// remains shut; the curb-side storage bay contains a full-depth bench.
export function fieldService(v: Camp) {
  const { t, paint, mid, fine } = v
  t.box(iron,[0,1.289,-1.614],[2.463,0.197,3.792],mid ? 0.041 : 0)
  press(v,paint,[
    [-3.503,-0.279,1.827,0.824,0.491],
    [-3.361,-0.279,1.827,0.916,0.581],
    [0.057,-0.279,1.827,0.916,0.581],
    [0.194,-0.279,1.827,0.833,0.487],
  ],0.18)
  for (const z of [-3.147,-0.153])
    t.box(v.spare,[0.851,1.839,z],[0.726,1.071,0.619],mid ? 0.064 : 0)
  t.box(iron,[0,2.384,-1.623],[2.358,0.086,3.532],mid ? 0.029 : 0)
  workshop(v)
  crane(v)
  for (const s of sides) {
    const x = s*1.171
    t.box(black,[x,1.033,-3.342],[0.216,1.095,0.337],mid ? 0.041 : 0)
    t.box(oxide,[x,0.591,-3.342],[0.288,0.099,0.441],mid ? 0.029 : 0)
    t.pipe(steel,[x,0.38,-3.342],[x,0.624,-3.342],0.089,mid ? 12 : 8)
    t.box(iron,[x,0.362,-3.342],[0.328,0.068,0.462],mid ? 0.021 : 0)
    if (mid)
      t.box(amber,[x,1.324,-3.512],[0.138,0.233,0.039],fine ? 0.013 : 0)
  }
  if (!mid) return
  for (const z of [-2.738,-1.631,-0.524]) {
    t.box(iron,[-1.194,1.862,z],[0.056,0.729,1.033],fine ? 0.021 : 0)
    t.box(paint,[-1.218,1.864,z],[0.04,0.661,0.969],fine ? 0.013 : 0)
    t.box(rubbed,[-1.234,1.648,z],[0.03,0.059,0.239])
    if (fine) for (const k of sides)
      t.box(flange,[-1.237,2.128,z+k*0.283],[0.022,0.061,0.144])
  }
  if (!fine) return
  if (v.theme === 'badlands') patch(v,-1.247,1.891,-2.664)
  plate(v,label.pressure,[-1.242,1.914,-1.631],0.616,0.151,0.038,[0,0,1])
  for (const z of [-2.944,-0.525]) {
    t.box(iron,[0.637,2.454,z],[0.547,0.122,0.347],0.027)
    t.box(v.spare,[0.629,2.506,z],[0.511,0.074,0.319],0.017)
  }
}
