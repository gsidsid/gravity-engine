import { type V,type Coating } from '../../../vessel/geometry'
import { type Car,sides,seal,iron,steel,alloy } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import { end,insert,pin } from '../heavy/form'
import { press,roll } from '../motor/pressingDie'
import { salesMark } from '../marques/registry'
import { consulSeat } from './consulPlan'
import { consulFace } from './consulFace'
import { consulLamps } from './consulLamps'
import { cast,flint,orbit,silver } from './marqueShell'
import { edge,coal,garnet,type as stamp } from './shop'

// A single narrow stainless bezel follows the crest over the top of
// the radiator and draws in at the chin. Its broad return is graphite.
// Start and stop at the centreline so the two hands share the same edge.
function grille(b:Car,q:number){
  const {mid,fine,t}=b
  const rim=[
    [0,.918,2.889,0,1],[.205,.918,2.889,0,1],[.288,.917,2.887,.026,1],
    [.329,.913,2.886,.316,.949],[.353,.896,2.884,.801,.599],
    [.362,.869,2.882,1,.063],[.353,.53,2.853,.989,-.143],
    [.335,.486,2.847,.912,-.411],[.307,.461,2.849,.514,-.858],
    [.269,.449,2.852,.142,-.99],[.077,.433,2.861,.037,-1],[0,.433,2.862,0,-1],
  ]
  // The crown dies into the shoulder inlay. Keep a full-width recess
  // for the upper tips of the teeth above the badge cassette.
  const rows=(mid?rim:[rim[0],rim[1],rim[3],rim[5],rim[7],rim[9],rim[11]]).map(([x,y,z,dx,dy])=>{
    const p=(u:number,d:number):V=>[q*(x+u*dx),y+u*dy,z+d]
    if(!mid)return [p(-.013,-.069),p(-.008,0),p(.012,-.007),p(.016,-.084)]
    return [p(-.019,-.086),p(-.017,-.014),p(-.012,-.002),p(-.008,.001),
      p(.002,0),p(.007,-.003),p(.014,-.017),p(.016,-.092)]
  })
  if(!mid){
    press(b,flint,rows,q,0,1)
    press(b,b.accent,rows,q,1,2)
    press(b,cast,rows,q,2,3)
    // Carry the same six ribs all the way up to the rolled header.
    // The outer ones climb past the lock. The three inboard ribs
    // enter the back of its recess, then resume just above the plate.
    const fold=(blade:V[][])=>{
      press(b,flint,blade,-q,0,1)
      press(b,silver,blade,-q,1,2)
      press(b,cast,blade,-q,2,3)
    }
    for(let i=0;i<6;i++){
      const k=(i+.55)/6,x=.327*k
      const section=(y:number,z:number):V[]=>{
        const p=(u:number,d:number):V=>[q*(x+u),y,z+d]
        return [p(-.014,-.067),p(-.0055,0),p(.0055,0),p(.014,-.064)]
      }
      const base=section(.449+.033*k*k,2.83-.005*k)
      const tip=section(.907-.005*k,2.879-.003*k)
      if(x<.193){
        fold([base,section(.681,2.844)])
        fold([section(.798,2.872),tip])
      }else fold([base,section(.638,2.847-.006*k),tip])
    }
    return
  }
  press(b,cast,rows,q,0,2)
  press(b,b.accent,rows,q,2,3)
  press(b,silver,rows,q,3,5)
  press(b,iron,rows,q,5,7)
  // Long flutes flank the badge. The inboard ones are divided at
  // the lock. Each has a turned edge on the graphite pressure face.
  const n=fine?8:6
  for(let i=0;i<n;i++){
    const k=(i+.55)/n,x=.327*k,split=x<.193
    const lo=.441+.033*k*k
    const profile=(y:number,z:number)=>{
      const u=x*Math.min(1,.963+.118*(y-.44))
      const p=(w:number,d:number):V=>[q*(u+w),y,z+d]
      return [p(-.012,-.061),p(-.006,-.004),p(-.003,0),p(.004,-.001),p(.009,-.058)]
    }
    const emit=(blade:V[][])=>{
      press(b,i===0?steel:flint,blade,-q,0,1)
      press(b,silver,blade,-q,1,3)
      press(b,cast,blade,-q,3,4)
    }
    const blade=[profile(lo,2.822),profile(lo+.035,2.838-.011*k*k),
      profile(.557,2.846-.012*k*k),profile(.649,2.851-.01*k*k)]
    const upper=[profile(.805,2.876-.004*k),profile(.882,2.881-.004*k),profile(.905,2.861)]
    if(split){
      emit([...blade,profile(.683,2.831)])
      emit([profile(.799,2.864),...upper])
    }else emit([...blade,...upper])
  }
  if(fine)for(const v of [.516,.615]){
    t.beam(iron,[q*.002,v,2.808],[q*.345,v+.004,2.808],.013,.03)
  }
}

// A continuous lower intake set back between two cheek inlets. Its
// folded lip carries the little deflector at the mouth of each duct.
function intake(b:Car,q:number){
  const {mid,fine,t}=b
  const f=end(1)
  if(!mid)return
  const edgeLine=[
    [0,.283,2.856],[.39,.284,2.847],[.548,.287,2.835],[.601,.297,2.827],
    [.624,.311,2.823],[.647,.367,2.811],[.677,.391,2.799],[.73,.399,2.791],
    [.869,.402,2.789],[.931,.399,2.778],[.977,.389,2.747],[1.014,.38,2.697],
  ]
  const rail=edgeLine.map(([x,y,z])=>{
    const p=(h:number,d:number):V=>[q*x,y+h,z+d]
    return [p(-.018,-.082),p(-.017,-.004),p(-.005,.003),
      p(.005,.003),p(.011,-.006),p(.012,-.055)]
  })
  press(b,cast,rail,q,0,2)
  press(b,b.accent,rail,q,2,4)
  press(b,iron,rail,q,4,5)
  const duct=(m:Coating,x:number,y:number,z:number,w:number,h:number,c:number,d:number)=>
    insert(b,m,[q*x,y,z],f,w,h,c,d,.004)
  duct(iron,.793,.445,2.813,.285,.098,.024,.126)
  duct(seal,.795,.445,2.821,.241,.073,.016,.043)
  for(const y of [.431,.457]){
    const rows=[.685,.701,.836,.894,.907].map((x,i)=>{
      const z=2.819+[.001,.016,.018,.014,.001][i]
      const p=(d:number,h:number):V=>[q*x,y+h,z+d]
      return [p(-.017,-.005),p(-.002,-.005),p(.001,.003),p(-.018,.011)]
    })
    press(b,flint,rows,q,0,2)
    press(b,cast,rows,q,2,3)
  }
  // Each side of the pressure plenum takes its own sweep of curved
  // shutters. The centre edge is uncut, including at middle distance.
  for(const h of [.331,.369]){
    const plate=[[0,2.834],[.197,2.831],[.451,2.827],[.54,2.819],[.581,2.799]].map(([x,z])=>{
      const p=(u:number,v:number):V=>[q*x,h+v,z+u]
      return [p(-.049,-.011),p(-.005,-.009),p(0,-.003),p(.001,.003),p(-.005,.007),p(-.048,.017)]
    })
    press(b,coal,plate,q,0,2)
    press(b,flint,plate,q,2,4)
    press(b,iron,plate,q,4,5)
  }
  if(fine){
    for(const x of [.224,.477])b.t.beam(iron,[q*x,.296,2.809],[q*(x+.026),.391,2.802],.019,.029)
    for(const x of [.728,.862]){
      t.beam(iron,[q*x,.414,2.822],[q*x,.475,2.822],.016,.006)
    }
    // Two flush parking transducers below the shield.
    duct(iron,.441,.452,2.778,.054,.051,.022,.045)
    b.t.band(orbit,[q*.441,.452,2.776],-.005,.006,.017,0,.002,12,f)
  }
}

function nose(b:Car){
  const f=end(1)
  insert(b,flint,[0,.611,2.792],f,.751,.387,.059,.211,.018)
  insert(b,coal,[0,.607,2.808],f,.706,.349,.057,.079,.008)
  insert(b,coal,[0,.851,2.863],f,.691,.115,.016,.123,.004)
  insert(b,seal,[0,.341,2.814],f,1.246,.116,.038,.135,.013)
  if(!b.mid){
    // At road scale the raised device is below a pixel. Retain the
    // two colours and the outline of its metal bed between the flutes.
    const m=salesMark(b.theme,'ROTHE'),y=consulSeat(1)
    b.t.box(metal.turned(m.edge),[0,y,2.851],[.198,.073,.013])
    b.t.box(metal.amber(m.ground),[0,y,2.8575],[.187,.063,.004])
  }
  for(const q of sides){
    grille(b,q)
    intake(b,q)
  }
}

// Stock 72 in the centre is the actual numbered registration die.
// Keep its live digit pair clear of the permanent civic punches. LC is
// the licensed long-base carriage class, independent of the fleet unit.
function registration(b:Car,h:number){
  const f=end(-1),at=(u:number,y:number,d:number):V=>[-u,h+y,-d]
  insert(b,metal.enamel(0xb9b59e),at(0,0,2.848),f,.454,.177,.009,.031,.004)
  if(!b.mid)return
  const region=b.theme==='ice'?'FST':b.theme==='badlands'?'COP':'RNG'
  const district=metal.amber(b.theme==='ice'?0x294353:b.theme==='badlands'?0x643826:0x1d4038)
  const white=metal.cord(0xd1d2c8)
  for(const q of sides){
    const left=q<0
    const u=q*.152
    insert(b,iron,at(0,q*.073,2.854),f,.436,.025,.005,.026,.003)
    insert(b,flint,at(u,0,2.852),f,.127,.114,.011,.024,.004)
    insert(b,left?district:cast,at(u,0,2.856),f,.117,.101,.008,.014,.003)
    stamp(b,at(u,.006,2.856),f,left?region:'LC',.088,.036,white)
    if(b.fine){
      const span=left?.039:.026
      b.t.beam(left?silver:b.accent,at(u-span,-.026,2.857),at(u+span,-.026,2.857),.005,.005)
      for(const r of sides)pin(b,at(q*.197,r*.032,2.856),f,.0037,steel)
    }
  }
}

// The lower valance is a replaceable skid and tow cassette. The boot
// latch and registration die occupy separate recesses in the rear face.
function tail(b:Car){
  const {t,mid,fine}=b
  const f=end(-1),h=.498
  insert(b,iron,[0,.667,-2.817],f,.747,.498,.036,.183,.013)
  insert(b,seal,[0,h,-2.839],f,.539,.23,.024,.127,.009)
  registration(b,h)
  insert(b,garnet,[0,.885,-2.841],f,.691,.027,.006,.094,.002)
  for(const q of sides){
    insert(b,cast,[q*.674,.343,-2.788],f,.424,.115,.029,.122,.007)
    insert(b,seal,[q*.68,.341,-2.8],f,.384,.082,.017,.058,.004)
    if(!mid)continue
    edge(b,[q*.677,.349,-2.807],f,flint,.329,.021,.022,.004)
    edge(b,[q*.144,.604,-2.856],f,iron,.077,.021,.047,.006)
    t.beam(steel,[q*.382,.467,-2.756],[q*.93,.46,-2.734],.015,.033)
    if(!fine)continue
    edge(b,[q*.144,.598,-2.857],f,alloy,.053,.008,.018,.002)
    for(const d of sides)pin(b,[q*.247,h+.062*d,-2.839],f,.009,alloy)
    pin(b,[q*.476,.486,-2.762],f,.018,coal)
    for(let i=0;i<3;i++){
      const x=q*(.103+i*.121)
      t.beam(iron,[x,.23,-2.368],[x,.247,-2.748],.059,.021,.005)
    }
  }
}

function bootSeam(b:Car){
  const {mid,fine}=b
  // The bright lock moulding is continuous up to the outboard bend.
  // Carry the outer tangent on every mesh so it clears the wing inlay.
  const stations=[[-1.012,2.748],[-.982,2.864],[-.943,2.882],[-.88,2.887],
    [-.754,2.889],[0,2.889],[.754,2.889],[.88,2.887],[.943,2.882],[.982,2.864],[1.012,2.748]]
  if(!mid){
    const seam=[0,2,3,5,7,8,10].map(j=>{
      const [x,z]=stations[j]
      const p=(d:number,v:number):V=>[x,.917+v,-z+d]
      return [p(.108,-.025),p(.006,-.022),p(0,.012),p(.111,.041)]
    })
    press(b,seal,seam,-1,0,1)
    press(b,silver,seam,-1,1,2)
    press(b,b.ink,seam,-1,2,3)
    return
  }
  const row=stations.map(([x,z])=>{
    const p=(d:number,v:number):V=>[x,.917+v,-z+d]
    return [p(.124,-.023),p(.014,-.022),p(.009,-.012),p(.002,-.009),
      p(0,.008),p(.008,.012),p(.109,.042)]
  })
  press(b,seal,row,-1,0,2)
  press(b,silver,row,-1,2,5)
  press(b,b.ink,row,-1,5,6)
  for(const q of sides){
    // Seal follows the actual crown of the lid, with a turned-down
    // return into the rebate at the two tightest corners.
    const joint=[
      [2.102,.752,1.021],[2.233,.794,1.027],[2.52,.824,1.019],
      [2.716,.836,1.005],[2.787,.814,.996],[2.843,.767,.981],[2.856,.764,.947],
    ].map(([z,x,y])=>{
      const p=(u:number,v:number):V=>[q*(x+u),y+v,-z]
      return [p(-.006,-.022),p(-.004,.004),p(.004,.004),p(.007,-.018)]
    })
    press(b,seal,joint,-q)
    if(fine){
      const p:V=[q*.316,.864,-2.863]
      insert(b,seal,p,end(-1),.056,.023,.004,.069,.003)
      pin(b,[p[0],.866,-2.865],end(-1),.008,silver)
    }
  }
}

export function consulEnds(b:Car){
  for(const s of sides){
    const axis=end(s)
    // Deep crush box inside the drawn corners. The main beam is behind
    // the door of the lamp bay. It stops below the long line of bright
    // metal at the shoulder and returns into both wing feet.
    roll(b,b.ink,[
      [s*2.392,.951,.272,.051,0,.561],
      [s*2.494,.98,.303,.061,0,.568],
      [s*2.602,.997,.309,.057,0,.571],
      [s*2.731,.991,.304,.05,0,.58],
      [s*2.764,.956,.277,.039,0,.591],
    ],true)
    roll(b,coal,[
      [s*2.439,.924,.049,.024,0,.251],[s*2.613,.987,.053,.026,0,.25],
      [s*2.754,.957,.048,.019,0,.253],[s*2.834,.773,.032,.011,0,.256],
    ])
    if(b.mid)roll(b,iron,[
      [s*2.571,.967,.078,.028,0,.332],[s*2.723,.986,.06,.021,0,.332],
      [s*2.76,.951,.05,.015,0,.336],[s*2.779,.803,.027,.01,0,.335],
    ],true)
    const y=consulSeat(s)
    insert(b,b.ink,[0,y,s*2.843],axis,.386,.128,.021,.196,.005)
    insert(b,orbit,[0,y,s*2.85],axis,.331,.104,.009,.028,.003)
    for(const q of sides){
      consulFace(b,s,q)
      consulLamps(b,s,q)
      if(b.mid)b.t.beam(b.accent,[q*.502,.289,s*2.793],[q*.884,.29,s*2.75],.014,.037)
    }
  }
  nose(b)
  tail(b)
  bootSeam(b)
}
