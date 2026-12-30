import { type V, unit } from '../../vessel/geometry'
import { formedTube, metal } from '../../port/metalwork'
import { type Outline, signs, vertical, rubber, ink, iron, bronze, weathered } from '../finishing/outline.ts'

type Level = 0 | 1 | 2
const steel = metal.satin(0x8f9b9a)
const edge = metal.turned(0xafb2a9)
const clay = metal.ceramic(0xb8b6a6)
const shale = metal.satin(0x4e6068)
const patina = metal.enamel(0x596f65)
const baffle = metal.grate(0x313534)
const apron = metal.grit(0x4f504b)
const status = metal.optic(0xf4bb6c)
const cabinet = -3.36
const span = 4.83
const arm = -.116
const tank = -4.486
const levels = [-1,0,1]
const wire = (phase: number, v: number): V => [
  v*span,6.474-(.947+.133*phase)*(1-v*v),arm+phase*.473,
]

// One unbroken profile from clamp to clamp. The tap at v=-.8 is an
// actual station on every drawing, including the street silhouette.
function conductor({g}: Outline, level: Level, phase: number) {
  const r = .019, n = level===2 ? 9 : level ? 6 : 4
  const m = level===2 ? 20 : 10
  const knots = level ? Array.from({length:m+1},(_,i)=>2*i/m-1) : [-1,-.8,-.4,0,.5,1]
  const section = (v: number) => {
    const [x,y,z] = wire(phase,v)
    const slope = 2*v*(.947+.133*phase)/span
    return Array.from({length:n},(_,i)=>{
      const angle = Math.PI*2*i/n
      const h = Math.sin(angle), w = Math.cos(angle)
      const p: V = [x,y+r*h,z+r*w]
      return {p,normal:unit([-slope*h,h,w])}
    })
  }
  let from=section(-1)
  for (const v of knots.slice(1)) {
    const to=section(v)
    for(let i=0; i<n; ++i) {
      const j=(i+1)%n
      const ring=[from[i],from[j],to[j],to[i]]
      g.face(ring.map(s=>s.p),rubber,from[i].normal,ring.map(s=>s.normal))
    }
    from=to
  }
}

function mast(a: Outline, level: Level, hand: number) {
  const {g,p,bar,brace,ice,dust}=a
  const x=span*hand, fine=level===2
  const foot=ice ? shale : dust ? weathered : iron
  if(!level) {
    bar(iron,x,3.235,arm,.216,5.839,.218)
    bar(foot,x,.39,arm,.43,.78,.43)
  } else {
    g.pipe(iron,[x,.126,arm],[x,6.154,arm],.129,fine?16:9,.091)
    g.loft(foot,[[0,.205,.205,.041],[.184,.205,.205,.041],
      [.239,.183,.183,.029],[.814,.17,.17,.029]],[x,0,arm],vertical)
    bar(p.trim,x,.723,arm,.392,.084,.384)
    bar(steel,x,.796,arm,.382,.047,.376)
    // A second, externally accessible bonding strip returns along
    // the sheltered cheek. The strap ends sink into their collars.
    g.pipe(ice ? steel : bronze,[x+.143*hand,.764,arm],[x+.143*hand,6.121,arm],.024,fine?8:6)
    for(const y of [.927,2.275,3.341,4.964,5.761]){
      bar(steel,x+.084*hand,y,arm,.219,.064,.152)
      if(fine) {
        g.pipe(foot,[x,y-.06,arm],[x,y+.059,arm],.138,12)
        g.pipe(edge,[x+.182*hand,y,arm],[x+.207*hand,y,arm],.023,6)
      }
    }
    for(const s of signs) {
      brace(steel,[x,5.599,arm+s*.059],[x,6.105,arm+s*.525],.055,.067)
      if(fine) {
        bar(rubber,x,.154,arm+s*.204,.294,.162,.044)
        for(const q of signs)g.pipe(edge,
          [x+.105*q,.145,arm+s*.218],[x+.105*q,.145,arm+s*.244],.026,6)
      }
    }
  }
  bar(iron,x,6.14,arm,.228,.133,1.256)
  if(level) {
    bar(weathered,x,6.086,arm,.291,.036,1.312)
    bar(steel,x,6.192,arm,.27,.041,1.298)
    bar(foot,x+.119*hand,6.116,arm,.126,.243,.267)
  }
  for(const j of levels) {
    const z=arm+j*.473
    if(!level) {
      bar(p.flank,x,6.348,z,.143,.32,.141)
      continue
    }
    // Individual porcelain sheds, with a compressed neoprene collar
    // at the pinned base. More creepage length in a wet climate.
    const rings = fine ? (ice ? 3 : dust ? 4 : 5) : 2
    g.pipe(clay,[x,6.195,z],[x,6.478,z],.054,fine?12:7)
    for(let k=0; k<rings; k++) {
      const y=6.244+.181*k/rings
      g.pipe(ice ? p.shell : clay,[x,y,z],[x,y+.028,z],.113,fine?12:7,.079)
    }
    bar(iron,x,6.471,z,.164,.069,.093)
    if(fine){
      g.pipe(rubber,[x,6.207,z],[x,6.238,z],.076,10)
      bar(edge,x,6.506,z,.105,.035,.116)
      g.pipe(bronze,[x-.074,6.501,z],[x+.079,6.501,z],.026,6)
    }
  }
}

// Paired cans above a single outdoor oil catch. The deck loads both
// cheeks of the mast through a pair of short knee braces. Two line
// taps land on the bushings and the low side enters the cabinet roof.
function transformer(a: Outline, level: Level) {
  const {g,p,bar,ice,dust,brace}=a
  const fine = level===2, cap=ice ? steel : dust ? bronze : patina
  bar(iron,-4.756,3.546,-.103,1.036,.115,1.052)
  if(level) {
    bar(p.flank,-4.779,2.99,arm,.352,.207,.414)
    for (const s of signs) {
      const z=arm+s*.303
      bar(steel,-4.649,3.477,z,.751,.072,.104)
      brace(iron,[-4.807,2.967,arm+s*.176],[-4.345,3.454,z],.119,.071)
      bar(cap,-4.758,3.623,arm+s*.501,1.011,.095,.059)
      if(fine) {
        g.pipe(steel,[-4.847,3.017,arm+s*.191],[-4.847,3.017,arm+s*.228],.052,8)
        for(const x of [-5.116,-4.307])
          g.pipe(edge,[x,3.614,arm+s*.518],[x,3.614,arm+s*.551],.03,6)
      }
    }
  }
  for (const j of signs) {
    const z=-.126+j*.237
    const end=wire(j,-.8)
    const landing: V=[tank,4.765,z]
    if (!level) {
      bar(p.rib,tank,4.173,z,.41,1.166,.397)
      brace(rubber,[tank,4.717,z],end,.073)
      continue
    }
    const n=fine?16:10
    g.pipe(ice?p.flank:p.rib,[tank,3.586,z],[tank,4.617,z],.195,n)
    for(const h of [3.644,4.538])g.pipe(cap,[tank,h,z],[tank,h+.057,z],.221,n)
    g.pipe(steel,[tank,4.603,z],[tank,4.651,z],.204,n,.155)
    g.pipe(clay,[tank,4.616,z],[tank,4.823,z],.072,n)
    g.pipe(bronze,[tank,4.783,z],[tank,4.847,z],.083,n)
    bar(steel,end[0],end[1]-.039,end[2],.154,.133,.118)
    if(fine) {
      const count=ice ? 3 : dust ? 6 : 4
      for(let i=0;i<count;i++){
        const h=3.702+.796*(i+.5)/count
        g.pipe(iron,[tank,h,z],[tank,h+.04,z],.212,14)
      }
      for(const y of [4.691,4.749])
        g.pipe(p.shell,[tank,y,z],[tank,y+.026,z],.124,10,.095)
      bar(rubber,end[0],end[1]-.108,end[2],.123,.05,.114)
      g.pipe(bronze,[end[0],end[1]-.021,end[2]-.065],
        [end[0],end[1]-.021,end[2]+.069],.039,8)
    }
    formedTube(g,rubber,[landing,[tank,5.16,z],
      [end[0],5.16,end[2]],end],.031,.179,fine?10:6)
  }
  if (!level) {
    brace(iron,[-4.443,3.584,arm],[-3.861,1.937,arm],.123)
    return
  }
  const x=-3.861
  formedTube(g,rubber,[[-4.472,3.555,arm],[-4.472,2.772,arm],
    [x,2.772,arm],[x,1.944,arm]],.063,.203,fine?12:7)
  for (const [u,y] of [[-4.472,3.417],[x,2.062]]) {
    g.pipe(cap,[u,y-.039,arm],[u,y+.101,arm],.109,fine?12:7)
    if (fine) g.pipe(edge,[u,y+.019,arm],[u,y+.064,arm],.12,8)
  }
}


// The cabinet opens towards the building. The other side is deliberately
// just as functional: cooling drawers and inspection hardware are serviced
// from the kerb without opening the high-voltage compartment.
function exchanger(a: Outline, level: Level, x: number) {
  const {g,p,ice,dust,bar}=a
  const fine=level===2
  bar(ink,x,1.053,-.49,.922,1.294,.101)
  if (ice) {
    // Protected return for an insulated liquid loop, including the
    // two manifolds and ports in the back of the equipment recess.
    for(const y of [.577,1.516]) {
      bar(shale,x,y,-.605,.907,.163,.162)
      bar(steel,x,y-.004,-.684,.812,.069,.041)
    }
    const n=fine?7:5
    for(let i=0;i<n;i++){
      const u=x+.732*(i/(n-1)-.5)
      bar(p.flank,u,1.037,-.586,.077,.914,.108)
      if (fine) {
        bar(edge,u,1.025,-.635,.041,.823,.024)
        for (const y of [.686,1.389]) bar(bronze,u,y,-.634,.093,.046,.053)
      }
    }
    bar(p.frame,x,.99,-.666,.882,.064,.096)
    return
  }
  if (dust) {
    // Removable fabric filters under a perforated zinc stone guard.
    for(const hand of signs) {
      const h=1.049+hand*.305
      bar(baffle,x,h,-.562,.863,.558,.118)
      for(const j of [-1,0,1]) {
        const u=x+j*.275
        bar(weathered,u,h,-.626,.044,.562,.07)
        if(fine) {
          for(const k of [-1,1])
            g.pipe(edge,[u,h+.215*k,-.654],[u,h+.215*k,-.685],.025,6)
        }
      }
      for(const d of signs)
        bar(bronze,x,h+.111*d,-.675,.898,.053,.077)
      if (fine) for(let j=-3;j<=3;j++)
        bar(iron,x,h+.064*j,-.62,.818,.012,.024)
    }
    return
  }
  // A shingled aluminium bank. Each slat spans between the jambs and
  // falls 1:2 toward a hem over the lower air passage.
  const q=1/Math.sqrt(5)
  for (let i=0;i<9;i++){
    const y=.507+i*.135
    g.box(i%3 ? patina : steel,[x,y,-.628],[.918,.035,.198],0,
      [[1,0,0],[0,2*q,-q],[0,q,2*q]])
    if (fine) bar(weathered,x,y-.043,-.715,.901,.046,.029)
  }
  bar(iron,x,.996,-.734,.06,1.294,.062)
}

function inspection(a: Outline, fine: boolean, x: number) {
  const {bar,p,g,dust,ice}=a
  const skin=dust?p.rib:ice?p.shell:p.flank
  bar(rubber,x,1.054,-.554,.939,1.335,.207)
  bar(skin,x,1.055,-.638,.882,1.284,.095)
  bar(ink,x,1.319,-.687,.704,.379,.049)
  // An embossed isolator disc and phase bars under a protective lip.
  bar(iron,x,1.524,-.701,.743,.051,.108)
  g.pipe(steel,[x-.169,1.322,-.704],[x-.169,1.322,-.742],.116,fine?18:9)
  g.pipe(rubber,[x-.169,1.322,-.736],[x-.169,1.322,-.755],.086,fine?16:8)
  bar(ice?bronze:edge,x-.169,1.322,-.763,.043,.143,.026)
  for (const y of [1.268,1.325,1.382])bar(weathered,x+.136,y,-.715,.28,.024,.023)
  bar(shale,x+.292,.884,-.689,.113,.276,.046)
  bar(steel,x+.289,.898,-.719,.041,.18,.062)
  for(const h of [.539,1.034,1.55]){
    bar(iron,x-.415,h,-.687,.083,.125,.069)
    if(fine) g.pipe(edge,[x-.412,h-.084,-.72],[x-.412,h+.084,-.72],.024,7)
  }
  if (!fine) return
  for(const u of [x-.319,x+.319])for(const y of [1.198,1.447])
    g.pipe(edge,[u,y,-.708],[u,y,-.728],.019,6)
  bar(ink,x-.089,.671,-.685,.47,.193,.041)
  for(let i=0;i<4;i++)bar(edge,x-.096,.623+.038*i,-.701,.359,.012,.019)
  // A small earth bond exits through the sill beside the rating plate.
  formedTube(g,dust?bronze:iron,[
    [x+.284,.734,-.696],[x+.284,.609,-.696],[x+.158,.609,-.696],[x+.158,.366,-.696],
  ],.018,.046,7)
}

function switchboard(a: Outline, level: Level) {
  const {bar,p,g,dust,ice}=a
  const u=cabinet, fine=level===2
  const skin=ice ? p.shell : dust ? p.rib : p.flank
  bar(apron,u,.129,.009,2.311,.258,1.418)
  if (!level) {
    bar(p.frame,u,1.077,.019,2.246,1.768,1.316)
    bar(p.trim,u,1.97,.011,2.358,.144,1.34)
    bar(ink,u-.449,1.043,-.65,1.011,1.413,.071)
  } else {
    g.loft(p.frame,[[.19,.559,1.113,.062],[1.964,.559,1.113,.062]],
      [u,0,.067],vertical)
    // Side channels stop short of the service walk. Their rear
    // returns form a genuine 22 cm deep ventilated compartment.
    for(const q of [-1,0,1]) {
      const x=u+q*1.015
      bar(iron,x,1.065,-.569,.132,1.676,.245)
      bar(skin,x+.013,1.06,-.683,.101,1.574,.073)
      if (fine) for(const y of [.379,.848,1.731])
        g.pipe(edge,[x+.013,y,-.709],[x+.013,y,-.735],.023,6)
    }
    for (const y of [.33,1.779]) {
      bar(iron,u,y,-.564,2.17,.148,.291)
      bar(skin,u,y,-.702,2.197,.091,.072)
    }
    exchanger(a,level,u-.505)
    inspection(a,fine,u+.513)
    for(const hand of signs) {
      const side=u+hand*1.105
      bar(iron,side,1.044,.091,.107,1.491,.864)
      bar(skin,side+hand*.035,1.05,.073,.077,1.364,.774)
      for (const z of [-.16,.012,.184,.356]) {
        bar(dust ? bronze : p.frame,side+hand*.075,1.051,z,.065,1.23,.05)
      }
      if(fine)for (const h of [.45,1.677]){
        bar(steel,side+hand*.072,h,.071,.077,.079,.779)
        for(const z of [-.244,.39])g.pipe(rubber,
          [side+hand*.104,h,z],[side+hand*.129,h,z],.029,6)
      }
    }
    // The apron and overhanging pressed lid are independent pieces.
    // A shallow fall goes away from the operating handles.
    g.loft(dust ? iron : skin,[
      [-.769,1.134,.055,0,0,-.026],[-.71,1.193,.059,0,0,-.026],
      [.682,1.193,.067,0,0,ice?.058:.024],[.729,1.146,.067,0,0,ice?.058:.024],
    ],[u,1.961,0],[[0,0,1],[1,0,0],[0,1,0]])
    bar(p.trim,u,1.914,.637,2.281,.065,.134)
    bar(weathered,u,1.892,-.729,2.279,.063,.087)
    if (fine) {
      for(const h of [-1,1]) {
        bar(rubber,u+h*1.013,.207,-.621,.268,.056,.194)
        g.pipe(edge,[u+h*1.021,.219,-.64],[u+h*1.021,.295,-.64],.038,6)
      }
    }
  }
  // Preserve both service status apertures, including their original
  // orientation and stock number. There is no emitter on the back.
  for(const s of signs) {
    const x=u+s*.531
    if(level) {
      bar(skin,x,1.074,.653,1.016,1.467,.092)
      for(let i=0;i<(fine?8:4);i++)
        bar(iron,x,.516+(fine?.053:.108)*i,.697,.643,fine?.029:.056,.045)
      bar(shale,x-s*.396,1.134,.713,.086,.285,.072)
      if (fine) {
        bar(edge,x-s*.395,1.126,.753,.047,.237,.052)
        for (const h of [.581,1.608]){
          bar(iron,x+s*.472,h,.703,.088,.166,.052)
          g.pipe(steel,[x+s*.466,h-.101,.723],[x+s*.466,h+.101,.723],.023,7)
        }
      }
    } else bar(p.flank,x,1.064,.657,1.017,1.429,.087)
    bar(iron,x,1.411,.719,.638,.32,.051)
    bar(status,x,1.418,.749,.474,.048,.021)
  }
}

export function feeder(a: Outline, level: Level) {
  for (const hand of signs) mast(a,level,hand)
  for (const phase of levels) conductor(a,level,phase)
  transformer(a,level)
  switchboard(a,level)
}
