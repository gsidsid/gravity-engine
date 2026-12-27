import { type Yard, ink, rib, sides } from '../../../urban/admiralty/works'
import { X, Y, Z } from '../../../vessel/geometry'
import { intake, pad, screw, slab, weld } from '../../fabric/armour'
import { returnWall } from '../reveal'
import { amber, brass, inspection, nickel, porcelain, quartz, riser, shade, trace, walk } from './plant'

// The insulated return disappears into the floor at both ends, then
// crosses the lower trough in three runs aligned with the separator bays.
export function coldReturn(d: Yard, x: number, s: number) {
  const { box, mid, fine, t } = d
  const n = fine ? 32 : mid ? 16 : 9
  t.pipe(nickel,[x,-495,-1407],[x,-495,-965],7.864,n)
  for (const z of [-1401,-971]) {
    box(d.service,x,-502.262,z,19.773,27.892,18.743,3.675)
    if (!mid) continue
    t.pipe(trace,[x,-495,z-5.374],[x,-495,z+5.374],9.071,n)
    box(porcelain,x,-491.971,z,17.613,14.633,12.439,2.433)
    box(amber,x,-484.731,z,11.136,1.21,4.734)
  }
  for (const z of [-1376,-1271,-1113,-998]) {
    box(d.service,x,-499.716,z,19.291,24.939,11.193,1.263)
    if (!mid) continue
    box(ink,x,-486.573,z,20.737,4.449,12.694,.519)
    for (const k of sides)
      t.pipe(weld,[x,-495,z+8.296*k-1.7],[x,-495,z+8.296*k+1.7],9.131,n)
    const face = returnWall(d, x + s*9.6455, z, s < 0 ? -1 : 1)
    slab(face,[0,-496.124,9.719,16.569,1.733],-.519,1.119,trace,.317,porcelain)
    box(d.lip,x+s*10.952,-496.126,z,1.424,10.973,5.737)
    box(quartz,x+s*11.694,-493.27,z,.542,2.091,3.378)
    if (fine) for (const k of sides)
      screw(face,0,-496.124+k*6.608,1.119,.652)
  }
  const a = x-56*s
  t.pipe(rib,[a,-530.293,-1401],[a,-530.293,-968],5.243,n)
  for (const z of [-1350,-1189,-1028]) {
    box(d.spine,a,-526.429,z,16.457,12.783,52.719,2.12)
    if (!mid) continue
    for (const k of sides) {
      const b = z+k*29.144
      t.pipe(trace,[a,-530.293,b-3.882],[a,-530.293,b+3.882],6.781,n)
      t.pipe(nickel,[a,-530.293,b-1.153],[a,-530.293,b+1.153],6.969,n)
    }
    box(shade,a,-533.273,z,11.61,2.486,45.493,.739)
    for (const k of sides)
      box(k>0 ? quartz : d.lip,a+k*3.124,-534.672,z,1.461,.829,35.747)
  }
}

// The anti-ice distributor at each tank pair is fed through a floor
// gland. Service taps sit behind the existing walk and its handrail.
export function phaseRack(d: Yard, z: number) {
  const { box, t, mid, fine } = d
  if (!mid) return
  const b = z+44.92
  for (const u of [-59,0,59]) {
    const a = 1997+u
    riser(d,a,b,-511,-398,2.47,u ? brass : trace)
    box(d.lip,a,-502.63,b,10.042,16.339,10.713,1.696)
    box(d.spine,a,-407.91,b,11.278,18.377,10.937,1.681)
    t.pipe(shade,[a,-452.17,b],[a,-452.17,b+5.752],4.317,fine ? 20 : 10)
    t.pipe(amber,[a,-452.17,b+5.229],[a,-452.17,b+6.975],3.58,fine ? 20 : 10)
    t.pipe(weld,[a,-452.17,b+6.618],[a,-452.17,b+7.682],1.878,6)
  }
  for (const s of sides) {
    const a=1997+32*s
    t.pipe(nickel,[1997,-431.613,b],[1997+59*s,-431.613,b],1.946,fine ? 16 : 8)
    t.pipe(nickel,[a,-431.613,z+19.81],[a,-431.613,b],2.122,fine ? 16 : 8)
    box(trace,a,-431.613,b,8.731,8.577,8.452,1.368)
    inspection(d,a,-465.873,z+51.367,13.387)
    const side=returnWall(d,1997+87.16*s,z,s < 0 ? -1 : 1)
    for(const k of sides) {
      box(d.spine,1997+87.56*s,-450.131,z+19*k,4.019,54.123,11.817,.64)
      box(ink,1997+89.668*s,-450.134,z+19*k,1.331,46.41,5.17)
      box(porcelain,1997+90.468*s,-450.021,z+19*k,.797,35.676,2.08)
    }
    inspection(side,0,-410.256,3.698,16.443)
  }
}

// The toothed return track, heat trace and recessed lamps leave a
// protected side route clear between the winch towers and car edges.
export function lockTrack(d: Yard, x: number, s: number) {
  const { box, mid, t, fine } = d
  const a = x + s*17.226
  const b = x + s*20.775
  const side=returnWall(d,b,-1161,s<0 ? -1 : 1)
  t.pipe(rib,[b,-495.738,-1387],[b,-495.738,-933],5.163,fine ? 20 : 9)
  box(d.lip,a,-469.48,-1161,5.803,3.52,442, .645)
  if (!mid) return
  walk(side,0,-469.813,-10.233,439.336)
  for (let j=0;j<9;j++) {
    const z=-1371+j*52
    t.pipe(trace,[b,-495.738,z-5.94],[b,-495.738,z+5.94],6.34,fine ? 16 : 8)
    box(weld,b,-485.137,z,6.387,24.215,8.327,.846)
    box(porcelain,b+s*2.914,-480.624,z,1.845,5.82,5.543,.418)
    if (j%2===1) inspection(side,-s*(z+1161)-15,-480.827,0,9.88)
  }
  for (let j=0;j<(fine ? 48 : 20);j++)
    box(j%6 ? d.spine : amber,a,-467.296,-1373+j*(423/(fine ? 47 : 19)),4.836,1.556,3.134)
  for (const z of [-1344,-976]) {
    box(weld,x,-462.881,z,32.747,16.229,29.46,1.441)
    box(trace,x,-421.37,z,30.49,10.317,27.552,1.116)
    for (const k of sides) {
      box(d.lip,x+12.164*k,-438.032,z+11.223,3.676,30.882,5.32,.49)
      box(ink,x+11.894*k,-440.073,z+14.022,2.493,22.937,1.171)
      box(amber,x+11.892*k,-449.8,z+14.593,1.865,2.787,.69)
    }
    intake(d,x,-442.341,z+11.136,15.86,16.787,9)
    inspection(d,x,-423.378,z+13.776,14.228)
  }
}

// A real recessed exchanger under each battery bay. Leave a central
// coolant chase between the fin banks and inspection clearance at front.
export function brineCassette(d: Yard, x: number) {
  const { t, box, mid, fine } = d
  pad(d,x,-1249,39.876,229.747,-532.191,-520.178,5.713,rib,.919)
  box(shade,x,-532.186,-1249,31.58,4.755,208.58,.591)
  if (!mid) return
  for (const s of sides) {
    const a=x+s*14.18
    t.pipe(nickel,[a,-534.328,-1349],[a,-534.328,-1149],3.736,fine ? 16 : 8)
    for (const z of [-1331,-1249,-1167])
      t.pipe(trace,[a,-534.328,z-5.66],[a,-534.328,z+5.66],4.869,fine ? 16 : 8)
    box(quartz,x+s*7.47,-535.238,-1249,1.897,2.344,172.141)
  }
  for (let j=0;j<14;j++)
    box(j%4 ? weld : d.spine,x,-535.741,-1342+j*14.313,21.112,5.433,4.352,.637)
  intake(d,x,-526.911,-1134.1265,24.36,8.539,6)
}

export function coldLock(d: Yard) {
  const { box, t, mid, fine } = d
  if (!mid) return
  for (const s of sides) {
    const x=2266+51.536*s
    const y=-447.217
    t.pipe(rib,[x,y,-1115],[x,y,-1106.5],10.792,fine ? 36 : 14)
    t.band(porcelain,[x,y,0],-1108.391,-1104.684,9.935,6.692,.683,fine ? 40 : 24,[Z,X,Y])
    t.pipe(trace,[x,y,-1107.4],[x,y,-1105.118],5.913,fine ? 24 : 12)
    if(fine) for(let j=0;j<8;j++) {
      const r=j*Math.PI/4
      screw(d,x+Math.cos(r)*8.332,y+Math.sin(r)*8.332,-1104.684,.772)
    }
    box(d.lip,2266+33.926*s,-451.463,-1108.583,4.285,17.833,3.465,.436)
    box(shade,2266+33.916*s,-451.452,-1106.965,1.866,12.771,1.174)
  }
  box(weld,2266,-438.819,-1108.892,78.124,3.892,7.436,.671)
  for (const s of sides) {
    box(shade,2266+s*18,-457.848,-1108.71,27.183,4.91,2.681,.278)
    box(porcelain,2266+s*18,-457.832,-1107.381,21.693,.914,.437)
  }
}
