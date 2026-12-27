import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { both, copper, dark, edge, iron, nickel, seal } from './stock'
import { bed, fore, gold, pewter, shell, up, type Bench } from './instrument-bench'

const smoke = metal.glass(0x211e28)
const mirror = metal.glass(0x343847)
const level = (x: number) => 6.39 + .227*x

/** The Long Arc fold-out reference arm on its indexing table. Leave the
 * background visible between the optical comb on the right and the split
 * survey mirror on the left. The reference is carried on a separate rail. */
export function baseline(p: Bench) {
  const { t, ink, box, mid, fine, trim, glow, ice, sand } = p
  bed(p, 7.143, 4.168, 1.4)
  const at: V = [0,0,-.03]
  t.loft(iron,[[1.211,2.014,3.372,.842],[1.685,2.014,3.372,.842],
    [2.742,1.344,2.047,.566],[4.884,1.291,1.876,.492]],at,up)
  t.pipe(ink,[0,5.179,-1.786],[0,5.179,1.696],1.721,mid?20:10)
  t.pipe(shell,[0,5.179,1.647],[0,5.179,1.878],1.221,mid?20:10)
  for (const s of both) {
    t.beam(edge,[s*5.566,1.193,-.79],[s*1.067,4.976,-.79],.664,.972,fine?.137:0)
    const v = s*.934
    for (const k of both)
      t.beam(k<0?iron:nickel,[-7.584,level(-7.584)+k*.814,v],[7.584,level(7.584)+k*.814,v],.406,.377)
    for (let i=0;i<8;i++) {
      const x = -6.47 + i*1.618, j = i%2 ? 1 : -1
      t.beam(i%4?edge:ink,[x,level(x)+j*.836,v],[x+1.618,level(x+1.618)-j*.836,v],.238,i%2?.232:.198)
    }
  }
  for (let i=-2;i<=2;i++) {
    const x = 2.419*i, y = level(x)
    box(shell,x,y,.048,.419,2.163,2.33)
    if (mid) {
      box(trim,x,y+.023,1.207,.312,1.787,.282,.056)
      box(seal,x,y+.573,1.359,.222,.311,.139)
      if (fine) for (const j of both) {
        t.pipe(nickel,[x,y+j*.694,-1.116],[x,y+j*.694,-1.376],.14,10)
        box(iron,x,y+j*.694,-1.399,.134,.138,.091)
      }
    }
  }
  // Split reference shutter, with three canted facets and their own
  // carriers. The inactive leaf folds forward, exposing its actuator.
  const x = -6.966, y = level(x)
  t.loft(ink,[[-2.083,1.628,2.06,.647],[-1.397,2.17,2.693,.819],
    [1.279,2.17,2.693,.819],[1.684,1.902,2.398,.637]],[x,y,0],fore)
  t.loft(seal,[[1.572,1.73,2.271,.514],[1.827,1.73,2.271,.514]],[x,y,0],fore)
  for (let i=-1;i<2;i++) {
    const a = x+i*.975
    box(i===0?smoke:mirror,a,y,1.861,.893,i?3.968:4.346,.142,.051)
    if (mid) {
      for (const s of both) {
        box(iron,a,y+s*(i?2.024:2.142),1.939,.822,.264,.225,.068)
        if (fine) {
          box(nickel,a,y+s*(i?2.024:2.142),2.063,.592,.143,.08)
          box(seal,a+.148,y+s*(i?2.024:2.142),2.105,.099,.068,.06)
        }
      }
    }
  }
  for (const s of both) {
    t.beam(iron,[x-1.702,y+s*1.518,1.201],[x-2.254,y+s*1.756,3.94],.451,.33)
    if (mid) {
      t.pipe(copper,[x-1.821,y+s*1.197,1.211],[x-2.28,y+s*1.535,3.818],.122,10)
      box(trim,x+1.598*s,y,1.831,.139,3.246,.151)
    }
  }
  t.beam(pewter,[x-1.863,y,1.511],[x-2.271,y,3.993],3.646,.232)
  // Narrow-aperture vanes match the spacing and hinged backs of the
  // vehicle array. Each centre shaft sits between two open parallel stays.
  const a = 6.892, b = level(a)
  t.loft(shell,[[-2.019,2.115,1.101,.476],[-1.603,2.464,1.539,.618],
    [1.242,2.464,1.539,.618],[1.65,2.011,1.138,.458]],[a,b,0],fore)
  box(ink,a,b,1.687,3.724,1.61,.384,.184)
  box(glow,a,b+.286,1.891,2.88,.149,.104)
  const count = ice ? 3 : sand ? 5 : 4
  const step = 4.423/count
  for(let i=0;i<count;i++){
    const u = a+(i+.5-count*.5)*step
    const h = 11.537+i*.313, plane = -.487-i*.073
    box(i%2?iron:ink,u,h,plane,step*.94,.447,2.057,.114)
    t.beam(mirror,[u,b+1.194,.91],[u,h,plane+.91],.127,step*.717)
    t.beam(edge,[u,b+1.197,-1.01],[u,h,plane-.85],.276,.194)
    if (mid) {
      t.pipe(copper,[u-step*.445,b+1.46,.416],[u+step*.445,b+1.46,.416],.174,10)
      box(i===count-1?gold:nickel,u,h+.23,plane+.013,step*.768,.164,1.114,.067)
      for(const s of both) {
        t.beam(trim,[u+s*step*.368,b+1.276,.941],[u+s*step*.368,h,plane+.9],.155,.101)
        if (fine) {
          t.beam(edge,[u+s*step*.332,b+1.226,.488],[u+s*step*.332,h,plane-.67],.113,.094)
          t.beam(iron,[u+s*step*.333,b+1.222,-.917],[u+s*step*.333,h,plane+.514],.119,.079)
        }
      }
      if (fine) for(let j=-2;j<=2;j++){
        const px=u+step*j*.143
        t.beam(j?nickel:trim,[px,b+1.532,.937],[px,h-.171,plane+1.012],.043,.038)
      }
    }
  }
  if(!mid)return
  const n=fine?28:14
  t.band(edge,[0,5.179,0],1.772,1.996,1.313,.981,fine?.046:0,n,fore)
  t.pipe(dark,[0,5.179,1.839],[0,5.179,1.949],.846,n)
  for(let j=0;j<10;j++){
    const v=j*Math.PI*.2
    const dx=Math.cos(v)*1.15, dy=5.179+Math.sin(v)*1.15
    box(j===2?glow:seal,dx,dy,2.013,.088,.105,.134)
  }
  t.pipe(nickel,[-5.279,level(-5.279)-.53,1.198],[5.273,level(5.273)-.53,1.198],.092,10)
  if (ice) {
    t.pipe(pewter,[-5.162,level(-5.162)+.58,1.216],[5.21,level(5.21)+.58,1.216],.164,10)
  } else if (sand) {
    for (let j=0;j<4;j++) {
      const u=-3.66+j*2.428
      t.beam(ink,[u-1.142,level(u-1.142)+.922,.988],[u+1.141,level(u+1.141)+.922,.988],.285,1.396)
    }
  }
  if (!fine) return
  for(const s of both) {
    t.beam(edge,[s*4.376,1.199,.75],[s*1.239,3.967,.87],.34,.442,.064)
    t.pipe(iron,[s*3.72,1.979,.75],[s*1.733,3.831,.842],.193,12)
    box(pewter,s*4.806,1.236,-.776,2.687,.328,1.588,.079)
    for (const j of both) {
      const u=s*4.806+j*.843
      t.pipe(iron,[u,1.368,-.377],[u,1.547,-.377],.131,8)
      t.pipe(nickel,[u,1.523,-.377],[u,1.583,-.377],.076,8)
    }
  }
}
