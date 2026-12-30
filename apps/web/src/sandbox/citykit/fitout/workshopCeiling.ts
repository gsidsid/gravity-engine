import { metal, formedTube } from '../../port/metalwork'
import type { Roof } from './workRoof'

const steel = metal.turned(0x89938e), pine = metal.grit(0x896c52)
const rib = metal.carbon(0x3b4447), trim = metal.satin(0x606969)
const grate = metal.grate(0x292b2d), enamel = metal.enamel(0x557471)
const boot = metal.elastic(0x15191a), nickel = metal.satin(0x928f83)
const copper = metal.satin(0xa27652), mica = metal.glass(0x273a3b)
const milk = metal.ceramic(0xb6b6a9), oxide = metal.grit(0x71473b)
const opal = metal.optic(0xe0dac1), blue = metal.optic(0xc0d2d3)
const bronze = metal.satin(0x8a6644)
const sides = [-1,1]

function light(b: Roof) {
  const {g,t,v,at,box,fine,mid,ink,name,cold,bolt} = b
  // The upper housing keys into the structural tray. The skirt shadows
  // the back of the sign and the removable lens lights only the queue.
  const z = v-.476, x = -.13
  const wide = name==='TOOL HIRE' || name==='FLEET WASH'
  const w = wide ? 1.168 : name==='CHARGE' ? .438 : .897
  box(rib,x,-.022,z,w+.167,.108,.299,.013)
  box(steel,x,-.082,z,w+.098,.075,.261,.01)
  box(boot,x,-.109,z,w+.051,.061,.211,.008)
  box(cold ? blue : opal,x,-.14,z,w,.026,.143,.004)
  if (!mid) return
  for (const s of sides) {
    const k = x+s*(.5*w+.046)
    box(trim,k,-.106,z,.079,.099,.251,.012)
    bolt(k,-.154,z)
    if (fine) box(ink,k,-.112,z+.128,.033,.027,.022)
  }
  if (fine) for (const i of [-1,0,1]) {
    const k = x+i*w*.273
    box(trim,k,-.134,z,.021,.053,.225)
  }
  // Clocked as a downward area lamp. Do not render a naked point
  // through the front or the top of the fixture. The lit metal itself
  // contributes energy through the normal emissive surface pass.
  g.lamp(at(x,-.166,z),ink[0],wide?1.426:1.269,-1)
  if (name==='FLEET WASH' && fine) {
    t.pipe(steel,at(x+.44,-.035,z-.143),at(x+.44,-.035,z-.322),.023,10)
  }
}

// The charge lane has a covered bus duct and a pair of return channels
// alongside the reeling gantry. Keep the reel's travel slot clear.
function gantry(b: Roof) {
  const {t,u,v,box,at,mid,fine,trim:paint,dry,cold,bolt} = b
  for (const s of sides) {
    const x=s*(u-.848)
    box(boot,x,-.009,0,.467,.064,2*v-.541)
    box(paint,x,-.042,0,.376,.085,2*v-.639,.012)
    const length=2*v-.891
    for (const q of sides) {
      const a=x+.102*q
      box(cold ? milk : trim,a,-.071,0,.079,.073,length+.011)
      if (mid) box(q===1 ? bronze : nickel,a,-.108,0,.034,.024,length)
    }
    if (!mid) continue
    for (let j=-2;j<=2;j++) {
      const z=j*length*.211
      box(steel,x,-.111,z,.417,.048,.098,.008)
      for (const q of sides) bolt(x+.166*q,-.139,z)
    }
    box(rib,x,-.108,.542,.49,.201,.364,.011)
    box(boot,x,-.205,.542,.382,.068,.297)
    box(mica,x,-.236,.542,.229,.031,.236)
    if (!fine) continue
    const a=x-.234*s
    t.pipe(dry ? copper : trim,at(a,-.118,.53),at(a-.167*s,-.118,.53),.046,12)
    t.pipe(steel,at(a-.132*s,-.166,.53),at(a-.132*s,.048,.53),.035,10)
  }
}

function washLane(b: Roof) {
  const { u,v,t,box,at,fine,mid,dry,cold,bolt } = b
  const n = cold?5:dry?9:7
  const pitch = (2*v-1.288)/n
  const x = u-1.21
  // Stainless catch trough under the reclaim circuit. Horizontal
  // inspection rails sit over the spray bars at z=-0.43, not below.
  box(boot,x,-.013,0,1.197,.093,2*v-.772)
  box(grate,x,-.047,0,1.065,.073,2*v-.983)
  for (const k of sides) {
    const a=x+k*.532
    box(steel,a,-.092,0,.106,.154,2*v-1.061,.009)
    t.pipe(k===1 ? enamel : dry ? copper : trim,at(a,-.139,-v+.619),at(a,-.139,v-.608),
      .083,fine?14:8)
    if (mid) for (let i=0;i<=n;i++) {
      const z=(i-.5*n)*pitch
      box(nickel,a,-.108,z,.219,.284,.112,.013)
      bolt(a,-.25,z)
    }
  }
  for (let j=0;j<n;j++) {
    const z=(j-(n-1)*.5)*pitch
    box(j%3===0 ? nickel : trim,x,-.084,z,.896,.037,pitch-.037,.006)
    if (!mid) continue
    box(boot,x,-.103,z,.65,.027,pitch*.419)
    if (j===1 || j===n-1) box(blue,x,-.118,z,.542,.023,.157)
    else for (let i=-2;i<=2;i++) box(steel,x+.105*i,-.119,z,.048,.036,pitch*.344)
  }
  const fields = 4
  for (let i=0;i<fields;i++) {
    const z = (i-1.5)*2.17
    const w = 5.793
    box(i%2 && cold ? milk : trim,-.825,-.001,z,w,.034,2.137)
    for (const s of sides) {
      const a = -.825+s*2.44
      box(rib,a,-.027,z,.367,.077,1.965)
      if (!mid) continue
      box(steel,a,-.071,z,.285,.047,1.842,.009)
      box(enamel,a,-.092,z,.177,.041,1.766)
      if (fine) for (const q of sides) bolt(a,-.108,z+q*.779)
    }
  }
  if (!mid) return
  // Manifold bends land into the two existing standpipes on the spray bar.
  for (const s of sides) {
    const q=-1.19+s*2.336
    const start=at(q-.249*s,-.078,-.43)
    const back=at(q,-.157,-.43)
    box(trim,q-.223*s,-.048,-.43,.334,.137,.262)
    t.pipe(trim,start,back,.059,fine?12:8)
    t.pipe(steel,back,at(q,.039,-.43),.086,fine?12:8)
  }
}

function toolBeam(b: Roof) {
  const { u, t, box, at, mid, fine, bolt, cold, dry, trim:paint } = b
  const w=2*u-1.14
  const z=.898
  box(steel,0,-.017,z,w,.083,.37,.01)
  box(boot,0,-.117,z,w-.078,.216,.096)
  box(paint,0,-.207,z,w-.037,.087,.324,.006)
  if (!mid) return
  box(trim,0,-.108,z+.049,w-.176,.097,.024)
  const n = Math.ceil(w/.495)
  const pitch = (w-.247)/n
  for (let j=0;j<n;j++) {
    const x=(j-(n-1)*.5)*pitch
    box(steel,x,-.111,z,.041,.148,.291,.005)
    if (fine) bolt(x,-.251,z+.097)
  }
  for (const x of [-1.978,1.49]) {
    const z0 = x<0 ? .414 : .041
    box(rib,x,-.094,.5*(z+z0),.274,.226,z-z0+.293,.013)
    box(nickel,x,-.215,z,.484,.178,.463,.018)
    for (const s of sides) {
      const u=x+s*.157
      t.pipe(boot,at(u,-.118,z+.092),at(u,-.118,z+.276),.089,12)
      t.pipe(steel,at(u,-.118,z+.226),at(u,-.118,z+.298),.058,10)
      if (fine) t.pipe(rib,at(u,-.118,z+.277),at(u,-.118,z+.318),.029,6)
    }
    const m = cold ? milk : dry ? bronze : nickel
    if (fine) {
      formedTube(t,m,[at(x-.191,-.011,z0),at(x-.191,-.248,z0),at(x-.191,-.248,z-.1)],
        .024,.082,10)
    }
  }
}

// Grease trap at the kitchen, vapour separator under the bath eaves,
// and a long hot return on the laundry. The vent openings and catches
// are visible to the queue and stay above the animated display panel.
function vapour(b: Roof) {
  const { t,u,v,name,box,at,cold,dry,fine,mid }=b
  const bath=name==='BATHS', steam=name==='STEAM PRESS'
  for (const s of sides) {
    const w = u-.965, x = s*(w*.5+.549)
    const z = v-.397
    box(boot,x,-.021,z,w,.078,.467)
    box(bath ? nickel : trim,x,-.061,z,w-.046,.064,.416,.007)
    if (!mid) continue
    box(grate,x,-.093,z,w-.136,.032,.282)
    const n = bath?4:steam?8:6
    const pitch = (w-.169)/n
    for (let i=0;i<n;i++) {
      const a=x+(i-(n-1)*.5)*pitch
      const coat=bath ? cold?milk:enamel : dry ? oxide : i%2 ? steel : pine
      box(coat,a,-.114,z,pitch*.665,.045,.244,.004)
      if (fine && i%2===0) box(rib,a,-.139,z,pitch*.367,.014,.078)
    }
    if (!fine) continue
    const h=steam?-.137:-.119
    t.pipe(bath?nickel:copper,at(x-.5*w,h,z+.126),at(x+.5*w,h,z+.126),.031,10)
    for (const q of sides) box(steel,x+q*(.5*w-.085),h+.018,z+.126,.064,.102,.082,.009)
  }
}

export function workshopCeiling(b: Roof) {
  light(b)
  switch(b.name) {
    case 'FLEET WASH': washLane(b); break
    case 'CHARGE': gantry(b); break
    case 'TOOL HIRE': toolBeam(b); break
    default: vapour(b)
  }
}
