import { metal } from '../../port/metalwork'
import { Y, type Axes, type V } from '../../vessel/geometry'
import { both, copper, dark, edge, iron, nickel, seal } from './stock'
import { bed, gold, pewter, shell, spindle, type Bench } from './instrument-bench'

/** A section through one of the two Pelagos sounding heads. The near
 * pressure wall has been removed. A continuous magnetic spine carries
 * the four sampling stages between the two stayed end castings. */
export function sounder(p: Bench) {
  const { t, mid, fine, ink, trim, glow, ice, sand } = p
  const at: V = [0,6.624,0]
  const axis: Axes = [[.8,0,.6],[.6,0,-.8],Y]
  const {point, polar, shroud} = spindle(p,at,axis)
  bed(p, 8.124, 6.76, 2.124)
  const n = fine ? 32 : mid ? 18 : 12
  const bearing: Axes = [Y,axis[0],axis[1]]
  for (const f of both) {
    const u = f * 4.658, x = u*.8, z = u*.6
    t.loft(iron,[[1.209,1.315,2.109,.411],[1.635,1.315,2.109,.411],
      [2.641,.807,1.428,.286],[4.249,.807,1.428,.286]],[x,0,z],bearing)
    t.loft(seal,[[3.083,.936,1.764,.308],[4.247,.936,2.01,.367]],[x,0,z],bearing)
    if (mid) for (const s of both) {
      t.beam(edge,point(u,s*1.771,-5.264),point(u,s*2.719,-1.544),.474,.556,fine?.087:0)
      t.pipe(iron,point(u,s*2.558,-1.601),point(u,s*3.106,-1.601),.448,fine?16:8)
      if (fine) {
        t.pipe(nickel,point(u,s*3.054,-1.601),point(u,s*3.24,-1.601),.303,16)
        t.box(seal,point(u,s*3.248,-1.601),[.182,.097,.267],0,axis)
        t.box(trim,point(u,s*1.641,-5.038),[1.984,.761,.094],0,axis)
      }
    }
  }
  t.loft(ink,[[-7.46,2.012,1.856,.983],[-6.272,3.138,3.114,1.514],[-3.927,3.138,3.114,1.514]],at,axis)
  t.loft(pewter,[[3.385,3.18,3.181,1.619],[4.829,3.18,3.181,1.619],
    [5.28,2.729,2.73,1.416],[6.191,2.261,2.227,1.173]],at,axis)
  // One closed spine, cold black baffles and an antireflection coating
  // deliberately set behind the front retaining ring.
  t.pipe(shell, point(-4.144,0,0), point(3.517,0,0), 1.037, n)
  t.turn(iron,at,[[6.098,0],[6.098,2.042],[6.397,2.042],[6.896,1.817],
    [6.896,1.577],[6.559,1.422],[6.559,0]],n,axis)
  t.band(metal.glass(0x264447),at,6.517,6.752,1.412,0,0,n,axis)
  t.band(nickel,at,6.77,6.953,1.872,1.775,fine?.031:0,n,axis)
  const low = ice ? 3.48 : sand ? 3.06 : 3.27, high = 7.237
  shroud(ink,-4.037,3.527,2.78,3.098,low,high,fine?24:mid?16:9)
  for (let i=0; i<4; ++i) {
    const u = -3.11+i*1.801, r = [2.28,2.544,2.167,1.793][i]
    t.band(i===1?trim:edge,at,u-.319,u+.319,r,.991,0,n,axis)
    if (mid) {
      t.band(seal,at,u-.163,u+.123,r+.075,r-.158,0,n,axis)
      t.band(copper,at,u-.027,u+.086,r+.098,r+.029,0,n,axis)
      for (const a of [1.23,2.149,2.846]) {
        const normal: V = [Math.cos(a)*.6,Math.sin(a),-Math.cos(a)*.8]
        const tangent: V = [-Math.sin(a)*.6,Math.cos(a),Math.sin(a)*.8]
        const local: Axes = [axis[0],normal,tangent]
        t.box(shell,polar(u,r+.113,a),[.723,.291,.513],fine?.041:0,local)
        if (fine) {
          t.box(nickel,polar(u,r+.275,a),[.481,.138,.362],0,local)
          t.box(i===0?glow:gold,polar(u,r+.355,a),[.241,.081,.142],0,local)
          for (const f of both) t.pipe(iron,polar(u+f*.236,r+.189,a),polar(u+f*.236,r+.337,a),.087,7)
        }
      }
    }
  }
  // Feed and return disappear into both pressure bulkheads.
  t.pipe(copper,point(-4.131,-2.286,-.876),point(3.677,-2.286,-.876),ice?.333:.178,mid?12:7)
  if (!mid) return
  t.band(dark,at,6.73,6.82,.843,0,0,n,axis)
  t.band(trim,at,6.713,6.812,1.321,1.236,0,n,axis)
  t.band(steelInk,at,-7.661,-7.305,1.646,0,0,n,axis)
  for (const a of [low,high]) {
    t.beam(edge,polar(-4.142,2.964,a),polar(3.681,2.964,a),.184,.274)
    if (fine) {
      t.pipe(gold,polar(-4.226,3.067,a),polar(3.741,3.067,a),.083,10)
      for (const u of [-3.488,-1.133,1.235,2.979])
        t.pipe(iron,polar(u-.111,3.067,a),polar(u+.114,3.067,a),.167,10)
    }
  }
  for (const f of both) {
    const u = f<0 ? -4.100 : 3.624
    t.band(shell,at,u-.137,u+.137,3.441,2.316,0,n,axis)
    t.band(ink,at,u-.056,u+.068,3.488,3.371,0,n,axis)
    t.box(iron,point(u+f*.912,0,3.069),[1.236,2.02,.232],fine?.056:0,axis)
    t.box(glow,point(u+f*.921,0,3.197),[.156,1.577,.093],0,axis)
    if (fine) for (let j=0; j<12; ++j) {
      const a = Math.PI*j/6+.078
      t.pipe(nickel,polar(u-.163,3.248,a),polar(u+.177,3.248,a),.114,8)
    }
  }
  if (ice) {
    t.pipe(pewter,point(-4.17,-2.413,-1.523),point(3.746,-2.413,-1.523),.438,n)
    for (const u of [-3.181,-.578,2.748])
      t.pipe(ink,point(u-.153,-2.413,-1.523),point(u+.153,-2.413,-1.523),.521,12)
  } else if (sand) {
    for (let j=0; j<7; ++j)
      t.box(j===0?trim:iron,point(-3.376+j,-2.392,-1.267),[.266,1.056,1.378],fine?.069:0,axis)
  } else {
    for (const f of both)
      t.pipe(f<0?trim:nickel,point(-4.179,-2.451,-1.623+f*.21),point(3.699,-2.451,-1.623+f*.21),.138,10)
  }
  if (fine) for (let j=0; j<6; ++j) {
    const a = (j+.5)*Math.PI/3
    t.pipe(ink,polar(6.497,1.673,a),polar(6.958,1.673,a),.138,10)
    t.pipe(nickel,polar(6.924,1.673,a),polar(7.04,1.673,a),.08,8)
  }
}
const steelInk = metal.satin(0x465659)
