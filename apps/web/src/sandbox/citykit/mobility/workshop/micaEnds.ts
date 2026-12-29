import { type Car,iron,seal,sides,steel,alloy } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake,diode } from '../../../motorpool/shop'
import { end,insert,pin } from '../heavy/form'
import { press,roll } from '../motor/pressingDie'
import { sheet } from '../motor/die'
import { cast,flint,fog,orbit,silver } from './marqueShell'
import { coal,garnet,scrub,type } from './shop'
import { micaBadge } from './micaPlan'

const resin=metal.glass(0xbf652d),white=metal.cord(0xb0b9b4)

// An optical cassette leaves the side of the car through a separate
// pressed cheek. The old marker stuck out beyond the wing. The light
// guide now turns with the fender and sits below the rubbed guard.
function cheek(b:Car,s:number,q:number){
  const rear=s<0
  const rows=[
    [1.705,.887,.228,.183,.19],[1.774,.896,.225,.197,.77],
    [1.849,.893,.218,.222,.99],[1.912,.877,.207,.231,1],
    [1.967,.86,.193,.231,1],[2.012,.836,.18,.218,.88],
    [2.046,.805,.166,.193,.38],[2.054,.784,.156,.182,.15],
  ]
  const keys=b.fine?rows:b.mid?rows.filter((_,j)=>j!==2):[rows[0],rows[2],rows[4],rows[6],rows[7]]
  const metal=keys.map(([z,x,lower,upper,k])=>{
    const h=(rear?.624:.621)-.016*(z-1.705)
    const top=upper+(rear?.093:0)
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
  const hand=-s*q,guide=rear?garnet:resin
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

// Both fibre strips sit on the stock stop and turn datum in Z. The
// front guides fold into low asymmetric steps. The hatch markers are
// much taller because vans are usually seen behind another vehicle.
function lamp(b:Car,s:number,q:number){
  const {t,fine,mid}=b,back=s<0
  const p=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const axis=end(s)
  const guide=(x:number,y:number,w:number,h:number,turn=false)=>{
    const corners=(z:number,d:number)=>[
      p(x-d,y-d,z),p(x+w+d,y-d,z),p(x+w+d,y+h+d,z),p(x-d,y+h+d,z)]
    const lens=corners(2.065,0),seat=corners(2.017,.005)
    const lip=mid?corners(2.057,.004):seat
    const n:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    b.rig.skin(turn?0xffad35:back?0xff3122:0xd8f6f7,lens,axis[0],turn?9:back?brake:diode)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      sheet(b,turn?resin:back?garnet:flint,lens[i],lens[j],lip[j],lip[i],n[i])
      if(mid)sheet(b,coal,lip[i],lip[j],seat[j],seat[i],n[i])
    }
  }
  const height=back?.704:.664
  const material=back?garnet:orbit
  const cheek=back?.272:.209
  roll(b,b.ink,[
    [s*1.784,.181,cheek-.038,.041,q*.681,height],
    [s*1.931,.18,cheek+.007,.049,q*.68,height],
    [s*2.018,.164,cheek+.003,.047,q*.663,height],
    [s*2.046,.152,cheek-.009,.032,q*.654,height],
  ],true)
  // The upper folded lip covers the pegs of the cassette. Its outer
  // edge meets the cheek, continuous with the painted cowl above.
  const deck=back?.957:.846
  roll(b,b.ink,[
    [s*1.772,.209,.058,.021,q*.602,deck-.014],
    [s*1.944,.208,.061,.029,q*.636,deck],
    [s*2.026,.186,.046,.024,q*.637,deck-.004],
    [s*2.057,.152,.025,.016,q*.644,deck-.009],
  ],true)
  insert(b,cast,p(.66,height,2.049),axis,.287,2*cheek-.047,.032,.119,.008)
  insert(b,material,p(.661,height,2.053),axis,.256,2*cheek-.069,.024,.101,.006)
  if(back){
    guide(.719,.548,.033,.111)
    guide(.719,.672,.033,.219)
    guide(.564,.491,.18,.028)
    guide(.566,.598,.089,.027,true)
    if(mid){
      insert(b,fog,p(.619,.726,2.057),axis,.117,.118,.015,.034,.004)
      for(const y of [.682,.712,.742,.772])
        b.t.beam(flint,p(.571,y,2.058),p(.667,y,2.058),.01,.008)
      if(fine)pin(b,p(.617,.863,2.055),axis,.015,garnet)
    }
  }else{
    guide(.575,.527,.022,.204)
    guide(.58,.759,.157,.021)
    guide(.661,.533,.089,.025,true)
    const c=p(.696,.66,2.017)
    t.turn(iron,c,[[-.048,0],[-.048,.071],[.039,.069],[.042,.058],[.031,.051],[.031,0]],fine?22:mid?12:8,axis)
    t.turn(fog,c,[[.024,0],[.024,.05],[.038,.041],[.044,.015],[.044,0]],fine?20:mid?10:8,axis)
    if(fine){
      t.band(steel,c,.036,.04,.063,.057,.002,18,axis)
      t.beam(alloy,p(.669,.673,2.058),p(.717,.673,2.061),.004,.004)
    }
  }
  if(!mid)return
  if(fine)for(const d of [-1,1])
    pin(b,p(.782,height+d*(cheek-.077),2.053),axis,.006,steel)
}

// Shallow clamshell over the cowl. A sealed charge flap takes the
// place of an upper grille. The traction cooling intake is below it.
function nose(b:Car){
  const {t,mid,fine}=b,axis=end(1)
  roll(b,b.ink,[
    [1.443,.786,.038,.021,0,.944],[1.559,.812,.057,.031,0,.931],
    [1.699,.823,.067,.039,0,.893],[1.856,.812,.078,.047,0,.832],
    [1.933,.781,.082,.046,0,.796],[1.996,.672,.071,.038,0,.764],
    [2.014,.491,.053,.027,0,.751],
  ],true)
  roll(b,b.ink,[
    [1.765,.689,.211,.037,0,.606],[1.94,.628,.201,.053,0,.611],
    [2.007,.543,.191,.044,0,.604],[2.029,.501,.162,.026,0,.593],
  ],true)
  insert(b,coal,[0,.457,2.038],axis,.963,.142,.032,.151,.011)
  insert(b,seal,[0,.456,2.042],axis,.912,.104,.023,.071,.004)
  if(!mid)return
  insert(b,b.accent,[0,.612,2.034],axis,.32,.139,.027,.077,.007)
  insert(b,b.ink,[0,.611,2.038],axis,.293,.119,.02,.066,.005)
  t.beam(iron,[-.047,.646,2.037],[.045,.646,2.037],.019,.012)
  for(const q of sides){
    t.beam(iron,[q*.311,.859,1.924],[q*.36,.978,1.588],.012,.012)
    for(const y of [.429,.457,.485])t.beam(flint,[q*.009,y,2.045],[q*.422,y,2.045],.011,.021)
    if(fine){
      for(let i=0;i<4;i++){
        const x=q*(.088+i*.093)
        t.beam(cast,[x,.41,2.043],[x,.502,2.047],.012,.017)
      }
      pin(b,[q*.333,.591,2.029],axis,.02,flint)
      for(let j=0;j<3;j++){
        const x=q*(.336+.065*j)
        t.beam(iron,[x,.985,1.523],[x,.968,1.645],.017,.018)
      }
    }
  }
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

export function micaEnds(b:Car){
  nose(b)
  hatch(b)
  for(const s of sides){
    roll(b,iron,[
      [s*1.746,.804,.086,.029,0,.342],[s*1.84,.85,.102,.052,0,.336],
      [s*1.968,.803,.102,.046,0,.338],[s*2.029,.741,.071,.032,0,.341],
      [s*2.05,.639,.041,.018,0,.34],
    ],true)
    const h=micaBadge(s)
    insert(b,b.accent,[0,h,s*2.036],end(s),.293,.133,.027,.117,.009)
    insert(b,orbit,[0,h,s*2.04],end(s),.236,.113,.021,.069,.004)
    for(const q of sides){
      lamp(b,s,q)
      cheek(b,s,q)
      if(b.mid){
        const p=(x:number,y:number,d:number):V=>[q*x,y,s*d]
        b.t.beam(seal,p(.524,.355,2.025),p(.82,.336,1.918),.075,.057)
        b.t.beam(b.theme==='badlands'?flint:cast,p(.538,.356,2.041),p(.774,.34,1.953),.038,.042)
        if(b.fine)pin(b,p(.606,.335,2.05),end(s),.015,seal)
      }
    }
  }
}

// Narrow silicon camera heads leave enough room for both curbside
// mirrors on the shared charging cradle. Both run through one stalk.
export function micaMirror(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const root=p(.857,.953,1.161),arm=p(.943,1.071,1.115)
  t.beam(iron,root,arm,.041,.048,mid?.009:0)
  t.beam(blackBase,p(.835,.924,1.23),p(.903,.963,1.111),.06,.065,mid?.011:0)
  roll(b,b.accent,[
    [1.016,.061,.031,.016,s*.95,1.093],[1.054,.072,.041,.026,s*.949,1.097],
    [1.134,.063,.042,.019,s*.941,1.102],[1.169,.043,.027,.013,s*.937,1.106],
  ],true)
  insert(b,orbit,p(.948,1.093,1.009),end(-1),.097,.051,.014,.038,.004)
  if(!mid)return
  const at=p(.964,1.093,1.028)
  t.turn(fog,at,[[-.012,0],[-.012,.018],[.025,.019],[.03,.011],[.031,0]],fine?12:8,end(-1))
  if(fine){
    t.band(silver,at,.017,.025,.021,.017,.002,12,end(-1))
    t.beam(steel,p(.997,1.086,1.16),p(1.018,1.087,1.083),.007,.009)
  }
}
const blackBase=metal.elastic(0x212525)
