import { tile } from '../../port/kit'
import { formedTube } from '../../port/metalwork'
import { Z } from '../../vessel/geometry'
import { both, type Site } from './frame'
import { aluminium, basalt, brass, core, graphite, oxide, packing, wall, type Wall } from './coldFrame'

// The low-temperature circuit returns on the outside of the vapour
// separator. No pressure tubing crosses the service walk at its foot.
function lines(b: Site, f: Wall, u: number, y: number, head: number, d: number, r: number) {
  if (!b.mid) {
    f.plate(b.zinc, u, (head+y)/2, d/2, 1.69*r, head-y, d+0.11)
    return
  }
  const { at, plate } = f
  const { t, fine, p } = b
  const bend = Math.min(2.41*r, d*0.67)
  const finish = b.ice ? p.rib : b.dry ? brass : b.zinc
  formedTube(t, finish, [at(u,y,-0.23), at(u,y,d), at(u,head,d), at(u,head,-0.23)], r, bend, fine ? 13 : 8)
  for (const h of [y,head]) t.pipe(p.frame, at(u,h,-0.11), at(u,h,0.351), r*1.44, fine ? 16 : 9)
  const n = Math.max(2, Math.ceil((head-y)/11.5))
  for (let i=0; i<n; i++) {
    const h = y+(i+0.5)*(head-y)/n
    t.pipe(p.frame, at(u,h-0.247,d), at(u,h+0.247,d), r*1.27, fine ? 14 : 8)
    plate(graphite,u,h,(d-r)/2,1.43*r,0.294,d-r+0.21)
    if (!fine) continue
    t.pipe(i === 0 ? p.trim : aluminium, at(u,h-0.094,d), at(u,h+0.082,d), r*1.31, 14)
    for (const s of both) {
      const q = u+s*(r*1.223)
      plate(b.rail,q,h,d,r*0.55,0.163,0.33,0.042)
      t.pipe(p.dark,at(q,h,d+0.093),at(q,h,d+0.233),0.069,8)
    }
  }
}

// Winter plant occupies an insulated box inside the two end piers.
// The return cartridge slides out sideways on the projecting steel sill.
function brine(b: Site, f: Wall) {
  const { plate, pane, at } = f
  const { p, t, fine } = b
  for (const u of [21.33,36.343]) lines(b,f,u,8.42,51.21,2.76,0.817)
  for (const h of [15.57,29.5,43.43]) {
    plate(p.rib,28.84,h,0.93,11.71,12.86,2.24,0.724)
    plate(p.shell,28.84,h+1.34,2.16,10.945,8.908,0.69,0.441)
    plate(graphite,28.84,h-4.46,2.49,10.739,2.067,1.48,0.21)
    plate(b.lamp,28.84,h-4.38,3.237,4.714,0.176,0.168)
    if (!b.mid) continue
    pane(tile.equipment,24.1,28.18,h-2.36,h+4.31,2.58,0xb0bdc2)
    plate(p.frame,29.026,h+1.34,2.552,0.496,8.716,0.244)
    plate(p.rib,31.714,h+2.033,2.556,3.951,5.319,0.473,0.311)
    plate(p.dark,31.633,h+3.424,2.818,3.394,0.864,0.137)
    plate(b.signal,31.33,h+3.459,2.903,1.623,0.226,0.082)
    if (!fine) continue
    for (const s of both) {
      const x=28.84+5.004*s
      plate(aluminium,x,h-4.52,3.13,0.385,1.41,0.649,0.127)
      for (const k of both) {
        const y = h+1.23+k*3.882
        t.pipe(p.frame,at(x,y,2.46),at(x,y,2.632),0.129,10)
        t.pipe(aluminium,at(x,y,2.615),at(x,y,2.709),0.074,6)
      }
      const q=31.77+s*1.014
      t.pipe(b.rail,at(q,h+0.84,2.713),at(q,h+0.84,3.047),0.48,16)
      t.pipe(packing,at(q,h+0.84,2.922),at(q,h+0.84,3.193),0.367,16)
    }
    for(let k=0;k<7;k++)plate(b.rail,28.84,h-4.044-k*0.171,3.284,8.395,0.066,0.17)
  }
}

// A dry pre-separator drops coarse grit through ceramic slats into a
// removable sump. The first row of filters is accessible from the gallery.
function cyclone(b: Site, f: Wall) {
  const { p, t, fine } = b
  const { plate, at, pane } = f
  pane(tile.grating,19.922,37.123,15.72,49.331,0.177,0xb38a67)
  plate(b.retaining,28.6,11.37,1.566,16.93,6.37,3.381,0.418)
  plate(graphite,28.6,15.004,2.171,17.87,1.249,4.752,0.261)
  plate(p.frame,28.6,50.065,2.309,18.14,1.583,4.837,0.438)
  for(let j=0;j<3;j++) {
    const x = 23.18+j*5.421
    plate(j===1 ? oxide : b.zinc,x,11.34,3.326,4.831,4.96,0.518,0.348)
    plate(p.dark,x,12.77,3.582,3.41,0.512,0.291)
    if(fine)for(const s of both) {
      const q = x+s*1.851
      plate(brass,q,10.693,3.742,0.196,2.827,0.363)
      for(const h of [9.48,11.946])t.pipe(p.frame,at(q,h,3.822),at(q,h,4.054),0.107,8)
    }
  }
  const count = b.mid ? 9 : 6
  for (let i=0; i<count; i++) {
    const u=20.78+i*15.61/(count-1)
    plate(i%4 ? b.retaining : p.rib,u,32.552,2.093,0.64,34.15,4.373,0.228)
    if (!b.mid) continue
    plate(brass,u,32.36,4.29,0.419,33.42,0.162)
    if (!fine) continue
    for (const y of [18.173,28.769,39.365,47.302]) {
      plate(p.frame,u,y,4.301,0.607,0.728,0.379,0.101)
      t.pipe(aluminium,at(u,y,4.467),at(u,y,4.599),0.147,10)
    }
  }
  if(b.mid)for (let j=0; j<10; j++)plate(p.frame,28.51,17.31+3.326*j,0.522,17.531,0.184,0.851)
}

// A wet condenser is an open stack of tube bundles. Water leaves the
// collection pan through the twin risers on the south side.
function evaporator(b: Site, f: Wall) {
  const { p, t, fine } = b
  const { at, plate, pane } = f
  lines(b,f,34.389,11.16,50.35,2.761,0.914)
  lines(b,f,36.99,10.13,49.92,2.403,0.435)
  plate(p.rib,26.012,10.223,1.382,12.614,3.638,3.11,0.451)
  plate(b.zinc,26.012,12.098,2.022,13.07,0.588,4.461,0.184)
  plate(p.frame,26.012,49.81,1.678,13.242,3.384,3.582,0.369)
  plate(p.trim,26.012,50.667,3.46,12.418,0.391,0.284)
  for (let i = 0; i < 3; i++) {
    const foot = 12.719 + i*11.802
    const h = foot + 5.613
    pane(tile.vent,20.225,31.685,foot,foot+11.22,0.173,0x849c9a)
    for (const s of both) {
      const x = 26.011+s*5.705
      plate(b.rail,x,h,1.005,0.823,11.63,2.418,0.184)
      if (fine) {
        plate(oxide,x,h,2.201,0.321,10.888,0.124)
        for(const k of [-1,0,1]) {
          const y = h+k*4.83
          t.pipe(graphite,at(x,y,2.157),at(x,y,2.37),0.17,10)
          t.pipe(b.zinc,at(x,y,2.311),at(x,y,2.456),0.094,6)
        }
      }
    }
    plate(p.frame,26.011,foot+11.336,1.623,12.326,0.532,3.617)
    if (!b.mid) continue
    const rows=fine ? 13 : 5
    for(let j=0; j<rows; j++) {
      const y=foot+0.472+j*10.28/(rows-1)
      if (fine) {
        t.pipe(j===0 ? b.zinc : brass,at(20.522,y,0.931),at(31.564,y,0.931),0.242,10)
        // Folded leading edge of a rain deflector. The angle belongs to
        // the drip, clear of the load frame and the occupied storeys.
        plate(j%4 ? b.zinc : p.rib,26.004,y+0.273,1.811,10.967,0.163,0.843)
      } else plate(b.zinc,26.011,y+0.172,1.207,10.924,0.268,1.181)
    }
  }
}

export function condenser(b: Site) {
  const { t, p, fine, mid } = b
  core(b, basalt, 35,74.83,12.44,46.617,0,5.678,1.17)
  core(b, graphite, 42,72.27,14.2,39.91,5.38,57.02,1.128)
  // Outer portal. Both pier faces return up to the actual load wall.
  for (const z of [16.705,40.324]) {
    core(b, b.ice ? p.shell : b.retaining, 35.47,44.742,z-2.22,z+2.22,5.54,55.891,0.78)
    t.box(p.frame,[35.403,30.394,z],[0.772,45.838,2.136],mid ? 0.21 : 0)
    if(!mid)continue
    t.box(p.rib,[35.012,30.01,z],[0.371,43.493,0.821],0.131)
    for (const y of [8.81,28.11,48.81]) {
      t.box(graphite,[34.757,y,z],[0.521,1.59,1.474],0.107)
      t.box(b.zinc,[34.456,y,z],[0.18,0.7,1.29])
      if(fine)for (const s of both)t.pipe(p.frame,[34.41,y,z+s*0.431],[34.218,y,z+s*0.431],0.127,9)
    }
  }
  const f = wall(b,42,0,Z)
  f.plate(p.rib,28.591,54.288,3.28,26.217,3.649,7.012,0.388)
  f.plate(p.frame,28.55,52.808,5.807,20.34,1.04,3.974)
  f.plate(b.signal,29.621,52.809,7.78,6.727,0.198,0.195)
  if(b.ice)brine(b,f)
  else if(b.dry)cyclone(b,f)
  else evaporator(b,f)
  if (!mid) return
  // Walk on steel brackets, with an open guard along the outside edge.
  for(const y of [7.53,b.ice ? 22.62 : b.dry ? 15.282 : 24.41]) {
    f.plate(graphite,28.417,y,5.544,21.378,0.415,2.521,0.137)
    f.plate(b.rail,28.43,y+0.09,6.813,20.96,0.48,0.381)
    for (let j=0; j<7; j++) {
      const u = 18.353+j*3.319
      if (j%2===0) f.plate(p.frame,u,y-0.417,3.013,0.594,0.651,6.523)
      if (!fine) continue
      f.plate(b.zinc,u,y+0.922,6.821,0.129,1.47,0.115)
      if (j===0 || j===6) f.plate(b.lamp,u,y-0.155,6.911,1.472,0.139,0.365)
    }
    if (fine) for (const h of [0.856,1.616])t.pipe(aluminium,f.at(18.31,y+h,6.819),f.at(38.315,y+h,6.819),0.067,8)
  }
}
