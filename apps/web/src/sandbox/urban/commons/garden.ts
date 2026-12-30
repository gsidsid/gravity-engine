import { platform as datum, halfApron } from '../../citykit/courtyards/approach'
import { metal } from '../../port/metalwork'
import { type V, add, mul } from '../../vessel/geometry'
import {
  type District,
  signs,
  install,
  level,
  Y,
  down,
  zinc,
  bronze,
  milk,
  oak,
  bark,
  warm,
  moss,
} from './district'
import type { Court } from './plans'

const dune = metal.grit(0xb19a53)
const leaf = metal.grit(0x92a761)
const shade = metal.grit(0x395846)
const blue = metal.glass(0x386b72)
const rubber = metal.elastic(0x925037)

function bed(d: District, x: number, z: number, w: number) {
  const { t, box, fine, ice, dry, p } = d
  const height = 0.693
  box(d.concrete, x, 0.363, z, w, 0.654, 1.413)
  box(ice ? p.flank : d.accent, x, height, z, w + 0.173, 0.163, 1.574)
  box(dry ? bark : moss, x, 0.82, z, w - 0.139, 0.139, 1.337)
  if (!fine) {
    // Keep the planted crown visible above the precast edge and snow.
    const h = ice ? 1.417 : dry ? 1.62 : 1.877
    t.loft(dry?dune:shade,[[-w*.46,.136,.37,0,(1.011-h)*.5],[-w*.31,(h-.75)*.5,.518,0],
      [w*.25,(h-.75)*.5,.583,0],[w*.471,.176,.424,0,(1.091-h)*.5]],[x,(h+.741)*.5,z])
    return
  }
  const n = Math.max(3, Math.ceil(w / 0.796))
  for (let i = 0; i < n; i++) {
    const a = x + (w - 0.787) * ((i + 0.5) / n - 0.5)
    const root: V = [a, 0.823, z + 0.172 * Math.sin(i * 2.41)]
    const height = ice ? 0.974 : dry ? 1.176 : 1.461
    for (let k = 0; k < 8; k++) {
      const angle = k * 2.3999 + i * 1.207
      const dir: V = [Math.sin(angle), 0, Math.cos(angle)]
      const transverse: V = [dir[2], 0, -dir[0]]
      const rise = height * (0.97 - 0.077 * k + 0.119 * Math.cos(1.735 * angle))
      const reach = 0.148 + k * 0.065
      const wide = dry ? 0.077 : 0.113
      const tip = add(root, add(mul(dir, reach), mul(Y, rise)))
      const joint = add(root, add(mul(dir, 0.533 * reach), mul(Y, rise * (dry ? 0.642 : 0.811))))
      const fold = add(joint, mul(dir, 0.086))
      const paint = k % 3 === 2 ? shade : k % 2 ? moss : dry ? dune : leaf
      for (const s of signs) {
        const p = add(joint, mul(transverse, s * wide)),
          n = add(dir, mul(transverse, 0.63 * s))
        t.face([root, p, fold], paint, n)
        t.face([fold, p, tip], paint, n)
      }
    }
  }
}

// The retaining edge on the windy side returns as the bench back.
// The small air gap under its seat is visible from the entrance.
function seat(d: District, x: number, z: number, w: number) {
  const { t, p, box, dry, fine } = d
  box(p.frame, x, 0.387, z, w, 0.243, 0.743)
  for (const s of signs) box(p.rib, x + s * w * 0.386, 0.226, z, 0.204, 0.329, 0.623)
  if (!fine) return
  for (let k = 0; k < 4; k++)
    box(dry ? bark : oak, x, 0.544, z + (k - 1.5) * 0.17, w + 0.037, 0.108, 0.141)
  for (const s of signs) {
    const q = x + w * 0.401 * s
    t.beam(zinc, [q, 0.378, z - 0.263], [q, 1.14, z - 0.447], 0.116, 0.132)
    t.beam(p.flank, [q, 0.828, z - 0.414], [q, 0.827, z + 0.236], 0.089, 0.071)
    box(zinc, q, 0.669, z + 0.217, 0.111, 0.352, 0.094)
  }
  for (let k = 0; k < 3; k++)
    box(oak, x, 0.729 + k * 0.148, z - 0.291 - k * 0.036, w + 0.057, 0.121, 0.134)
}

// A through gutter collects a level canopy behind the seating.
// Copper uses removable shade slats. In Frost, a deep collector
// over the rear beam takes the heating loop to a wind screen.
function shelter(d: District, w: number, z: number) {
  const { t, p, box, fine, dry, ice } = d
  const y = ice?3.821:dry?3.08:3.596
  const depth=3.768
  for(const s of signs) {
    const x=s*w*.362
    box(p.frame,x,y*.5-.098,z,.316,y-.285,.396)
    box(d.shadow,x,.421,z,.512,.661,.586)
    box(p.rib,x,y-.307,z+.251,.238,.237,depth-.121)
    t.beam(p.rib,[x,y-1.188,z],[x,y-.31,z+.878],.181,.197)
  }
  box(d.accent,0,y-.171,z+1.937,w,.342,.36)
  box(d.iron,0,y-.181,z-1.51,w-.111,.315,.282)
  if(dry){
    for(let i=0;i<6;i++)
      box(i%2?bark:p.flank,0,y-.103,z-1.124+i*.524,w-.17,.206,.34)
  }else{
    box(ice?p.shell:p.flank,0,y-.072,z+.153,w-.088,.144,3.282)
    if(ice){
      box(p.rib,0,y-.238,z-.181,w*.747,.237,.433)
      box(p.glass,0,(y+1.211)*.5,z-.082,w*.72,y-1.542,.104)
      box(p.frame,0,1.337,z-.093,w*.75,.141,.169)
    }
  }
  if(!fine)return
  for(const s of signs){
    const x=s*w*.362
    const a: V=[x,y-.472,z-.231],b: V=[x,.621,z-.231]
    t.pipe(ice?zinc:bronze,a,b,.083,10)
    for(const h of [.917,y-.771])box(p.trim,x,h,z-.201,.212,.112,.254)
    const u=s*w*.194
    box(p.frame,u,y-.351,z+1.938,w*.251,.081,.232)
    t.face(level(u-w*.112,u+w*.112,y-.398,z+1.863,z+2.01),warm,down)
  }
}

// A short two-stage slide with a guarded landing. The floor of the
// climbing tower is reached by the transverse ladder on its west side.
function play(d: District) {
  const { t, p, box, ice, dry, fine } = d
  const z = 0.642
  const y = 1.657
  const platform = -1.667
  const paint = dry ? p.trim : d.accent
  box(rubber, 0.219, 0.147, z, 6.881, 0.102, 3.354)
  box(p.rib, platform, y, z, 1.611, 0.204, 1.551)
  for (const s of signs) {
    const v = z + s * 0.637
    for (const x of [platform - 0.642, platform + 0.623])
      box(s > 0 ? paint : p.frame, x, 1.419, v, 0.131, 2.652, 0.166)
    box(ice ? p.trim : d.trellis, platform, 2.338, v, 1.443, 0.539, 0.152)
  }
  const run = [
    [-1.024, 1.772],
    [-0.462, 1.684],
    [1.234, 0.614],
    [1.654, 0.428],
    [2.561, 0.414],
  ]
  for (let i = 1; i < run.length; i++) {
    const [a, h] = run[i - 1],
      [c, k] = run[i]
    t.face(
      [
        [a, h, z - 0.509],
        [a, h, z + 0.509],
        [c, k, z + 0.509],
        [c, k, z - 0.509],
      ],
      ice ? oak : zinc,
      Y,
    )
    t.face(
      [
        [a, h - 0.107, z - 0.509],
        [a, h - 0.107, z + 0.509],
        [c, k - 0.107, z + 0.509],
        [c, k - 0.107, z - 0.509],
      ],
      p.frame,
      down,
    )
    if (!fine) continue
    for (const s of signs) {
      const v = z + s * 0.511
      t.face(
        [
          [a, h - 0.107, v],
          [a, h + 0.176, v],
          [c, k + 0.176, v],
          [c, k - 0.107, v],
        ],
        paint,
        [0, 0, s],
      )
      t.face(
        [
          [a, h, v],
          [a, h + 0.169, v],
          [c, k + 0.169, v],
          [c, k, v],
        ],
        p.rib,
        [0, 0, -s],
      )
    }
  }
  for (const s of signs) box(p.frame, 2.161, 0.289, z + s * 0.349, 0.143, 0.252, 0.163)
  if (!fine) return
  for (const s of signs) {
    const v = z + s * 0.511
    t.beam(paint, [-3.046, 0.189, v], [-2.226, 1.819, v], 0.123, 0.111)
    t.pipe(zinc, [-3.083, 0.289, v], [-2.286, 2.587, v], 0.073, 6)
    t.pipe(zinc, [-2.301, 2.562, v], [-2.302, 2.562, z + s * 0.657], 0.08, 6)
  }
  for (let k = 0; k < 6; k++) {
    const x = -2.947 + k * 0.137
    box(d.trellis, x, 0.418 + k * 0.271, z, 0.283, 0.089, 1.077)
  }
}

function forum(d: District, r: number) {
  const { box, fine, p, t } = d
  const half = r * 0.415
  for (let k = 0; k < 3; k++) {
    const h = 0.293 + k * 0.217,
      v = -0.759 - k * 0.81
    box(k === 0 ? d.shadow : d.clay, 0, 0.109 + 0.002 * k + h * 0.5, v, 2 * half + k * 1.415, h, 0.874)
    if (!fine) continue
    box(d.trellis, 0, 0.101 + h, v + 0.114, 2 * half + k * 1.418 - 0.127, 0.092, 0.706)
    for (const s of signs) {
      const q = s * (half - 0.514)
      t.beam(p.frame, [q, 0.064, v], [q, h + 0.994, v], 0.08, 0.086)
    }
  }
  if (!fine) return
  for (const s of signs)
    t.beam(zinc, [s * (half - 0.514), 1.311, -0.76], [s * (half - 0.514), 1.761, -2.433], 0.113, 0.118)
}

function pool(d: District, r: number) {
  const { box, t, p, fine, dry, ice } = d
  const u = Math.min(5.876, r * 0.458),
    v = Math.min(2.479, r * 0.274)
  box(d.shadow, 0, 0.248, 0, 2 * u, 0.419, 2 * v)
  t.face(
    level(0.144 - u, u - 0.144, 0.466, 0.154 - v, v - 0.154),
    ice ? p.glass : dry ? bronze : blue,
    Y,
  )
  for (const s of signs) {
    box(d.concrete, s * u, 0.353, 0, 0.322, 0.463, 2 * v + 0.165)
    box(d.trellis, 0, 0.392, s * v, 2 * u - 0.244, 0.398, 0.233)
  }
  if (!fine) return
  // Folded chutes feed the rill. A covered copper channel takes its
  // place in the arid settlement.
  for (const s of signs) {
    const x = s * u * 0.597
    const y = s > 0 ? 1.773 : 2.483
    box(p.frame, x, y * 0.5, -v, y * 0.222, y, 0.43)
    t.beam(ice ? zinc : bronze, [x, y - 0.131, -v], [x, y - 0.512, v * 0.186], 0.153, 0.31)
    t.beam(dry ? d.accent : milk, [x, y - 0.516, v * 0.177], [x, 0.442, v * 0.311], 0.054, 0.193)
  }
}


export function garden(d: District, field: Court) {
  const { t, fine, ice, dry, p } = d
  const [x, z, r, kind] = field
  const sideways = d.plan.courts[d.plan.entry[0]] === field && d.plan.entry[2] === 3
  install(d, x, z, sideways?0:1, sideways?-1:0, () => {
    // The straight public lip mates to the approach over its whole end.
    // Clip the two service corners by the tool radius of the utility lid.
    const l = r * .862, v = r * halfApron, k = r*(kind==='pool'?.273:.143)
    const top: V[] = [[-l,datum,v],[l,datum,v],[l,datum,-v+k],
      [l-k,datum,-v],[-l+k,datum,-v],[-l,datum,-v+k]]
    const pave = () => {
      t.face(top, kind==='forum'?d.clay:d.concrete,Y)
      for(let i=0;i<top.length;i++){
        const a=top[i],b=top[(i+1)%top.length]
        t.face([a,b,[b[0],0,b[2]],[a[0],0,a[2]]],d.shadow,[a[0]+b[0],0,a[2]+b[2]])
      }
    }
    if(ice)d.g.heatedFloor(pave)
    else pave()
    const h = r * (kind==='forum'?-.549:-.484)
    const w = Math.min(13.273,r*.864)
    if (!d.mid) {
      if(kind==='pool')t.face(level(-r*.448,r*.448,.437,-r*.215,r*.215),
        dry?bronze:blue,Y)
      if(r>7.1){
        const y=ice?3.821:dry?3.08:3.596
        t.face(level(-w*.5,w*.5,y,h-1.651,h+2.117),ice?p.frame:d.accent,Y)
        t.face([[-w*.5,y,h+2.117],[w*.5,y,h+2.117],[w*.5,y-.415,h+2.117],
          [-w*.5,y-.415,h+2.117]],p.flank,[0,0,1])
        for(const s of signs){
          const u=s*w*.362
          t.face([[u-.211,datum,h],[u+.211,datum,h],[u+.211,y,h],[u-.211,y,h]],p.frame,[0,0,1])
        }
      }
      if(kind==='grove'||r>13)
        for(const s of signs)t.face(level(s*r*.676-.914,s*r*.676+.914,1.183,-r*.251,r*.271),dry?bark:moss,Y)
      return
    }
    if(kind==='pool')pool(d,r)
    if(kind==='forum')forum(d,r)
    if(kind==='play')play(d)
    if(r>7.1){
      shelter(d,w,h)
      if(kind!=='forum')seat(d,0,h+.715,w*.573)
      bed(d,0,h-.977,w*.651)
    }
    if(kind==='grove'||r>13){
      for(const s of signs){
        const length=Math.min(7.186,r*.557)
        install(d,r*.616*s,r*.038,0,-s,()=>{
          bed(d,0,-.477,length)
          seat(d,length*.111,.736,length*.601)
        })
      }
    }
    if(fine){
      const panel=kind==='play'?rubber:p.frame
      for(const s of signs){
        // Expansion joints stop behind the approach, leaving a clear
        // landing at the downhill edge for a turning wheelchair.
        const x0=s*(l-.41)
        t.face(level(x0-.083,x0+.083,datum+.006,-v+k+.133,v-.309),panel,Y)
        t.face(level(x0-.406,x0+.116,datum+.007,v-.651,v-.37),zinc,Y)
      }
    }
  })
}
