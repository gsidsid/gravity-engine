import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { Z } from '../../vessel/geometry'
import { back, both, left, type Site } from './frame'
import { crane, lock, lettering, stage } from './rigging'
import { intake } from './inlets'
import { aluminium, basalt, core, graphite, packing, wall } from './coldFrame'

export { cold } from './coldHouse'

// The shop floor is built out to the outer rail, with the stockrooms
// standing on its landward face. The two observation posts look down the
// slips. A cased control room over the tow door watches the hoist.
function galleries(b: Site) {
  const { t, p, mid, fine } = b
  core(b,b.retaining,-107.3,-66,-68.53,67,0,66.183,2.481)
  core(b,basalt,-126.53,-105.17,-68.91,49.397,0,32.832,1.983)
  core(b,graphite,-128,-104.21,-70.319,51.242,31.612,34.315,2.141,true)
  core(b,p.frame,58,103.71,-68.473,68,0,65.147,2.736)
  core(b,b.dry ? b.retaining : p.flank,102.14,126.551,-73.416,38.01,0,43.136,1.944)
  core(b,p.rib,101.378,128,-75,39.814,41.892,44.61,2.241,true)
  wall(b,-126.53,0,Z).gallery(-65,46,2.786,30.192,6,true)
  wall(b,126.551,0,back).gallery(-34,69,4.168,40.617,5)
  wall(b,0,49.397).gallery(-124.217,-108.328,4.153,29.557,2,true)
  wall(b,0,38.01).gallery(105.721,124.27,6.242,39.223,2)
  wall(b,0,-68.53,left).gallery(69.32,102.313,9.17,58.317,3)
  wall(b,0,-68.473,left).gallery(-99.765,-61.07,10.624,56.314,4,true)
  wall(b,-107.3,0,Z).gallery(-63.72,60.83,35.117,62.496,6)
  wall(b,103.71,0,back).gallery(-65.08,63.713,46.252,62.81,7,true)
  // The blast shield is fixed to two straight jambs. Only the edge of the
  // visor projects past the window plane at the top of the gallery.
  core(b,p.rib,-98.176,-68.23,63.56,73.2,21.487,38.213,1.114)
  core(b,p.frame,-99.018,-67.437,64.257,75,37.866,39.646,1.431)
  const post=wall(b,0,73.2)
  const east=wall(b,0,68)
  for (let j=0;j<3;j++) {
    const x = -92.134+9.056*j
    post.pane(tile.offices,x-4.153,x+4.153,29.033,35.356,0.145,0xd1dce2)
    const q=67.529+12.855*j
    east.pane(tile.ribbon,q-5.916,q+5.916,21.245,29.16,0.228,0xd8d2bd)
    if (mid) {
      post.plate(p.frame,x,28.66,0.214,8.617,0.663,0.81)
      east.plate(b.zinc,q,29.536,0.557,12.724,0.647,1.52)
      if (fine) {
        post.plate(p.dark,x,32.193,0.175,0.226,6.483,0.516)
        east.plate(p.dark,q,25.343,0.231,0.255,8.32,0.712)
      }
    }
  }
  east.gallery(62.154,99.25,32.8,61.219,3)
  if (!mid) {
    wall(b,0,67).pane(tile.shutter,-89.675,-72.325,0.08,14,0.119)
    east.pane(tile.shutter,73.5,90.5,0.08,13,0.118)
    return
  }
  intake(b,-81.5,42,67,23,8.5)
  if (b.ice) t.box(p.frame,[-81.5,42.511,67.963],[21.99,0.121,0.159])
  lock(b,-81,67,17.43,14,3.61)
  lock(b,82,68,17,13,4.23)
  stage(b,60.847,100.484,20,68)
  stage(b,-97.523,-69.324,27.438,73.2-0.682)
  // Paired shock absorbers carry the mass of the room to the core.
  for (const x of [-95.617,-71.756]) {
    t.box(p.frame,[x,20.134,69.62],[3.84,3.751,7.163],0.427)
    t.box(p.rib,[x,17.945,68.257],[2.891,3.171,5.384],0.384)
    t.box(graphite,[x,20.166,73.213],[2.72,1.681,0.622])
    t.box(b.signal,[x,20.326,73.534],[1.533,0.243,0.183])
    if (fine) for (const s of both) {
      const u=x+s*0.963
      t.pipe(aluminium,[u,19.659,73.44],[u,19.659,73.736],0.171,10)
    }
  }
}

// The plant on each roof shoulder sits above the gallery walls. Heat
// rejection stops short of the light wells over the test floor.
function recovery(b: Site, x: number) {
  const { t, p, fine, mid }=b
  if (b.ice) {
    // A long insulated plenum protects the return heat exchanger. Its
    // intake sits behind snow breaks with an exposed hot gutter.
    const top=x<0 ? 89.612 : 87.413
    core(b,p.rib,x-11.416,x+11.416,-43.284,34.212,82.302,top,1.68)
    const f=wall(b,x,34.212)
    f.pane(tile.vent,-9.013,9.013,83.843,top-0.64,0.133)
    f.plate(p.shell,0,top-0.384,1.681,21.19,1.175,4.225,0.461)
    for (let i=0;i<3;i++) {
      const z=-39.77+i*31.816
      t.box(p.shell,[x,top+0.675,z],[21.112,1.957,1.128],mid ? 0.273 : 0)
      if (!fine) continue
      for(const s of both)t.box(graphite,[x+s*8.785,top+0.397,z+0.714],[0.514,1.17,1.14])
    }
    if (mid) {
      f.plate(graphite,0,83.675,0.763,18.913,0.57,1.957)
      f.plate(b.lamp,0,83.807,1.77,15.347,0.153,0.131)
    }
    return
  }
  if (b.dry) {
    // Parallel exclusion screens draw from the yard side. A low
    // dust return joins the collectors in each of the filter banks.
    core(b,b.retaining,x-11.54,x+11.54,-56.2,35.381,82.41,84.537,1.336)
    const count=x<0 ? 3 : 2
    for (let i=0;i<count;i++) {
      const z=21.971-i*29.91
      core(b,graphite,x-9.528,x+9.528,z-10.511,z+9.821,84.307,88.811,1.029)
      const f=wall(b,x,z+9.821)
      f.pane(tile.grating,-8.273,8.273,85.123,88.305,0.14,0xb69a74)
      for(let j=0;j<(mid ? 7 : 4);j++) {
        const u=x-8.1+j*(mid ? 2.7 : 5.4)
        t.box(p.rib,[u,89.814,z],[0.714,2.575,20.5],fine ? 0.134 : 0)
      }
      if (fine) for(const q of both)t.box(b.zinc,[x,90.934,z+q*7.615],[17.351,0.452,0.621])
    }
    return
  }
  // Rain-fed cooling cells drain into an open trough down the middle.
  // The paired mains land in the end manifolds below the weir.
  const back=x<0 ? -47.33 : -34.711
  core(b,graphite,x-10.917,x+10.917,back,36.176,82.166,84.973,1.528)
  for (const s of both) {
    const a = x + s*6.763
    core(b,p.rib,a-3.032,a+3.032,back+2.106,32.842,84.703,89.355,0.862)
    wall(b,0,32.842).pane(tile.vent,a-2.002,a+2.002,85.438,88.23,0.127)
    if (!mid) continue
    const u = x+s*1.471
    t.pipe(b.zinc,[u,85.519,back+3.81],[u,85.519,30.521],0.64,fine ? 14 : 8)
    for (let k=0;k<5;k++) {
      const z = back+5.371+k*(23.14-back)/4
      t.box(b.rail,[a,89.023,z],[6.329,1.092,1.737],fine ? 0.286 : 0)
      if (fine) t.pipe(p.frame,[u,85.519,z-0.291],[u,85.519,z+0.341],0.795,14)
    }
  }
}

// The service spine bears on the two gallery walls. Its lower flange
// clears the 54 m crane rail. Both tracks are visible through
// the open mouth from outside, including on the silhouette model.
function bridge(b: Site) {
  const { t, p, dry, ice, mid, fine } = b
  core(b,p.frame,-104.53,99.147,-67,42,62.462,82.613,2.576)
  core(b,ice ? p.shell : dry ? b.retaining : p.rib,-68.439,59.257,-63.55,39.358,82.24,87.311,1.747)
  for (const side of both) {
    recovery(b, side<0 ? -85.53 : 75.641)
    const x=-4.54+32.211*side
    core(b,graphite,x-24.811,x+24.811,-57.918,31.371,87.032,92,1.457,true)
    wall(b,0,31.371).pane(tile.vent,x-21.051,x+21.051,88.077,90.744,0.115)
    const u=side<0 ? -64.716 : 58.428
    const f=wall(b,0,42)
    f.gallery(u-28.713,u+28.713,64.222,80.728,4,true)
    if (!mid) continue
    // Termination clamps over the pressure bearings vary with temperature.
    const shell=ice ? p.shell : dry ? graphite : p.rib
    t.box(shell,[u,72.372,43.395],[7.154,21.212,4.821],0.67)
    t.box(p.frame,[u,72.861,45.736],[5.416,18.115,0.716],0.21)
    if (ice) {
      for (const q of both)t.box(p.rib,[u+q*1.917,72.125,46.371],[0.89,14.112,0.808],0.126)
      t.box(b.lamp,[u,65.645,46.273],[2.814,0.319,0.419])
    } else if(dry) {
      for(let j=0;j<5;j++)t.box(b.rail,[u,66.526+j*2.924,46.678],[5.16,0.472,1.824],0.164)
    } else {
      for (const q of both) {
        const a=u+q*1.699
        t.pipe(b.zinc,[a,64.51,46.413],[a,80.961,46.413],0.462,fine?12:8)
      }
      t.box(p.trim,[u,65.745,46.576],[5.383,0.933,1.386],0.147)
    }
  }
  const name=wall(b,0,42)
  name.plate(graphite,-6,72.16,0.612,49.17,12.378,1.544,0.783)
  name.plate(b.zinc,-6,78.301,1.14,50.318,0.561,3.118)
  name.plate(b.rail,-6,66.09,1.04,50.155,0.697,2.481)
  lettering(b,'ORBITAL',-6,72.159,43.361,43,8.45)
  wall(b,0,-67,left).gallery(-91.17,98.653,66.844,80.975,10)
  // The two lower plate girders run continuously through the centre.
  for(const z of [-40.31,37.72]) {
    t.box(b.rail,[-3.547,61.715,z],[129.73,2.767,4.634],mid ? 0.361 : 0)
    if(mid)t.box(graphite,[-4,60.353,z],[127.31,0.783,5.924],0.142)
  }
  if (!mid) return
  for(let i=0;i<11;i++) {
    const x=-59.624+11.127*i
    t.box(p.rib,[x,62.164,-1.213],[1.416,1.43,79.118],fine ? 0.142 : 0)
    if (!fine) continue
    t.box(graphite,[x,61.383,-1.138],[2.287,0.488,76.421])
    for(let j=0;j<4;j++) {
      const z=-31.41+19.467*j
      t.box(b.lamp,[x,61.095,z],[0.373,0.167,8.553])
    }
  }
  stage(b,-31.15,19.34,64.86,42)
}

function trestles(b: Site) {
  const { t, p, mid, fine } = b
  for (const s of both) {
    const x = s < 0 ? -66 : 58
    const a = x - s * 2.72
    for(const z of [-44,-24,-4,16,36,56]) {
      const rear=z<30
      if (!mid && (!rear || z===-24 || z===-4)) continue
      core(b,p.frame,a-2.344,a+2.344,z-2.521,z+2.521,0,rear ? 62.81 : 43.54,0.489)
      if(!mid)continue
      t.box(b.retaining,[a,2.13,z],[7.27,3.81,7.78],0.37)
      if(rear) {
        t.box(b.zinc,[a,58.867,z],[7.338,3.886,6.724],0.408)
        t.box(graphite,[a,61.217,z],[8.581,2.97,7.238],0.327)
        t.box(p.rib,[a,39.78,z],[6.307,2.349,6.55],0.211)
      } else {
        t.box(p.frame,[a,43.53,z],[11.26,3.31,4.22],0.38)
        if (z===36)t.box(b.zinc,[a-s*4.45,44.47,46],[1.81,1.98,23],0.23)
      }
      if (!fine) continue
      t.box(b.lamp,[a-s*2.34,8.3,z],[0.57,5.1,0.71])
      t.box(p.dark,[a,5.31,z+2.747],[2.84,1.38,1.34])
      t.box(packing,[a,4.993,z+3.414],[2.56,0.038,0.061])
      legend(t,label.isolation,[a,5.31,z+3.434],2.54,0.63,0.57)
      for(const h of [14.227,28.454]) {
        t.box(graphite,[a-s*2.583,h,z],[0.781,1.189,3.219],0.17)
        t.box(b.rail,[a-s*2.983,h,z],[0.168,0.869,2.79])
      }
    }
    if (!mid) continue
    // Both rail strings are cross-tied to a gallery. Keep the centre
    // clear of sleepers from the forecourt to the rear release gate.
    for (const z of [-63,-36,-9,18,45]) t.box(b.retaining,[x-s*14,0.15,z],[30,0.3,2.67])
    for (let i=0;i<3;i++) {
      const u=x-s*(12+7.2*i)
      t.box(p.frame,[u,0.36,-5],[2.04,0.48,128],0.14)
      t.box(b.rail,[u,0.61,-5],[0.61,0.17,127.84])
      if(fine)for(const z of [-59,-41,-23,-5,13,31,49])t.box(p.trim,[u,0.36,z],[2.83,0.34,1.16])
    }
  }
}

// Two separate slipways share the travelling hoist. The enclosed test
// bench crosses the back of the aisle clear of the lifting envelope.
export function flight(b: Site) {
  galleries(b)
  bridge(b)
  trestles(b)
  core(b,b.p.frame,-69,64,-59,-45,29,41,1.229)
  const f=wall(b,0,-45)
  for(let j=0;j<9;j++) {
    const x=-57.278+13.322*j
    f.pane(tile.offices,x-6.151,x+6.151,31,39,0.161,0xdddac5)
    if (b.mid)f.plate(packing,x,35,0.198,0.221,8.342,0.642)
  }
  stage(b,-64,57,30,-45)
  if (b.mid) crane(b,-78,69,45,57,9,9,17)
  else {
    b.t.box(b.p.rib,[-4.5,49.41,57],[147,9.647,3.312])
    b.t.box(b.p.trim,[9,43.09,57],[8.194,3.491,5.517])
    b.t.box(b.p.frame,[9,24.94,57],[8.834,1.26,4.119])
    for(const s of both)b.t.box(b.p.dark,[9+s*2.7,33.343,57],[0.39,17.32,0.41])
  }
}
