import { type Car,iron,seal,sides,steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake } from '../../../motorpool/shop'
import { end,insert,pin } from '../heavy/form'
import { press,roll } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast,flint,fog,orbit,silver } from './marqueShell'
import { coal,garnet,scrub,type } from './shop'
import { micaBadge } from './micaPlan'
import { micaBonnet } from './micaBonnet'
import { micaLights } from './micaLights'

const white=metal.cord(0xb0b9b4)

// The rear light guide follows the corner of the painted wing and
// sits between the ribbed seal and the belt over the wheel opening.
function cheek(b:Car,q:number){
  const s=-1
  const rows=[
    [1.705,.887,.228,.183,.19],[1.774,.896,.225,.197,.77],
    [1.849,.893,.218,.222,.99],[1.912,.877,.207,.231,1],
    [1.967,.86,.193,.231,1],[2.012,.836,.18,.218,.88],
    [2.046,.805,.166,.193,.38],[2.054,.784,.156,.182,.15],
  ]
  const keys=b.fine?rows:b.mid?rows.filter((_,j)=>j!==2):[rows[0],rows[2],rows[4],rows[6],rows[7]]
  const metal=keys.map(([z,x,lower,upper,k])=>{
    const h=.624-.016*(z-1.705)
    const top=upper+.093
    const a=(y:number,d:number):V=>[q*(x+d),h+y,z*s]
    if(!b.mid)return [a(-lower,-.094),a(-lower*.84,0),a(-.021*k,.009),
      a(.022*k,.009),a(top*.78,.001),a(top,-.072)]
    return [
      a(-lower,-.105),a(-lower*.882,-.019),a(-lower*.697,.003),
      a(-.064*k,.008),a(-.049*k,.003),a(-.024*k,-.004),
      a(-.018*k,.002),a(.012*k,.002),a(.021*k,-.004),
      a(.044*k,-.004),a(.053*k,.006),a(top*.582,.007),
      a(top*.832,-.006),a(top*.944,-.028),a(top,-.084),
    ]
  })
  const hand=-s*q,guide=garnet
  if(b.mid){
    press(b,b.ink,metal,hand,0,3)
    press(b,cast,metal,hand,3,5)
    press(b,guide,metal,hand,5,8)
    press(b,orbit,metal,hand,8,10)
    press(b,b.ink,metal,hand,10,14)
  }else{
    press(b,b.ink,metal,hand,0,2)
    press(b,guide,metal,hand,2,3)
    press(b,b.ink,metal,hand,3,5)
  }
  // Stitch the heel into the panel in thin horizontal strips. Its
  // exposed trailing edge is the small black gasket at the lens.
  for(const j of [0,keys.length-1]){
    const n:V=[0,0,j?s:-s]
    const a=metal[j],inner=(u:V):V=>[q*(keys[j][1]-.116),u[1],u[2]]
    for(let i=1;i<a.length;i++)sheet(b,j?iron:b.ink,a[i-1],a[i],inner(a[i]),inner(a[i-1]),n)
  }
}

// The stop bar climbs the side of the hatch above the turn and
// reversing lights. Keep clear of the folding cargo step.
function lamp(b:Car,q:number){
  const {fine,mid}=b,s=-1
  const p=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const axis=end(s)
  const guide=(x:number,y:number,w:number,h:number,turn=false)=>{
    const corners=(z:number,d:number)=>[
      p(x-d,y-d,z),p(x+w+d,y-d,z),p(x+w+d,y+h+d,z),p(x-d,y+h+d,z)]
    const lens=corners(2.065,0),seat=corners(2.017,.005)
    const lip=mid?corners(2.057,.004):seat
    const n:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    b.rig.skin(turn?0xffad35:0xff3122,lens,axis[0],turn?9:brake)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      sheet(b,turn?amber:garnet,lens[i],lens[j],lip[j],lip[i],n[i])
      if(mid)sheet(b,coal,lip[i],lip[j],seat[j],seat[i],n[i])
    }
  }
  const height=.704,material=garnet,cheek=.272
  roll(b,b.ink,[
    [s*1.784,.181,cheek-.038,.041,q*.681,height],
    [s*1.931,.18,cheek+.007,.049,q*.68,height],
    [s*2.018,.164,cheek+.003,.047,q*.663,height],
    [s*2.046,.152,cheek-.009,.032,q*.654,height],
  ],true)
  // The upper folded lip covers the pegs of the cassette. Its outer
  // edge meets the cheek, continuous with the painted cowl above.
  const deck=.957
  roll(b,b.ink,[
    [s*1.772,.209,.058,.021,q*.602,deck-.014],
    [s*1.944,.208,.061,.029,q*.636,deck],
    [s*2.026,.186,.046,.024,q*.637,deck-.004],
    [s*2.057,.152,.025,.016,q*.644,deck-.009],
  ],true)
  insert(b,cast,p(.66,height,2.049),axis,.287,2*cheek-.047,.032,.119,.008)
  insert(b,material,p(.661,height,2.053),axis,.256,2*cheek-.069,.024,.101,.006)
  guide(.719,.548,.033,.111)
  guide(.719,.672,.033,.219)
  guide(.564,.491,.18,.028)
  guide(.566,.598,.089,.027,true)
  if(!mid)return
  insert(b,fog,p(.619,.726,2.057),axis,.117,.118,.015,.034,.004)
  for(const y of [.682,.712,.742,.772])
    b.t.beam(flint,p(.571,y,2.058),p(.667,y,2.058),.01,.008)
  if(fine)pin(b,p(.617,.863,2.055),axis,.015,garnet)
  if(fine)for(const d of [-1,1])
    pin(b,p(.782,height+d*(cheek-.077),2.053),axis,.006,steel)
}

// The lower gate folds onto a loading step. Its rear sill has two
// exposed hinges, a dished grip and a wide reinforced skid in Copper.
function hatch(b:Car){
  const {t,mid,fine}=b,axis=end(-1)
  roll(b,b.ink,[
    [-1.714,.816,.307,.033,0,.712],[-1.893,.833,.314,.045,0,.72],
    [-1.955,.808,.316,.053,0,.713],[-2.001,.711,.291,.052,0,.715],
    [-2.025,.507,.267,.032,0,.723],
  ],true)
  insert(b,iron,[0,.498,-2.038],axis,.575,.209,.031,.101,.006)
  insert(b,metal.enamel(0xc8c3aa),[0,.498,-2.045],axis,.447,.169,.01,.042,.005)
  insert(b,seal,[0,.699,-2.036],axis,.394,.089,.015,.065,.006)
  if(!mid)return
  insert(b,cast,[0,.708,-2.042],axis,.344,.049,.012,.052,.005)
  insert(b,flint,[0,.696,-2.049],axis,.268,.024,.008,.032,.003)
  t.beam(iron,[-.466,.931,-2.021],[.466,.931,-2.021],.011,.029)
  t.beam(steel,[-.452,.942,-2.019],[.452,.942,-2.019],.007,.034)
  for(const q of sides){
    const p=(x:number,y:number,d:number):V=>[q*x,y,-d]
    t.beam(steel,p(.327,.456,2.021),p(.327,.341,2.004),.046,.049)
    // Two clevis ears and a sliding pin keep the step on-axis.
    const C=p(.328,.383,2.028)
    const pinAxis:[[number,number,number],V,V]=[[q,0,0],[0,1,0],[0,0,q]]
    t.turn(seal,C,[[-.083,0],[-.083,.034],[-.037,.034],[-.031,.029]],fine?16:8,pinAxis)
    t.turn(flint,C,[[-.031,.029],[.031,.029]],fine?16:8,pinAxis)
    t.turn(seal,C,[[.031,.029],[.037,.034],[.083,.034],[.083,0]],fine?16:8,pinAxis)
    t.beam(iron,p(.464,.47,2.023),p(.466,.934,2.022),.011,.021)
    if(fine){
      pin(b,p(.245,.498,2.037),axis,.012,steel)
      pin(b,p(.398,.838,2.025),axis,.009,cast)
      insert(b,flint,p(.156,.495,2.048),axis,.089,.099,.009,.027,.004)
      type(b,p(.156,.495,2.048),axis,q>0?'EV':'S',.065,.043,white)
      scrub(b,p(.416,.466,2.025),axis,.085,.041,22+q)
    }
  }
}

// The two ends of the rear step carry a scuff cap. Leave the folding
// leaf between them clear for the hinge pivots and the licence tray.
function loadingStep(b:Car,q:number){
  const {t,fine}=b
  const sections=[
    [.44,2.039,.373],[.493,2.057,.396],[.604,2.06,.418],
    [.724,2.053,.425],[.816,2.011,.436],[.86,1.95,.444],
    [.89,1.871,.449],[.897,1.762,.45],
  ]
  const rows=sections.map(([x,z,h])=>{
    const p=(u:number,d:number):V=>[q*x,.228+(h-.228)*u,-z-d]
    return [
      p(0,-.077),p(.053,-.026),p(.176,-.007),p(.257,-.004),
      p(.303,-.017),p(.39,-.021),p(.5,-.005),p(.643,0),p(.773,-.002),
      p(.841,-.006),p(.917,-.015),p(.967,-.036),p(1,-.091),
    ]
  })
  press(b,iron,rows,-q,0,3)
  press(b,seal,rows,-q,3,6)
  press(b,cast,rows,-q,6,10)
  press(b,coal,rows,-q,10,12)
  for(const j of [0,rows.length-1]){
    const a=rows[j],back=(v:V):V=>[v[0],v[1],a[0][2]+.037]
    for(let i=1;i<a.length;i++)
      sheet(b,iron,a[i-1],a[i],back(a[i]),back(a[i-1]),[j?q:-q,0,0])
  }
  const guard=(x:number,y:number,z:number):V=>[q*x,y,-z]
  const skid=[.004,.248,.401,.481].map(x=>{
    const p=(y:number,d:number)=>guard(x,y+.041*x*x,2.049+d)
    return [p(.211,-.124),p(.226,-.031),p(.25,.004),p(.263,.009),
      p(.278,.008),p(.293,0),p(.32,-.012),p(.325,-.053)]
  })
  press(b,iron,skid,-q,0,2)
  press(b,flint,skid,-q,2,5)
  press(b,seal,skid,-q,5,7)
  t.face(skid[0],coal,[-q,0,0])
  t.face(skid.at(-1)!,coal,[q,0,0])
  if(!fine)return
  for(let j=0;j<5;j++){
    const x=.634+.036*j
    t.beam(iron,guard(x,.414,2.027),guard(x,.434,1.952),.011,.018)
  }
  pin(b,guard(.609,.364,2.059),end(-1),.014,seal)
  pin(b,guard(.609,.364,2.062),end(-1),.007,steel)
  for(const x of [.113,.372])pin(b,guard(x,.265+.041*x*x,2.058),end(-1),.008,steel)
}

export function micaEnds(b:Car){
  micaBonnet(b)
  micaLights(b)
  hatch(b)
  for(const s of sides){
    if(s<0)roll(b,iron,[
      [s*1.746,.804,.086,.029,0,.342],[s*1.84,.85,.102,.052,0,.336],
      [s*1.968,.803,.102,.046,0,.338],[s*2.029,.741,.071,.032,0,.341],
      [s*2.05,.639,.041,.018,0,.34],
    ],true)
    const h=micaBadge(s)
    insert(b,b.accent,[0,h,s*2.036],end(s),.293,.133,.027,.117,.009)
    insert(b,orbit,[0,h,s*2.04],end(s),.236,.113,.021,.069,.004)
    if(s<0)for(const q of sides){
      lamp(b,q)
      cheek(b,q)
      if(b.mid)loadingStep(b,q)
    }
  }
}

const blackBase=metal.elastic(0x212525),amber=metal.glass(0xbf652d)

// Short breakaway neck at the corner glass, with a weather boot
// wrapped into the belt and a folding detent under the camera housing.
export function micaMirror(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  roll(b,blackBase,[
    [1.018,.022,.017,.007,s*.894,.952],[1.092,.048,.023,.011,s*.884,.961],
    [1.176,.054,.025,.013,s*.875,.958],[1.236,.025,.016,.008,s*.862,.949],
  ],true)
  t.beam(iron,p(.885,.958,1.143),p(.942,1.059,1.081),.042,.049,mid?.009:0)
  t.pipe(blackBase,p(.941,1.024,1.082),p(.941,1.086,1.082),.032,mid?12:7)
  const c=(a:number,h:number,y:number)=>p(.96+a,1.104+h,1.064+y)
  if(mid){
    t.beam(cast,p(.889,.955,1.154),p(.908,.995,1.119),.061,.066,.008)
    t.pipe(flint,p(.941,1.036,1.082),p(.941,1.049,1.082),.035,12)
  }
  // A tapered cap sits over a distinct electrochromic insert. The
  // front element is a downward-looking proximity camera for the sill.
  roll(b,cast,[
    [.972,.063,.039,.013,s*.957,1.091],[.984,.074,.047,.018,s*.958,1.093],
    [1.037,.076,.046,.022,s*.957,1.094],[1.125,.062,.036,.017,s*.951,1.104],
    [1.168,.041,.027,.013,s*.946,1.109],
  ],true)
  roll(b,b.accent,[
    [.991,.063,.025,.014,s*.959,1.117],[1.02,.073,.03,.017,s*.958,1.123],
    [1.098,.071,.029,.019,s*.954,1.127],[1.147,.061,.025,.012,s*.949,1.126],
    [1.173,.04,.016,.009,s*.946,1.123],
  ],true)
  insert(b,seal,p(.958,1.092,.968),end(-1),.123,.074,.014,.029,mid?.004:0)
  insert(b,fog,p(.958,1.092,.966),end(-1),.111,.062,.011,.021,mid?.003:0)
  if(!mid)return
  const at=c(-.014,-.002,.086)
  t.turn(iron,at,[[0,0],[0,.022],[.026,.022],[.03,.018],[.03,0]],fine?15:9,end(1))
  t.turn(orbit,at,[[.024,0],[.025,.014],[.032,.013],[.034,0]],fine?12:8,end(1))
  t.beam(iron,c(.07,-.003,-.064),c(.061,.001,.072),.018,.014,.003)
  t.beam(amber,c(.075,-.004,-.057),c(.067,.002,.061),.008,.011,.002)
  if(fine){
    t.band(silver,at,.028,.032,.017,.013,.001,14,end(1))
    t.beam(steel,c(.016,.035,-.071),c(-.047,.035,-.071),.005,.01)
    t.pipe(orbit,c(-.014,-.046,.019),c(-.014,-.059,.019),.013,9)
  }
}
