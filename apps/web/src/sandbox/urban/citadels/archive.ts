import { core, web, windows } from '../../headhouses/section'
import { metal } from '../../port/metalwork'
import { tile } from '../../port/kit'
import {
  type District,
  amber,
  beam,
  brass,
  gasket,
  zinc,
  steel,
  code,
  strip,
  intake,
  pane,
  gallery,
  beacons,
  passage,
  rail,
  sides,
} from './shop'
import { plant, loggia, lift, lattice } from './plant'

const bronze = metal.satin(0x926551),
  glass = metal.glass(0x292433)

// The archive grows on two continuous stone plinths. Narrower repositories
// stand directly above the broader stacks, behind a stepped reading terrace.
// A separate service canyon remains open all the way to the roof relay.
function vaults(b: District) {
  const { t, g, mid, close, shell, line, rib } = b
  const levels = [
    [141,238,88,43],
    [238,348,76,40],
    [348,470,63,37],
    [470,606,51,34],
  ]
  for (const [i,[y,h,z,u]] of levels.entries()) for(const k of sides) {
    const x=77*k, j=i*2+(k>0?1:0)
    const m = j === 3 || j === 5 ? bronze : j % 2 ? shell : rib
    const v=(z+7)*.5
    const center=z-v
    core(g, x, center, [
      [y, u, v, 9, beam],
      [y + 9, u, v, 9, b.frame],
      [h - 23, u, v, 9, m],
      [h - 21, u - 2, v - 2, 8, gasket],
      [h - 8, u - 2, v - 2, 8, windows(tile.ribbon, tile.glazing, tile.glazing, b.dark)],
      [h - 6, u, v, 9, b.frame],
      [h, u, v, 9, shell],
    ])
    for (const e of sides) {
      const a=x+e*(u-9.22)
      t.beam(b.frame,[a,y+.09,z-.52],[a,h-.14,z-.52],3.216,4.59)
      if(mid)t.beam(bronze,[a,y+2,z+1.16],[a,h-1.33,z+1.16],.362,1.08)
    }
    const s = x > 0 ? 1 : -1
    if (j === 2 || j === 4 || j === 7) intake(b, x, y + 31, z, 2 * u - 26, 19, 1, line)
    else loggia(b, x, (y + h - 13) * 0.5, z, 2 * u - 27, h - y - 49, 1, tile.offices)
    const a = x + s * (u - 8.01)
    t.beam(line, [a, y + 10, z - 1.2], [a, h - 0.11, z - 1.2], 6.12, 5.25)
    strip(b, a, (h + y) * 0.5 + 6, z + 1.91, 0.52, h - y - 17, b.glow)
    if (!mid) continue
    const n = Math.ceil((h - y - 41) / 13.54)
    for (let i = 0; i < n; i++) {
      const H = y + 16 + (i * (h - y - 41)) / n
      const q = x - s * (u - 7.7)
      t.beam(b.frame, [q - 2.61, H, z - 0.32], [q + 2.61, H, z - 0.32], 0.71, 3.91)
      if (close) t.beam(amber, [q - 2.24, H - 0.361, z + 1.19], [q + 2.24, H - 0.361, z + 1.19], 0.109, 0.26)
    }
    rail(b, [x - u + 11, h, z - 1.12], [x + u - 11, h, z - 1.12])
  }
  for (const [j, [x, y, u, v, z]] of [
    [-63, 176, 63, 178, 36],
    [-56, 311, 81, 304, 46],
    [-66, 431, 39, 428, 41],
    [-46, 549, 62, 551, 39],
  ].entries())
    passage(b, [x, y, z], [u, v, z], 6.11, j !== 2 || b.cold, j === 0 ? b.trim : line)
}

// State memory. The public face is a cavern. The back is a broad,
// stone-clad book stack with a pair of shallow setback maintenance decks.
export function archive(b: District) {
  const { t, g, mid, close, plinth: p, h, shell, frame, rib, line } = b
  core(g, 0, -56, [
    [p - 0.4, 134, 62, 17, steel],
    [145.8, 134, 62, 17, rib],
    [147, 118, 58, 13, frame],
    [569.6, 118, 58, 13, b.dark],
    [571, 111, 53, 14, line],
    [652.8, 111, 53, 14, shell],
    [654, 99, 49, 12, frame],
    [688.7, 99, 49, 12, shell],
    [690, 86, 43, 14, b.rib],
    [h-2,86,43,14,frame],
  ])
  beacons(b, 0, h, -56, 64)
  for (const s of sides) {
    const x = 118 * s
    const y = 589
    // Stone cheeks with exposed metal knuckles receive the lower
    // reading rooms. At the top the lift heads sit behind wind screens.
    core(g, x, 12, [
      [p - 0.25, 23, 77, 7, frame],
      [147.61, 23, 77, 7, shell],
      [149, 19, 54, 5, rib],
      [y - 23, 19, 54, 5, frame],
      [y - 22, 14, 46, 6, shell],
      [y, 14, 46, 6, line],
    ])
    const u = x + s * 18.97
    for (const H of [207, 337, 423]) {
      pane(b, u + s * 0.14, H, 11, 62, 51, tile.vent, s, true)
      t.beam(rib, [u, H - 27, -37], [u, H - 27, 58], 5.14, 6.34)
    }
    lift(b, s * 128, 66, 153, y - 61, 0.389 + 0.168 * s)
    // Reading rooms are accessible behind the dark central opening.
    loggia(b, s * 59, 322, -114, 77, 278, -1, tile.offices)
    t.beam(line, [s * 91, 135, -111], [s * 91, 552, -111], 13.77, 7.22)
    loggia(b, s * 74, 94, -118, 69, 41, -1, tile.ribbon)
    loggia(b, s * 39 + 9, 599, -109, 53, 39, -1, tile.vent)
    if (mid) {
      for (let i = 0; i < 6; i++) {
        const v = -22 + i * 13.83
        t.beam(zinc, [u, 149, v], [u, y - 48, v], 1.68, 2.98)
      }
      for (let i = 0; i < 11; i++) {
        const H = 169 + i * 32.17
        t.beam(b.trim, [s * 98, H, -114.86], [s * 108, H, -114.86], 5.18, 6.19)
        if (close) t.beam(brass, [s * 99, H, -118], [s * 107, H, -118], 0.426, 0.729)
      }
    }
  }
  lift(b, 0, 2, 149, 532, 0.631)
  for (const s of sides) {
    strip(b, s * 24, 339, 2.051, 16.2, 366, glass)
    strip(b, s * 29, 339, 2.101, 1.36, 349, b.glow)
  }
  vaults(b)
  // A stone podium carries both rows of stacks. The library extends
  // towards the street, with the intake behind it and a covered station.
  core(g, 0, 37, [
    [p - 0.21, 125, 62, 13, b.frame],
    [81,125,62,13,shell],
    [103,125,62,13,line],
    [114,125,62,13,steel],
    [122,125,62,13,rib],
  ])
  gallery(b, 0, 37, 123, 60, 121.93, 141, shell, tile.ribbon)
  code(b, 'R1', 0, 109, 99.07, 8.34)
  intake(b, -62, 63, 99, 41, 21)
  loggia(b, 23, 64, 99, 94, 24)
  // Broad roof relay rather than a mast. A carved return shelters the
  // beacon circuitry and the wordmark sits in an actual sign recess.
  core(g,0,7,[
    [594,86,32,11,beam],
    [633,86,32,11,frame],
    [635,82,29,10,bronze],
    [675,82,29,10,shell],
    [677,74,22,9,rib],
    [686,74,22,9,frame],
  ])
  strip(b,-36,660,36.09,51,25,line)
  code(b,'R1',-36,660,36.15,20.91)
  intake(b,36,660,36,58,19)
  for(const k of sides){
    plant(b,k*81,606,40.8,3)
    web(g,bronze,k*101,14,[
      [75,93],[140.81,93],[140.81,101],[139,103],[75,103],
    ])
  }
  if (mid) {
    lattice(b, [-84, 626, 40.3], [84, 626, 40.3], 12, 14, 1.361, line)
    for (const s of sides) {
      t.beam(steel, [s * 83, 627, 1], [s * 83, 627, 40], 5.07, 5.34)
      t.beam(steel, [s * 83, 110, 99], [s * 83, 121.71, 99], 3.21, 3.13)
    }
  }
}
