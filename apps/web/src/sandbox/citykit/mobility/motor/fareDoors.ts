import { type Car, seal, iron, steel, alloy } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Frame, rib } from './monocoque'
import { press } from './pressingDie'
import { black, obsidian, panel } from './die'

const redBrass=metal.turned(0xb89869)
const shoe=metal.elastic(0x24272b)

const chamfer=metal.satin(0x757975), nick=metal.turned(0xc6c7c0)
const polymer=metal.elastic(0x2a3033)
type Row=V[]

// Physical edges of the two doors, in metres. Each return has a
// separately rolled painted edge, 5 mm rebate and a painted receiving
// wing. Never expose a black full-thickness end plate to oncoming traffic.
const column=-.169
const knot=[.116,.231,.356,.539,.774,.898,.967]
const road=[.207,.398,.72,.907]
const far=[.25,.558,.802]
const gripHeight=.732
const latch=(aft:boolean)=>aft?-.749:.064
function die(s:number,f:Frame,aft:boolean,k:number,b:Car):Row{
  const a=aft?k:1-k
  const v=1-a
  const foot=column+v*((aft?-1.013:1.004)-column)
  const post=column+v*((aft?-1.312:1.213)-column)
  const [,,,edge,h,w,y]=rib(f,post)
  const p=(x:number,h:number,u=0):V=>[s*x,h,foot+u*(post-foot)]
  const taper=Math.max(0,Math.min(1,(Math.abs(foot)-.809)/.203))
  const bowl=taper*taper*(3-2*taper)
  const toe=.906-.043*bowl-.008*foot*foot
  const base=.914-.046*bowl-.005*foot*foot
  const knee=.93-.023*bowl
  const radius=.926-.006*foot*foot
  // The rear door is pressed flat under the tap reader. The
  // forward door has a narrower shoulder and a shallow hollow below.
  const face=knee-(aft?0:.0035*v)
  // The jamb starts vertical, then sweeps in a continuous tangent into
  // the pillar. Sample by height so the front and rear apertures both
  // meet their actual rail, even where the luggage sill rises.
  const flank=(t:number)=>{
    const level=.467+(h-.49)*t
    const u=(level-.467)/(h-.469)
    const draw=u*u*(3-2*u-2.16*(1-u)*(1-u))
    const high=edge+.009
    const crown=2*(radius-.0018*bowl)-.5*(face+high)
    const width=face*(1-t)*(1-t)+2*t*(1-t)*crown+t*t*high
    const q=p(width,level,draw)
    if(b.mid){
      // The draw pitches with the door. Cut the shallow hand pocket
      // in road coordinates so it does not follow the swept rear post.
      const u=Math.min(1,Math.max(0,(.109-Math.abs(q[2]-latch(aft)))/.049))
      const v=Math.min(1,Math.max(0,(.033-Math.abs(level-gripHeight))/.023))
      q[0]-=s*.0076*u*v
    }
    return q
  }
  const stops=b.fine?knot:b.mid?road:far
  return [
    p(toe-.063,.304),p(toe,.315),p(base,.335),
    p(base+.004,.356),p(base-.007,.369),p(base-.011,.402),
    p(face-.01,.439),p(face,.467),...stops.map(flank),flank(1),
    p(edge+.005,h-.002,1),p(edge-.013,h+.024,1),
    p(w+.008,y+.002,1),p(w-.011,y-.004,1),
  ]
}

const offset=(rail:Row,s:number,t:number,d:number)=>rail.map(([x,h,z]):V=>[x-s*d,h,z+t])
function painted(b:Car,s:number,rows:Row[]){
  press(b,shoe,rows,-s,0,2)
  press(b,iron,rows,-s,2,4)
  press(b,b.ink,rows,-s,4,7)
  const cut=rows[0].length-5
  press(b,b.ink,rows,-s,7,cut)
  press(b,b.ink,rows,-s,cut,cut+2)
  press(b,b.ink,rows,-s,cut+2,cut+3)
  press(b,seal,rows,-s,cut+3,cut+4)
}

function jamb(b:Car,s:number,rail:Row,hand:number,centre=false){
  const curve=(z:number,d:number)=>offset(rail,s,z*hand,d)
  const face=(rows:Row[],gum=false)=>{
    const rings=hand>0?rows:rows.reverse()
    if(gum)press(b,polymer,rings,-s)
    else painted(b,s,rings)
  }
  // Bend the metal inwards before the edge of the seal. At the B
  // post the two doors share a single narrow run of rubber.
  const a=curve(0,0),c=curve(.0021,.0019),e=curve(.0072,.0019),f=curve(.0093,0)
  face([a,curve(.0015,.00045),c])
  face([c,curve(.0028,.0033),curve(.0065,.0033),e],true)
  face([e,curve(.0078,.00045),f])
  if(centre)return
  // Return in body colour and run into the wing below the outer skin.
  // The largest relief is in the hollow below the latch. The top of
  // the shoulder and the lower toe are both nearly tangent already.
  const top=rail.length-5
  const toe=[.014,.018,.026,.025,.024,.026,.051]
  const railEnd=[.044,.026,.021,.017,.015]
  const run=(k:number,d:number)=>rail.map(([x,h,z],i):V=>{
    const v=Math.max(0,Math.min(1,(h-.467)/.312))
    const depth=i<7?toe[i]:i>=top?railEnd[i-top]:.064-.016*v
    const spindle=b.axles[hand<0?0:1]
    const runout=Math.abs(z-spindle)-Math.sqrt(Math.max(0,.417*.417-(h-b.r)*(h-b.r)))
    const span=Math.min(.075-.033*v,Math.max(.03,runout-.012))
    return [x-s*depth*d,h,z+hand*(.0093+span*k)]
  })
  face([f,run(.292,.119),run(.672,.562),run(1,1)])
}

// The four short chords on each door bound the ends of the pull.
const rearKnots=[0,.032,.086,.173,.29,.373,.421,.539,.583,.721,.852,.947,1]
const frontKnots=[0,.033,.087,.122,.221,.257,.356,.514,.692,.844,.939,.974,1]
function outer(b:Car,s:number,f:Frame,aft:boolean){
  const levels=!b.mid?[0,.502,1]:b.fine?(aft?rearKnots:frontKnots):aft?
    [0,.134,.373,.421,.539,.583,.826,.939,1]:[0,.087,.122,.221,.257,.509,.819,.932,1]
  const skin=levels.map(k=>die(s,f,aft,k,b))
  if(!b.mid){
    const rails=skin.map(row=>[row[0],row[2],row[6],row[8],row[11],row[13],row[14]])
    press(b,iron,rails,-s,0,1)
    press(b,b.ink,rails,-s,1,6)
    return
  }
  const at=aft?skin.length-1:0
  skin[at]=offset(skin[at],s,aft?-.00465:.00465,0)
  if(aft)jamb(b,s,skin[at],1,true)
  jamb(b,s,aft?skin[0]:skin.at(-1)!,aft?-1:1)
  painted(b,s,skin)
}

// Contactless reader and protected manual release. Both parts are
// socketed in the pressed door, between the stripe and the lower shoe.
// The small fan is inlaid brass on smoked glass. No destination label.
const ready=metal.optic(0xb68b49)
function reader(b:Car,s:number){
  const {t,fine}=b
  const p=(x:number,z:number,v:number):V=>[s*x,.518+v,-.55+z]
  const loop=(x:number,w:number,h:number,k:number)=>{
    const r=[p(x,-w+k,-h),p(x,w-k,-h),p(x,w,-h+k),p(x,w,h-k),
      p(x,w-k,h),p(x,-w+k,h),p(x,-w,h-k),p(x,-w,-h+k)]
    r.push(r[0])
    return r
  }
  const a=loop(.916,.087,.039,.009),c=loop(.939,.087,.039,.009)
  const d=loop(.945,.084,.037,.007),f=loop(.942,.075,.03,.004)
  press(b,polymer,[a,c],s)
  if(fine){
    const fillet=loop(.947,.082,.035,.006)
    press(b,iron,[c,d],s)
    press(b,redBrass,[d,fillet],s)
    press(b,black,[fillet,f],s)
  }else press(b,iron,[c,d,f],s)
  t.box(obsidian,p(.934,0,0),[.0188,.064,.153])
  t.box(ready,p(.9436,-.056,.0003),[.0018,.021,.0031])
  // The manual detent has just enough projection for the finger. Its
  // spring and socket bottom out on the reinforced door, not on glass.
  const at=(x:number)=>p(x,.046,0)
  t.pipe(iron,at(.941),at(.946),.019,fine?16:8)
  t.pipe(fine?chamfer:panel,at(.945),at(.948),.016,fine?16:8)
  if(!fine)return
  t.pipe(black,at(.947),at(.949),.013,16)
  t.beam(redBrass,p(.949,.039,0),p(.949,.053,0),.002,.0028)
  for(const radius of [.008,.014,.020]){
    const arc=(i:number)=>{
      const a=1.742*(i/6-.5)
      const point=(x:number,r:number)=>p(x,-.019+r*Math.cos(a),r*Math.sin(a))
      return [point(.943,radius-.00115),point(.94425,radius-.00115),
        point(.94425,radius+.00115),point(.943,radius+.00115)]
    }
    const rows=Array.from({length:7},(_,i)=>arc(i))
    press(b,redBrass,rows,s)
    t.face(rows[0],redBrass,[0,-1,0])
    t.face(rows[6],redBrass,[0,1,0])
  }
  t.pipe(redBrass,p(.942,-.019,0),p(.9445,-.019,0),.00235,8)
}

// Carry the pivot and spring on separate pads. Leave an uninterrupted
// opening behind the pull, right through to the depression in the door.
function handle(b:Car,s:number,aft:boolean){
  const {t,fine}=b,z=latch(aft),y=gripHeight
  const at=(x:number,h:number,v:number):V=>[s*x,y+h,z+v]
  for(const end of [-1,1]){
    const pad=[-.021,-.014,.014,.021].map((d,j)=>{
      const v=end*.099+d,h=j===0||j===3?.009:.018
      const x=j===0||j===3?.925:.933
      return [at(.904,-h,v),at(x-.004,-h,v),at(x,-.74*h,v),
        at(x,.66*h,v),at(x-.005,h,v),at(.904,h,v)]
    })
    press(b,polymer,pad,-s,0,2)
    press(b,black,pad,-s,2,4)
    press(b,b.ink,pad,-s,4,5)
    for(const k of [0,3])t.face(pad[k],polymer,[0,0,k?1:-1])
  }
  const grip=[-.111,-.099,-.083,-.063,.063,.083,.099,.111].map((v,i)=>{
    const j=Math.min(i,7-i)
    const d=[.937,.948,.961,.965][j]
    const x=[.922,.926,.943,.948][j]
    return [at(x,-.006,v),at(d-.005,-.01,v),at(d,-.006,v),
      at(d,.006,v),at(d-.006,.012,v),at(x,.009,v),at(x,-.006,v)]
  })
  press(b,iron,grip,-s,0,1)
  press(b,fine?alloy:steel,grip,-s,1,3)
  press(b,nick,grip,-s,3,4)
  press(b,iron,grip,-s,4,6)
  for(const k of [0,7])t.face(grip[k].slice(0,-1),iron,[0,0,k?1:-1])
  if(fine){
    // One rubber insert identifies the fixed pivot. The separate
    // thumb key is machined through the long stainless pull.
    t.beam(shoe,at(.964,.001,-.043),at(.964,.001,.029),.008,.006,.002)
    t.pipe(redBrass,at(.959,.001,.043),at(.968,.001,.043),.005,8)
  }
  if(!aft&&s<0&&fine){
    t.pipe(steel,at(.924,0,.098),at(.954,0,.098),.009,10)
    t.pipe(black,at(.953,0,.098),at(.956,0,.098),.004,8)
  }
}

// Two sacrificial stainless shoes at the jacking points. Expose just
// the lower one to road spray. Small heel cassettes bear directly on
// the folded sill, clear of the front and rear steer envelopes.
function footrail(b:Car,s:number){
  const pt=(x:number,y:number,z:number):V=>[s*x,y,z]
  const sill=(b.mid?[-1.09,-1.048,-1.016,-.969,-.929,-.877,-.649,.619,.868,.911,.948,.991,1.032,1.074]:
    [-1.09,-.989,-.901,.883,.978,1.074]).map(z=>{
      // The door rub and the shoe share a level datum. Turn them
      // inwards at each end, instead of arching the whole sill.
      const k=Math.max(0,(Math.abs(z)-.877)/.214)
      const toe=.916-.078*k*k
      const h=.173+.014*k*k
      return [pt(.726,h+.064,z),pt(toe-.057,h,z),pt(toe-.021,h,z),
        pt(toe-.005,h+.011,z),pt(toe-.002,.206,z),pt(toe+.002,.21,z),
        pt(toe+.003,.258,z),pt(toe,.265,z),pt(toe-.008,.269,z),
        pt(toe-.003,.303,z),pt(toe-.014,.321,z),pt(.806,.337,z)]
    })
  if(!b.mid){
    const rows=sill.map(r=>[r[0],r[2],r[4],r[6],r[9],r[11]])
    press(b,shoe,rows,-s,0,2)
    press(b,b.ink,rows,-s,2,5)
    return
  }
  press(b,shoe,sill,-s,0,4)
  press(b,chamfer,sill,-s,4,5)
  press(b,b.ink,sill,-s,5,7)
  press(b,iron,sill,-s,7,8)
  press(b,b.ink,sill,-s,8,10)
  press(b,seal,sill,-s,10,11)
  const rib=[[-.956,.89],[-.93,.914],[-.873,.923],[-.719,.924],[.717,.924],
    [.856,.923],[.913,.914],[.951,.89]].map(([z,x])=>[
      pt(x-.024,.223,z),pt(x-.003,.218,z),pt(x+.003,.224,z),
      pt(x+.002,.24,z),pt(x-.004,.246,z),pt(x-.027,.247,z),
    ])
  press(b,shoe,rib,-s,0,2)
  press(b,iron,rib,-s,2,3)
  press(b,chamfer,rib,-s,3,5)
  if(!b.fine)return
  for(const z of [-.727,.709]){
    const shoe=[-.099,-.09,-.062,.061,.089,.098].map((v,i)=>{
      const k=i===0||i===5?.006:i===1||i===4?.014:.016
      return [pt(.892,.231-k,z+v),pt(.924,.226-k,z+v),
        pt(.931,.23-k,z+v),pt(.929,.23+k,z+v),pt(.904,.232+k,z+v)]
    })
    press(b,panel,shoe,-s,0,2)
    press(b,steel,shoe,-s,2,3)
    press(b,chamfer,shoe,-s,3,4)
    for(const h of [-.058,.058]){
      b.t.pipe(iron,pt(.92,.229,z+h),pt(.934,.229,z+h),.007,8)
      b.t.pipe(nick,pt(.932,.229,z+h),pt(.935,.229,z+h),.004,6)
    }
  }
}

// A sprung bright strip above the waist catches the edge of the
// sliding glass. Separate it at every door opening. On the short
// quarter the top of the extrusion follows the boot shoulder.
function wipe(b:Car,s:number,f:Frame){
  const stations=[[-1.951,-1.318],[-1.306,-.176],[-.162,1.202]]
  for(const [left,right] of stations){
    const rows=[left,left+.025,(left+right)*.5,right-.025,right].map((z,j)=>{
      const [,,,,,x,h]=rib(f,z)
      const span=j===0||j===4?.6:1
      const p=(a:number,k:number):V=>[s*(x+a*span),h+k,z]
      return [p(-.016,-.023),p(.014,-.026),p(.026,-.023),
        p(.027,-.017),p(.023,-.013),p(.011,-.009),
        p(.009,.003),p(-.007,.002),p(-.024,-.016)]
    })
    press(b,black,rows,-s,0,2)
    press(b,chamfer,rows,-s,2,3)
    press(b,nick,rows,-s,3,5)
    press(b,seal,rows,-s,5,8)
    for(const j of [0,4])b.t.face(rows[j],polymer,[0,0,j?1:-1])
  }
}

// The cab runs two interchangeable, shallow mirror shells. An offset
// carrier inside the passenger side has the longer viewing baseline.
// Each silvered plane sees past the rear hip from the left-hand seat.
const silver=metal.glass(0x8397a0),locator=metal.optic(0xbe7027)
const surround=[
  [1,-.16],[1,.14],[.992,.504],[.954,.751],[.862,.916],[.687,.987],
  [.356,1],[-.76,.978],[-.926,.888],[-.995,.712],[-1,.14],[-1,-.16],
  [-.963,-.697],[-.882,-.901],[-.661,-1],[.438,-.971],
  [.742,-.853],[.912,-.662],[.979,-.449],
]
const simplified=[0,1,3,5,7,9,10,11,12,14,15,17].map(i=>surround[i])
const distant=[0,1,4,8,10,11,13,15].map(i=>surround[i])
function fareMirror(b:Car,s:number){
  const {t,mid,fine}=b
  const edge=fine?surround:mid?simplified:distant,limit=edge.length
  const yaw=s<0?.272:.491,tilt=s<0?.079:.059
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const row=(z:number,w:number,h:number,toe:number,slope=0)=>{
    const band=edge.map(([u,v])=>p(.89+w*u,1.012+h*v,z-toe*w*u+slope*h*v))
    band.push(band[0])
    return band
  }
  const lens=row(.817,.065,.048,yaw,tilt)
  const bezel=row(.81,.07,.053,yaw,tilt)
  const rim=row(.818,.075,.057,yaw,.62*tilt)
  const shoulder=row(.908,.076,.058,.203)
  const leading=row(.962,.046,.041,.092)
  t.face(lens.slice(0,limit),silver,[-s*yaw,tilt,-1])
  press(b,seal,[lens,bezel],-s)
  const joint=fine?10:mid?6:4
  if(mid){
    const tongue=row(.856,.077,.059,.80*yaw)
    const cuff=row(.863,.078,.0595,.776*yaw)
    press(b,nick,[bezel,rim],-s)
    press(b,polymer,[rim,tongue],-s)
    press(b,redBrass,[tongue,cuff],-s)
    const cap=[cuff,shoulder]
    if(fine)cap.push(row(.935,.071,.054,.121))
    cap.push(row(.954,.061,.048,.091),leading)
    // A recessed amber repeater is flush with the metal on the
    // outer radius. Carry the front lens into the same plane.
    press(b,locator,cap,-s,0,1)
    press(b,b.ink,cap,-s,1,joint)
    press(b,polymer,cap,-s,joint,limit)
  }else{
    press(b,nick,[bezel,rim],-s)
    press(b,locator,[rim,shoulder,leading],-s,0,1)
    press(b,b.ink,[rim,shoulder,leading],-s,1,joint)
    press(b,polymer,[rim,shoulder,leading],-s,joint,limit)
  }
  // The mould split is the light guide itself. The upper and lower
  // faces share the same edges as the loaded ends of the light pipe.
  const capNormal:V=[s*.092,0,1]
  t.face(leading.slice(1,joint+1),b.ink,capNormal)
  t.face(leading.slice(joint+1),polymer,capNormal)
  const start=[leading[joint+1],leading[joint]]
  const end=[leading[0],leading[1]]
  const flange=(x:number,z:number)=>{
    const d=.962-.092*x
    return [p(.89+x,1.012-.041*.16,d),p(.89+x,1.007,d+z),
      p(.89+x,1.016,d+z),p(.89+x,1.012+.041*.14,d)]
  }
  if(mid){
    const back=flange(-.026,-.0014),tip=flange(-.022,.0017)
    const last=flange(.038,.0023)
    press(b,polymer,[back,tip],s)
    press(b,redBrass,[tip,last],s,0,1)
    press(b,locator,[tip,last],s,1,2)
    press(b,nick,[tip,last],s,2,3)
    const root=[start[0],...back]
    const bend=[end[1],...last.slice().reverse()]
    for(let i=2;i<root.length;i++){
      t.face([root[0],root[i-1],root[i]],panel,capNormal)
      t.face([bend[0],bend[i-1],bend[i]],locator,capNormal)
    }
    t.face([start[0],back[3],start[1]],panel,capNormal)
    t.face([end[1],last[0],end[0]],locator,capNormal)
  }else press(b,locator,[start,end],s)
  // Lower jaw of a sprung folding hinge. Its foot is below the
  // reflective aperture, on the solid front corner of the door.
  const boss=p(.873,.944,.903)
  if(!mid){
    t.beam(black,p(.784,.88,1.111),p(.874,.982,.909),.05,.054)
    return
  }
  t.beam(black,p(.779,.927,1.081),boss,.047,.052,.006)
  t.beam(chamfer,p(.797,.944,1.058),p(.869,.955,.913),.016,.035,.004)
  t.pipe(black,p(.873,.923,.903),p(.873,.975,.903),.03,fine?15:9)
  t.pipe(nick,p(.873,.943,.903),p(.873,.95,.903),.032,fine?15:9)
  if(!fine)return
  t.pipe(black,p(.873,.925,.903),p(.873,.918,.903),.014,12)
  t.pipe(steel,p(.873,.922,.903),p(.873,.916,.903),.008,6)
  t.beam(panel,p(.803,.929,1.043),p(.817,.932,1.019),.05,.055,.007)
}

export function hireSide(b:Car,s:number,f:Frame){
  footrail(b,s)
  for(const aft of [true,false]){
    outer(b,s,f,aft)
    if(!b.mid)continue
    handle(b,s,aft)
    if(aft)reader(b,s)
  }
  fareMirror(b,s)
  if(!b.mid)return
  wipe(b,s,f)
  // Breakaway stalk and vulcanised sail share the leading sash.
  const boot=[
    [.81,.835,1.186,.049],[.803,.86,1.156,.052],
    [.786,.927,1.083,.043],[.779,.947,1.063,.025],
  ].map(([x,h,z,w])=>{
    const p=(a:number,k:number):V=>[s*(x+a),h,z+w*k]
    return [p(-.036,-1),p(.009,-.94),p(.021,-.463),p(.018,.385),
      p(.007,.978),p(-.038,.734)]
  })
  press(b,black,boot,s)
  if(b.fine)b.t.pipe(steel,[s*.797,.886,1.121],[s*.819,.886,1.121],.007,8)
}
