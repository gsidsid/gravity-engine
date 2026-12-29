import { type Car, seal, sides, steel, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake, diode } from '../../../motorpool/shop'
import { end, flank, insert, pin, shell } from '../heavy/form'
import { frame } from '../heavy/chassis'
import { wheels } from '../motor/wheels'
import { roll } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast, flint, fog, paint, silver } from './marqueShell'
import { coal, garnet, latch, scrub, type } from './shop'
import { h82Ink,h82Badge } from './h82Plan'
import { h82Cab } from './h82Cab'
import { cradle } from './h82Cradle'

const yellow=paint(0xb48d4a,.384),guide=metal.glass(0xb85727)

// The twin-head optics are fed from the running chassis. The light
// guides terminate exactly at its optical plane and fold into steel,
// preserving the view from the adjacent overtaking lane.
function optics(b:Car,s:number,q:number){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const f=end(s),m=s<0?garnet:fog
  if(mid){
    insert(b,cast,p(.743,.695,3.196),f,.598,.298,.045,.181,.019)
    insert(b,steel,p(.749,.696,3.198),f,.532,.239,.016,.071,.009)
    insert(b,coal,p(.749,.696,3.203),f,.511,.209,.013,.031)
  }else t.box(coal,p(.749,.696,3.14),[.563,.249,.125])
  const light=(x:number,y:number,w:number,h:number,turn=false)=>{
    const corners=(d:number,z:number)=>[p(x-d,y-d,z),p(x+w+d,y-d,z),p(x+w+d,y+h+d,z),p(x-d,y+h+d,z)]
    const all=corners(0,3.215),back=corners(.006,3.177)
    b.rig.skin(turn?0xffb64e:s>0?0xe2f8f9:0xf53826,all,f[0],turn?9:s>0?diode:brake)
    const out:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      sheet(b,turn?guide:m,all[i],all[j],back[j],back[i],out[i])
    }
  }
  light(.538,s>0?.643:.653,s>0?.203:.319,s>0?.036:.046)
  light(s>0?.79:.616,s>0?.711:.716,s>0?.085:.241,.036)
  light(.907,.643,.047,.104,true)
  if(!mid)return
  if(s>0)for(const x of [.596,.689]){
    const c=p(x,.734,3.184)
    t.turn(iron,c,[[-.025,0],[-.024,.044],[.024,.048],[.029,.041],[.015,.034]],fine?16:9,f)
    t.turn(fog,c,[[.013,.036],[.024,.029],[.03,0]],fine?16:8,f)
  }else{
    insert(b,garnet,p(.562,.722,3.208),f,.051,.047,.004,.02)
  }
  if(fine)for(const x of [.531,.963])pin(b,p(x,.785,3.198),f,.007,silver)
}

// Rated recovery rail. The strip and the registration tray are the only
// paintable dies on this beam. Their projected centres share the H82's
// cold-freight gauge, even when the separate bumper shoes fall away.
const ceramic=metal.enamel(0xdfc596)
function transom(b:Car){
  const {t,mid,fine}=b,f=end(-1)
  insert(b,seal,[0,.498,-3.164],f,.551,.217,.026,.088,mid?.011:0)
  insert(b,metal.enamel(0xc8be9c),[0,.498,-3.18],f,.468,.186,.009,.042,mid?.003:0)
  // An upturned stainless edge sheds wash water clear of the two lamp
  // connectors. The little plate lamps face down inside their hoods.
  t.beam(steel,[-.979,1.049,-3.147],[.979,1.049,-3.147],.039,.073,mid?.006:0)
  for(const q of sides){
    const p=(x:number,y:number,z:number):V=>[q*x,y,-z]
    if(mid)insert(b,flint,p(.834,.456,3.188),f,.383,.157,.016,.069,.006)
    insert(b,ceramic,p(.834,.456,3.196),f,.321,.135,.009,mid?.023:.068,mid?.003:0)
    // Narrow outboard red position lamps, clear of the primary stop optics.
    t.box(iron,p(.903,.985,3.156),[.209,.066,.073],mid?.009:0)
    const lamp=[p(.827,.971,3.199),p(.98,.971,3.199),p(.98,.998,3.199),p(.827,.998,3.199)]
    b.rig.skin(0xd43223,lamp,f[0],brake)
    const bed=[p(.822,.966,3.187),p(.985,.966,3.187),p(.985,1.003,3.187),p(.822,1.003,3.187)]
    const out:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      sheet(b,garnet,lamp[i],lamp[j],bed[j],bed[i],out[i])
    }
    if(!mid)continue
    t.box(flint,p(.148,.616,3.167),[.124,.043,.08],.006)
    t.box(seal,p(.148,.597,3.189),[.104,.012,.029])
    const tag=[p(.106,.589,3.18),p(.19,.589,3.18),p(.19,.589,3.197),p(.106,.589,3.197)]
    b.rig.skin(0xecf2dd,tag,[0,-1,0],diode)
    sheet(b,fog,tag[2],tag[3],p(.106,.596,3.2),p(.19,.596,3.2),f[0])
    sheet(b,fog,tag[0],tag[1],p(.19,.596,3.178),p(.106,.596,3.178),[0,0,1])
    // Folded webs sit directly behind the skid runner ends. A lashing
    // pin can be driven out from the back without removing the stop lamp.
    t.beam(cast,p(.405,.606,3.145),p(.457,1.048,3.145),.062,.098,.011)
    t.beam(steel,p(.38,.617,3.185),p(.429,1.038,3.185),.023,.022)
    t.pipe(iron,p(.454,.949,3.124),p(.454,.949,3.187),.065,fine?16:9)
    t.pipe(steel,p(.454,.949,3.173),p(.454,.949,3.202),.041,fine?12:8)
    if(fine){
      t.box(iron,p(.148,.595,3.203),[.117,.018,.009])
      pin(b,p(.239,.523,3.164),f,.011,silver)
      for(const x of [.659,1.008])pin(b,p(x,.455,3.188),f,.009,steel)
      insert(b,coal,p(.913,.915,3.162),f,.219,.032,.006,.049)
      t.pipe(coal,p(.454,.949,3.192),p(.454,.949,3.204),.022,6)
      scrub(b,p(.361,1.05,3.184),f,.256,.015,37+q)
    }
  }
}

function fascia(b:Car,s:number){
  const {t,mid,fine}=b,f=end(s)
  shell(b,s<0?iron:b.ink,[[2.846,1.052,.381,1.101,.094,.063],[2.969,1.126,.347,1.119,.083,.044],
    [3.072,1.128,.351,1.111,.093,.059],[3.152,1.038,.389,1.093,.078,.034]],
    [0,0,0],f,[coal,flint,cast,cast,iron,cast,cast,flint])
  const h=h82Badge(s)
  insert(b,cast,[0,h,s*3.169],f,.404,.136,.017,.122,mid?.007:0)
  insert(b,iron,[0,h,s*3.177],f,.322,.098,.009,.051,mid?.004:0)
  if(s>0){
    roll(b,b.ink,[[2.829,.943,.076,.019,-.03,1.188],[3.014,.941,.103,.036,-.037,1.162],
      [3.116,.859,.057,.019,-.027,1.133],[3.141,.783,.047,.018,-.011,1.135]],true)
    insert(b,seal,[0,.742,3.166],f,.836,.409,.052,.073,mid?.011:0)
    if(mid)for(let j=0;j<5;j++){
      const y=.604+.064*j
      t.beam(flint,[-.378,y,3.167],[.378,y,3.167],.029,.033)
      if(fine)t.beam(silver,[-.368,y+.01,3.181],[.368,y+.01,3.181],.006,.009)
    }
  }else transom(b)
  for(const q of sides){
    const p=(x:number,y:number,z:number):V=>[q*x,y,s*z]
    optics(b,s,q)
    if(!mid)continue
    roll(b,iron,[[s*2.899,.122,.086,.021,.979*q,.464],
      [s*3.074,.231,.082,.022,.873*q,.46],[s*3.181,.245,.061,.018,.791*q,.466]],true)
    if(s>0)insert(b,yellow,p(.855,.929,3.168),f,.271,.029,.007,.08)
    t.beam(steel,p(.35,.398,3.099),p(.362,.422,3.188),.061,.051,.013)
    t.pipe(cast,p(.307,.415,3.179),p(.413,.415,3.179),.031,fine?12:7)
    if(fine){
      t.pipe(iron,p(.324,.415,3.179),p(.388,.415,3.179),.034,12)
      if(s>0){
        t.beam(flint,p(.679,.479,3.18),p(.937,.474,3.18),.021,.013)
        scrub(b,p(.766,.445,3.181),f,.176,.023,s+21*q)
      }
    }
  }
}

// The service trench between bogie and leading axle carries two cold
// battery drawers, the boarding step and a guarded pneumatic return.
function power(b:Car,s:number){
  const {mid,fine,t}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const f=flank(s)
  const endZ=s<0?.692:1.339,z=(endZ-.346)*.5
  t.box(coal,p(.655,.684,z),[.763,.527,endZ+.346],mid?.042:0)
  t.box(cast,p(1.016,.705,z),[.123,.399,endZ+.298],mid?.032:0)
  t.beam(flint,p(1.071,.378,-.412),p(1.071,.378,endZ+.014),.082,.079,mid?.013:0)
  for(const h of [-.25,endZ-.089])
    t.beam(iron,p(.729,.493,h),p(1.066,.377,h),.068,.071)
  if(!mid)return
  const wide=endZ+.167
  insert(b,iron,p(1.096,.737,z),f,wide,.248,.016,.068,.009)
  for(const l of [-.293,endZ-.056]){
    t.box(flint,p(1.079,.699,l),[.071,.452,.081],.009)
    if(fine)for(const k of [.537,.867])pin(b,p(1.1145,k,l),f,.013,silver)
  }
  latch(b,p(1.109,.731,z-.14),f)
  if(s>0)type(b,p(1.096,.749,z+.306),f,'450 V',.281,.067,silver)
  if(fine){
    scrub(b,p(1.11,.373,z+.123),f,.437,.038,73+s)
    t.beam(steel,p(1.064,.524,-.214),p(1.064,.524,endZ-.093),.021,.047)
  }
}

export function h82(car:Car,panels=false){
  if(car.model!==5)throw Error('H82 requires a tandem rear bogie')
  const b={...car,ink:paint(h82Ink,.344),accent:yellow,livery:flint}
  if(!panels){
    frame(b)
    wheels(b)
  }
  for(const s of sides){
    fascia(b,s)
    power(b,s)
  }
  h82Cab(b)
  cradle(b)
}
