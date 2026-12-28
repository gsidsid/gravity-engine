import type { Car } from '../../../urban/fleet/schedule'
import { sides, iron, steel, seal, fibre } from '../../../urban/fleet/schedule'
import { type V, unit, sub, add, mul, cross } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { roll, press } from '../motor/pressingDie'
import { mix } from '../motor/die'
import { cast, chalk, flint, orbit, silver, teal } from './marqueShell'

const lining=metal.cord(0x354647), piping=metal.cord(0x88978e)
const saddle=metal.cord(0x694c39), pull=metal.cord(0x996740)
const slate=metal.cord(0x223638), wool=metal.cord(0x3e6865)

// The open door glass is the only sight line into the physical cabin.
// Sections run up the chair. Wrap the cloth over the bolster and around
// the back in one piece, keeping a separate insert between the two seams.
function seat(b:Car,s:number,front:boolean){
  const {t,fine}=b
  const x=s*.337,z=front?.111:-.844
  const at=(u:number,v:number,d:number):V=>[x+u,v,z+d]
  const lower=front?(s<0?wool:saddle):slate
  t.box(cast,at(0,.676,-.016),[.329,.146,.329],.021)
  roll(b,lower,[[z-.203,.193,.056,.032,x,.771],[z-.071,.232,.061,.04,x,.765],
    [z+.148,.217,.066,.044,x,.779],[z+.214,.203,.044,.029,x,.772]])
  const stations=[
    [.76,.173,-.116,.06,.032],[.851,.209,-.122,.079,.086],
    [.966,.202,-.137,.085,.068],[1.093,.21,-.164,.067,.048],
    [1.173,.198,-.189,.053,.039],[1.224,.169,-.194,.044,.016],[1.243,.143,-.199,.024,.008],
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
  press(b,lining,rows,-1,0,4)
  press(b,front?lower:lining,rows,-1,4,8)
  press(b,lining,rows,-1,8)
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
  for(const side of sides){
    const q=side*.064
    t.pipe(steel,at(q,1.217,-.206),at(q,1.304,-.201),.009,fine?10:6)
    if(!fine)continue
    t.pipe(slate,at(q,1.226,-.206),at(q,1.259,-.205),.018,12,.014)
    const i=side<0?4:8
    for(let k=1;k<rows.length;k++){
      t.beam(piping,mix(rows[k-1][i],rows[k][i],-.047),
        mix(rows[k-1][i],rows[k][i],1.047),.006,.008)
    }
  }
  // A bowed top and a front neck roll replace the straight-edged pad.
  roll(b,slate,[[z-.272,.086,.052,.035,x,1.345],[z-.249,.117,.07,.054,x,1.346],
    [z-.204,.135,.077,.061,x,1.346],[z-.168,.128,.071,.061,x,1.343],
    [z-.141,.091,.053,.039,x,1.335]])
  if(!fine)return
  roll(b,front?lower:lining,[[z-.189,.126,.056,.038,x,1.336],[z-.15,.122,.059,.043,x,1.326],
    [z-.134,.109,.053,.038,x,1.317],[z-.126,.092,.038,.023,x,1.313]])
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
  if(!front)return
  const lock=at(-.241*s,.833,-.011)
  t.beam(seal,at(-.179*s,.737,-.086),lock,.041,.024)
  t.box(lining,lock,[.051,.071,.066],.008)
  t.box(pull,at(-.241*s,.87,-.013),[.041,.012,.027],.003)

  // The belt remains stowed against its own B post. A roller returns it
  // below the hinge. No belt spans the empty seat or the open window.
  const lug:V=[s*.693,1.417,-.207],low:V=[s*.613,.748,-.155]
  t.beam(slate,[s*.758,1.421,-.211],lug,.069,.057,.007)
  t.beam(steel,lug,[s*.692,1.39,-.198],.018,.061)
  t.beam(slate,lug,low,.012,.048)
  t.beam(slate,low,[s*.563,.611,-.179],.067,.052,.009)
  const tang=mix(lug,low,.46)
  t.box(steel,tang,[.022,.019,.056])
  t.box(lining,tang,[.03,.029,.045],.004)
}

// Physical steering rim with a gently flattened lower chord. The two
// thumb rests carry separate spring switches. Recess the static scale
// behind a non-luminous smoked lens and shade it with the rolled hood.
function wheel(b:Car){
  const {t,fine}=b
  const at=(u:number,v:number,d:number):V=>[-.337+u,.975+v,.448+d+.313*v]
  t.pipe(cast,at(0,-.118,.351),at(0,0,.003),.045,fine?18:10,.032)
  t.box(seal,at(0,0,0),[.128,.091,.078],.023)
  const n=fine?40:20
  const path=Array.from({length:n},(_,i)=>{
    const a=2*Math.PI*i/n
    return at(.165*Math.cos(a),.137*Math.max(-.835,Math.sin(a)),0)
  })
  const axis=unit([0,-.313,1])
  const rim=path.map((p,i)=>{
    const tangent=unit(sub(path[(i+1)%n],path[(i+n-1)%n]))
    const radius=cross(tangent,axis),count=fine?9:6
    const ring=Array.from({length:count},(_,j)=>{
      const a=2*Math.PI*j/count
      return add(p,add(mul(radius,.014*Math.cos(a)),mul(axis,.016*Math.sin(a))))
    })
    return [...ring,ring[0]]
  })
  press(b,slate,[...rim,rim[0]],1)
  for(const s of sides){
    const a=at(s*.043,0,.003),c=at(s*.158,.013,0)
    t.beam(cast,a,c,.038,.046,.009)
    if(!fine)continue
    t.beam(flint,at(s*.067,.014,-.007),at(s*.126,.022,-.02),.017,.028,.004)
    t.beam(seal,at(s*.018,-.042,.142),at(s*.184,.017,.089),.013,.014)
    t.beam(lining,at(s*.169,.014,.095),at(s*.202,.027,.081),.023,.029,.006)
    t.box(silver,at(s*.085,.017,-.027),[.014,.009,.017])
    t.box(teal,at(s*.108,.02,-.033),[.012,.011,.015])
  }
  roll(b,cast,[[.625,.197,.069,.042,-.337,1.028],[.671,.216,.089,.041,-.337,1.033],
    [.763,.194,.082,.045,-.337,1.025],[.836,.182,.066,.037,-.337,1.004]])
  t.box(orbit,[-.337,1.029,.617],[.33,.104,.026],.009)
  if(!fine)return
  t.beam(silver,at(-.032,0,-.039),at(.032,0,-.039),.006,.007)
  for(let j=0;j<17;j++){
    const u=(j-8)/8,r=.009+.012*(j%4===0?1:0)
    const y=1.065-.021*u*u
    t.beam(j===14?pull:piping,[-.337+.138*u,y,.604],[-.337+.135*u,y-r,.603],.004,.006)
  }
  t.beam(chalk,[-.337,1.009,.604],[-.298,1.047,.602],.004,.006)
  for(const q of [-1,1]){
    t.beam(steel,[-.337+.061*q,.819,.734],[-.337+.058*q,.698,.687],.016,.019)
    t.box(seal,[-.337+.058*q,.699,.681],[.072,.044,.031],.006)
  }
}

export function openTrim(b:Car){
  const {t,fine}=b
  for(const s of sides){
    seat(b,s,true)
    seat(b,s,false)
  }
  t.box(lining,[0,.737,.853],[.934,.287,.282],.033)
  roll(b,slate,[[.678,.595,.071,.04,0,.923],[.74,.716,.109,.079,0,.911],
    [.874,.769,.116,.083,0,.89],[1.045,.741,.104,.053,0,.886]])
  t.box(cast,[0,.738,.459],[.207,.208,.838],.032)
  t.box(saddle,[0,.867,.188],[.192,.081,.253],.023)
  wheel(b)
  for(const s of sides){
    // Satin grip, recessed spring catch and a contrasting forearm rest.
    const x=.748*s
    t.box(lining,[x,.772,.299],[.134,.209,.919],.027)
    roll(b,saddle,[[-.021,.031,.041,.022,.701*s,.791],[.074,.053,.047,.026,.683*s,.817],
      [.438,.046,.042,.024,.677*s,.836],[.555,.032,.021,.017,.717*s,.848]])
    t.beam(cast,[s*.684,.853,.099],[s*.694,.866,.468],.041,.036,.007)
    t.beam(steel,[s*.678,.856,.324],[s*.681,.867,.433],.022,.027,.006)
    if(!fine)continue
    t.pipe(steel,[s*.641,.931,.753],[s*.644,.927,.682],.037,12)
    t.pipe(iron,[s*.644,.927,.716],[s*.644,.927,.671],.021,12)
    t.box(cast,[s*.518,.993,.855],[.223,.026,.088],.009)
    for(let j=-1;j<=1;j++){
      t.beam(iron,[s*.608,1.008,.855+.022*j],[s*.417,1.008,.855+.022*j],.007,.014)
    }
    t.pipe(fibre,[s*.683,.766,.572],[s*.664,.765,.57],.066,18)
    for(let j=-2;j<=2;j++){
      const y=.765+.014*j
      t.beam(steel,[s*.664,y,.523],[s*.664,y,.616],.004,.006)
    }
  }
}
