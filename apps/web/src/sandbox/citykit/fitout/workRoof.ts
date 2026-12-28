import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { V, Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { fascia } from '../letterpress/fascia'
import { workshopCeiling } from './workshopCeiling'

const sides = [-1, 1]
const strap = metal.satin(0x606868), boot = metal.elastic(0x1d2529)
const steel = metal.turned(0x929792), plate = metal.grit(0x565756)
const hot = metal.satin(0x947351), bead = metal.cord(0x373636)
const snow = metal.ceramic(0xabb5b3), panel = metal.carbon(0x373b3d)
const fin = metal.enamel(0x86543d), glass = metal.glass(0x253134)

type Site = { name: string; width: number; depth: number; soffit: number; letter: number }

// The underside of the roof is a common survey plane. In particular
// each hanger bolt ends at h=0. Neighbouring tenants have different load
// paths, eave thicknesses and access panels above that level.
export function roofBench(g: Works, theme: PortTheme, site: Site, lod: number, trim: Coating) {
  const { name, soffit: y } = site
  const u = .5 * site.width, v = .5 * site.depth
  const t = g.g, p = stock[theme]
  const fine = lod === 2, mid = lod > 0
  const cold = theme === 'ice', dry = theme === 'badlands'
  const ink = metal.optic(site.letter)
  const at = (x: number, h: number, z: number): V => [x, y+h, z]
  const box = (m: Coating, x: number, h: number, z: number, w: number, a: number, d: number, r=0) =>
    t.box(m, at(x,h,z), [w,a,d], fine ? r : 0)
  const bolt = (x: number, h: number, z: number) => {
    if (!fine) return
    t.pipe(steel, at(x,h+.017,z), at(x,h-.011,z), .019, 8)
    t.pipe(boot, at(x,h-.01,z), at(x,h-.013,z), .007, 6)
  }
  return { g, t, u, v, y, p, at, box, fine, mid, cold, dry, name, ink, trim, bolt }
}
export type Roof = ReturnType<typeof roofBench>

function deck(b: Roof) {
  const { u, v, cold, dry, p, name, box, fine, mid, t, at } = b
  // A lower tray spans the hanger pattern. The raised outer sheet is
  // carried on longitudinal ribs in Copper, on insulation in Frost,
  // and on two standing-seam channels in Range.
  const wet = name === 'FLEET WASH'
  const power = name === 'CHARGE'
  const crane = name === 'TOOL HIRE'
  const rise = power ? .102 : crane ? .137 : .178
  box(wet ? strap : panel, 0, rise/2, 0, 2*u-.149,rise,2*v-.166)
  if (cold) {
    box(p.flank,0,.343,0,2*u-.34,.399,2*v-.51)
    box(p.shell,0,.558,0,2*u-.051,.139,2*v-.118,.018)
    for (const s of sides) {
      box(strap,s*(u-.105),.332,0,.112,.396,2*v-.516,.016)
      box(snow,s*(u-.097),.529,0,.139,.154,2*v-.443,.013)
      if (mid) box(boot,s*(u-.054),.435,0,.044,.023,2*v-.682)
    }
    const n = Math.ceil((2*u-.66)/1.171)
    const pitch = (2*u-.561)/n
    if (mid) for (let j=0;j<n;j++) {
      const x = (j-(n-1)*.5)*pitch
      box(j%3 ? p.rib : snow,x,.631,0,pitch-.026,.045,2*v-.443,.009)
      if (fine) for (const z of sides) box(steel,x,.659,z*(v-.294),pitch*.529,.023,.056)
    }
  } else if (dry) {
    // Sun shield with a real ventilated gap, discrete fixing feet and
    // through-bolts outside the exhausts. Solid folded leading edge.
    const count = Math.max(3,Math.round(u*.937))
    const pitch = (2*u-.729)/(count-1)
    for (let j=0;j<count;j++) {
      const x = (j-(count-1)*.5)*pitch
      box(p.rib,x,.302,0,.102,.428,2*v-.527)
      if (!mid) continue
      box(steel,x,.499,0,.231,.063,2*v-.433)
      box(bead,x,.159,0,.204,.097,2*v-.551)
    }
    box(plate,0,.533,0,2*u-.335,.053,2*v-.318)
    const n = Math.max(4,Math.ceil((2*v-.267)/1.205))
    const leaves = (2*v-.217)/n
    for (let j=0;j<n;j++) {
      const z = (j-(n-1)*.5)*leaves
      box(j===2 ? fin : p.flank,0,.576,z,2*u-.083,.079,leaves-.04,.008)
      if (mid) box(steel,0,.613,z+.5*leaves-.045,2*u-.342,.062,.039)
      if (fine) for (const s of sides) {
        const x = s*(u-.307)
        t.pipe(strap,at(x,.605,z),at(x,.642,z),.037,8)
        t.pipe(plate,at(x,.634,z),at(x,.662,z),.021,6)
      }
    }
  } else {
    for (const s of sides) {
      const x = s*(u-.337)
      box(p.frame,x,.329,0,.193,.462,2*v-.482)
      box(strap,x,.487,0,.419,.091,2*v-.497)
      box(plate,s*(u-.123),.469,0,.126,.212,2*v-.21,.017)
      if (mid) box(steel,s*(u-.079),.566,0,.096,.034,2*v-.448)
    }
    const count = Math.ceil((u-.13)*1.856)
    const pitch = (2*u-.403)/count
    box(boot,0,.527,0,2*u-.274,.058,2*v-.171)
    for (let j=0;j<count;j++) {
      const x = (j-(count-1)*.5)*pitch
      box(j===2 ? strap : p.frame,x,.561,0,pitch-.021,.054,2*v-.206)
      if (mid) box(steel,x+pitch*.5,.601,0,.057,.073,2*v-.376,.009)
      if (fine) {
        for (const s of sides) box(p.rib,x+pitch*.5,.598,s*(v-.401),.083,.103,.121,.018)
      }
    }
  }
  if (!mid) return
  // Access to the heat switch / camera control from the dry half of the
  // upstand. The last vent is blanked in the heated enclosure.
  const x = Math.min(u-1.112, u*.45)
  const z = -.319*v
  box(boot,x,.625,z,1.309,.109,.717)
  box(plate,x,.68,z,1.273,.052,.686,.007)
  const n = cold ? 2 : 7
  for (let i=0;i<n;i++) {
    const a = x+(i-(n-1)/2)*1.073/n
    box(cold ? p.flank : steel,a,.709,z,1.011/n-.026,.027,.546)
  }
}

function post(b: Roof, hand: number, side: number) {
  const { y, u, v, p, name, trim, at, box, fine, mid, cold, dry, t } = b
  const x = hand*(u-.336),z = side*(v-.374)
  const wash = name==='FLEET WASH', crane = name==='TOOL HIRE', charge = name==='CHARGE'
  const heavy = crane || wash
  const width = cold ? .218 : heavy ? .182 : .152
  const foot = mid ? .087 : 0
  box(p.frame,x,-.5*(y-foot),z,width,y-foot,.207,.008)
  box(strap,x,-.165,z,width+.054,.393,.265,.012)
  if (cold) {
    // Insulated duct, split cap and warm service chase on the exposed face.
    box(snow,x+hand*.072,-.503*y,z,.164,y*.908,.271,.023)
    box(p.flank,x,-.403,z,.266,.347,.309,.017)
    if (mid) box(boot,x+hand*.154,-.456*y,z,.023,y*.721,.041)
  } else if (dry || heavy) {
    // A lateral channel in compression, paired shoes beneath the trolley.
    const height = heavy ? .763 : .584
    box(dry ? fin : p.rib,x-hand*.103,-.122,z,.306,.173,.343)
    t.beam(p.rib,at(x,-height,z),at(x-hand*(heavy?.675:.511),-.011,z),.091,.125)
    if (mid) {
      box(plate,x,-height+.035,z,width+.024,.143,.264)
      for (const s of sides) box(dry ? hot : steel,x,-.51*y,z+s*.098,width+.047,y*.87,.047)
    }
  } else {
    box(steel,x,-.163,z,.316,.342,.292,.017)
    if (mid) for (const s of sides) {
      const u = x-hand*.147
      box(strap,u,-.147,z+s*.131,.273,.139,.043)
      box(boot,u,-.109,z+s*.151,.079,.037,.021)
    }
  }
  if (!mid) return
  box(plate,x,-y+.118,z,.304,.236,.327,.016)
  box(boot,x,-y+.253,z,.26,.067,.287)
  box(trim,x,-y+1.069,z,width+.016,.319,.264)
  if (!fine) return
  for (const s of sides) {
    box(steel,x,-y+1.069+s*.148,z,width+.039,.032,.283,.005)
    const a=x+s*.112
    t.pipe(steel,at(a,-y+.207,z+.108),at(a,-y+.26,z+.108),.023,8)
  }
  if (charge && side===1) {
    box(panel,x,-y+1.363,z+.109,.229,.314,.141,.014)
    box(glass,x,-y+1.363,z+.179,.156,.208,.037)
    box(b.ink,x,-y+1.304,z+.196,.114,.019,.014)
  }
}

export function workRoof(g: Works, theme: PortTheme, site: Site, lod: number, trim: Coating) {
  const b=roofBench(g,theme,site,lod,trim)
  const { p, u, v, y, ink, name, mid, cold, dry, box } = b
  deck(b)
  const rack = name==='TOOL HIRE', wet=name==='FLEET WASH', bath=name==='BATHS'
  const power = name==='CHARGE', food=name==='BROTH'
  for (const s of sides) {
    for (const q of sides) post(b,s,q)
    const depth = s*(v-.136)
    // Distinct lintels, outside the removable tenant strip. Keep the
    // narrow dark reveal and the original survey point for every word.
    box(rack||power ? panel : bath ? p.flank : trim,0,.281,depth,2*u-.126,.472,.188)
    const high = food || wet || rack
    const w = 2*u-(high?.184:.49)
    box(rack ? strap : cold ? p.shell : dry ? fin : plate,0,.544,s*(v-.143),w,.074,.211)
    if (high || cold) {
      box(wet ? p.frame : trim,0,.609,s*(v-.105),w-.034,.101,.184,.012)
    }
    if (rack || wet || power) {
      box(rack ? trim : strap,0,.046,s*(v-.124),w-.031,.109,.17)
    }
    if (mid) {
      const x = s*(u-.336)
      box(p.dark,x,-.069,0,.257,.177,2*v-.665)
      box(ink,x,-.154,0,.086,.029,2*v-1.182)
    }
    fascia(g, theme, s, name, ink, y+.273, v, u, Math.min(5.26,u*1.38), lod)
  }
  workshopCeiling(b)
}
