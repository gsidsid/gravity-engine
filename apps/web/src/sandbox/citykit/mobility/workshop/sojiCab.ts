import { type Car, seal, sides, steel, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { draw } from '../heavy/pintleKit'
import { end, flank, front, insert, pin } from '../heavy/form'
import { mix } from '../motor/die'
import { press } from '../motor/pressingDie'
import { cast, flint, fog, orbit, paint, silver } from './marqueShell'
import { chalk, coal, scrub, signal, type } from './shop'

const rail=paint(0x8d8063,.357)
const backing=paint(0x454f55,.388)

// Seat the mirror on the windscreen pillar at two points, leading the
// foot clear of the quarter light. The low glass is a separate convex
// insert for the curb. The range finder looks forward under the cap.
function mirror(b:Car,s:number){
  const {t,mid,fine}=b
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const rear=end(-1),stem=at(1.018,1.759,2.126)
  t.beam(coal,at(.883,1.752,2.187),stem,.062,.067,mid?.009:0)
  t.beam(iron,at(.913,1.574,2.259),at(1.019,1.698,2.124),.052,.049)
  if(!mid){
    insert(b,iron,at(1.027,1.782,2.235),front,.149,.324,.026,.185)
    insert(b,fog,at(1.027,1.787,2.014),rear,.13,.282,.018,.066)
    return
  }
  const k=fine?4:2
  draw(b.rig,front,at(1.026,1.782,2.237),coal,[
    [-.224,.139,.326,.028],[-.209,.157,.334,.032],
    [-.108,.158,.328,.036],[-.068,.148,.31,.041,flint],
    [-.021,.121,.274,.035,cast],[0,.094,.234,.036,backing]],k)
  const glass=(y:number,h:number,crown:number)=>{
    draw(b.rig,rear,at(1.026,y,2.007),iron,[
      [-.021,.134,h,.022],[-.004,.132,h-.004,.02,flint],
      [0,.128,h-.008,.019],[-.001,.116,h-.018,.013,seal],
      [crown,.091,h-.036,.009,fog]],k)
  }
  glass(1.836,.173,.003)
  glass(1.686,.106,.011)
  insert(b,flint,at(1.027,1.813,2.241),front,.094,.164,.023,.027,.006)
  const lens=at(1.027,1.732,2.226)
  t.turn(coal,lens,[[-.012,.051],[.019,.05],[.027,.038],[.021,.03]],fine?18:10,front)
  t.turn(orbit,lens,[[.01,.035],[.026,.024],[.029,0]],fine?16:8,front)
  insert(b,signal,at(1.026,1.871,2.245),front,.07,.012,.003,.021)
  if(!fine)return
  const f=flank(s)
  for(const z of [2.064,2.111])pin(b,at(1.105,1.782,z),f,.009,silver)
  t.pipe(steel,at(.847,1.763,2.172),at(.984,1.774,2.135),.014,12)
  t.beam(seal,at(.913,1.611,2.234),at(1.022,1.751,2.104),.016,.033)
  t.beam(flint,at(1.026,1.74,2.008),at(1.077,1.74,2.008),.009,.017)
  t.pipe(steel,at(1.014,1.741,2.249),at(1.026,1.741,2.248),.004,8)
}

export function coachPost(b:Car,s:number,head:V,corner:V,side:V,toe:V){
  const {mid,fine,t}=b
  // One compound folded return, from screen bond through a rain
  // channel to the first side seal. The post thins toward the roof.
  const rows=(fine?[0,.053,.18,.488,.724,.943,1]:[0,.21,.706,1]).map(u=>{
    const p=mix(toe,head,u),q=mix(side,corner,u)
    const k=1-.17*u
    const at=(w:number,x:number,z:number):V=>{
      const a=mix(p,q,w)
      return [a[0]+s*k*x,a[1],a[2]+k*z]
    }
    return [at(0,-.017,-.023),at(0,-.018,.006),at(0,-.009,.021),
      at(0,.015,.025),at(.1,.022,.023),at(.21,.014,.007),at(.31,.017,.006),
      at(.42,.027,.017),at(.8,.023,.01),at(1,.013,.009),at(1,.009,-.008),
      at(1,-.021,-.014)]
  })
  press(b,seal,rows,-s,0,2)
  press(b,b.accent,rows,-s,2,5)
  press(b,iron,rows,-s,5,7)
  press(b,b.ink,rows,-s,7,10)
  press(b,seal,rows,-s,10,11)
  for(const row of rows)row.push(row[0])
  press(b,cast,rows,-s,11,12)
  for(const j of [0,rows.length-1]){
    const c=mix(rows[j][0],rows[j][11],.398)
    c[2]+=.013
    for(let k=0;k<12;k++)t.face([c,rows[j][k],rows[j][k+1]],iron,[0,j?1:-1,.37])
  }
  if(mid){
    const at=(u:number):V=>{
      const p=mix(toe,head,u)
      return [p[0]+s*.01,p[1],p[2]+.021]
    }
    t.beam(flint,at(.127),at(.933),.013,.015)
    if(fine)for(const u of [.165,.753,.896]){
      const p=at(u)
      t.pipe(coal,[p[0],p[1],p[2]-.024],[p[0],p[1],p[2]+.009],.015,10)
      pin(b,[p[0],p[1],p[2]+.009],front,.008,silver)
    }
  }
  mirror(b,s)
}

// Glazed, top-opening destination roll. The existing raised crew
// legend keeps the civic lettering of the vehicle's home depot.
export function crewMarker(b:Car){
  const {t,mid,fine}=b
  const y=2.312
  if(!mid){
    insert(b,coal,[0,y,2.257],front,1.431,.174,.022,.183)
    return
  }
  draw(b.rig,front,[0,y,2.26],cast,[
    [-.173,1.419,.193,.037],[-.036,1.434,.194,.037],
    [-.007,1.39,.184,.029,flint],[0,1.347,.169,.024,iron],
    [-.007,1.313,.156,.017,seal],[-.012,1.299,.149,.012,orbit]],fine?4:2)
  type(b,[0,y,2.248],front,'CREW',.626,.112,chalk)
  for(const s of sides){
    insert(b,iron,[s*.511,y,2.255],front,.189,.069,.013,.04,.006)
    for(const x of [.46,.511,.562])
      insert(b,signal,[s*x,y,2.261],front,.036,.027,.006,.021,.004)
    t.box(coal,[s*.734,y-.041,2.118],[.058,.131,.124],.009)
    if(fine){
      t.pipe(steel,[s*.733,y+.03,2.084],[s*.733,y+.03,2.189],.011,10)
      for(const h of [-.061,.061])pin(b,[s*.634,y+h,2.248],front,.009)
    }
  }
}

export function entryHardware(b:Car){
  const {t,mid,fine}=b
  if(!mid)return
  const f=flank(1)
  // The leaves seal against each other, separate from the fixed
  // header-mounted drive and the anti-slip nosing at their feet.
  t.beam(seal,[1.053,.446,0],[1.054,1.217,0],.031,.021)
  t.beam(coal,[.979,2.252,-.801],[.979,2.252,.802],.108,.105,.012)
  t.beam(flint,[1.029,2.224,-.785],[1.029,2.224,.786],.016,.019)
  for(const s of sides){
    const z=s*.354
    insert(b,seal,[1.068,1.139,z],f,.571,.137,.018,.051,.007)
    insert(b,flint,[1.074,1.136,z],f,.549,.111,.009,.026,.004)
    // Pressure indication and elongated flush release paddle.
    insert(b,coal,[1.079,1.126,z+.084*s],f,.231,.052,.009,.025,.006)
    t.beam(rail,[1.082,1.123,z-.009*s],[1.082,1.123,z+.162*s],.021,.019,.004)
    t.pipe(coal,[1.043,1.129,z-.16*s],[1.083,1.129,z-.16*s],.03,12)
    t.pipe(signal,[1.074,1.129,z-.16*s],[1.088,1.129,z-.16*s],.018,10)
    t.box(iron,[1.025,2.237,z],[.061,.081,.213],.011)
    insert(b,flint,[1.067,2.25,z],f,.131,.038,.005,.07)
    if(!fine)continue
    for(const q of sides)pin(b,[1.074,1.141,z+.247*q],f,.009)
    const k=s*.571
    t.beam(steel,[1.051,.779,k],[1.062,1.011,k],.019,.022)
    t.beam(iron,[1.067,.942,.042*s],[1.068,.942,.501*s],.028,.016)
    t.beam(seal,[1.064,.433,.047*s],[1.065,.433,.625*s],.012,.028)
    scrub(b,[1.074,1.161,z-.029*s],f,.188,.017,29+s)
    for(const z of [.166,.355,.544])pin(b,[1.101,.377,z*s],f,.007,steel)
  }
  if(!fine)return
  t.beam(steel,[1.056,1.248,0],[.994,2.155,0],.022,.018)
  // Covered emergency release on the fixed jamb. Keep the lower
  // request button unobstructed and the folding step clear below.
  insert(b,seal,[1.055,.772,.866],f,.204,.274,.016,.124,.008)
  insert(b,cast,[1.061,.774,.863],f,.177,.241,.007,.026,.004)
  insert(b,rail,[1.078,.749,.866],f,.063,.102,.008,.051,.005)
  type(b,[1.061,.848,.863],f,'LIFT',.143,.044)
  for(const z of [.797,.936])pin(b,[1.061,.713,z],f,.009)
}
