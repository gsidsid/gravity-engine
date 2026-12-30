import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Yard, front, ink, rib, sides, zinc } from '../../urban/admiralty/works'
import { type Coating, roll } from '../../vessel/geometry'
import { cast, weld, recess, slab, pad, screw, intake } from './armour'

const gneiss = metal.grit(0x757e78)
const verdigris = metal.enamel(0x36534e)
const bronze = metal.satin(0x936c48)
const chalk = metal.ceramic(0xb2b9b9)
const brine = metal.enamel(0x344653)
const oxide = metal.enamel(0x884630)
const scale = metal.carbon(0x433c35)
const ferrule = metal.turned(0x928372)

// The maintenance room has a single course of glass under its weather hood.
// Keep the clear aperture open between the two side returns of the plant.
function slit(d: Yard, x: number, y: number, z: number, w: number, h: number, stock: Coating) {
  const { box, mid, fine } = d
  const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2
  d.g.sheet(tile.ribbon, d.ice ? 0x536872 : d.dry ? 0x705342 : 0x42635f,
    [[l,t,z],[r,t,z],[r,b,z],[l,b,z]], front)
  for (const s of sides) {
    box(stock, x, y + s*(h*.5 + .157), z+.49, w+.75, .39, 1.87)
    box(weld, x + s*(w*.5 + .143), y, z+.44, .37, h+.66, 1.78)
  }
  box(d.light, x, t-.088, z+1.14, w-.83, .159, .42)
  if (!mid) return
  const bays = Math.ceil(w / 3.72)
  for (let i = 1; i < bays; i++) {
    const u = l + i*w/bays
    box(rib, u, y, z+.12, .203, h+.16, .61)
    if (fine) box(zinc, u, y, z+.421, .069, h-.15, .074)
  }
}

// Range. A pair of stone ribs carries the roof drain. The open bronze
// flume necks down on two 1:1 shoulders into a pair of rectangular drops.
// A dry inspection cell looks out between them over the grit drawer.
function separator(d: Yard, x: number) {
  const { box, mid, fine, lip } = d
  const west = x < 0
  for (const s of sides) {
    const a = x + s*10.62
    pad(d, a, 145.94, 5.24, 12.53, 16.47, 45.68, 1.64, gneiss, .34)
    // Foot plate and cap course are independent of the two downleads.
    slab(d,[a,19.18,5.91,5.41,[1.2,1.2,.42,.42]],140.26,153.25,cast,.38,lip)
    slab(d,[a,41.91,5.72,4.37,[1.81,1.81,.25,.25]],140.08,153.72,d.hull,.51,lip)
    slab(d,[a,30.58,2.61,17.49,[.31,.31,1.02,1.02]],152.06,152.49,ink)
    box(verdigris, a, 31.44, 152.51, 1.56, 14.39, .29)
    box(d.light, a, west ? 34.84 : 28.8, 152.679, .28, 5.57, .106)
    if (mid) {
      for (const y of [23.78,31.13,38.48]) {
        box(rib, a, y, 147.08, 5.29, .207, 8.93)
        box(lip, a, y-.168, 151.68, 2.97, .129, 1.08)
      }
      if (fine) for (const q of sides) {
        screw(d, a+q*1.84, 18.967, 153.23, .207)
        screw(d, a+q*1.79, 42.83, 153.69, .215)
      }
    }
  }
  // A cast trough bridges the ribs. A real slot under its nose exposes
  // the debris rake even after the fine grate retires.
  pad(d,x,147.25,26.86,15.68,43.31,46.49,2.11,d.hull,.43)
  slab(d,[x,43.39,18.42,2.91,.64],149.28,154.38,ink,.12)
  box(bronze,x,44.91,154.95,19.53,.58,.913)
  slab(d,[x,39.84,16.08,5.64,[4.02,4.02,.41,.41]],141.77,153.14,verdigris,.31,bronze)
  // Grit drawers at the sill slide out over the lower walk.
  pad(d,x,146.72,16.97,13.95,16.32,21.77,1.16,d.spine,.22)
  slit(d,x,27.21,140.83,5.37,3.29,lip)
  for (const s of sides) {
    const a = x+s*5.27
    const wide = west === (s < 0)
    const w = wide ? 3.07 : 2.22
    slab(d,[a,29.53,w,18.93,.43],146.45,150.38,bronze,.245,lip)
    // Lower water seal and upper collector seat behind the square drops.
    for (const y of [22.62,31.26,36.8]) {
      slab(d,[a,y,w+.84,1.85,.27],140.32,150.82,cast,.179,lip)
      if (mid) box(weld,a,y,150.839,w+.49,.455,.264)
      if (fine) for (const k of sides) screw(d,a+k*w*.39,y,150.954,.135)
    }
    slab(d,[x+s*3.93,19.05,7.56,3.53,.73],153.43,154.27,ink)
    slab(d,[x+s*3.93,19.11,6.92,2.94,.64],154.01,154.83,weld,.147,lip)
    box(bronze,x+s*3.93,19.61,154.936,4.46,.471,.345)
    if (mid) {
      box(lip,a,27.14,150.441,.316,6.74,.203)
      box(lip,a,33.98,150.431,.316,4.32,.193)
      for (const k of sides) {
        box(cast,x+s*3.93+k*2.317,18.839,154.917,.307,1.44,.291)
        if (fine) screw(d,x+s*3.93+k*2.317,18.383,155.048,.133)
      }
    }
  }
  const teeth = fine ? 35 : mid ? 17 : 7
  for (let i=0; i<teeth; i++)
    box(i%4 ? lip : bronze,x+17.31*((i+.5)/teeth-.5),43.48,154.518,
      fine ? .129 : .31,2.54,.586)
}

// Frost. The supply and return banks use opposing deflectors. Steep
// ceramic blades reject blowing snow above a heated service corridor.
// The insulated bypass stays outside the air stream on the outboard edge.
function recuperator(d: Yard, x: number, s: number) {
  const { box, mid, fine, t, lip } = d
  const u = x - s*2.73, pipe = x + s*10.67
  const supply = s > 0
  const h = supply ? 26.26 : 29.63
  const n = fine ? 24 : mid ? 16 : 10
  // The upper jacket projects farther than its sill. Its trailing edge
  // seats at the dark inner wall, exposing the real depth under the brow.
  slab(d,[u,31.5,20.91,29.61,[4.21,4.21,1.81,1.81]],140.18,147.73,brine,.72,d.spine)
  const top = h+3.18
  slab(d,[u,(top+46.48)*.5,21.58,46.48-top,[1.14,1.14,4.65,4.65]],
    146.97,150.21,d.hull,.57,chalk)
  slab(d,[u,h+3.18,21.92,2.02,.63],146.76,155.54,chalk,.277,lip)
  slab(d,[u,h-3.05,20.87,1.76,.54],146.64,153.18,d.spine,.22,lip)
  slit(d,u,h,148.01,16.58,3.56,cast)
  for (const q of sides) {
    slab(d,[u+q*9.51,h,2.17,5.71,.83],147.47,153.29,d.hull,.22,chalk)
    box(ink,u+q*8.03,h+3.2,155.47,3.34,.76,.351)
    box(d.feature,u+q*8.03,h+3.24,155.68,2.62,.481,.193)
    if (fine) for (const k of sides) screw(d,u+q*9.51,h+1.75*k,153.26,.151)
  }

  const y0 = top+1.17, y1 = 43.94
  const count = supply ? 6 : 5
  const step = (y1-y0)/count
  slab(d,[u,(y0+y1)*.5,18.72,y1-y0,[.46,.46,2.75,2.75]],149.73,150.38,ink)
  const pitch = roll(Math.PI/4)
  for (let j=0; j<count; j++) {
    const y = y0 + (j+.5)*step
    const span = j === count-1 ? 13.28 : j === count-2 ? 16.88 : 18.56
    const r = step*.556
    t.box(j%3 ? d.spine : lip,[u,y,150.29+r],[span,.319,r*2*Math.SQRT2],0,pitch)
    if (mid) box(j===0 ? d.feature : chalk,u,y-r,150.29+2*r,span-.204,.303,.27)
  }
  for (const q of sides) {
    const a = u+q*5.74
    box(cast,a,(y0+y1)/2,151.25,.818,y1-y0+.51,2.41)
    if (mid) {
      box(lip,a,(y0+y1)/2,152.46,.53,y1-y0+.21,.46)
      if (fine) for (let i=0; i<count; i++)
        screw(d,a,y0+(i+.5)*step,152.671,.128)
    }
  }
  // Serviceable heat exchangers under the sill. Removable side panels
  // sit in their own return with an exposed isolation latch at each end.
  const lower = h-3.51, centre = (17.08+lower)/2
  slab(d,[u,centre,19.84,lower-17.08,[2.19,2.19,.47,.47]],146.96,151.61,lip,.37,brine)
  for (const q of sides) {
    const a = u+4.42*q
    slab(d,[a,centre+.47,8.49,lower-18.83,.87],151.24,152.49,chalk,.217,d.hull)
    box(brine,a+q*2.86,centre+.37,152.61,.81,lower-20.28,.409)
    box(d.feature,a+q*2.86,centre+.89,152.907,.49,1.07,.26)
    if (mid) intake(d,a-q*.612,centre+.55,152.418,4.61,lower-20.14,7)
  }
  // Brine riser tees into the rear of both valve cabinets. Independent
  // ceramic half-shells stop at the exposed stainless expansion joints.
  t.pipe(weld,[pipe,20.12,146.62],[pipe,41.21,146.62],1.67,n)
  for (const y of [20.09,41.17]) {
    slab(d,[pipe,y,5.19,6.81,1.21],140.09,151.32,d.spine,.57,chalk)
    slab(d,[pipe,y,3.83,4.32,.73],151.08,151.79,brine,.128,lip)
    box(d.feature,pipe,y+.824,151.834,2.91,.515,.234)
    if (mid) for (const k of sides) box(zinc,pipe+k*1.13,y-.497,151.84,.287,1.513,.264)
  }
  for (const y of [25.81,30.74,35.62]) {
    t.pipe(chalk,[pipe,y-2.13,146.62],[pipe,y+2.13,146.62],2.081,n)
    t.pipe(lip,[pipe,y-2.22,146.62],[pipe,y-1.79,146.62],2.172,n)
    if (fine) for (const q of sides) box(weld,pipe+q*1.62,y,147.84,.27,3.42,.53)
  }
}

// Copper. The west train drops grit through a centrifugal separator.
// The east train has parallel pressure lines and a square valve chest.
// The clear walk is in front of all risers, under a bolted service beam.
function extraction(d: Yard, x: number, s: number) {
  const { box, mid, fine, t, lip, service } = d
  const n = fine ? 28 : mid ? 18 : 12
  const west = s < 0
  const riser = x+s*8.87
  const body = x-s*3.95
  const z = 146.414
  for (const y of [19.81,42.62]) {
    const head = y>30
    pad(d,x,145.98,26.79,head ? 13.65 : 12.79,y-1.98,y+2.17,1.21,scale,.247)
    slab(d,[x,y,26.27,2.83,.72],151.51,head ? 153.77 : 153.09,oxide,.186,lip)
    for (const q of sides) {
      box(cast,x+q*11.18,y,head ? 153.81 : 153.16,1.73,3.52,.602)
      if (fine) for (const k of sides) screw(d,x+q*11.18,y+k*.996,head ? 154.09 : 153.439,.208)
    }
  }
  // Feed pipe. Coupling bolts run in the same radial plane as the bore.
  t.pipe(oxide,[riser,21.03,z],[riser,41.727,z],2.076,n)
  for (const y of [24.87,32.91,39.5]) {
    box(weld,riser,y,142.38,3.28,1.32,4.73)
    t.pipe(ferrule,[riser,y-.54,z],[riser,y+.54,z],2.434,n)
    t.pipe(scale,[riser,y-.143,z],[riser,y+.143,z],2.527,n)
    if (fine) for (let i=0; i<12; i++) {
      const a = Math.PI*i/6, u = riser+2.242*Math.cos(a), v = z+2.242*Math.sin(a)
      t.pipe(zinc,[u,y+.51,v],[u,y+.714,v],.116,6)
    }
  }
  if (west) {
    // The cone and its sheet jacket are a single turned surface. Lift
    // rings bear at both seam courses and reach the support wall behind.
    t.turn(d.hull,[body,0,z],[
      [21.38,0],[21.38,1.49],[26.49,1.49],[29.82,4.82],
      [38.03,4.82],[39.87,2.98],[41.45,2.98],[41.45,0],
    ],n,[[0,1,0],[1,0,0],[0,0,-1]])
    for (const y of [30.72,37.14]) {
      t.pipe(cast,[body,y-.66,z],[body,y+.66,z],5.101,n)
      box(service,body,y,141.62,7.86,1.55,3.37)
      if (mid) t.pipe(ferrule,[body,y-.186,z],[body,y+.186,z],5.21,n)
      if (fine) for (let i=-4; i<=4; i++) {
        const a = i*Math.PI/10
        t.pipe(zinc,[body+5.102*Math.sin(a),y,z+5.102*Math.cos(a)],
          [body+5.363*Math.sin(a),y,z+5.363*Math.cos(a)],.145,6)
      }
    }
    // The sampling valve is within reach of the front platform.
    slab(d,[body,24.38,4.49,3.77,.69],145.25,150.47,oxide,.31,ferrule)
    t.pipe(cast,[body,24.38,150.38],[body,24.38,150.81],1.32,n)
    if (mid) {
      box(d.feature,body,24.38,150.97,2.85,.347,.548)
      box(zinc,body,24.38,151.32,.547,.542,.381)
    }
  } else {
    for (const q of sides) {
      const a = body+3.26*q
      t.pipe(q<0 ? ferrule : oxide,[a,21.4,z],[a,41.24,z],q<0 ? 1.91 : 2.23,n)
      for (const y of [27.26,37.97]) {
        t.pipe(weld,[a,y-.627,z],[a,y+.627,z],2.53,n)
        box(service,a,y,142.61,2.289,1.55,4.88)
        if(mid) t.pipe(ferrule,[a,y-.21,z],[a,y+.21,z],2.648,n)
      }
    }
    slab(d,[body,32.76,13.4,7.82,[.58,.58,2.88,2.88]],140.36,151.82,service,.59,oxide)
    intake(d,body,32.19,151.77,10.49,4.22,8,lip)
    box(d.feature,body,35.73,151.97,6.1,.411,.453)
    if (mid) {
      for (const q of sides) {
        const a = body+3.26*q
        slab(d,[a,24.35,3.72,2.72,.51],147.41,150.29,scale,.212,lip)
        box(d.light,a,24.56,150.402,1.91,.298,.342)
        if (fine) for (const k of sides) screw(d,a+k*1.323,24.72,150.265,.119)
      }
    }
  }
  // A single inspection slit looks out between the vertical circuits.
  slit(d,x+s*4,25.62,140.89,4.42,3.22,lip)
  pad(d,x,152.741,26.48,5.79,21.63,22.14,.79,cast,.147)
  box(oxide,x,21.94,155.602,24.763,.687,.396)
  // The gallery carries kick plates, two guard courses and end returns.
  for (const q of sides) {
    const a = x+q*12.24
    t.beam(weld,[a,16.94,149.42],[a,21.94,154.42],1.09,.915,.081)
    box(lip,a,17.52,148.78,1.44,2.49,3.183)
    box(scale,a,23.45,152.56,.174,.163,4.82)
    box(oxide,a,22.31,152.58,.184,.59,4.991)
    box(cast,a,22.79,150.28,.246,1.49,.221)
  }
  box(lip,x,23.45,154.93,24.79,.172,.195)
  for (let j=-5; j<=5; j++) box(cast,x+j*2.448,22.76,154.93,.178,1.51,.186)
  if (!mid) return
  box(zinc,x,22.919,154.92,24.5,.106,.119)
  box(d.light,x,41.52,153.827,15.84,.222,.257)
  if (fine) {
    for(let j=-5; j<=5; j++) {
      box(cast,x+j*2.369,21.72,155.77,.466,.893,.225)
      screw(d,x+j*2.369,21.965,155.838,.094)
    }
  }
}

// Hall coordinates. The last public gallery ends at |x|=124.535. The
// sill sits above the snow trays, the crown below the main weather strip.
// The backing plate keys into the structural wall at z=138.458.
export function terminalEnd(d: Yard, s: number) {
  const x = s*140
  slab(d,[x,31.41,27.65,30.44,.35],138.14,140.67,recess,.142,d.spine)
  if (d.ice) recuperator(d,x,s)
  else if (d.dry) extraction(d,x,s)
  else separator(d,x)
}
