import { type Car, seal, iron, steel, sides, alloy } from '../../../urban/fleet/schedule'
import { type V, type Coating, Y } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { end, front as longitudinal, insert, pin } from '../heavy/form'
import { type Frame, rib } from '../motor/monocoque'
import { roll, press } from '../motor/pressingDie'
import { black, sheet, mix } from '../motor/die'
import { flint, silver, orbit, cast } from './marqueShell'
import { coal, nickel } from './shop'
import { coupeBadge } from './coupePlan'
import { optics } from './coupeOptics'

// A double draw from the cowl with a pair of narrow pressure outlets.
// The underside of each return is dark through the real gap underneath
// the louvres. Stock and registration numbers are kept off the bonnet.
function lid(b:Car,frame:Frame,q:number){
  const {mid,fine,t}=b
  const profile=[
    [1.237,.018,.375],[1.318,.037,.361],[1.411,.052,.343],
    [1.567,.059,.322],[1.737,.053,.311],[1.899,.047,.291],
    [1.964,.038,.281],[2.028,.029,.274],[2.075,.009,.267],
    [2.139,-.019,.265],[2.157,-.043,.262],
  ]
  const rows=profile.map(([z,raise,x])=>{
    const [,,,,,w,h]=rib(frame,z)
    const d=h+raise,p=(u:number,y:number):V=>[u*q,y,z]
    const slot=z>2.028?d-.018:Math.max(h+.006,d-.023)
    return [p(0,d-.005),p(x-.041,d-.008),p(x,d-.011),p(x+.023,slot),
      p(x+.124,slot+.001),p(x+.155,d-.007),p(x+.195,d),
      p(w-.042,d-.002),p(w-.031,d-.007),p(w-.023,d-.01),
      p(w+.001,Math.min(d-.027,h-.014))]
  })
  const shell=fine?rows:rows.filter((_,i)=>i!==2&&i!==6)
  press(b,b.ink,shell,q,0,2)
  press(b,mid?coal:b.ink,shell,q,2,4)
  press(b,b.ink,shell,q,4,8)
  press(b,seal,shell,q,8,9)
  press(b,b.ink,shell,q,9,10)
  for(const i of [0,rows.length-1]){
    const row=rows[i]
    const floor=(p:V):V=>[p[0],row.at(-1)![1]-.003,p[2]]
    for(let j=1;j<row.length;j++)sheet(b,cast,row[j-1],row[j],floor(row[j]),floor(row[j-1]),[0,0,i?1:-1])
  }
  if(!mid)return
  const at=(i:number,k:number,u:number,h:number):V=>{
    const next=(j:number)=>mix(rows[j][3],rows[j][4],u)
    const p=mix(next(i),next(i+1),k)
    return [p[0],p[1]+h,p[2]]
  }
  for(const i of [1,2]){
    const count=fine?i===1?3:5:2
    for(let j=0;j<count;j++){
      const a=j/count,k=(j+.635)/count
      const p=at(i,a,-.064,.011),r=at(i,a,1.045,.011)
      sheet(b,flint,p,r,at(i,k,1.045,-.004),at(i,k,-.064,-.004),Y)
      sheet(b,iron,p,r,at(i,a,1.045,-.003),at(i,a,-.064,-.003),[0,0,-1])
    }
  }
  if(fine){
    const rain=rows[1]
    t.beam(steel,rain[7],rows[2][7],.005,.006)
    t.pipe(black,[q*.224,.813,1.299],[q*.224,.848,1.299],.011,10,.014)
  }
}

// Draw the outboard shoulder around the lamp carrier, over the end of
// the intrusion bar. Its outboard return doubles as the duct's cheek.
function corners(b:Car,q:number){
  roll(b,b.ink,[
    [1.925,.061,.225,.033,q*.829,.42],[1.991,.084,.234,.053,q*.809,.417],
    [2.063,.086,.233,.046,q*.801,.407],[2.104,.053,.197,.028,q*.818,.394],
    [2.133,.022,.119,.015,q*.843,.346],
  ])
  roll(b,b.ink,[
    [-1.933,.058,.29,.048,q*.83,.505],[-2.012,.067,.284,.037,q*.814,.501],
    [-2.085,.076,.24,.033,q*.802,.501],[-2.127,.059,.207,.028,q*.797,.476],
    [-2.159,.022,.155,.018,q*.812,.446],
  ])
  roll(b,coal,[
    [-1.991,.809,.064,.024,0,.261],[-2.122,.79,.067,.016,0,.264],
    [-2.158,.717,.054,.014,0,.26],
  ].map(([z,w,h,r,,y]):[number,number,number,number,number,number]=>[z,.389*w,h,r,q*w*.618,y]))
}

// Cold air is taken below the optical carrier. The formed mouth rolls
// back to the actual radiator. The outer passages feed the brake discs.
function mouth(b:Car,q:number){
  const {t,mid,fine}=b
  const front=(x:number,y:number,z:number):V=>[q*x,y,z]
  const lip=[[.027,.216],[.463,.217],[.622,.344],[.477,.447],
    [.256,.484],[.026,.458]]
  const row=(k:number,z:number)=>lip.map(([x,y])=>
    front(.298+(x-.298)*k,.342+(y-.342)*k,z-.038*x*x))
  let last=row(1.082,2.108)
  function form(m:Coating,k:number,z:number,toward:number){
    const next=row(k,z)
    for(let j=0;j<next.length;j++){
      const l=(j+1)%next.length
      const n:V=toward?[q*(last[l][1]-last[j][1])*toward,
        q*(last[j][0]-last[l][0])*toward,0]:[0,0,1]
      sheet(b,m,last[j],last[l],next[l],next[j],n)
    }
    last=next
  }
  form(b.ink,1.013,2.194,1)
  form(black,.922,2.197,0)
  form(iron,.845,2.155,-1)
  t.face(last,seal,[0,0,1])
  if(!mid)return
  for(let i=0;i<(fine?7:4);i++){
    const h=.252+i*(fine?.028:.052)
    const x=.549-1.185*Math.abs(h-.344)
    const l=front(.054,h,2.147),r=front(x,h,2.14)
    const a=front(.054,h-.013,2.167),c=front(x,h-.013,2.159)
    sheet(b,i===0?flint:cast,l,r,c,a,Y)
    sheet(b,coal,a,c,front(x,h-.018,2.144),front(.054,h-.018,2.144),[0,-1,0])
  }
  if(fine)for(let i=0;i<9;i++){
    const x=.073+i*.044
    t.beam(iron,front(x,.243,2.148),front(x,.438-.061*x,2.159),.007,.009)
  }
  // Brake air curtain. The blade stands well inside the crash beam ends.
  const path=[front(.667,.255,2.178),front(.812,.252,2.138),
    front(.849,.47,2.116),front(.732,.49,2.168)]
  const back=path.map(([x,y,z]):V=>[x,y,z-.084])
  sheet(b,seal,path[0],path[1],path[2],path[3],[q,0,1])
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    sheet(b,iron,path[i],path[j],back[j],back[i],i%2?[i===1?q:-q,0,0]:[0,i===2?1:-1,0])
  }
  for(let i=0;i<3;i++){
    const u=.199+i*.247
    const p=mix(path[0],path[3],u),c=mix(path[1],path[2],u)
    t.beam(i===2?silver:flint,p,c,.011,.018)
  }
}

// A short ducktail is the moving hatch's blade. Its two slotted
// extraction panels sit above separate drive electronics, under the
// trailing edge of the glass. The fixed skirt seals against the diffuser.
function tail(b:Car,q:number){
  const {t,mid,fine}=b
  const rows=[
    [-2.154,.827,.877,.693],[-2.142,.851,.914,.741],
    [-2.091,.864,.928,.767],[-2.033,.875,.941,.779],
    [-1.94,.852,.947,.768],[-1.782,.811,.942,.778],[-1.681,.776,.919,.745],
  ].map(([z,x,y,w])=>{
    const p=(u:number,h:number):V=>[q*u,y+h,z]
    return [p(0,-.012),p(.094,-.011),p(.116,-.017),p(w*.863,-.019),
      p(w-.031,.002),p(w,0),p(x,-.031),p(x+.008,-.101)]
  })
  press(b,black,rows,q,0,2)
  press(b,b.ink,rows,q,2,7)
  for(const i of [0,6]){
    const row=rows[i]
    for(let j=1;j<row.length;j++){
      const l=row[j-1],r=row[j]
      const down=(p:V):V=>[p[0],row[7][1]-.012,p[2]]
      sheet(b,iron,l,r,down(r),down(l),[0,0,i?1:-1])
    }
  }
  const plane=end(-1)
  insert(b,black,[q*.547,.407,-2.162],plane,.481,.156,.017,.106,mid?.008:0)
  if(!mid)return
  for(let i=0;i<3;i++){
    const a=3+i,l=rows[a],r=rows[a+1]
    const x=mix(l[2],r[2],.044),y=mix(l[3],r[3],.044)
    const p=mix(l[2],r[2],.937),w=mix(l[3],r[3],.937)
    const pt=(u:V,h:number):V=>[u[0],u[1]+h,u[2]]
    sheet(b,seal,pt(x,.004),pt(y,.004),pt(w,.004),pt(p,.004),Y)
    for(let j=0;j<(fine?10:5);j++){
      const u=(j+.147)/(fine?10:5)
      const a=pt(mix(x,y,u),.016),c=pt(mix(p,w,u),.018)
      const k=pt(mix(x,y,u+.019),.016),l=pt(mix(p,w,u+.019),.018)
      const d=pt(mix(x,y,u+.044),-.006),e=pt(mix(p,w,u+.044),-.006)
      sheet(b,steel,a,c,l,k,Y)
      sheet(b,flint,k,l,e,d,[q,1,0])
      sheet(b,coal,a,c,pt(c,-.026),pt(a,-.025),[-q,0,0])
    }
  }
  const count=fine?12:5
  for(let i=0;i<count;i++){
    const x=q*(.346+i*.409/(count-1))
    t.beam(flint,[x,.358,-2.154],[x+.012*q,.455,-2.177],.012,.013)
  }
  if(fine){
    insert(b,orbit,[q*.687,.742,-2.184],plane,.063,.022,.007,.092)
    pin(b,[q*.351,.469,-2.1625],plane,.008)
  }
}

function fascia(b:Car,s:number){
  const {mid,fine,t}=b
  const front=s>0
  const axis=end(s)
  const p=(x:number,y:number,d:number):V=>[x,y,d*s]
  // Continuous sacrificial rail. The corners turn into formed wings
  // with a 45° tuck below the pressure sill. Keep the splitter above
  // the undertray and the plate clear of the tow lug.
  roll(b,b.ink,front?[
    [1.947,.844,.23,.052,0,.414],[2.016,.855,.247,.063,0,.426],
    [2.105,.797,.243,.077,0,.422],[2.142,.721,.234,.084,0,.417],
  ]:[
    [-1.939,.858,.281,.077,0,.482],[-2.03,.864,.298,.072,0,.495],
    [-2.09,.826,.279,.097,0,.506],[-2.13,.728,.261,.084,0,.514],
  ])
  roll(b,black,[
    [s*1.957,.864,.053,.019,0,.185],[s*2.101,.882,.045,.014,0,.177],
    [s*2.17,.734,.035,.011,0,.178],[s*2.192,.58,.017,.009,0,.169],
  ])
  if(!front){
    // Thin deck between the bumper and the underside of the hatch.
    roll(b,coal,[[-1.941,.848,.106,.018,0,.753],[-2.088,.861,.104,.027,0,.767],
      [-2.165,.767,.067,.017,0,.786]])
    insert(b,seal,p(0,.452,2.167),axis,.517,.209,.024,.117,mid?.009:0)
    insert(b,metal.enamel(0xd4d0bb),p(0,.452,2.176),axis,.456,.17,.009,.029,mid?.004:0)
    if(mid)for(const q of sides){
      insert(b,iron,p(q*.147,.551,2.184),axis,.078,.023,.005,.044)
      if(fine)pin(b,p(q*.241,.473,2.169),axis,.008,alloy)
    }
    if(fine){
      insert(b,cast,p(0,.564,2.187),axis,.073,.042,.011,.049,.005)
      t.pipe(orbit,p(0,.564,2.184),p(0,.564,2.195),.011,12)
    }
  }
  insert(b,front?b.ink:coal,p(0,coupeBadge(s),front?2.182:2.178),axis,
    front?.401:.402,front?.163:.141,.034,.152,mid?.013:0)
  if(mid)for(const q of sides){
    if(front)t.beam(nickel,p(q*.054,.647,2.18),p(q*.166,.639,2.181),.008,.009)
    else for(const x of [.253,.508,.712]){
      const h=x>.65?.084:.072
      t.loft(flint,[[-2.182,.009,h*.521,.004,q*x,.2],[-2.151,.014,h,.005,q*x,.212],
        [-2.031,.013,h*.886,.006,q*x,.215],[-1.981,.009,h*.671,.003,q*x,.207]],[0,0,0],longitudinal)
    }
  }
}

export function coupeEnds(b:Car,frame:Frame){
  for(const s of sides){
    fascia(b,s)
    corners(b,s)
    for(const q of sides)optics(b,s,q)
    lid(b,frame,s)
    mouth(b,s)
    tail(b,s)
  }
}
