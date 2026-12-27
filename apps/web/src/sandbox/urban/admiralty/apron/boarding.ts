import { metal } from '../../../port/metalwork'
import type { V } from '../../../vessel/geometry'
import { canopy } from '../../../citykit/fabric/concourse'
import { inscription } from '../../estates/front'
import { pad, slab, intake, screw } from '../../../citykit/fabric/armour'
import { type Yard, sides, ink, rib, milk, zinc } from '../works'
import boxes from './clearance.json' with { type: 'json' }

// Mitre both strokes on the centre line. The cast return seats inside
// the sign or the belt surface. There is no overlapping beam at the tip.
function chevron(d:Yard,x:number,y:number,z:number,s:number,walk=false) {
  const [w,h,b,back,face] = walk ? [.77,.439,.132,-.006,.012] : [.377,.834,.218,-.017,.092]
  const axis=(a:number,r:number,l:number):V=>walk?[a,l,s*r]:[s*r,a,l]
  const path=[[-w,0],[0,h],[w,0],[w,-b],[0,h-b],[-w,-b]]
  const level=(height:number)=>path.map(([a,r]):V=>{
    const [u,v,q]=axis(a,r,height)
    return [x+u,y+v,z+q]
  })
  const front=level(face),rear=level(back),coat=walk?d.alum:milk
  for(const j of [0,1]){
    const band=(p:V[])=>[p[j],p[j+1],p[4-j],p[5-j]]
    d.t.face(band(front),coat,axis(0,0,1))
    d.t.face(band(rear),coat,axis(0,0,-1))
  }
  for(let i=0;i<6;i++) {
    const j=(i+1)%6
    const n=axis(path[i][1]-path[j][1],path[j][0]-path[i][0],0)
    d.t.face([front[i],front[j],rear[j],rear[i]],coat,n)
  }
}

// The low illuminated throat reads from the ground while the broad
// crown on the tower remains visible above it in a descending vehicle.
function gate(d: Yard) {
  const { g, t, box, hull, lip, service, glass, light, feature, mid, fine } = d
  const z = boxes[0][1] + boxes[0][3] - 3.816
  for (const s of sides) {
    const x = 13.773 * s
    box(lip, x, 0.627, z, 3.352, 1.254, 5.383)
    pad(d,x,z,3.152,3.727,1.092,10.221,.492,hull,.113)
    // Flanged head kept square to the terminal centre line.
    slab(d,[x,6.173,5.066,2.334,[1.039,1.039,.131,.131]],z-1.992,z+1.623,service,.113)
    t.beam(service,[x-s*.941,4.239,z],[x-s*3.415,6.713,z],.861,2.291)
    box(feature,x,2.781,z+1.727,2.654,2.892,.589)
    box(ink, x, 2.642, z + 2.018, 2.264, 2.483, 0.207)
    box(light, x, 3.563, z + 2.132, 1.977, 0.209, 0.152)
    if (mid) {
      box(glass, x, 2.334, z + 2.142, 1.876, 1.859, 0.126)
      box(fine ? hull : light, x, 2.397, z + 2.212, 1.303, 0.066, 0.032)
      const a = 16.711 * s
      slab(d,[a,9.926,1.911,1.452,.363],z-4.834,z+.933,lip,.069)
      intake(d,x,5.028,z+1.891,2.193,.922,5,lip)
      if(fine)for(const q of sides)for(const h of [1.536,4.021])
        screw(d,x+q*1.213,h,z+2.021,.054)
      if (fine) {
        for (let k = 0; k < 6; k++)
          box(
            k === 3 ? light : lip,
            x + (0.176 - (k % 3) * 0.074) * s,
            2.867 - k * 0.188,
            z + 2.208,
            1.183 - 0.114 * (k % 3),
            0.077,
            0.019,
          )
        box(ink, x, 1.174, z + 2.317, 1.89, 0.246, 0.864, 0.054)
        box(zinc, x, 1.302, z + 2.465, 1.711, 0.029, 0.431)
        box(d.fire, x, 1.337, z + 2.39, 0.675, 0.043, 0.177)
      }
    }
  }
  box(service, 0, 8.137, z, 36.412, 4.08, 3.781)
  box(ink, 0, 8.068, z + 1.843, 35.663, 3.634, 0.444)
  box(lip, 0, 9.923, z + 1.331, 36.012, 0.381, 2.438)
  box(light, 0, 6.218, z + 1.956, 35.338, 0.187, 0.586)
  if (!mid) return
  inscription(g, 'DEPARTURES', [0, 8.412, z + 2.09], 18.726, 2.201, hull, true, true)
  for (const s of sides) {
    const x = s * 13.668
    const color = s < 0 ? 0xa4eadf : 0xffc367
    box(d.feature, x, 8.071, z + 2.106, 7.37, 2.836, 0.126)
    inscription(
      g,
      s < 0 ? 'ARRIVALS' : 'TRANSFER',
      [x, 8.252, z + 2.194],
      6.418,
      1.059,
      metal.optic(color),
      true,
      true,
    )
    box(milk, x, 7.372, z + 2.22, 3.321, 0.184, 0.122)
    chevron(d,x+s*.926,7.372,z+2.169,s)
    g.lamp([x, 6.029, z + 1.871], color, 3.92, -1)
  }
}

// A protected moving walkway, flush with the deck at both ends. Glass
// windscreens and luminous end rollers flank the unobstructed centre.
function belt(d: Yard, s: number) {
  const { g, box, t, mid, fine, feature, lip, glass, hull, light, service } = d
  const a = s * 14.2
  box(service, a, 0.069, 227, 5.944, 0.138, 119)
  box(rib, a, 0.158, 227, 5.637, 0.064, 118.55)
  for (const k of sides) {
    const x = a + k * 2.741
    box(lip, x, 0.26, 227, 0.468, 0.52, 118.32)
    box(glass, x, 0.886, 227, 0.179, 0.824, 117.17)
    box(ink, x, 1.347, 227, 0.222, 0.133, 117.3)
    box(light, x, 0.413, 227, 0.514, 0.049, 117.569)
    if (!mid) continue
    for (const q of sides) {
      const z = 227 + q * 58.909
      box(hull, x, 0.704, z, 0.615, 1.408, 1.716, 0.161)
      box(ink, x, 1.173, z + q * 0.836, 0.491, 0.274, 0.107)
      box(q === s ? feature : light, x, 1.175, z + q * 0.907, 0.227, 0.133, 0.049)
      if (fine) {
        box(ink, x, 1.462, z, 0.382, 0.171, 1.227, 0.038)
        for (const sign of sides)
          t.pipe(
            lip,
            [x + sign * 0.169, 0.36, z + 0.902 * q],
            [x + sign * 0.169, 1.216, z + 0.902 * q],
            0.027,
            6,
          )
      }
    }
    if (!fine) continue
    for (let i = 0; i < 18; i++) {
      const z = 173.073 + i * 6.339
      box(zinc, x, 0.925, z, 0.22, 0.859, 0.068)
      box(ink, x, 0.286, z, 0.508, 0.198, 0.27)
    }
  }
  if (!mid) return
  for (const q of sides) box(feature, a, 0.193, 227 + q * 58.951, 4.966, 0.013, 0.406)
  for (let i = 0; i < 10; i++) {
    const z = 174.341 + 11.613 * i
    chevron(d,a,.19,z,s,true)
  }
  if (!fine) return
  for (let k = 0; k < 137; k++) {
    const z = 169.511 + k * 0.845
    box(ink, a, .189, z+.0115, 4.944, .008, .023)
  }
  for (const q of sides) g.lamp([a, 1.034, 227 + q * 58.933], light[0], 2.76, -1)
}

// Ground dispatch pockets. The counter is lowered at one end for seated
// passengers. Luggage passes through the glazed back to a separate belt.
function dispatch(d: Yard, s: number, z: number) {
  const { g, t, box, mid, fine, service, glass, light, hull, lip, feature } = d
  const x = s * 24.815
  pad(d,x,z,8.533,9.024,0,.438,.779,rib,.101)
  pad(d,x,z,7.987,8.251,.383,4.226,.662,service,.098)
  slab(d,[x,2.552,6.841,2.739,.313],z+3.987,z+4.206,ink,.069,lip)
  slab(d,[x,2.629,6.168,2.101,.291],z+4.169,z+4.248,glass,.023)
  pad(d,x,z,9.288,9.791,4.072,4.675,.853,hull,.124)
  // Recessed pressure equaliser on the sheltered return side.
  box(ink,x+s*3.991,1.794,z-1.211,.153,1.817,4.298)
  if(mid)for(let i=0;i<(fine?9:5);i++)
    box(lip,x+s*4.101,1.091+i*(fine?.174:.341),z-1.211,.196,.086,3.992)
  box(service, x - 0.796 * s, 1.213, z + 4.291, 5.364, 0.609, 1.211)
  box(hull, x - 0.796 * s, 1.529, z + 4.558, 5.908, 0.206, 1.044)
  box(service, x + 2.762 * s, 0.422, z + 4.318, 1.348, 0.844, 1.251)
  box(hull, x + 2.958 * s, 0.861, z + 4.793, 1.578, 0.14, 1.332)
  box(ink, x, 3.898, z + 4.146, 7.016, 0.564, 0.52)
  box(light, x, 4.228, z + 4.874, 7.092, 0.144, 0.057)
  if (!mid) return
  inscription(
    g,
    s < 0 ? 'BAG DROP' : 'CHECK IN',
    [x, 3.903, z + 4.429],
    5.184,
    0.443,
    light,
    true,
    true,
  )
  for (const q of sides) {
    const u = x + q * 1.451
    box(lip, u, 2.771, z + 4.245, 0.085, 2.142, 0.124)
    box(ink, u, 1.822, z + 4.55, 0.944, 0.582, 0.155)
    box(d.sheen, u, 1.844, z + 4.659, 0.806, 0.427, 0.076)
    box(feature, u, 1.728, z + 4.699, 0.685, 0.036, 0.021)
    if (fine) {
      box(milk, u, 1.963, z + 4.701, 0.539, 0.043, 0.016)
      box(zinc, u, 1.633, z + 4.843, 0.812, 0.044, 0.372)
      for (let i = 0; i < 6; i++) box(ink, u - 0.333 + i * 0.124, 1.662, z + 4.891, 0.087, 0.023, 0.084)
      t.pipe(lip, [u, 0, z + 5.851], [u, 0.972, z + 5.851], 0.089, 8)
      t.pipe(ink, [u, 0.942, z + 5.851], [u, 1.115, z + 5.851], 0.116, 12)
      box(light, u, 1.124, z + 5.851, 0.193, 0.027, 0.129)
    }
  }
  if (!fine) return
  for (const q of sides) {
    const a = x + q * 3.353
    t.beam(zinc, [a, 0.847, z + 4.235], [a, 3.933, z + 4.235], 0.114, 0.177)
    box(ink, a, 1.365, z + 4.843, 0.471, 1.667, 0.472, 0.044)
    box(feature, a, 2.217, z + 4.841, 0.413, 0.091, 0.411)
  }
  box(ink, x, 4.731, z, 4.944, 0.214, 5.311)
  for (let k = -4; k <= 4; k++) box(lip, x, 4.927, z + k * 0.497, 4.617, 0.224, 0.274)
}

export function boarding(d: Yard) {
  canopy(d)
  gate(d)
  for (const s of sides) {
    belt(d, s)
    dispatch(d, s, 202)
    dispatch(d, s, 270)
  }
}
