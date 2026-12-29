import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { black, edge, panel, sheet } from './die'
import { press, roll } from './pressingDie'
import { estateSocket } from './pressingEstate'
import type { Post } from './glasshouse'

const warm=metal.satin(0x796b5b),nickel=metal.turned(0xb7ac9e)
const privacy=metal.glass(0x253440),rubber=metal.elastic(0x141819)

// Full-size electrochromic panel installed directly on the measured
// aperture. Both sides of the glass and all its returns are sealed
// by a single continuous gutter under each of the two roof tracks.
export function landau(b:Car,s:number,posts:Post[]){
  const {t,mid}=b
  const height=[1.686,1.781,1.841,1.786,1.682]
  const ridge=posts.map(([,z,x,y],i)=>{
    const h=height[i],d=h-y
    const p=(w:number,l:number):V=>[w*s,l,z]
    return [
      p(x,y),p(x+.009,y+.024),p(x+.004,y+.04),p(x-.009,y+.05),
      p(x-.04,y+.57*d),p(x-.083,y+.723*d),p(x-.109,y+.748*d),
      p(x-.126,y+.734*d),p(x-.144,y+.773*d),
      p(x*.653,h-.019),p(x*.374,h-.005),p(0,h),
    ]
  })
  press(b,seal,ridge,-s,0,2)
  press(b,mid?nickel:edge,ridge,-s,2,3)
  press(b,b.ink,ridge,-s,3,6)
  press(b,black,ridge,-s,6,8)
  press(b,privacy,ridge,-s,8,11)
  const inner=ridge.map(row=>[row[0],[0,row[0][1],row[0][2]] as V])
  press(b,iron,inner,s)
  for(const i of [0,posts.length-1]){
    const r=ridge[i], [x,y,z]=r[0]
    const root:V=[x-.122*s,y,z],out:V=[0,0,i?1:-1]
    for(let j=1;j<r.length;j++)t.face([root,r[j-1],r[j]],black,out)
    t.face([root,r.at(-1)!,inner[i][1]],black,out)
    t.beam(black,[0,y+.017,z],[x*.994,y+.017,z],.047,.057)
  }
}

function rails(b:Car,s:number){
  const {mid,fine,t,theme}=b
  const dry=theme==='badlands',ice=theme==='ice'
  const foot=(x:number,y:number,z:number):V=>[s*x,y,z]
  const rail=[
    [-1.655,.604,1.668],[-1.478,.638,1.748],[-1.319,.657,1.792],
    [-1.121,.661,1.811],[-.781,.664,1.831],[-.463,.666,1.845],
    [-.208,.665,1.848],[.061,.656,1.84],[.267,.643,1.819],
    [.466,.627,1.792],[.608,.595,1.742],[.721,.562,1.668],
  ]
  const draws=(mid?rail:rail.filter((_,i)=>[0,2,4,6,8,9,11].includes(i))).map(([z,x,y])=>{
    const p=(u:number,h:number)=>foot(x+u,y+h,z)
    return [p(-.026,-.015),p(.021,-.017),p(.032,-.009),p(.032,.009),p(.024,.017),
      p(.013,.019),p(.008,.013),p(-.013,.013),p(-.024,.019),p(-.031,.008),
      p(-.031,-.009),p(-.026,-.015)]
  })
  if(mid){
    press(b,seal,draws,-s,0,2)
    press(b,dry?warm:nickel,draws,-s,2,5)
    press(b,black,draws,-s,5,8)
    press(b,dry?warm:nickel,draws,-s,8,11)
  }else press(b,iron,draws.map(r=>[r[0],r[2],r[4],r[8],r[0]]),-s)
  for(const i of [0,draws.length-1]){
    const row=draws[i]
    const pivot=foot(rail[i?rail.length-1:0][1],rail[i?rail.length-1:0][2],row[0][2])
    for(let j=0;j<11;j++)t.face([pivot,row[j],row[j+1]],iron,[0,0,i?1:-1])
  }
  for(const i of [2,6,9]){
    const [z,x,y]=rail[i]
    const blocks=[[-.114,.031,-.048],[-.066,.041,-.007],[.063,.041,-.007],[.108,.034,-.037]]
    roll(b,black,blocks.map(([w,r,h])=>[z+w,r,.061+h*.34,.014,x*s,y-.066+h*.48]))
    if(!fine)continue
    const boss=(d:number)=>foot(x+d,y-.049,z-.018)
    t.pipe(seal,boss(.031),boss(.045),.013,12)
    t.pipe(steel,boss(.042),boss(.048),.009,6)
  }
  if(!mid)return
  // Retractable aerofoil cross carriers on Frost use the forward and
  // aft fittings. A rubber crown keeps salt from sitting on the lock.
  if(ice)for(const i of [2,9]){
    const [z,x,y]=rail[i]
    t.box(iron,foot(x,y+.021,z),[.103,.063,.141],.012)
    if(s<0)continue
    t.loft(steel,[
      [-x,.024,.054,.015,0,0],[-x*.812,.023,.053,.016,.014,0],
      [0,.025,.052,.014,.019,0],[x*.812,.023,.053,.016,.014,0],
      [x,.024,.054,.015,0,0],
    ],[0,y+.031,z],[X,Y,Z])
    t.beam(rubber,foot(.572,y+.067,z),foot(-.572,y+.067,z),.013,.051)
  }else if(dry){
    // Replaceable dusty-silver louvres shelter the rear luggage glass.
    // Their axle bosses all sit in one outer track.
    for(const i of [3,4,5,6]){
      const [z,x,y]=rail[i]
      t.box(iron,foot(x,y+.012,z),[.076,.032,.084],.007)
      if(s<0)continue
      const k=y+.025
      const section=[-x,-x*.63,0,x*.63,x].map(u=>{
        const h=k+.006*(1-(u/x)**2)
        return [[u,h-.022,z-.064],[u,h-.003,z+.024],[u,h,z+.047],[u,h-.007,z+.06]] as V[]
      })
      press(b,warm,section,-1)
      t.beam(black,foot(-x,k-.014,z-.06),foot(x,k-.014,z-.06),.016,.026)
    }
  }else{
    for(const i of [2,9]){
      const [z,x,y]=rail[i]
      t.box(warm,foot(x,y+.018,z),[.063,.034,.137],.007)
      const lug=[[.026,-.056],[.055,-.026],[.055,.029],[.024,.054]]
      for(let k=1;k<lug.length;k++){
        const end=(j:number)=>foot(x,y+lug[j][0],z+lug[j][1])
        t.beam(nickel,end(k-1),end(k),.012,k===2?.019:.015)
      }
    }
  }
}

export function prow(b:Car){
  const {mid,t,fine}=b
  for(const s of sides){
    const p=(x:number,y:number,z:number):V=>[x*s,y,z]
    roll(b,b.ink,[
      [1.291,.043,.021,.011,s*.756,.923],[1.473,.093,.05,.031,s*.748,.927],
      [1.768,.103,.054,.034,s*.741,.927],[2.004,.115,.05,.024,s*.716,.892],
      [2.191,.132,.041,.022,s*.681,.841],[2.314,.074,.026,.015,s*.679,.793],
    ])
    if(!mid)continue
    const at=(x:number,h:number,z:number)=>p(x,h+.968-.108*(z-1.551),z)
    t.beam(black,p(.047,.964,1.383),p(.542,.978,1.422),.042,.087,.007)
    t.beam(iron,at(.685,0,1.528),at(.704,.008,1.818),.023,.046,.005)
    if(!fine)continue
    for(const x of [.117,.181,.245,.309,.373,.437])
      t.beam(panel,p(x,.988,1.386),p(x+.017,.987,1.438),.013,.019)
    t.pipe(seal,p(.481,.984,1.394),p(.485,1.004,1.403),.009,10)
  }
}

// Brushed contact faces on a dark stone guard. The leading tip carries
// the characteristic three-part weather membrane at the charge door.
export function estateHardware(b:Car){
  estateSocket(b)
  for(const s of sides){
    rails(b,s)
    const at=(x:number,y:number,z:number):V=>[x*s,y,z]
    const sole=[[-1.027,.873,.259],[-.96,.929,.242],[-.823,.946,.227],
      [-.203,.951,.224],[.337,.949,.222],[.817,.942,.225],[.936,.92,.239],[1.026,.862,.259]]
    const base=sole.map(([z,w,h])=>{
      const p=(d:number,u:number)=>at(w+d,h+u,z)
      return [p(-.101,.079),p(-.079,.01),p(-.026,0),p(-.007,.008),p(.002,.031),
        p(.004,.086),p(0,.124),p(-.009,.152),p(-.078,.192)]
    })
    press(b,seal,base,-s,0,3)
    press(b,b.ink,base,-s,3,5)
    press(b,b.mid?warm:iron,base,-s,5,6)
    press(b,black,base,-s,6,8)
    for(const j of [0,base.length-1])sheet(b,iron,base[j][0],base[j][2],base[j][7],base[j][8],[0,0,j?1:-1])
    if(!b.fine)continue
    for(const z of [-.666,.716]){
      b.t.beam(rubber,at(.947,.303,z-.116),at(.95,.303,z+.116),.029,.016,.004)
      b.t.beam(nickel,at(.949,.311,z-.103),at(.953,.311,z+.103),.009,.019)
    }
  }
}
