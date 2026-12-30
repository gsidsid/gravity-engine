import { tile } from '../../port/kit'
import { charcoal, zinc, iron, copper, steel, folded, sides } from '../crown/shop'
import { hatch } from '../crown/service'
import { type Yard, slot, seat, guard } from './bench'
import { lightwell } from './headworks'

// Western lookout and flood boom, bolted into the four corners of the
// return above the west lift. Operators can walk beneath the hoist.
function soundings(a: Yard) {
  const { site:b, block, lod, near, g } = a
  const x=-220
  seat(a,iron,x,221,-15.9,31.971,78.631,1.274)
  seat(a,b.frame,x,222.274,5.371,27.994,31.271,12.817)
  block(b.line,x,234.867,4.672,32.121,3.196,37.402)
  lightwell(a,x,229.887,21.0065,23.468,6.867,2.652,tile.transit)
  for (const s of sides) {
    const u=x+10.71*s
    block(b.rib,u,237.623,-36.187,6.112,31.134,12.74)
    block(b.frame,u,248.872,-35.733,7.715,8.376,16.735)
    if(lod) {
      for(const z of [-42.552,-29.711])block(iron,u,235.823,z,2.777,26.951,1.36)
      if(near)for (const h of [225,235,245])block(zinc,u,h,-36.15,6.882,1.117,13.612)
    }
  }
  block(b.line,x,253.892,-36.199,31.473,3.847,12.883)
  g.pipe(zinc,[x-7.467,247.662,-36.187],[x+7.467,247.662,-36.187],3.531,near?24:lod?16:8)
  for (const s of sides) {
    const u=x+s*4.551
    g.pipe(iron,[u,228.347,-32.937],[u,247.681,-32.937],.271,lod?8:6)
  }
  block(b.trim,x,227.791,-32.937,14.452,1.731,3.752)
  if (!lod) return
  block(b.frame,x,255.991,-36.748,17.584,1.731,10.119)
  guard(a,x,222.274,-53.781,30.19)
  hatch(a,x,2,236.465,8.681,9.143,b.rib,.678)
}

// East chamber. The two return siphons drop directly from the pressure
// box into the valve chest. The delivery side has a single low intake.
function siphon(a: Yard) {
  const { site:b, block, lod, near, g } = a
  const x=220
  seat(a,b.frame,x,221,-32.274,33.051,47.981,18.913)
  block(b.flank,x,239.159,-32.921,34.596,4.593,48.794)
  seat(a,iron,x,221,13.826,30.277,19.97,9.078)
  slot(a,x,225.487,23.811,25.699,6.428)
  for(const s of sides) {
    const u=x+s*7.212
    if(lod) {
      a.tube(s>0?copper:steel,[[u,235.438,-11],[u,235.438,11.37],[u,229.71,11.37]],3.159,4.329,near?18:10)
      g.pipe(iron,[u,235.438,-9.711],[u,235.438,-6.119],4.022,near?24:12)
    } else {
      block(steel,u,235.2,.77,6.971,6.871,22.207)
      block(iron,u,232.637,10.245,6.641,6.951,7.218)
    }
    seat(a,b.line,u,241.455,-30.91,8.416,37.042,4.884)
    if(near)slot(a,u,243.727,-12.389,6.132,3.226)
  }
  if(lod)guard(a,x,241.455,-55.833,29.481)
}

// The insulated measuring cabin is shielded on three sides. The fourth
// face has a single slot under the white hood, aligned over the lift.
function sluice(a: Yard) {
  const { site:b, block, near, lod } = a
  const x=-220
  seat(a,b.frame,x,221,-15.761,31.452,79.391,15.271)
  folded(a,x-17.738,x+17.738,[
    [-55.928,235.801,b.rib],[-55.928,239.376,b.shell],[-52.127,243.177,b.shell],
    [20.711,243.177,b.frame],[25.263,238.625,b.rib],[25.263,235.801,b.frame],
  ],b.shell)
  lightwell(a,x,230.864,23.9345,25.451,4.886,3.322,tile.ribbon)
  for(const s of sides) {
    const u=x+s*16.552
    block(b.rib,u,230.977,-13.667,4.551,20.143,62.725)
    if(lod) {
      block(b.trim,u,232.896,17.953,2.771,17.394,3.421)
      block(zinc,u,232.947,19.563,1.363,16.817,.417)
    }
  }
  seat(a,b.dark,x,243.177,-27.36,21.431,38.681,3.263)
  if(!lod)return
  slot(a,x,244.747,-8.0195,18.231,2.471)
  for(let j=0;j<4;j++)block(b.rib,x,246.644,-41.881+j*9.292,19.971,1.441,8.439)
  if(near)hatch(a,x,7.97,243.177,8.05,6.114,b.trim,.649)
}

// An isolated pair of exhaust casings on the downstream shoulder. Their
// upwind returns deliberately terminate at different pressure heads.
function flues(a: Yard) {
  const { block, site:b, lod, near } = a
  const x=220
  seat(a,b.dark,x,221,-16.381,34.171,76.566,6.218)
  for(const [z,top] of [[-35.711,257.981],[2.481,246.447]]) {
    seat(a,b.rib,x,227.218,z,28.326,31.871,top-227.218)
    block(b.frame,x,top-4.672,z,30.683,9.822,33.481)
    block(b.shell,x,top+.363,z,31.884,2.627,34.667)
    slot(a,x,top-4.918,z+16.74,24.269,6.292)
    if(lod) {
      block(charcoal,x,top+1.837,z,26.261,.566,29.993)
      for(const s of sides) block(b.trim,x+10.8*s,top+2.447,z,2.611,1.486,28.441)
      if(near)for(let j=-3;j<=3;j++)block(zinc,x,top+2.075,z+j*3.578,17.769,.548,1.62)
    }
  }
}

export function endhouses(a: Yard) {
  if (a.cold) { sluice(a); flues(a) }
  else { soundings(a); siphon(a) }
}
