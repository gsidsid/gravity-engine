import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { Coating, V } from '../../vessel/geometry'

const frame = metal.carbon(0x343a3b), seal = metal.elastic(0x111719)
const alloy = metal.satin(0x777f7c), chrome = metal.turned(0xb2b2a5)
const porcelain = metal.ceramic(0xc9c9b7), nickel = metal.satin(0x50585b)
const former = metal.satin(0x916e49), weather = metal.cord(0x51473b)
const ochre = metal.amber(0xb5823e), gauze = metal.grate(0x383c39)
const live = metal.optic(0xeeac52), pearl = metal.optic(0xa9c5b6)
const hands = [-1, 1]

// All dimensions are in the plane of the header. A bearing from a
// passenger on either side reads left to right. Side returns keep
// ordinary castings separate from the optically critical centre strip.
export function tradeEnds(g: Works, theme: PortTheme, side: number, name: string,
  ink: Coating, y: number, end: number, shoulder: number, outer: number, lod: number, offset=0) {
  const t = g.g
  const cold = theme === 'ice', dry = theme === 'badlands', fine = lod === 2
  const at = (x: number, h: number, d: number): V => [side * x, y + h, side * (end + d)]
  const plate = (m: Coating, x: number, h: number, d: number, w: number, b: number, v: number, r=0) =>
    t.box(m, at(x,h,d), [w,b,v], fine ? r : 0)
  const pin = (x: number, h: number, d = -.016) => {
    if (!fine) return
    t.pipe(chrome, at(x,h,d-.012), at(x,h,d+.005), .014, 8)
    t.pipe(frame, at(x,h,d+.004), at(x,h,d+.007), .007, 6)
  }
  for (const hand of hands) {
    const station = shoulder + hand * offset
    const length = outer - station
    if(length < .155)continue
    const x = hand * (station + length * .5)
    const edge = (p: number) => hand * (station + length*p)
    const inside = (u: number) => hand * (station + u)
    const out = (u: number) => hand * (outer - u)
    if (name === 'CHARGE') {
      // Paired bus bars to the left. Slotted state-of-charge modules
      // on the right. Ceramic isolators separate the enclosure from
      // the exposed power section and carry both rails around the post.
      plate(frame,x,.021,-.065,length,.337,.074,.012)
      if (hand < 0) {
        for (const j of hands) {
          const h = j * (cold ? .063 : .083)
          plate(cold ? chrome : former,x,h,-.033,length-.068,.054,.035,.007)
          if (lod) plate(seal,x,h+.006,-.017,length-.099,.014,.009)
        }
        for (const k of [.113,.535,.887]) {
          const a = edge(k)
          plate(porcelain,a,-.004,-.046,.092,.317,.064,.012)
          plate(dry ? ochre : alloy,a,0,-.019,.058,.252,.033,.005)
          for (const s of hands) pin(a,s*.114,-.011)
        }
      } else {
        const n = cold ? 5 : dry ? 8 : 6
        const pitch = (length-.168)/n
        for (let j=0;j<n;j++) {
          const a = inside(.063+(j+.5)*pitch)
          const h = dry ? .171 : .079 + j*.019
          plate(seal,a,-.043,-.037,pitch-.018,.237,.049,.005)
          plate(j === n-1 ? nickel : ink,a,-.126+h*.5,-.014,pitch-.056,h,.018,.003)
        }
        plate(chrome,out(.047),-.046,-.041,.071,.134,.06)
        if (lod) plate(ink,x,.139,-.023,length-.196,.019,.026)
      }
    } else if (name === 'FLEET WASH') {
      // Wet tunnel. One return has a row of replaceable stainless
      // screens. The other carries a recessed stop / clearance beacon.
      const vent = hand < 0
      const channel = vent ? (dry ? gauze : nickel) : seal
      plate(channel,x,-.009,-.086,length,.392,.113,.014)
      const cells = vent ? Math.max(5,Math.round(length/.163)) : 3
      const pitch = (length-.155)/cells
      for (let j=0;j<cells;j++) {
        const a = inside(.076+(j+.5)*pitch)
        if (vent) {
          plate(j%2 && dry ? former : chrome,a,-.012,-.028,.047,.306,.04,.008)
          if (fine) plate(frame,a,-.018,-.012,.013,.222,.018)
        } else {
          plate(alloy,a,-.004,-.03,pitch-.055,.314,.032,.008)
          plate(j === 0 ? ink : frame,a,-.004,-.017,pitch-.096,.175,.024,.005)
          if (lod) plate(j === 0 ? chrome : j === 1 ? live : seal,a,.119,-.013,pitch-.117,.026,.016)
        }
      }
      for (const s of hands) plate(cold ? porcelain : alloy,x,s*.201,-.039,length+.029,.033,.061)
    } else if (name === 'TOOL HIRE') {
      // The shop carries a perforated trolley beam rather than an
      // illuminated string. Its sliding jaw stops just short of the sign.
      plate(alloy,x,0,-.053,length,.304,.067)
      for (const s of hands) plate(nickel,x,s*.16,-.035,length+.011,.067,.051,.007)
      if (lod) {
        const n = Math.floor(length/.249)
        for (let j=0;j<n;j++) {
          if (j===1 || j===n-2) continue
          const k = edge((j+.5)/n)
          plate(seal,k,.009,-.021,.148,.137,.019,.005)
          if (fine) plate(frame,k,-.038,-.013,.114,.016,.014)
        }
      }
      const a = edge(hand === 1 ? .787 : .178)
      plate(dry ? former : ochre,a,.036,-.041,.341,.471,.048,.01)
      plate(frame,a,.074,-.023,.252,.114,.03,.007)
      plate(hand < 0 ? ink : live,a,.076,-.009,.191,.046,.012)
      for (const s of hands) pin(a+s*.116,-.116)
    } else if (name === 'STEAM PRESS') {
      // Galvanised heat exchanger with a copper supply and return.
      // The small inspection tube runs on the side of the feed valve.
      const feed = hand < 0
      plate(frame,x,.011,-.072,length,.297,.079)
      if (feed) {
        for (const j of [-1,0,1]) {
          const h = j * .104
          t.pipe(j===0 ? ink : former, at(inside(.033),h,-.039), at(out(.036),h,-.039), .033,lod?10:6)
        }
        for (const k of [.072,.33,.78,.956]) {
          plate(alloy,edge(k),.016,-.033,.061,.367,.061,.005)
        }
      } else {
        const n = lod ? 16 : 6
        const pitch = length/n
        for (let j=0;j<n;j++) {
          const a = inside((j+.5)*pitch)
          plate(j%4===0 ? former : alloy,a,0,-.023,pitch*.51,.301,.037,.004)
        }
        plate(dry ? weather : nickel,x,.166,-.047,length-.031,.051,.057)
        plate(nickel,x,-.163,-.038,length,.039,.065)
      }
    } else if (name === 'BROTH') {
      // Hot kitchen. Keep the enamel exhaust ends dark and set a
      // narrow amber pilot low on the service side of the flue.
      plate(frame,x,.057,-.074,length,.33,.078,.016)
      plate(gauze,x,.051,-.038,length-.091,.222,.023)
      const n = cold ? 3 : dry ? 6 : 4
      for (let j=0;j<n;j++) {
        if (dry) plate(former,edge((j+.5)/n),.066,-.023,.049,.244,.033,.006)
        else plate(cold ? porcelain : alloy,x,.159-(j+.5)*.203/n,-.021,length-.11,.028,.032,.005)
      }
      if (hand < 0) {
        plate(nickel,x,-.153,-.055,length-.053,.09,.058)
        plate(ink,x,-.159,-.027,length-.188,.022,.04)
      } else {
        for (let k=0;k<3;k++) {
          const a=out(.106+.113*k)
          t.pipe(chrome,at(a,-.145,-.065),at(a,-.145,-.018),.046,lod?12:6)
          t.pipe(k===2 ? live : seal,at(a,-.145,-.023),at(a,-.145,-.009),.027,lod?10:6)
        }
      }
    } else {
      // The bath house uses a single opal diffuser captured in a
      // fluted tile course, with a return at the drain end of the roof.
      const n = cold ? 3 : 5
      const pitch = length / n
      for (let j=0;j<n;j++) {
        const a = inside((j+.5)*pitch)
        const m = j===n-1 ? alloy : cold || j%3!==0 ? porcelain : nickel
        plate(m,a,-.039,-.052,pitch-.012,.297,.062,.008)
        if (!lod) continue
        plate(chrome,a,-.122,-.021,pitch-.048,.016,.02)
        if (fine) pin(a,-.052)
      }
      plate(frame,x,.126,-.061,length,.097,.077)
      plate(cold ? pearl : ink,x,.127,-.024,length-.071,.053,.029,.005)
    }
    if (lod) {
      const land = hand * (outer+.072)
      plate(nickel,land,.001,-.084,.098,.429,.143,.014)
      for (const s of hands) pin(land,.148*s,-.015)
    }
  }
}
