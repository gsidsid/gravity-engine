import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal, formedTube } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { corporateFace } from '../companies/face'
import { deck, plate, rect } from '../transfer/folds'

type House = 3 | 5 | 6
const both = [-1, 1]
const carbon = metal.carbon(0x24272a)
const seal = metal.elastic(0x151718)
const nickel = metal.satin(0x878e8c)
const rim = metal.turned(0xc6c4b8)
const copper = metal.turned(0xaf7646)
const bone = metal.ceramic(0xd4cfc0)
const lens = metal.glass(0x141f2a)

function workshop(g: Works, theme: PortTheme, id: House, lod: number) {
  const t = g.g
  const mid = lod > 0, fine = lod > 1
  const core = id === 3, arc = id === 5
  const paint = metal.enamel(core ? 0x163b3e : arc ? 0x222337 : 0x584535)
  const edge = metal.satin(core ? 0x85aba3 : arc ? 0xb3adb8 : 0xb37531)
  const pad = metal.grit(core ? 0x4c6460 : arc ? 0x585364 : 0x895338)
  const cloth = metal.cord(core ? 0x263d3e : arc ? 0x323042 : 0x553629)
  const glow = metal.optic(core ? 0x99d9d2 : arc ? 0xc2c6ef : 0xffaf53)
  const white = metal.optic(theme === 'ice' ? 0xffdfb8 : theme === 'alpine' ? 0xe9eee2 : 0xd8e8ed)
  const stone = metal.grit(theme === 'ice' ? 0x747b82 : theme === 'alpine' ? 0x555a57 : 0x615049)
  // Each foot lands directly on the sales hall floor. The material sample
  // trays and table slabs have a solid underside with a cut and polished rim.
  const floor = deck(g)
  floor.slab = 0
  const slab = (m: Coating, x: number, z: number, low: number, high: number,
    w: number, d: number, cut = 0, lip = 0, web = m) => {
    plate(floor, rect(x-w/2, x+w/2, -z-d/2, -z+d/2, mid || cut > .15 ? cut : 0),
      low, high, m, web, fine ? lip : 0, edge, low ? carbon : undefined)
  }
  // Extrusions keep their full-height lands and narrow 45 degree edge breaks.
  const bar = (m: Coating, x: number, y: number, z: number, w: number, h: number, d: number, k = 0) => {
    const c = mid || k > .122 ? k : 0
    t.loft(m, [[-w/2, h/2, d/2, c], [w/2, h/2, d/2, c]], [x,y,z])
  }
  const light = (x: number, y: number, z: number, w: number) => {
    bar(carbon, x, y, z, w, .143, .214, .026)
    bar(white, x, y-.053, z+.069, w-.164, .067, .107, .014)
    g.lamp([x,y-.079,z+.127], white[0], .52)
  }
  return { g, t, id, lod, theme, core, arc, mid, fine, paint, edge, pad, cloth, glow, white, stone, slab, bar, light }
}
type Room = ReturnType<typeof workshop>

// Height above finished floor: cushion 465 mm, arm 655 mm, elbow
// clearance below rear trim 685 mm. The backs face the private aisle.
function settee(f: Room, x: number, z: number, u: number, v: number, count: number) {
  const { t, core, arc, mid, fine, paint, pad, cloth, edge, slab } = f
  const a: V = [v,0,-u], n: V = [u,0,v]
  const pitch = count === 1 ? .898 : core ? .913 : arc ? 1.021 : 1.104
  const span = pitch*count
  const at = (r: number, y: number, s: number): V => [x+r*v+s*u,y,z-r*u+s*v]
  const cushion = (m: Coating, r: number, y: number, s: number, w: number, h: number, d: number, k=0) => {
    if (fine && k) t.box(m, at(r,y,s), [w,h,d], k, [a,Y,n])
    else t.loft(m, [[-w/2,h/2,d/2,mid?k:0],[w/2,h/2,d/2,mid?k:0]], at(r,y,s), [a,Y,n])
  }
  // The deep sea gallery uses open skid feet. The optical lab isolates
  // its seats on a small centre foot. The solar lounge uses a stone plinth.
  const foot = (r: number, w: number, d: number) => {
    const [a,,b] = at(r,0,0)
    slab(arc ? nickel : core ? carbon : f.stone, a,b,0,.284, u ? d : w, u ? w : d, .042, .012)
  }
  if (mid && core) for (const s of both) foot(s*.389*span, .147, .82)
  else foot(0, (arc ? .64 : .91)*span, arc ? .551 : .709)
  cushion(paint, 0,.291,0, span+.247,.148,.917, .039)
  cushion(core ? nickel : paint, 0,.632,-.393, span+.229,core ? .771 : .699,.181,.037)
  const pieces = mid ? count : 1, width = span/pieces
  for (let j = 0; j < pieces; j++) {
    const r = width*(j+.5-pieces/2)
    cushion(pad,r,.405,.083,width-.014,.12,.779,.037)
    if (!mid) continue
    cushion(cloth,r,.698,-.234,width-.027,arc ? .413 : .478,.186,.054)
    if (!fine) continue
    cushion(pad,r,.597,-.157,width-.089,.196,.103,.028)
    cushion(cloth,r,.388,.471,width-.098,.015,.017,.004)
    cushion(cloth,r,.412,.475,width-.123,.009,.009)
    for (const s of both) cushion(cloth,r+s*(width*.5-.081),.463,.112,.011,.008,.582)
  }
  if (!mid) return
  for (const s of both) {
    const r = (span*.5+.066)*s
    cushion(arc ? edge : paint,r,.456,-.026,.121,.412,.779,.038)
    cushion(cloth,r,.625,-.019,.133,.06,.806,.019)
    if (fine) {
      cushion(edge,r,.432,.356,.083,.246,.03,.008)
      cushion(seal,r,.217,.312,.102,.057,.067)
    }
  }
  if (fine) {
    cushion(edge,0,.281,.453,span-.079,.019,.031)
    cushion(carbon,0,.813,-.486,span-.152,.049,.038,.012)
    if (core) cushion(f.glow,0,.822,-.495,span*.334,.023,.041)
  }
}

function meeting(f: Room) {
  const { core, arc, slab, bar, paint, glow, edge, stone, mid, fine } = f
  if (core) {
    for (const s of both) settee(f, -6.018+s*1.744, .313, -s, 0, 3)
  } else if (arc) {
    settee(f,-6.067,-1.732,0,1,3)
    for (const s of both) settee(f,-6.067+s*.951,1.618,0,-1,1)
  } else {
    settee(f,-5.741,-1.794,0,1,3)
    settee(f,-8.308,.299,1,0,3)
  }
  const x = core ? -6.018 : arc ? -6.067 : -5.998
  const z = core ? .313 : arc ? -.05 : -.201
  const w = core ? 1.167 : arc ? 2.431 : 2.126
  const d = core ? 2.241 : arc ? 1.079 : 1.51
  const k = core ? .177 : arc ? .092 : .381
  slab(stone,x,z,0,.367,w*.659,d*.628,k*.51,.015)
  slab(core ? lens : arc ? edge : bone,x,z,.349,.449,w,d,k,.017,paint)
  if (!mid) return
  slab(carbon,x,z,.322,.386,w-.116,d-.116,k*.9,.011)
  // A service folio, a closed hand controller and a recessed power socket.
  slab(paint,x-.136,z+.062,.446,.481,.578,.426,.034,.006)
  slab(lens,x-.136,z+.062,.479,.489,.514,.361,.024)
  bar(glow,x-.136,.488,z+.164,.363,.008,.024)
  const right = x+w/2-.184
  slab(nickel,right,z,.441,.458,.166,.226,.036)
  if (!fine) return
  for (const s of both) bar(seal,right,.457,z+s*.056,.094,.013,.042,.004)
  for (let j = 0; j < 6; j++)
    bar(j===1 ? glow : edge,x-.311+j*.067,.49,z-.024,.041,.007,.097-.011*j)
  slab(carbon,x-.136,z-.212,.448,.482,.383,.043,.013,.007)
  bar(edge,x-.136,.479,z-.211,.289,.021,.024,.007)
}

// The counter is a working height of 940 mm. Samples run along the left
// edge. A separate raised surface keeps the operator controls inboard.
function counter(f: Room) {
  const { g, t, id, lod, core, arc, paint, edge, stone, glow, slab, bar, mid, fine } = f
  const x = core ? 4.048 : arc ? 4.733 : 4.851
  const z = core ? 1.459 : arc ? 1.188 : 1.914
  const w = core ? 5.513 : arc ? 6.316 : 5.976
  const mark = arc ? x+2.108 : core ? x : x+1.361
  if (arc) {
    for (const s of both) {
      const r = x+s*2.108
      slab(nickel,r,z,0,.192,1.039,1.067,.093,.022)
      slab(paint,r,z,.174,.857,.882,.885,.074,.021)
      if (mid) slab(carbon,r,z,.74,.85,.943,.937,.089,.017)
    }
    bar(carbon,x,.722,z,w-.497,.156,.585,.028)
  } else {
    const r = core ? x : x+.963
    const width = core ? 3.961 : 2.884
    slab(stone,r,z,0,.188,width-.324,.924,.19,.026)
    slab(paint,r,z,.146,.833,width,1.036,.182,.023)
    if (!core) slab(bone,x-2.356,z,0,.868,.416,1.069,.115,.016)
    if (mid) {
      for (const s of both) {
        const u = r+s*(width/2-.249)
        bar(edge,u,.482,z+.526,.12,.599,.092,.017)
        if (fine) for (let j = 0; j < 6; j++)
          bar(carbon,u,.267+j*.08,z+.572,.083,.018,.017)
      }
      if (!core) for (let j = 0; j < 6; j++)
        bar(edge,x-2.009+j*.201,.588,z,.066,.542,.652,.047)
    }
  }
  slab(core ? nickel : arc ? lens : bone,x,z,.781,.94,w,1.397,core ? .281 : .103,.028,edge)
  const face = z+(arc ? .4425 : .518)
  corporateFace(g,id,[mark,.477,face],X,Z,.421,.421,lod)

  // A removable material book. Samples stand proud of their individual
  // pockets. The cut faces expose two different gauges of shield backing.
  const p = x-1.19
  slab(carbon,p,z,.938,1.003,2.446,.912,.079,.012)
  const set = core ? [bone,edge,nickel] : arc ? [edge,lens,rim] : [carbon,copper,bone]
  for (let i = 0; i < set.length; i++) {
    const a = p+(i-1)*.76
    const y = 1.112+.041*i
    slab(set[i],a,z-.079,1,y,.652,.558,.065,.014)
    if (mid) {
      bar(edge,a,1.017,z+.309,.568,.042,.152,.016)
      bar(seal,a,1.04,z+.306,.441,.019,.083)
      if (core) {
        for (const s of both) bar(nickel,a+s*.177,y-.015,z-.059,.054,.064,.564,.013)
      } else if (arc) {
        t.turn(i===1 ? bone : lens,[a,y-.012,z-.072],[[0,.152],[.046,.152],[.067,.125],[.067,0]],
          fine ? 28 : 12,[Y,Z,X])
      } else for (let j = 0; j < 4; j++)
        bar(i===2 ? nickel : bone,a,y-.024,z-.276+j*.126,.577,.067,.042,.009)
    }
    if (fine) {
      for (const s of both) {
        bar(s<0 ? nickel : copper,a,1.032+(s+1)*.019,z+.197,.466,.018,.024)
        bar(edge,a+s*.137,1.049,z+.304,.074,.008,.027)
      }
      bar(i===0 ? glow : rim,a,1.051,z+.306,.123,.008,.02)
    }
  }
  const q = x+1.444
  slab(paint,q,z-.092,.932,1.104,1.492,.726,.085,.029)
  bar(lens,q,1.205,z-.166,1.284,.316,.108,.023)
  if (!mid) return
  bar(edge,q,1.191,z-.11,1.222,.223,.021)
  bar(lens,q,1.185,z-.094,1.067,.202,.018)
  bar(glow,q-.295,1.218,z-.082,.321,.023,.015)
  bar(nickel,q-.295,1.15,z-.082,.299,.028,.013)
  bar(glow,x,.787,z+.614,w-.907,.029,.054)
  if (fine) {
    for (let i = 0; i < 9; i++) {
      const h = .064+.043*Math.sin(i*1.87)
      bar(i===5 ? glow : edge,q+.035+i*.05,1.126+.5*h,z-.086,.019,h,.017)
    }
    slab(carbon,q,z+.118,1.089,1.128,1.161,.213,.044,.013)
    for (let i = 0; i < 8; i++)
      bar(i===0 ? glow : nickel,q-.436+i*.124,1.134,z+.119,.081,.021,.104,.008)
    bar(nickel,q,1.201,z-.22,1.113,.023,.021)
  }
}

// The reading lamp is independent of the exhibit and never needs a lead
// across the aisle. Its leg and twin bus strips run back into one shoe.
function reading(f: Room) {
  const { slab, bar, light, paint, edge, arc, core, mid, fine } = f
  const x = -9.208, z = arc ? -2.038 : -2.916
  const h = core ? 2.819 : arc ? 3.281 : 2.668
  const reach = core ? 4.077 : arc ? 2.183 : 3.406
  slab(carbon,x,z,0,.136,.846,1.072,.171,.025)
  bar(paint,x,h/2,z,.188,h-.184,.231,.037)
  bar(edge,x+reach/2,h-.079,z,reach+.141,.168,.228,.042)
  light(x+reach*.64,h-.204,z+.031,reach*.67)
  if (!mid) return
  bar(nickel,x+.092,h*.5,z,.054,h-.392,.149,.018)
  bar(carbon,x,.231,z,.286,.261,.349,.058)
  if (arc) {
    bar(edge,x+.193,h*.5,z,.079,h-.313,.116,.026)
    bar(paint,x+.207,h-.142,z,.297,.133,.188,.027)
  } else if (core) {
    f.t.beam(edge,[x,h-.729,z],[x+.646,h-.083,z],.084,.115,.012)
  } else {
    for (let j = 0; j < 6; j++) bar(edge,x+.115,h-.289-j*.163,z,.258,.055,.14,.015)
  }
  if (fine) for (const s of both) {
    bar(edge,x+s*.279,.141,z,.083,.044,.533,.016)
    bar(f.glow,x+s*.068,h-.063,z+.112,.023,.072,.025)
  }
}

// Returning flight hardware is conditioned before the samples are passed
// around. A separate dock keeps the wet, cold or dusty tools off the desk.
function returnBay(f: Room) {
  const { t, slab, bar, mid, fine, paint, edge, glow, theme } = f
  const x = -2.648, z = -3.498
  slab(carbon,x,z,0,.123,1.335,.82,.105,.018)
  slab(paint,x,z,.101,.923,1.502,.926,.12,.026)
  slab(nickel,x,z,.901,.977,1.593,1.027,.128,.013)
  if (theme === 'ice') {
    // Insulated transfer flasks dock on two separate heating rings.
    for (const s of both) {
      const a = x+s*.338
      const h = 1.523+s*.094
      t.turn(bone,[a,0,z],[[.956,.199],[h-.054,.199],[h,.145],[h,0]],
        fine ? 24 : mid ? 12 : 8,[Y,Z,X])
      if (mid) {
        t.turn(carbon,[a,0,z],[[.966,.239],[1.087,.239],[1.087,.177]],fine ? 20 : 10,[Y,Z,X])
        bar(edge,a,h+.017,z,.238,.098,.214,.031)
      }
      if (fine) {
        t.turn(copper,[a,0,z],[[1.102,.187],[1.102,.219],[1.156,.219],[1.156,.187]],24,[Y,Z,X])
        bar(seal,a,h+.044,z,.273,.034,.247,.012)
        bar(glow,a,1.243,z+.187,.087,.113,.036,.013)
      }
    }
  } else if (theme === 'badlands') {
    // Air knife over a shallow reclaim grate with a pull-out sieve.
    bar(edge,x,1.223,z-.353,1.381,.532,.18,.05)
    bar(paint,x,1.488,z-.138,1.452,.172,.656,.048)
    slab(carbon,x,z+.1,.966,1.013,1.311,.529,.063,.01)
    if (mid) {
      bar(glow,x,1.396,z+.065,1.136,.037,.108,.009)
      for (let i=0;i<13;i++) bar(nickel,x-.555+i*.0925,1.017,z+.102,.039,.025,.429)
    }
    if (fine) {
      for (let i=0;i<8;i++) bar(seal,x-.546+i*.156,1.405,z-.106,.087,.044,.154,.012)
      for (const s of both) bar(copper,x+s*.6,1.249,z-.258,.061,.398,.085,.027)
    }
  } else {
    // Valley air leaves condensate on bare metal. A folded drying rack
    // hangs clear of the slotted collection trough.
    slab(carbon,x,z,.964,1.052,1.312,.764,.106,.014)
    for (let i = 0; i < 4; i++) {
      const a = x-.437+i*.291
      bar(i===0 ? edge : nickel,a,1.234,z-.065,.127,.487,.503,.08)
      if (mid) bar(paint,a,1.206,z+.188,.081,.252,.047,.017)
      if (fine) for (let j=0;j<4;j++) bar(copper,a,1.131+j*.053,z+.208,.053,.019,.037,.006)
    }
    if (mid) bar(edge,x,1.167,z-.328,1.321,.187,.113,.028)
    if (fine) formedTube(t,copper,[[x-.563,1.003,z+.321],[x-.563,1.118,z+.321],
      [x+.563,1.118,z+.321],[x+.563,1.003,z+.321]],.021,.075,8)
  }
  if (!mid) return
  bar(carbon,x,.549,z+.464,1.128,.583,.069,.029)
  bar(edge,x,.717,z+.501,.609,.061,.062,.011)
  bar(glow,x-.381,.379,z+.503,.21,.033,.047)
  if (fine) for (let j=0;j<9;j++)
    bar(nickel,x+.101+j*.043,.398,z+.502,.014,.089,.016)
}

// A pressure sampler in its service cradle. The sleeve is sectioned in
// front of the three tests, leaving the return pipe and saddles visible.
function pelagos(f: Room) {
  const { t, paint, bar, edge, glow, slab, light, mid, fine } = f
  const x = 4.466, z = -3.613, y = 2.069
  const steps = fine ? 32 : mid ? 16 : 8
  slab(paint,x,z,0,.294,8.214,1.714,.264,.037)
  bar(carbon,x,y,z-.178,6.448,.963,1.048,.351)
  bar(edge,x,y+.483,z+.018,5.612,.212,.801,.101)
  bar(paint,x,y-.437,z+.046,5.428,.217,.832,.063)
  for (const s of both) {
    const a = x+s*2.711
    bar(nickel,a,1.057,z,.459,1.681,.86,.153)
    bar(paint,a,2.139,z-.601,.253,3.817,.297,.055)
    const ring: V = [a,y,z]
    t.turn(nickel,ring,[[-.41,0],[-.41,.728],[.41,.728],[.41,0]],steps)
    if (!mid) continue
    t.turn(paint,ring,[[-.222,.689],[-.222,.761],[-.168,.815],[.168,.815],[.222,.761],
      [.222,.689]],steps)
    t.turn(glow,ring,[[-.045,.801],[-.045,.828],[.045,.828],[.045,.801]],steps)
    slab(carbon,a,z,.241,.48,1.182,1.365,.169,.032)
    for (const q of both) {
      t.beam(edge,[a+q*.151,.739,z],[a+q*.962,1.55,z],.105,.188)
      if (fine) {
        t.turn(seal,ring,[[q*.316-.03,.721],[q*.316-.03,.746],[q*.316+.03,.746],[q*.316+.03,.721]],steps)
        bar(rim,a+q*.314,.462,z+.433,.131,.089,.126,.024)
      }
    }
    if (fine) {
      t.turn(carbon,[a+s*.419,y,z],[[-.114,0],[-.114,.555],[.114,.555],[.114,0]],steps)
      t.turn(edge,[a+s*.521,y,z],[[-.069,.312],[-.069,.461],[.069,.461],[.069,.312],
        [-.069,.312]],steps)
    }
  }
  bar(nickel,x,4.028,z-.492,6.134,.239,.542,.071)
  light(x,3.912,z-.188,5.376)
  for (let i = 0; i < 3; i++) {
    const a = x+(i-1)*1.376
    const m = [metal.glass(0x3a6874),metal.ceramic(0xa5c6c5),metal.glass(0x5b8f8d)][i]
    bar(m,a,y,z+.317,1.267,.567,.485,.192)
    if (!mid) continue
    for (const s of both) {
      bar(rim,a+s*.56,y,z+.317,.074,.736,.575,.137)
      bar(carbon,a+s*.561,y-.048,z+.605,.128,.219,.046,.019)
      if (fine) for (const k of both)
        bar(nickel,a+s*.56,y-.047+k*.065,z+.631,.041,.034,.025,.007)
    }
    bar(glow,a,y-.376,z+.447,.853,.035,.064)
    if (fine) {
      bar(carbon,a,y+.478,z+.406,1.088,.168,.128,.017)
      for (let j = 0; j < 7; j++)
        bar(edge,a-.424+j*.141,y+.478,z+.47,.058,j===3 ? .125 : .071,.021)
    }
  }
  if (!mid) return
  for (const s of both) {
    const p = z-.637, b = x+s*3.455
    bar(edge,b,.561,p,.274,.637,.235,.041)
    if (fine) {
      formedTube(t,copper,[[b,.428,p],[b,1.349,p],[b-s*.457,1.806,p],[b-s*.601,1.806,p]],.048,.118,10)
      bar(inkBlue,b,.823,p,.177,.071,.282,.019)
    }
  }
  if (fine) for (let i=0;i<11;i++) bar(nickel,x-1.571+i*.314,.176,z+.846,.159,.072,.071,.014)
}

const inkBlue = metal.enamel(0x1d2934)

// Both delay heads track along the same datum. Each has a dark lens
// recessed into a machined bezel, a travelling shoe and optical stops.
function longArc(f: Room) {
  const { t, bar, paint, edge, slab, glow, mid, fine } = f
  const x = 4.558, y = 2.649, z = -3.446
  const steps = fine ? 32 : mid ? 16 : 8
  bar(paint,x,1.23,z,8.862,.391,.788,.079)
  bar(edge,x,1.431,z,8.657,.119,.581,.031)
  bar(inkBlue,x,2.306,z-.214,6.414,.226,.206,.036)
  for (const s of both) {
    const a = x+s*3.097
    slab(f.stone,a,z,0,1.129,.979,1.181,.18,.031)
    bar(edge,a,1.943,z,.411,1.069,.483,.065)
    const c: V = [a,y,z]
    t.turn(paint,c,[[-.685,0],[-.685,.578],[.591,.578],[.591,0]],steps,[Z,X,Y])
    t.turn(lens,c,[[.536,.459],[.635,.459],[.635,0]],steps,[Z,X,Y])
    if (!mid) continue
    t.turn(edge,c,[[.458,.568],[.458,.626],[.688,.626],[.747,.567],[.747,.436],[.612,.436]],
      steps,[Z,X,Y])
    t.turn(carbon,c,[[-.319,.564],[-.319,.605],[-.197,.605],[-.197,.564]],steps,[Z,X,Y])
    t.turn(glow,c,[[.626,.121],[.648,.121],[.648,0]],steps,[Z,X,Y])
    slab(paint,a,z,1.459,1.718,1.349,.906,.194,.024)
    for (const j of both) {
      bar(nickel,a+j*.576,2.106,z-.092,.113,1.061,.246,.038)
      bar(carbon,a+j*.546,1.41,z+.221,.108,.221,.352,.027)
    }
    if (!fine) continue
    for (let i=0;i<8;i++) {
      const b = Math.PI*i/4
      const u = a+.499*Math.cos(b), h = y+.499*Math.sin(b)
      t.pipe(inkBlue,[u,h,z+.734],[u,h,z+.779],.032,8)
    }
    t.turn(rim,c,[[.625,.261],[.647,.261],[.647,.243],[.625,.243]],32,[Z,X,Y])
    formedTube(t,seal,[[a,2.589,z-.564],[a,2.589,z-.993],[a,1.326,z-.993],[a,1.326,z-.25]],
      .044,.142,10)
  }
  bar(edge,x,2.036,z,.828,1.186,.694,.207)
  bar(lens,x,2.536,z,.74,.646,.938,.166)
  bar(glow,x,2.551,z+.462,.07,.477,.065)
  if (!mid) return
  for (const s of both) {
    bar(carbon,x+s*.268,2.52,z+.43,.116,.179,.113,.022)
    bar(glow,x+s*.291,2.534,z+.487,.143,.036,.042)
    const reach = x+s*1.524
    bar(edge,reach,2.306,z-.101,2.279,.081,.056)
    bar(glow,reach,2.306,z-.066,2.202,.032,.021)
    bar(paint,reach,1.606,z,.452,.317,.676,.072)
    bar(whiteIndex,reach,1.561,z+.336,.303,.081,.032)
    if (fine) {
      t.pipe(nickel,[reach,1.619,z],[reach,2.587,z],.048,12)
      bar(edge,reach,2.306,z-.134,.211,.483,.189,.044)
    }
  }
  const n = fine ? 81 : 21
  for (let j=0;j<n;j++) {
    const h = j%5 ? .111 : .194
    bar(j%10 ? edge : glow,x-4.211+j*8.422/(n-1),1.343-h*.5,z+.397,.019,h,.024)
  }
}

const whiteIndex = metal.optic(0xd6d1d3)

// A coronagraph in the centre of the inspection bench. Three spiders
// support the occulting stop. Either side shows a different thermal stack,
// one an open bank of coated cells, the other a section of foil radiator.
function solstice(f: Room) {
  const { t, slab, bar, stone, paint, edge, glow, mid, fine } = f
  const x = 4.468, z = -3.791, y = 2.476
  const c: V = [x,y,z]
  const steps = fine ? 48 : mid ? 24 : 12
  slab(stone,x,z,0,.463,8.211,1.473,.228,.043)
  bar(paint,x,.579,z,8.473,.343,1.11,.055)
  bar(bone,x,1.071,z,1.036,.847,.734,.149)
  t.turn(carbon,c,[[-.312,1.078],[-.312,1.339],[.299,1.339],[.299,1.078],[-.312,1.078]],
    steps,[Z,X,Y])
  t.turn(paint,c,[[.151,0],[.151,.357],[.358,.357],[.358,0]],mid ? steps : 8,[Z,X,Y])
  for (const [u,v] of [[0,1],[-Math.SQRT1_2,-Math.SQRT1_2],[Math.SQRT1_2,-Math.SQRT1_2]]) {
    t.beam(nickel,[x+u*.299,y+v*.299,z+.207],[x+u*1.211,y+v*1.211,z+.207],.094,.103)
  }
  for (const s of both) {
    const a = x+s*2.849
    bar(edge,a,1.867,z-.285,.229,2.41,.241,.036)
    for (let j=0;j<3;j++) {
      const h = 1.249+j*.719
      bar(s<0 ? bone : paint,a,h,z,1.881,.548,.449,.103)
      if (!mid) continue
      if (s<0) {
        for (let k=-1;k<=1;k++) {
          const b = a+k*.559
          bar(k===0 ? copper : carbon,b,h,z+.235,.513,.471,.12,.051)
          if (fine) for (let i=0;i<5;i++)
            bar(nickel,b-.169+i*.084,h,z+.296,.021,.327,.025,.004)
        }
      } else {
        const n = fine ? 7 : 4
        for (let k=0;k<n;k++)
          bar(k===0 ? bone : copper,a,h-.19+.38*k/(n-1),z+.291,1.72,.031,.268,.008)
      }
      if (fine) for (const r of both) {
        bar(nickel,a+r*.917,h,z+.116,.062,.388,.276,.028)
        bar(carbon,a+r*.916,h,z+.254,.039,.151,.024)
      }
    }
    if (!mid) continue
    f.light(a,3.128,z-.191,2.023)
    bar(carbon,a,2.991,z-.213,.449,.241,.291,.042)
    bar(glow,a,.573,z+.542,1.604,.079,.067,.017)
    if (fine) for (const j of both) {
      bar(nickel,a+j*.843,1.876,z-.251,.083,2.369,.254,.019)
      t.pipe(copper,[a+j*.846,.66,z-.443],[a+j*.846,3.093,z-.443],.044,12)
    }
  }
  if (!mid) return
  t.turn(edge,c,[[.239,1.135],[.239,1.328],[.321,1.328],[.379,1.27],[.379,1.121],[.239,1.121]],
    steps,[Z,X,Y])
  t.turn(glow,c,[[.35,1.19],[.393,1.19],[.393,1.162],[.35,1.162]],steps,[Z,X,Y])
  t.turn(bone,c,[[.324,.303],[.411,.303],[.446,.268],[.446,0]],steps,[Z,X,Y])
  if (fine) {
    for (let i=0;i<24;i++) {
      const b = Math.PI*i/12
      const u = x+1.237*Math.cos(b), a = y+1.237*Math.sin(b)
      t.pipe(carbon,[u,a,z+.36],[u,a,z+.402],.024,6)
    }
    t.turn(copper,c,[[-.331,1.107],[-.331,1.298],[-.291,1.298],[-.291,1.107],[-.331,1.107]],
      steps,[Z,X,Y])
  }
}

/** Freestanding consultation groups. +Z is the public side. The unbuilt
 * strip at the front is a continuous aisle, including at the glass ends. */
export function lounge(g: Works, theme: PortTheme, id: House, lod: number) {
  const f = workshop(g,theme,id,lod)
  meeting(f)
  reading(f)
  counter(f)
  returnBay(f)
  if (id===3) pelagos(f)
  else if (id===5) longArc(f)
  else solstice(f)
}
