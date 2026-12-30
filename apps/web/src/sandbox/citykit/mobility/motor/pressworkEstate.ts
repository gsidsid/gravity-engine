import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { black, edge, sheet } from './die'
import { press, roll } from './pressingDie'
import { estateSocket } from './pressingEstate'
import type { Post } from './glasshouse'

const warm=metal.satin(0x796b5b),nickel=metal.turned(0xb7ac9e)
const privacy=metal.glass(0x253440),rubber=metal.elastic(0x141819)

// Full-size electrochromic panel installed directly on the measured
// aperture. Both sides of the glass and all its returns are sealed
// by a single continuous gutter under each of the two roof tracks.
export function landau(b:Car,s:number,posts:Post[]){
  const {t,mid,fine}=b
  // Measured heads at D, C, B, front quarter and A. Press the
  // roof independently of the straight glass rake between posts.
  // The outer edge shares every glazing station at all distances.
  const height=[1.642,1.684,1.686,1.681,1.612]
  const ridge:V[][]=[]
  function section(z:number,x:number,y:number,h:number){
    const d=h-y
    const p=(w:number,l:number):V=>[w*s,l,z]
    ridge.push([
      p(x,y),p(x+.006,y+.011),p(x+.005,y+.019),p(x-.003,y+.024),
      p(x-.019,y+.032),p(x-.059,y+.565*d),p(x-.089,y+.671*d),
      p(x-.104,y+.645*d),p(x-.119,y+.682*d),p(x-.149,y+.788*d),
      p(x*.679,h-.014),p(x*.339,h-.004),p(0,h),
    ])
  }
  for(let j=0;j<posts.length;j++){
    const [,z,x,y]=posts[j]
    if(j&&mid){
      const [,a,u,v]=posts[j-1]
      const lift=[0,.004,.0007,.001,.004][j]
      for(const k of fine?[.267,.59,.817]:[.539]){
        section(a+k*(z-a),u+k*(x-u),v+k*(y-v),
          height[j-1]+k*(height[j]-height[j-1])+4*lift*k*(1-k))
      }
    }
    section(z,x,y,height[j])
  }
  press(b,seal,ridge,-s,0,1)
  press(b,mid?nickel:edge,ridge,-s,1,3)
  press(b,b.ink,ridge,-s,3,6)
  press(b,black,ridge,-s,6,8)
  press(b,b.ink,ridge,-s,8,9)
  press(b,privacy,ridge,-s,9,12)
  const inner=ridge.map(row=>[row[0],[0,row[0][1],row[0][2]] as V])
  press(b,iron,inner,s)
  // Roll the brow into the screen. A broad black vertical cap used
  // to make the windscreen appear much shorter than the door glass.
  for(const i of [0,ridge.length-1]){
    const r=ridge[i], [x,y,z]=r[0]
    const root:V=[x-.077*s,y,z],out:V=[0,0,i?1:-1]
    for(let j=1;j<r.length;j++)t.face([root,r[j-1],r[j]],b.ink,out)
    t.face([root,r.at(-1)!,inner[i][1]],b.ink,out)
    const profile=r.map(([u,v,w],j):V=>[u,y+.004+(v-y)*.415,w+out[2]*(.011+.018*j/12)])
    const lower=profile.map(([u,,w]):V=>[u,y-.004,w-.004*out[2]])
    // Start at the bright corner bead. Below it the side door
    // gasket already seals the junction between the two laminates.
    press(b,b.ink,[r,profile],i?-s:s,3)
    press(b,seal,[profile,lower],i?-s:s,3)
    t.face([r[3],profile[3],lower[3],[r[3][0],y,z]],iron,[s,0,0])
  }
}

function rails(b:Car,s:number){
  const {mid,fine,t,theme}=b
  const dry=theme==='badlands',ice=theme==='ice'
  const foot=(x:number,y:number,z:number):V=>[s*x,y,z]
  // Straight extruded loading tracks with independent end shoes. Both
  // crossbars bear at the same height even on the short front land.
  const rail=[
    [-1.496,.637,1.721],[-1.471,.637,1.738],[-1.319,.637,1.739],
    [-1.121,.637,1.739],[-.781,.637,1.739],[-.463,.637,1.739],
    [-.208,.637,1.739],[.061,.637,1.739],[.267,.637,1.739],
    [.466,.637,1.739],[.586,.637,1.738],[.607,.637,1.721],
  ]
  const draws=rail.filter((_,i)=>[0,1,2,9,10,11].includes(i)).map(([z,x,y])=>{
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
    // Replaceable boot lands in the steel channel. The taller centre
    // saddle contains the transverse anti-lift key and its lock.
    const blocks=[[-.117,.034,-.018],[-.098,.047,-.005],[.092,.047,-.005],[.115,.035,-.018]]
    roll(b,black,blocks.map(([w,r,h])=>[z+w,r,.084+h*.32,.009,x*s,y-.079+h*.48]))
    if(mid){
      t.box(iron,foot(x,y-.053,z),[.102,.049,.183],.006)
      t.beam(nickel,foot(x+.05,y-.071,z-.071),foot(x+.05,y-.071,z+.07),.004,.005)
    }
    if(i===6){
      // Rolled load stop, 73 mm above the rail centre at its crest.
      // Folded ends capture the return without closing the T slot.
      const trap=[[-.077,.013,-.009],[-.039,.049,.011],[.017,.053,.02],[.061,.023,-.003]]
      roll(b,dry?warm:iron,trap.map(([u,h,k])=>[z+u,.042,h,.009,s*x,y+k]))
      if(mid){
        t.pipe(seal,foot(x+.033,y+.027,z),foot(x+.049,y+.027,z),.018,12)
        t.pipe(nickel,foot(x+.045,y+.027,z),foot(x+.052,y+.027,z),.012,8)
        if(fine)t.beam(black,foot(x+.052,y+.022,z-.006),foot(x+.052,y+.032,z+.006),.003,.003)
      }
    }
    if(!fine)continue
    const boss=(d:number)=>foot(x+d,y-.049,z-.018)
    t.pipe(seal,boss(.045),boss(.055),.013,10)
    t.pipe(steel,boss(.052),boss(.058),.009,6)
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
    for(const i of [3,4,5]){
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

// Brushed contact faces on a dark stone guard. The leading tip carries
// the characteristic three-part weather membrane at the charge door.
export function estateHardware(b:Car){
  estateSocket(b)
  for(const s of sides){
    rails(b,s)
    const at=(x:number,y:number,z:number):V=>[x*s,y,z]
    // Twin concealed step pads sit on the outboard lip of a hollow
    // rocker. At the wheel return it turns inward and down to meet a
    // replaceable rubber apron, never the sidewall of the steered tyre.
    // The return follows the door foot and folds into the boxed sill.
    // Leave the lifting seam above the elastomer, including at the two
    // outer corners where the step pad climbs back to the wheelhouse.
    const sole=[[-1.036,.873,.252,.836],[-.957,.921,.235,.88],[-.819,.941,.226,.894],
      [-.582,.949,.225,.904],[-.164,.953,.225,.902],[.319,.951,.225,.902],[.669,.946,.225,.903],
      [.821,.937,.226,.894],[.936,.914,.235,.882],[1.04,.862,.252,.829]]
    const base=sole.map(([z,w,h,seat])=>{
      const p=(d:number,u:number)=>at(w+d,h+u,z)
      const lift=Math.max(0,h-.234)
      return [p(-.129,.102),p(-.093,.014),p(-.047,.002),p(-.025,.008),p(-.016,.021),
        p(-.006,.064-.7*lift),p(0,.074-.8*lift),p(.003,.082-.9*lift),p(.001,.091-lift),p(-.009,.098-lift),
        at(seat+.011,.336,z),at(seat,.341,z),at(seat-.044,.353,z)]
    })
    press(b,seal,base,-s,0,3)
    press(b,b.ink,base,-s,3,6)
    press(b,b.mid?warm:iron,base,-s,6,8)
    press(b,seal,base,-s,8,10)
    press(b,black,base,-s,10,12)
    for(const j of [0,base.length-1]){
      const p=base[j]
      b.t.face([p[0],p[2],p[6],p[10],p[12]],iron,[0,0,j?1:-1])
    }
    for(const axle of b.axles)apron(b,s,axle)
    if(!b.mid)continue
    for(const [i,z] of [-.608,.537].entries()){
      const x=i?.947:.948,h=i?.276:.274
      const pad=[[-.191,-.024,.002],[-.153,-.008,.006],[-.103,.001,.012],
        [.093,.003,.012],[.149,-.006,.007],[.179,-.027,.002]]
      const rail=pad.map(([u,w,d])=>[
        at(x+w-.035,h-.009,z+u),at(x+w-.004,h-.01,z+u),at(x+w+.004,h-.006,z+u),
        at(x+w+.003,h+d,z+u),at(x+w-.026,h+.018,z+u)])
      press(b,rubber,rail,-s,0,2)
      press(b,i?steel:warm,rail,-s,2,3)
      press(b,iron,rail,-s,3,4)
      if(!b.fine)continue
      // Two press-fit treads and chipped kick edges below the doors.
      // Each chip keys into the rolled lip at its ends and gets shorter
      // towards the trailing corner. No large-area decal or added shader.
      const patina=metal.grit(b.theme==='ice'?0x929795:b.theme==='badlands'?0x856452:0x636356)
      for(let j=0;j<6;j++){
        const v=z-.089+j*.032
        const w=x+.001+(v-z+.103)*.01
        b.t.box(iron,at(w,h+.001,v),[.012,.015,.014])
        const p=at(w+.002,h-.001,v-.013),q=at(w+.008,h+.006,v-.008)
        b.t.face([p,q,at(w+.002,h-.001,v+.007-.001*j)],j%2?nickel:patina,[s,0,0])
      }
    }
  }
}

// Formed splash curtain. The U-section clamp pinches the full top of the
// rubber below the folded hem. Both the fastener and the flexible toe stay
// inboard of the sill moulding. The rear curtain has a slightly longer
// run for the exit angle of the back tyre.
function apron(b:Car,s:number,axle:number){
  const {t,mid,fine}=b,back=axle<0
  const lower=back?.17:.184
  const at=(x:number,y:number,d:number):V=>[x*s,y,axle-d]
  // Height, inside and outside stations, distance behind axle.
  const stations=[
    [lower,.656,.796,.455],[lower+.006,.638,.817,.454],
    [lower+.023,.623,.836,.449],[.233,.613,.848,.434],
    [.251,.609,.85,.422],[.276,.618,.847,.411],[.297,.626,.834,.409],
  ].filter((_,i)=>fine||!(mid?[1]:[1,2,4,5]).includes(i))
  const rows=stations.map(([y,l,r,d])=>{
    const p=(x:number,h:number)=>at(x,y,d+h)
    const cut=[p(l,.007),p(r-.021,.007),p(r-.007,.011),p(r,.005),
      p(r,-.004),p(r-.009,-.009),p(l,-.009)]
    return mid?cut:[cut[0],cut[3],cut[4],cut[6]]
  })
  if(mid){
    press(b,rubber,rows,s,0,2)
    press(b,black,rows,s,2,4)
    press(b,rubber,rows,s,4,6)
  }else press(b,rubber,rows,s)
  press(b,rubber,rows.map(row=>[row.at(-1)!,row[0]]),s)
  for(const i of [0,rows.length-1]){
    const r=rows[i],out:V=[0,i?1:-1,0]
    if(mid){
      sheet(b,rubber,r[0],r[1],r[5],r[6],out)
      t.face(r.slice(1,6),black,out)
    }else sheet(b,rubber,r[0],r[1],r[2],r[3],out)
  }
  if(!mid)return
  // Fold the clamp up into the tub on the dry side, behind the
  // weather lip. The one lateral pin goes through the outer ear.
  const clip=[.627,.682,.813,.844,.856].map((x,i)=>{
    const k=i===0?.008:i===4?.003:0
    return [at(x,.29,.443),at(x,.244+k,.452),at(x,.234+k,.448),
      at(x,.231+k,.438),at(x,.24+k,.423),at(x,.288,.402)]
  })
  press(b,black,clip,s,0,2)
  press(b,iron,clip,s,2,4)
  press(b,black,clip,s,4,5)
  for(const i of [0,clip.length-1])t.face(clip[i],iron,[i?s:-s,0,0])
  if(!fine)return
  const pin=(x:number)=>at(x,.253,.436)
  t.pipe(black,pin(.852),pin(.858),.0101,12)
  t.pipe(steel,pin(.854),pin(.861),.0062,8)
}
