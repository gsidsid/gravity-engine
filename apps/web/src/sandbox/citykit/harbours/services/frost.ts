import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { pad, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { brineCassette, coldLock, coldReturn, lockTrack, phaseRack } from './frostline'
import { breaker } from './switchgear'
import { type Book, interval } from '../plan'
import { basalt, brass, inspection, nickel, pallet, porcelain, quartz, receiver,
  riser, shade, tag, trace, walk } from './plant'

export function coldPlant(book: Book) {
  book('Frost phase separator', [
    interval(1884,2110,-1426,-946,-539,-438),
    ...[-1350,-1189,-1028].map(z=>interval(1894,2101,z-69,z+69,-471,-374)),
  ],separators)
  book('Frost underside freight', [
    interval(2153,2378,-1402,-921,-547,-465),
    ...[-1344,-976].map(z=>interval(2166,2366,z-36,z+36,-507,-372)),
    interval(2194,2340,-1237,-1104,-520,-413),
  ],freight)
  book('Brine traction vault', [
    interval(3014,3287,-1398,-1097,-541,-410),
    interval(3151,3276,-1390,-1106,-429,-337),
    interval(3027,3111,-1357,-1161,-434,-402),
  ],traction)
}

function separators(d: Yard) {
  const {box,mid}=d
  // The open basal trench and its pipes run through three suspended
  // maintenance bays. Each insulated head bears on the freight keel.
  pad(d,1997,-1187,211,470,-527,-508,21,trace,2.144)
  const side=returnWall(d,1891.5,-1116.518,-1)
  tag(side,'PHASE',0,-517.64,0,54.6,12.185)
  for (const s of sides) inspection(side,s*49.5,-517.64,0,16.68)
  for (const [i,z] of [-1350,-1189,-1028].entries()) {
    pad(d,1997,z,183,106,-402,-378,16.71,d.hull,1.794)
    for(const s of sides) {
      const u=1997+s*79
      box(weld,u,-450,z,16.32,126.713,56.232,2.43)
      box(porcelain,u,-406,z,23.716,23.88,83.481,2.118)
      if(mid) riser(d,u+s*8.67,z,-511,-390,5.617,d.service)
      receiver(d,1997+s*32,-510,z,113,24.393,i===1?trace:porcelain,d.lip)
    }
    if (!mid)continue
    // Keep a real pair of bearing seats under the walk even when
    // the thinner instrument returns disappear in the middle distance.
    for (const s of sides)
      box(weld,1997+s*79,-466.549,z+35.455,12.592,10.743,23.455,1.113)
    box(rib,1997,-466,z+45.217,184,6.627,12.3,.833)
    walk(d,1997,-462.8,z+52.614,157)
    phaseRack(d,z)
  }
  for(const s of sides) coldReturn(d,1997+s*93.582,s)
}

function freight(d: Yard) {
  const {box,t,mid,fine}=d
  const x=2266
  for(const s of sides){
    const u=x+s*81
    box(shade,u,-493,-1161,41.55,45.619,467,3.775)
    box(trace,u,-514,-1161,49.114,8.371,463.471,1.384)
    lockTrack(d,u,s)
    if(mid)box(nickel,u,-518.79,-1161,42.788,5.376,459.791,1.337)
    for(const z of [-1344,-976]) {
      pad(d,u,z,35,66,-409,-377.42,5.991,d.hull,1.636)
      box(weld,u,-443,z,25.519,112.279,20.182,2.222)
      if(mid)for(const k of sides)box(d.service,u+k*6.091,-439,z+10.43,5.133,82.711,3.131)
    }
  }
  // The car is stopped at its unloading sill. The lift chains pass
  // behind the thermal shutters on each side of the front opening.
  pad(d,x,-1171,182.347,104.579,-503,-486,15.667,rib,1.762)
  pad(d,x,-1171,139.471,121.727,-466,-424,8.714,trace,2.818)
  for (const s of sides) {
    const u=x+s*54.226
    box(weld,u,-473,-1171,18.57,44.931,81.763,1.342)
    if(mid)for(const z of [-1198,-1143]) {
      t.pipe(ink,[u+9.138*s,-490,z],[u+9.138*s,-448,z],2.615,fine?12:7)
      t.pipe(zinc,[u+9.138*s,-483,z],[u+9.138*s,-474,z],3.151,fine?16:8)
    }
  }
  slab(d,[x,-449,77,26,4.32],-1115,-1109,shade,1.179)
  tag(d,'LOCK',x,-431.39,-1110.1365,32.66,6.72)
  coldLock(d)
  for(const s of sides) inspection(d,x+s*49.77,-431.39,-1110.1365,12.08)
  if(mid){
    box(quartz,x,-447,-1108.886,58.64,8.81,1.447)
    for(let i=-3;i<=3;i++)box(weld,x+i*7.71,-447,-1108.23,.744,12.636,1.598)
  }
  for(const k of [-1,0,1])for(const s of sides)
    pallet(d,x+k*18.53,-486,-1171+s*22.163,k===0?porcelain:d.lip,true)
}


function traction(d: Yard) {
  const {box,t,mid,fine}=d
  // Bridge the two soffit levels with a fixed-height service room.
  // The chamber ends before the rock toe outboard of the brine outlet.
  pad(d,3152,-1247,258,289,-523,-495,24,basalt,2.811)
  pad(d,3214,-1248,109,267,-377,-342.16,15,d.service,1.947)
  pad(d,3068,-1259,78,174,-442,-407,12.791,trace,1.725)
  for(const z of [-1326,-1184]) {
    box(rib,3212,-429,z,78,151.289,23.916,4.323)
    box(porcelain,3064,-464,z,42.184,83.678,17.319,1.726)
    box(weld,3143,-457,z,167.316,19.61,16.579,1.681)
    if(mid) for(const s of sides)
      riser(d,3210+s*48,z,-501,-366,7.55,s>0?trace:d.lip)
  }
  for(const x of [3060,3113,3170,3227]){
    brineCassette(d,x)
    for(const z of [-1360,-1284,-1231,-1148])
      breaker(d,x,-495,z,x===3113?trace:d.hull,z===-1284 ? 'vacuum' : x===3170 ? 'rectifier' : 'oil')
    // Bring the live jumpers into the crosshead insulators. A bare
    // conductor through the concrete seat would short both towers.
    for(const [a,b] of [[-1360,-1336],[-1316,-1284],[-1284,-1231],[-1231,-1194],[-1174,-1148]]) {
      const u=x+(a===-1284?4.63:-4.63)
      t.pipe(brass,[u,-468.477,a],[u,-468.477,b],1.065,fine?14:7)
      if(a===-1284) continue
      const z=a===-1360||a===-1231?b:a
      box(trace,u,-466.638,z,8.651,9.654,9.357,1.1)
      if(mid) t.pipe(porcelain,[u,-468.477,z-6.723],[u,-468.477,z+6.723],2.194,12)
    }
  }
  if(mid){
    box(d.lip,3250,-426,-1252,31.922,101.384,122.185,3.616)
    box(ink,3250,-427,-1191.416,25.773,81.847,4.971,1.568)
    for(let j=0;j<8;j++)
      box(j===6?quartz:zinc,3250,-458+j*9.316,-1188.887,21.281,3.695,2.727)
  }
  walk(d,3144,-494.755,-1101.77,179.76)
  tag(d,'BRINE',3152,-509.17,-1102.5,72.15,16.08)
  for(const s of sides) inspection(d,3152+s*67.4,-509.17,-1102.5,19.18)
}
