import type { Car } from '../../../urban/fleet/schedule'
import { sides, iron, steel, seal, fibre } from '../../../urban/fleet/schedule'
import { type V, unit, sub, add, mul, cross, X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { roll, press } from '../motor/pressingDie'
import { mix } from '../motor/die'
import { cast, chalk, flint, orbit, silver, teal } from './marqueShell'
import { namiFloor, namiSquab, namiBack, namiBench, namiMeterY, namiShelf, namiWeb, webFoot, webLean, webX } from './namiPlan'

const lining=metal.cord(0x393532), piping=metal.cord(0xb3a48b)
const saddle=metal.cord(0x694c39), pull=metal.cord(0x996740)
const slate=metal.cord(0x222428), wool=metal.cord(0x384443)

// Tuck the coloured neck pad into the same cover as the headrest.
// This keeps the chrome posts and the crown visible through the open
// sash without intersecting a second solid with the front of the pad.
function neck(b:Car,x:number,z:number,cloth:typeof lining,front:boolean){
  const {t,fine}=b
  // The front passenger pad rests one detent lower. Each folded rear
  // pad remains on the passenger centreline, independent of bench split.
  const height=front?namiBack:namiBench
  const centre=height+(front?(x<0?.101:.065):.053)
  const wide=(front?(x<0?.133:.127):.146)/.135
  const deep=(front?(x<0?.071:.063):.061)/.073
  const thick=(front?(x<0?.066:.061):.054)/.077
  for(const s of sides){
    const u=x+s*.062
    const a:V=[u,height-.026,z-.182],c:V=[u,height+.045,z-.193]
    if(fine)t.pipe(steel,a,c,.01,7)
    else t.beam(steel,a,c,.018,.018)
  }
  const rows:V[][]=[]
  const ribs=fine?[
    [-.272,.086,.052,1.345],[-.249,.117,.07,1.346],
    [-.204,.135,.077,1.346],[-.168,.128,.071,1.343],
    [-.141,.113,.056,1.329],[-.126,.092,.038,1.313],
  ]:[[-.272,.086,.052,1.345],[-.204,.135,.077,1.346],[-.126,.092,.038,1.313]]
  for(const [d,w,h,y] of ribs){
    const p=(u:number,v:number):V=>[x+wide*w*u,centre+(y-1.346+h*v)*thick,z-.191+(d+.2)*deep]
    const a=p(-1,.24)
    rows.push(fine?[a,p(-.88,.72),p(-.61,.955),p(0,1),p(.61,.955),p(.88,.72),
      p(1,.24),p(.96,-.57),p(.734,-.935),p(0,-1),p(-.734,-.935),p(-.96,-.57),a]
      :[a,p(-.7,.924),p(0,1),p(.7,.924),p(1,.24),p(.78,-.875),p(-.78,-.875),a])
  }
  const joint=fine?3:1
  press(b,slate,rows.slice(0,joint+1),1)
  if(fine){
    const seam=rows[joint].map((p,j)=>mix(p,rows[joint+1][j],.144))
    seam[seam.length-1]=seam[0]
    press(b,piping,[rows[joint],seam],1)
    press(b,cloth,[seam,...rows.slice(joint+1)],1)
  }else press(b,cloth,rows.slice(joint),1)
  t.face(rows[0].slice(0,-1),slate,[0,0,-1])
  t.face(rows[rows.length-1].slice(0,-1),cloth,[0,0,1])
}

// The optical surface and the rolled-down door share a shoulder height,
// flared centre, hard shell and lap of contrasting hide.
function seat(b:Car,s:number,front:boolean){
  const {t,fine}=b
  const x=s*.337,z=front?.111:-.844
  const at=(u:number,v:number,d:number):V=>[x+u,v,z+d]
  const lower=b.theme==='ice'?metal.cord(0x384958):b.theme==='badlands'?metal.cord(0x574c40):wool
  const cloth=b.theme==='ice'?metal.cord(0x616666):b.theme==='badlands'?metal.cord(0x87482a):saddle
  // The seat base sits on the finished floor, clear of the inboard
  // reel and the return of the console. Its upper lip enters the foam.
  t.box(cast,at(0,namiFloor+.036,-.016),[.329,.091,.329])
  neck(b,x,z,cloth,front)
  if(!front){
    // A broad 60/40 rear bench. Each back hinges over its own squab.
    // Both leaves clear the travelling reel and the folded cargo cover.
    const centre=x+.0605-.0305*s,w=.3035-.0605*s
    t.box(lower,[centre,namiSquab,z],[2*w,.112,.407])
    const rows=[
      [.436,w-.012,.062,.032,0,-.058],[.611,w,.078,.036,0,-.093],
      [.945,w-.002,.072,.037,0,-.163],[1.033,w-.014,.061,.027,0,-.181],
      [namiBench,w-.035,.039,.021,0,-.186],
    ].map(([y,u,h,k,,d])=>{
      const p=(a:number,v:number,drop=0):V=>[centre+a,y-drop,z+d+v]
      const l=-u+.055,r=u-.055
      const seam=y===.945
      const lift=(a:number)=>seam?.164*Math.abs(centre+a-x):0
      const first=p(-u,h-k)
      return [first,p(-u+k,h),p(l,h,lift(l)),p(x-centre,h+(seam?.006:0)),
        p(r,h,lift(r)),p(u-k,h),p(u,h-k),p(u,-h+k),p(u-k,-h),p(-u+k,-h),p(-u,-h+k),first]
    })
    // The webbing and break in the 60/40 leaves stay clear of the
    // bound yoke. Centre each woven insert under its own headrest.
    press(b,cloth,rows,-1,0,2)
    press(b,lower,rows.slice(0,3),-1,2,4)
    press(b,cloth,rows.slice(2),-1,2,4)
    press(b,cloth,rows,-1,4,6)
    press(b,slate,rows,-1,6)
    t.face(rows[0].slice(0,-1),slate,[0,-1,0])
    t.face(rows[4].slice(0,-1),cloth,Y)
    return
  }
  if(!fine){
    t.box(lower,at(0,namiSquab,0),[.422,.112,.407])
    t.loft(cloth,[
      [.44,.173,.069,.036,0,-.055],[.62,.209,.122,.071,0,-.077],
      [.962,.21,.091,.053,0,-.149],[1.039,.198,.073,.039,0,-.169],
      [namiBack,.143,.028,.014,0,-.195],
    ],[x,0,z],[Y,X,Z])
    return
  }
  t.loft(lower,[[z-.203,.193,.056,.032],[z-.071,.232,.061,.04,0,-.006],
    [z+.148,.217,.066,.044,0,.008],[z+.214,.203,.044,.029,0,.001]],[x,namiSquab,0],[Z,X,Y])
  const stations=[
    [.44,.173,-.058,.06,.032],[.62,.209,-.092,.079,.086],
    [.808,.202,-.128,.085,.068],[.962,.21,-.158,.067,.048],
    [1.039,.198,-.189,.053,.039],[1.088,.169,-.194,.044,.016],[namiBack,.143,-.199,.024,.008],
  ]
  const rows:V[][]=[]
  for(const [y,w,d,h,cup] of stations){
    const left=[
      at(-w,y,d-.009),at(-.976*w,y,d+h*.54),at(-.87*w,y,d+h+cup),
      at(-.741*w,y,d+h+cup*.714),at(-.667*w,y,d+h-.006),at(-.574*w,y,d+h-.004),
    ]
    const right=left.slice().reverse().map(([u,v,w]):V=>[2*x-u,v,w])
    rows.push([...left,at(0,y,d+h+.008),...right,at(w*.916,y,d-h*.693),
      at(w*.72,y,d-h),at(0,y,d-h-.006),at(-w*.72,y,d-h),at(-w*.916,y,d-h*.693),left[0]])
  }
  press(b,cloth,rows,-1,0,4)
  // Inset piping is sewn into the face, sharing its cut instead of two
  // strings of capped tubes with a crease at each intermediate rib.
  const seams=rows.map(r=>[r[4],mix(r[4],r[5],.323),r[5],r[6],r[7],mix(r[8],r[7],.323),r[8]])
  press(b,piping,seams,-1,0,1)
  press(b,lower,seams,-1,1,5)
  press(b,piping,seams,-1,5,6)
  press(b,cloth,rows,-1,8,12)
  press(b,slate,rows,-1,12)
  // The roll and the two forward wings make a concave cap. Close it
  // in strips at the seam rather than triangulating across the valleys.
  for(const i of [0,rows.length-1]){
    const row=rows[i],axis:V=[0,i?1:-1,0]
    const cut=(p:V):V=>[p[0],p[1],row[0][2]]
    for(let j=0;j<12;j++){
      const a=row[j],c=row[j+1]
      t.face(j===0?[a,c,cut(c)]:j===11?[a,c,cut(a)]:[a,c,cut(c),cut(a)],slate,axis)
    }
    t.face(row.slice(12),slate,axis)
  }
  const bridge=rows.slice(1,6)
  for(const j of [0,1,2,3]){
    const a=bridge[j],c=bridge[j+1]
    // Carry one rib over the cushion crown. Two square-ended
    // cords meet at an angle and leave coincident strips of fabric.
    const seam=[5,6,7].map(k=>{
      const [u,v,d]=mix(a[k],c[k],.81)
      const section:V[]=[[u,v-.002,d-.0025],[u,v+.002,d-.0025],
        [u,v+.002,d+.0025],[u,v-.002,d+.0025]]
      return [...section,section[0]]
    })
    press(b,slate,seam,-1)
    t.face(seam[0].slice(0,4),slate,[-1,0,0])
    t.face(seam[2].slice(0,4),slate,[1,0,0])
  }
  const lock=at(-.201*s,namiSquab+.094,-.011)
  t.beam(seal,at(-.179*s,namiSquab-.034,-.086),lock,.041,.024)
  t.box(lining,lock,[.051,.071,.066])
  t.box(pull,at(-.201*s,namiSquab+.131,-.013),[.041,.012,.027])

}

// The upper swivel is tied to the B or C post by a pressed ear.
// Travel is clear of the door release, the headrest and the seatback.
// The web sits in its unloaded position on the inside of the jamb.
function belt(b:Car,s:number,front:boolean){
  const {t,fine}=b
  const {span:h,low,high:hi,ear:post}=namiWeb(front),y=webFoot
  const pt=(u:number,d=0,w=0):V=>[s*(webX+webLean*u*h+d),y+u*h,low+(hi-low)*u+w]
  const ear:V=[s*post,y+h+.008,hi]
  t.beam(lining,ear,pt(1,-.009,-.015),.051,.052)
  t.beam(cast,pt(0,-.012),[s*.823,y+.006,low-.022],.052,.054)
  if(fine){
    // Captive shoulder pin, rounded lower roller and a stainless
    // return. Locate both ends of the roller on the folded cheek.
    t.loft(flint,[
      [-.014,.026,.045,.009],[-.009,.034,.053,.013],
      [.009,.034,.053,.013],[.014,.026,.045,.009],
    ],pt(1,0,-.018))
    t.beam(lining,pt(.968,-.003,-.037),pt(.968,-.003,.033),.026,.027)
    t.pipe(silver,pt(.964,-.004,-.031),pt(.964,-.004,.03),.008,7)
  }else t.box(flint,pt(1,0,-.018),[.024,.068,.109])
  const sides:V[][]=[]
  for(const k of [0,1]){
    // All strips share the fold. The release catch at half height
    // remains a separate plate with a real return to its tongue.
    sides.push([pt(k,-.003,-.0235),pt(k,-.003,-.018),pt(k,-.003,.018),
      pt(k,-.003,.0235),pt(k,.003,.0235),pt(k,.003,.018),
      pt(k,.003,-.018),pt(k,.003,-.0235),pt(k,-.003,-.0235)])
  }
  press(b,slate,sides,-s,0,1)
  press(b,lining,sides,-s,1,2)
  press(b,slate,sides,-s,2,5)
  press(b,lining,sides,-s,5,6)
  press(b,slate,sides,-s,6)
  if(!fine)return
  t.pipe(steel,pt(1,-.017,-.043),pt(1,.017,-.043),.011,8)
  const stop=front?.508:.357
  t.box(iron,pt(stop,0,.006),[.017,.054,.062])
  t.box(lining,pt(stop+.001,0,-.001),[.02,.036,.044])
  t.box(flint,pt(stop+.001,0,.045),[.008,.024,.034])
}

// Physical steering rim with a gently flattened lower chord. The two
// thumb rests carry separate spring switches. Recess the static scale
// behind a non-luminous smoked lens and shade it with the rolled hood.
function wheel(b:Car){
  const {t,fine}=b
  const at=(u:number,v:number,d:number):V=>[-.337+u,namiMeterY-.053+v,.448+d+.313*v]
  t.pipe(cast,at(0,-.118,.351),at(0,0,.003),.045,fine?10:6,.032)
  t.box(seal,at(0,0,0),[.128,.091,.078],fine?.023:0)
  const n=fine?32:16
  const path=Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/n
    return at(.165*Math.cos(a),.137*Math.max(-.835,Math.sin(a)),0)
  })
  const axis=unit([0,-.313,1])
  const rim=path.map((p,i)=>{
    const tangent=unit(sub(path[(i+1)%n],path[(i+n-1)%n]))
    const radius=cross(tangent,axis),count=fine?7:5
    const ring=Array.from({length:count},(_,j)=>{
      const a=2*Math.PI*j/count
      return add(p,add(mul(radius,.014*Math.cos(a)),mul(axis,.016*Math.sin(a))))
    })
    return [...ring,ring[0]]
  })
  press(b,slate,[...rim,rim[0]],1)
  for(const s of sides){
    const a=at(s*.043,0,.003),c=at(s*.158,.013,0)
    t.beam(cast,a,c,.038,.046,fine?.009:0)
    if(!fine)continue
    t.beam(flint,at(s*.067,.014,-.007),at(s*.126,.022,-.02),.017,.028,.004)
    t.beam(seal,at(s*.018,-.042,.142),at(s*.184,.017,.089),.013,.014)
    t.beam(lining,at(s*.169,.014,.095),at(s*.202,.027,.081),.023,.029)
    t.box(silver,at(s*.085,.017,-.027),[.014,.009,.017])
    t.box(teal,at(s*.108,.02,-.033),[.012,.011,.015])
  }
  roll(b,cast,[[.625,.197,.069,.042,-.337,namiMeterY],[.671,.216,.089,.041,-.337,.921],
    [.763,.194,.082,.045,-.337,.913],[.836,.182,.066,.037,-.337,.892]])
  t.box(orbit,[-.337,namiMeterY+.001,.617],[.33,.104,.026])
  if(!fine)return
  t.beam(silver,at(-.032,0,-.039),at(.032,0,-.039),.006,.007)
  for(let j=0;j<9;j++){
    const u=(j-4)/4,r=.009+.012*(j%2===0?1:0)
    const y=.953-.021*u*u
    t.beam(j===7?pull:piping,[-.337+.138*u,y,.604],[-.337+.135*u,y-r,.603],.004,.006)
  }
  t.beam(chalk,[-.337,.897,.604],[-.298,.935,.602],.004,.006)
  // The wide brake pad sits just aft of the longer accelerator.
  // Both pivots enter the bulkhead below the column.
  for(const [x,y,z,w,h] of [[-.366,.411,.697,.089,.058],[-.236,.403,.735,.048,.087]]){
    t.beam(steel,[x,.611,.797],[x,y,z+.009],.016,.019)
    t.box(seal,[x,y,z],[w,h,.024])
  }
}

export function openTrim(b:Car){
  const {t,fine}=b
  t.box(lining,[0,namiShelf-.016,-1.49],[1.38,.032,.722])
  if(fine)t.box(silver,[0,namiShelf-.001,-1.766],[.186,.008,.041])
  for(const s of sides){
    t.beam(slate,[s*.648,.852,-1.422],[s*.85,.856,-1.514],.037,.124)
    seat(b,s,true)
    seat(b,s,false)
    belt(b,s,true)
    belt(b,s,false)
  }
  t.box(lining,[0,.625,.853],[.934,.287,.282])
  roll(b,slate,[[.678,.595,.071,.04,0,.811],[.74,.716,.109,.079,0,.799],
    [.874,.769,.116,.083,0,.778],[1.045,.741,.104,.053,0,.774]])
  t.box(cast,[0,.52,.459],[.207,.420,.838])
  t.box(saddle,[0,.755,.188],[.192,.081,.253],fine?.023:0)
  wheel(b)
  for(const s of sides){
    // Satin grip, recessed spring catch and a contrasting forearm rest.
    const x=.748*s
    t.box(lining,[x,.66,.299],[.134,.209,.919])
    roll(b,saddle,[[-.021,.031,.041,.022,.701*s,.679],[.074,.053,.047,.026,.683*s,.705],
      [.438,.046,.042,.024,.677*s,.724],[.555,.032,.021,.017,.717*s,.736]])
    t.beam(cast,[s*.684,.741,.099],[s*.694,.754,.468],.041,.036)
    t.beam(steel,[s*.678,.744,.324],[s*.681,.755,.433],.022,.027,fine?.006:0)
    if(!fine)continue
    t.pipe(steel,[s*.641,.819,.753],[s*.644,.815,.682],.037,8)
    t.pipe(iron,[s*.644,.815,.716],[s*.644,.815,.671],.021,8)
    t.box(cast,[s*.518,.881,.855],[.223,.026,.088])
    for(let j=-1;j<=1;j++){
      t.beam(iron,[s*.608,.896,.855+.022*j],[s*.417,.896,.855+.022*j],.007,.014)
    }
    // The winding sash exposes the near side of the opposite door.
    if(s>0&&b.theme==='alpine'){
      t.pipe(fibre,[s*.683,.654,.572],[s*.664,.653,.57],.066,8)
      for(const y of [.629,.653,.677])t.beam(steel,[s*.664,y,.523],[s*.664,y,.616],.004,.006)
    }
  }
}
