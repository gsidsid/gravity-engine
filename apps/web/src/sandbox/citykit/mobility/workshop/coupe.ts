import { type Car, sides, seal, steel, iron } from '../../../urban/fleet/schedule'
import { type V, sub, mul } from '../../../vessel/geometry'
import { type Frame, type Rib, monocoque, rib } from '../motor/monocoque'
import { type Post, glasshouse } from '../motor/glasshouse'
import { press } from '../motor/pressingDie'
import { sheet, mix, black } from '../motor/die'
import { insert, flank, pin } from '../heavy/form'
import { repeater, paint, silver, cast, flint } from './marqueShell'
import { coal, nickel } from './shop'
import { coupeRails, coupeInk, coupeHalf, coupeHeight } from './coupePlan'
import { coupeEnds } from './coupeEnds'
import { coupeWheels } from './coupeWheels'

// The short car keeps the production rack, axle centres and wells. Its
// windshield starts directly over the rack. A high rear spring pocket
// gives way to a short glazed liftback and a flat load sill over the drive.
const posts:Post[]=coupeRails.map(([foot,,,z,y,x])=>[foot,z,x,y])
const slot=(i:number,bottom:number,heel:number,crown:number,y:number,dip:number):Rib=>{
  const [z,h,x]=coupeRails[i]
  return [z,bottom,heel,crown,y,x,h+.011,dip]
}
const frame:Frame={
  rear:posts[0][0],front:posts[3][0],arch:.381,welt:.028,
  ribs:[
    [-2.034,.188,.836,.843,.821,.709,.877,0],
    [-1.978,.177,.868,.884,.839,.737,.896,.009],
    [-1.919,.162,.881,.908,.851,.743,.91,0],
    slot(0,.151,.867,.936,.867,0),
    [-1.51,.151,.859,.938,.875,.757,.917,0],
    slot(1,.148,.865,.921,.814,0),
    [-1.101,.146,.869,.916,.797,.773,.842,0],
    [-.864,.146,.872,.909,.771,.776,.811,.04],
    slot(2,.145,.878,.896,.751,.062),
    [.064,.142,.87,.891,.731,.772,.786,.076],
    [.628,.142,.867,.911,.742,.769,.791,.058],
    [.914,.146,.864,.918,.752,.769,.797,.023],
    [1.081,.149,.86,.927,.764,.77,.804,0],
    slot(3,.152,.858,.934,.769,0),
    [1.49,.155,.851,.933,.776,.738,.803,0],
    [1.737,.159,.851,.929,.731,.709,.776,0],
    [1.899,.164,.865,.913,.682,.665,.745,0],
    [1.964,.172,.854,.89,.655,.651,.723,.016],
    [2.028,.189,.836,.843,.63,.647,.699,0],
  ],
}

// Two pressed ceiling clearances, with a lower central spine carrying
// the aerial and the structure between the screen headers. The polished
// edge is a folded strip over the gasket, not another sheet on the skin.
function roof(b:Car,s:number){
  const {mid,fine}=b
  const rows=posts.map(([,z,x,y],i)=>{
    const p=(u:number,h:number):V=>[s*u,y+h,z]
    const rake=i===0||i===3
    const h=coupeHeight-posts[2][3]-(rake?.018:0)
    const r=[p(0,.032),p(.092,.033),p(.126,.042),p(.162,h-.006),p(.293,h)]
    if(mid)r.push(p(.407,h-.002))
    r.push(p(x-.092,h-.01))
    if(fine)r.push(p(x-.062,h-.016))
    r.push(p(x-.044,.034),p(x-.025,.032),p(x-.007,.019),p(x,0))
    return r
  })
  const cut=rows[0].length-4
  press(b,black,rows,s,0,2)
  press(b,b.ink,rows,s,2,cut)
  press(b,flint,rows,s,cut,cut+1)
  press(b,silver,rows,s,cut+1,cut+2)
  press(b,seal,rows,s,cut+2,cut+3)
  const foot=(i:number):V=>[0,posts[i][3],posts[i][1]]
  for(let i=1;i<rows.length;i++){
    sheet(b,black,foot(i-1),rows[i-1].at(-1)!,rows[i].at(-1)!,foot(i),[0,-1,0])
  }
  for(const i of [0,rows.length-1]){
    const profile=rows[i]
    for(let k=1;k<profile.length;k++)
      b.t.face([foot(i),profile[k-1],profile[k]],k>cut?seal:cast,[0,0,i?1:-1])
  }
  if(!mid)return
  // Short bonded gasket at each header, elastomer hinge block only aft.
  for(const i of [0,3]){
    const [,z,x,y]=posts[i],d=i?1:-1
    b.t.beam(seal,[s*.001,y+.009,z+d*.003],[s*(x-.038),y+.009,z+d*.003],.025,.026)
    if(!i&&fine)b.t.box(iron,[s*.366,y+.017,z-.003],[.113,.029,.031],.006)
  }
}

// Driver's leaf folds into the recess behind the front arch. A second
// cut in the opposite end vents the rear inverter through a lower sill
// tunnel. The exterior scoop is open, with a physically recessed throat.
function skirt(b:Car,s:number){
  const {mid,fine,t}=b
  const path=[
    [-1.083,.913,.432,.158],[-.996,.941,.531,.141],
    [-.833,.932,.559,.134],[-.711,.92,.444,.132],
    [-.551,.918,.338,.131],[-.104,.917,.257,.13],
    [.564,.917,.223,.131],[.929,.931,.291,.14],[1.054,.903,.305,.153],
  ]
  const rows=path.map(([z,x,y,h])=>{
    const pt=(d:number,k:number):V=>[s*(x+d),h+k*(y-h),z]
    return [pt(-.127,0),pt(-.035,0),pt(0,.071),pt(-.006,.298),pt(-.018,.34),
      pt(-.054,.441),pt(-.057,.891),pt(-.023,.941),pt(-.026,1),pt(-.127,1)]
  })
  // +Z along the car and +Y up the profile, outward on the right.
  press(b,coal,rows,-s,0,2)
  press(b,b.ink,rows,-s,2,4)
  press(b,seal,rows,-s,4,7)
  press(b,b.ink,rows,-s,7,9)
  for(const i of [0,rows.length-1]){
    const row=rows[i]
    // This section returns into itself below the intake. Cut against
    // the inboard flange instead of fanning across that concavity.
    const flange=(p:V):V=>[row[0][0],p[1],p[2]]
    for(let j=2;j<row.length-1;j++)
      t.face([flange(row[j-1]),row[j-1],row[j],flange(row[j])],iron,[0,0,i?1:-1])
  }
  if(!mid)return
  for(let i=1;i<rows.length;i++){
    const x=rows[i-1][2],y=rows[i][2]
    const l=mix(x,y,.008),r=mix(x,y,.992)
    if(i>1&&i<8)t.beam(cast,l,r,.009,.012)
  }
  // Replaceable intake in the hot corner. Its frame disappears behind
  // the return of the outer pressing, before the rear steering volume.
  const f=flank(s)
  insert(b,black,[s*.899,.398,-.903],f,.223,.201,.024,.073,.009)
  insert(b,seal,[s*.902,.397,-.901],f,.206,.177,.015,.033)
  for(let j=0;j<(fine?6:3);j++){
    const z=-.992+j*(fine?.033:.065)
    t.beam(j===0?steel:flint,[s*.9,.319,z],[s*.91,.479,z+.027],.011,.019)
  }
  if(!fine)return
  for(const z of [-.984,-.829])pin(b,[s*.904,.486,z],f,.006)
}

// A long side door and its retracting handle. Fit the reveal to each
// straight draw of the wing, including the shallower road-distance die.
// Carry the rubber seal from the rocker through the turned waist.
function leaf(b:Car,s:number){
  const cut=(z:number):V[]=>{
    const [,h,x,w,y,u,v,dip]=rib(frame,z),r=b.r
    const p=(u:number,v:number):V=>[s*u,v,z]
    const a=[p(x,h+.034),p(x,r),p(x+(w-x)*.524-dip,r+(y-r)*.524)]
    if(b.fine)a.push(p(x+(w-x)*.869-dip*.121+.0026,r+(y-r)*.869))
    a.push(p(w,y),p(w-.021,y+.0207),p(u,v))
    return a
  }
  for(const [z,k] of [[-.514,.806],[1.01,.767]]){
    const edge=(u:number)=>cut(z+u*.0054).map(([x,h,d],j,a):V=>{
      const top=j>=a.length-2
      const bias=u===0?.0065:-.005
      return [x+(top?0:s*bias),h+(top?bias:0),d]
    })
    const l=edge(-1),r=edge(1),m=edge(0)
    for(let i=1;i<m.length;i++){
      const n:V=i>=m.length-2?[s,1,0]:[s,0,0]
      sheet(b,seal,l[i-1],l[i],m[i],m[i-1],n)
      sheet(b,black,m[i-1],m[i],r[i],r[i-1],n)
    }
    if(b.fine){
      const top=m.at(-1)!
      b.t.beam(seal,[top[0],top[1]-.013,z],[s*k,top[1]+.014,z],.009,.011)
    }
  }
  // Recess follows the same compound draw as the door. With the door
  // shut the pull is just 4 mm proud, with one key switch at the heel.
  const at=(z:number,y:number,d:number):V=>{
    const a=cut(z)
    const i=a.findIndex(p=>p[1]>y)
    const p=mix(a[i-1],a[i],(y-a[i-1][1])/(a[i][1]-a[i-1][1]))
    return [p[0]+s*d,y,z]
  }
  const outline=(z:number,h:number,d:number)=>{
    const p=(u:number,v:number)=>at(-.315+u,.698+v,d)
    return [p(-z,-h*.63),p(-z+.008,-h),p(z-.01,-h),p(z,-h*.51),
      p(z,h*.51),p(z-.01,h),p(-z+.008,h),p(-z,h*.63)]
  }
  const back=outline(.132,.033,-.024),face=outline(.124,.027,.008),pull=outline(.108,.015,.012)
  const outside:V=[s,0,0]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    sheet(b,flint,back[i],back[j],face[j],face[i],outside)
    sheet(b,seal,face[i],face[j],pull[j],pull[i],outside)
    b.t.face([pull[i],pull[j],at(-.315,.698,.013)],nickel,outside)
  }
}

// Each tumblehome ends at the glazing iron. The bright line follows the
// real waist and terminates above the door lock, rather than continuing
// across the rear intake. A flush inductive port sits in one wing only.
function side(b:Car,s:number){
  skirt(b,s)
  if(b.mid)leaf(b,s)
  repeater(b,s,frame,.211)
  if(!b.mid)return
  const {t,fine}=b
  const head=(z:number):V=>{
    const [,,,,,x,y]=rib(frame,z)
    return [s*(x+.007),y+.022,z]
  }
  const line=frame.ribs.map(r=>r[0]).filter(z=>z>=-.514&&z<=frame.front)
  for(let i=1;i<line.length;i++)t.beam(flint,head(line[i-1]),head(line[i]),.012,.013)
  if(s<0){
    const f=flank(s)
    insert(b,seal,[s*.935,.743,-1.248],f,.202,.116,.014,.067,.004)
    insert(b,b.ink,[s*.938,.743,-1.248],f,.191,.105,.011,.024,.003)
    if(fine)insert(b,flint,[s*.939,.747,-1.179],f,.009,.037,.003,.014)
  }
  // The sail is formed on the actual blind glazing bay. A returned
  // flange carries the dark louvre slats and a satin rear edge.
  const at=(u:number,v:number,d:number):V=>{
    const rail=(i:number):V=>{
      const [z,h,x,k,y,w]=coupeRails[i]
      return mix([x*s,h,z],[w*s,y,k],v)
    }
    return sub(mix(rail(0),rail(1),u),mul([s,0,0],-d))
  }
  const row=(k:number)=>[at(.083,k,-.032),at(.137,k,.013),at(.617,k,.018),
    at(.818,k,.012),at(.902,k,-.036)]
  const rows=[.024,.196,.634,.955].map(row)
  press(b,b.ink,rows,s)
  for(const q of [0,3]){
    const r=rows[q]
    for(let j=1;j<4;j++)t.face([r[0],r[j],r[j+1]],cast,[0,q?1:-1,0])
  }
  for(const f of fine?[.211,.333,.455,.577]:[.221,.487]){
    const slope=.071
    sheet(b,seal,at(.202,f,.009),at(.233,f+slope,.029),at(.826,f+slope,.026),at(.813,f,.01),[s,0,0])
    sheet(b,iron,at(.233,f+slope,.029),at(.237,f+slope+.023,.009),
      at(.823,f+slope+.023,.009),at(.826,f+slope,.026),[0,1,0])
  }
  if(fine)t.beam(nickel,at(.141,.013,.01),at(.141,.951,.01),.011,.013)
}

export function coupe(car:Car,panelsOnly=false){
  if(car.model!==0)throw Error('SEN Sumi requires the low passenger running gear')
  const b={...car,nose:coupeHalf,ink:paint(coupeInk,.223),accent:silver,
    sill:.143,livery:flint}
  if(!panelsOnly){
    monocoque(b,frame)
    // Close the gap over the low battery tray without intruding into
    // the already formed tyre arch. Its inboard wall is 430 mm off axis.
    const wall=b.track-b.halfTyre-.53*b.r
    for(const s of sides)for(const z of b.axles)
      b.t.box(seal,[s*(wall-.04),.647,z],[.072,.178,.713],b.mid?.017:0)
  }
  glasshouse(b,frame,posts,1,undefined,roof)
  for(const s of sides)side(b,s)
  coupeEnds(b,frame)
  if(!panelsOnly)coupeWheels(b)
}
