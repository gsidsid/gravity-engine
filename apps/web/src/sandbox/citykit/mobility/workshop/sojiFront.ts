import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { diode } from '../../../motorpool/shop'
import { draw } from '../heavy/pintleKit'
import { flank, front, insert, pin } from '../heavy/form'
import { duct, sheet } from '../motor/die'
import { press, roll } from '../motor/pressingDie'
import { cast, flint, fog, orbit, silver } from './marqueShell'
import { coal, scrub } from './shop'

const amber=metal.glass(0xbd7029)
const argent=metal.turned(0x939690)

// One deep drawing from the foot of the windscreen down to the
// replaceable fascia. The outer stations return around the two lamp
// pockets. Setback comes out of the broad shelf, never the badge land.
function cowl(b:Car){
  const {fine,mid,t}=b
  const stations=[[0,0],[.208,.002],[.536,.011],[.735,.026],[.836,.047],
    [.913,.087],[.965,.169],[.988,.269]]
  if(fine){
    stations.splice(3,0,[.654,.019])
    stations.splice(6,0,[.881,.065])
    stations.splice(8,0,[.946,.123])
    stations.splice(10,0,[.979,.211])
  }
  const plan=[...stations.slice(1).reverse().map(([x,z])=>[-x,z]),...stations]
  const rows=plan.map(([x,d])=>{
    const drop=.022*x*x
    const p=(y:number,z:number,portion=1):V=>[x,y-drop,z-d*portion]
    return [p(.753,2.507,.37),p(.751,2.761),p(.758,2.809),p(.769,2.82),
      p(.782,2.823),p(.839,2.816),p(.862,2.807),p(.889,2.781),
      p(.939,2.661,.86),p(.957,2.597,.66),p(.959,2.576,.625),
      p(.947,2.547,.61),p(.922,2.494,.48),p(.807,2.477,.38)]
  })
  press(b,seal,rows,1,0,2)
  press(b,flint,rows,1,2,3)
  press(b,b.ink,rows,1,3,10)
  press(b,iron,rows,1,10,13)
  for(const row of rows)row.push(row[0])
  press(b,cast,rows,1,13,14)
  for(const s of sides){
    const row=rows[s<0?0:rows.length-1]
    const c:V=[s*.988,.827,2.459]
    for(let j=0;j<14;j++)t.face([c,row[j],row[j+1]],b.accent,[s,0,0])
  }
  // Leave a six millimetre key into the production escutcheon.
  insert(b,b.ink,[0,.825,2.828],front,.154,.105,.019,.065,mid?.008:0)
  if(!mid)return
  // Slots in the defogging plenum and two latches just behind the
  // body-colour lip. Their pitch follows the draw of the shoulder.
  for(const s of sides){
    const lip=(x:number,d:number):V=>[s*x,.953-.024*x*x+d,2.623-.038*x*x]
    t.beam(coal,lip(.036,.002),lip(.741,.002),.017,.041)
    for(const x of [.128,.279,.43,.581]){
      t.beam(flint,lip(x,-.01),lip(x+.028,.009),.013,.038)
      if(fine)for(const u of [.041,.067,.093,.119]){
        const a=lip(x+u,-.001)
        t.beam(seal,a,[a[0],a[1]-.019,a[2]+.071],.012,.013)
      }
    }
    const x=.804*s
    t.beam(iron,[x,.892,2.691],[x,.942,2.508],.022,.016)
    t.box(cast,[x,.922,2.616],[.055,.039,.053],.007)
    t.pipe(steel,[x-.037,.935,2.619],[x+.037,.935,2.619],.01,fine?10:6)
  }
}

// Each lamp cassette contains a projector, a short paired running
// light and a vertical repeater behind one gasket. All three light
// guides finish at the fleet spill plane, exactly 5 mm inboard.
function cassette(b:Car,s:number){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[x*s,y,z]
  const centre=p(.658,.633,2.871)
  if(mid){
    draw(b.rig,front,centre,coal,[
      [-.162,.546,.257,.046],[-.018,.538,.249,.04],
      [-.006,.519,.233,.039,flint],[0,.493,.219,.036,steel],
      [0,.479,.205,.03,iron],[-.025,.462,.193,.027,seal],
      [-.036,.456,.188,.026,orbit]],fine?4:2)
  }else insert(b,coal,p(.658,.633,2.835),front,.548,.26,.043,.158)
  const u=.665,y=.634
  const detail=fine?28:mid?16:10
  t.turn(flint,p(u,y,0),[[2.788,0],[2.788,.091],[2.859,.092],[2.877,.085],
    [2.881,.077],[2.872,.068],[2.839,.063]],detail,front)
  t.turn(fog,p(u,y,0),[[2.832,.069],[2.87,.065],[2.882,.05],[2.888,.029],[2.889,0]],detail,front)
  if(mid){
    t.turn(silver,p(u,y,0),[[2.878,.074],[2.883,.077],[2.882,.081],[2.872,.083]],detail,front)
    for(const h of [.594,.678]){
      insert(b,iron,p(.509,h,2.855),front,.106,.052,.007,.062)
      insert(b,fog,p(.511,h,2.873),front,.092,.031,.004,.038)
    }
    insert(b,amber,p(.835,.634,2.88),front,.068,.151,.017,.067,.009)
  }
  const strip=(x:number,h:number,w:number,a:number,turn=false)=>{
    const r=(k:number,d:number)=>[
      p(x-k,h-k,d),p(x+w+k,h-k,d),p(x+w+k,h+a+k,d),p(x-k,h+a+k,d)]
    const glass=r(0,2.895),seat=r(.004,mid?2.829:2.818)
    b.rig.skin(turn?0xffb459:0xd8f3ff,glass,[0,0,1],turn?9:diode)
    const n:V[]=[[0,-1,0],[s,0,0],[0,1,0],[-s,0,0]]
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      sheet(b,turn?amber:orbit,glass[i],glass[j],seat[j],seat[i],n[i])
    }
  }
  strip(.627,.625,.076,.018)
  strip(.47,.585,.076,.016)
  strip(.47,.67,.076,.016)
  strip(.821,.574,.027,.118,true)
  if(!fine)return
  for(const h of [.539,.728])for(const x of [.447,.869])pin(b,p(x,h,2.865),front,.008,argent)
  t.beam(steel,p(.629,.659,2.884),p(.689,.659,2.883),.005,.011)
  for(let k=0;k<4;k++){
    const h=.583+k*.034
    t.beam(cast,p(.774,h,2.837),p(.797,h+.006,2.85),.011,.04)
  }
}

function jaw(b:Car,s:number){
  const {t,mid,fine}=b
  // The outside corner takes a glancing scrape into the replaceable
  // iron shoe, taking the load off the optical cassette.
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  roll(b,b.accent,[[2.412,.079,.231,.053,s*.919,.656],
    [2.548,.093,.246,.042,s*.945,.64],[2.692,.091,.202,.041,s*.924,.622],
    [2.797,.062,.144,.025,s*.894,.618]],true)
  roll(b,cast,[[2.424,.084,.092,.032,s*.893,.398],[2.658,.127,.097,.044,s*.877,.382],
    [2.796,.138,.076,.036,s*.806,.386],[2.864,.114,.046,.021,s*.674,.391]],true)
  if(!mid)return
  const side=flank(s)
  insert(b,coal,p(1.043,.608,2.564),side,.236,.193,.021,.139,.007)
  insert(b,amber,p(1.049,.681,2.565),side,.175,.023,.006,.046,.003)
  for(let i=0;i<3;i++){
    const y=.549+i*.035
    t.beam(flint,p(1.044,y,2.484),p(1.045,y+.002,2.641),.013,.032)
  }
  // A captive eye and its hinged dust cover. Retaining pins sit
  // behind the forward plane and leave both approach lamps clear.
  const eye=p(.35,.398,2.841)
  t.turn(iron,eye,[[-.079,0],[-.079,.073],[.014,.069],[.033,.061],
    [.033,.048],[.024,.043],[-.003,.04],[-.003,0]],fine?18:10,front)
  t.pipe(steel,p(.304,.4,2.856),p(.394,.4,2.856),.015,fine?12:7)
  if(fine){
    t.pipe(iron,p(.376,.4,2.856),p(.403,.4,2.856),.02,10)
    for(const x of [.514,.807])pin(b,p(x,.451,2.847),front,.011,steel)
    scrub(b,p(.678,.408,2.864),front,.153,.026,s+141)
  }
}

export function sojiFront(b:Car){
  const {mid,fine,t}=b
  // Common transverse subframe for the three interchangeable inserts.
  // The leading edge is tucked behind the optics and caps the sill.
  roll(b,iron,[[2.45,.853,.196,.051,0,.591],[2.603,.957,.193,.061,0,.595],
    [2.762,.937,.181,.052,0,.599],[2.817,.873,.159,.047,0,.602]],true)
  roll(b,coal,[[2.432,.812,.103,.047,0,.388],[2.682,.923,.092,.04,0,.381],
    [2.791,.895,.089,.038,0,.39],[2.847,.858,.079,.022,0,.399]],true)
  cowl(b)
  for(const s of sides){
    cassette(b,s)
    jaw(b,s)
  }
  // Twin folded intake banks feed the floor conditioner. The centre
  // rib houses the alignment camera and its hydrophobic window.
  const level=b.theme==='badlands'?7:5
  for(const s of sides){
    const rib=[[.078,.545],[.101,.509],[.332,.502],[.37,.538],[.37,.739],[.078,.739]]
    duct(b,1,rib.map(([x,y])=>[s*x,y]),flint,level,.031)
  }
  insert(b,cast,[0,.624,2.865],front,.131,.223,.023,.102,mid?.008:0)
  const ca:V=[0,.674,2.852]
  t.turn(iron,ca,[[-.019,.054],[.016,.054],[.031,.047],[.027,.036],[.014,.031]],fine?24:12,front)
  t.turn(orbit,ca,[[.011,.04],[.028,.027],[.033,0]],fine?18:10,front)
  if(!mid)return
  insert(b,seal,[0,.403,2.852],front,.441,.112,.016,.132,.011)
  insert(b,flint,[0,.401,2.863],front,.394,.072,.008,.028,.004)
  if(fine){
    for(const x of [-.154,.154])pin(b,[x,.402,2.863],front,.009,steel)
    t.pipe(steel,[-.023,.699,2.875],[-.006,.699,2.875],.005,8)
    scrub(b,[0,.361,2.852],front,.302,.018,93)
  }
}
