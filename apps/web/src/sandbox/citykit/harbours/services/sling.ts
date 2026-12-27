import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { intake, legend, pad, screw, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { amber, brass, inspection, nickel, pallet, porcelain, shade, tag, trace, walk } from './plant'
import { cradle } from './loads'

// The cargo deck is parked low in four fixed guide rails. Two reeved
// lines run to each travelling shoe and the drive brake stays overhead.
export function stores(d: Yard) {
  const { box, mid, fine } = d
  const x = -2021
  pad(d, x, -789, 109, 231, 14, 26.28, 9.36, d.spine, 1.397)
  pad(d, x, -788, 91, 227, -182, -167, 11.63, rib, 1.14)
  for (const z of [-886, -690]) {
    box(ink, x, -139.286, z, 76.38, 6.276, 9.192, .858)
    box(d.spine, x, 11.252, z, 91.361, 14.143, 28.794, 1.67)
    for (const s of sides) hoist(d, x, z, s)
    if (mid) {
      box(d.lip, x, -139.511, z+4.73, 55.359, 3.244, 1.345, .218)
      if (z === -690) {
        tag(d,'HOLD',x,-139.512,z+5.347,18.837,4.134)
        for (const s of sides) inspection(d,x+17.185*s,-139.512,z+5.351,6.972)
      }
    }
  }
  for (const s of sides) {
    const u = x + s*39
    box(ink, u, -188, -788, 9.317, 20.33, 212.479, 1.123)
    box(weld, u, -183.31, -788, 11.576, 4.135, 211.936, .617)
    if (mid) {
      const side = returnWall(d, u, -788, s < 0 ? -1 : 1)
      walk(side, 0, -166.564, .447, 169.14)
      for (const [j,z] of [-867,-829,-791,-753,-715].entries()) {
        box(d.spine, u, -185.258, z, 13.22, 21.322, 4.686, .751)
        if (fine) box(amber, u+6.472*s, -185.267, z, 1.041, 10.47, 2.67)
        if (j % 2 === 1) inspection(side, -s*(z+788)-11.5,-173.785,6.5,7.679)
      }
      box(amber,u,-188,-681.148,6.464,8.931,2.171)
      for (const z of [-864,-821,-755,-712])
        box(weld, u-4.662*s,-161.178,z,2.716,12.317,3.317,.213)
      box(rib, u-4.712*s,-156.051,-788,2.368,1.966,154.69)
      box(amber, u-4.723*s,-155.053,-788,1.236,.52,150.973)
    }
  }

  // Four low cargo tracks. The narrow centre aisle gives a clear sight
  // line through both gates and between the secured loads.
  for (const s of sides) {
    for (const k of sides) {
      const u = x+s*15.26+k*8.13
      box(nickel,u,-166.688,-788,1.424,1.318,168.355)
      if (fine) for (const z of [-861,-814,-775,-719])
        box(amber,u,-166.041,z,1.771,.998,2.42)
    }
    for (const z of [-746,-832]) {
      const u = x+s*15.26
      pad(d,u,z,23.868,69.192,-167.219,-165.552,2.673,shade,.247)
      if (s < 0 && z === -746) {
        cradle(d,u,-165.552,z,58,porcelain)
      } else if (s > 0 && z === -832) {
        cradle(d,u,-165.552,z,54,trace)
      } else {
        for (const [j,k] of [-1,0,1].entries()) {
          const p = z+22.15*k
          for (const a of sides) {
            if (j===0 && s<0 && a<0) continue
            pallet(d,u+a*5.394,-165.552,p,k ? d.service : nickel,a > 0)
            if ((a===s && k!==1) || (j===2 && s>0))
              pallet(d,u+a*5.394,-155.816,p,k ? trace : d.alum,true)
          }
        }
      }
      if (!mid) continue
      for (const k of sides) for (const a of sides) {
        box(weld,u+11.279*k,-163.51,z+a*29.868,2.217,5.384,4.887,.36)
        box(amber,u+11.275*k,-160.942,z+a*29.868,1.737,.703,3.669)
      }
    }
  }

  slab(d,[x,-173.838,59.87,13.102,2.151],-677,-671.48,shade,.851,nickel)
  legend(d,'LIFT',x,-173.838,-671.46,28.61,8.27,porcelain)
  for (const s of sides) inspection(d,x+s*21.07,-173.838,-671.48,6.24)
  if (!mid) return
  // Servo housings lock the bridge plate on approach. At the parked
  // stop the comb is flush and the gap between the guide rails closed.
  box(d.spine,x,-166.627,-679.792,54.379,1.411,9.239,.291)
  box(amber,x,-165.964,-677.363,50.947,.456,1.465)
  for (const s of sides) {
    box(shade,x+s*23.07,-188.277,-694.948,25.217,16.937,31.434,2.793)
    intake(d,x+s*23.07,-188.277,-679.231,18.679,8.272,6)
    for (const z of [-743,-813,-874])
      box(weld,x+s*17.73,-182.619,z,37.512,7.581,12.928,.973)
  }
}

function hoist(d: Yard, x: number, z: number, s: number) {
  const { box, t, mid, fine } = d
  const u = x + s*39
  const a = x + s*24.912
  const v = -2.341
  box(weld,u,-78,z,7.91,196.845,9.012,.915)
  box(d.service,u,-154.374,z,11.528,34.832,17.156,1.732)
  box(d.spine,x+s*30.546,-151.695,z,8.052,34.368,11.635,1.079)
  box(rib,x+s*23.718,-1.884,z-6.684,24.844,21.518,8.416,1.892)
  t.pipe(ink,[a,v,z-5.318],[a,v,z+5.773],6.462,fine ? 32 : mid ? 18 : 9)
  for (const k of sides) {
    const b = z+2.011*k
    t.pipe(nickel,[a+s*6.09,-146.43,b],[a+s*6.09,v,b],.678, fine ? 10 : 6)
  }
  if (!mid) return
  t.pipe(brass,[u + 2.1,-171,z+4.17],[u+2.1,19.63,z+4.17],1.586,fine ? 12 : 7)
  box(ink,u+3.936*s,-60.752,z-1.413,2.163,150.169,4.781)
  for (const y of [-123.5,-65.1,-6.7]) {
    box(d.lip,u,y,z,11.954,7.516,14.913,.942)
    box(shade,u,y,z+7.11,8.98,4.311,1.841)
    box(y===-123.5 ? amber : zinc,u,y,z+7.94,6.218,1.966,.687)
  }
  const p: V = [a,v,z]
  t.band(weld,p,4.471,7.72,8.125,3.156,.673,fine ? 36 : 24,[Z,X,Y])
  t.pipe(amber,[a,v,z+5.379],[a,v,z+8.626],3.534,fine ? 20 : 12)
  t.pipe(rib,[a,v,z+8.213],[a,v,z+9.538],1.893,8)
  if (fine) for (let j=0; j<8; j++) {
    const angle = j*Math.PI/4
    screw(d,a+6.128*Math.cos(angle),v+6.128*Math.sin(angle),z+7.72,.657)
  }
  const b = x+s*32.7
  slab(d,[b,-148.377,14.92,18.847,3.616],z+4.812,z+10.363,d.lip,1.044,weld)
  t.pipe(shade,[b,-148.377,z+9.29],[b,-148.377,z+12.733],5.446,fine ? 28 : 12)
  t.pipe(nickel,[b,-148.377,z+12.108],[b,-148.377,z+13.49],3.781,fine ? 16 : 8)
  t.pipe(ink,[b,-148.377,z+13.266],[b,-148.377,z+14.419],1.92,6)
  if (fine) {
    box(amber,b,-154.879,z+10.575,7.713,1.686,1.041,.168)
    for (const k of sides) screw(d,b+4.169*k,-141.823,z+10.363,.862)
  }
}
