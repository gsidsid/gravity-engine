import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { black, edge, sheet } from './die'
import { press } from './pressingDie'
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
  rails(b,s,ridge)
}

// The three straps land in the metal channel. The electrochromic
// laminate starts another 45 mm inboard. Sample the drawn centre fold,
// including the canopy's shallow camber and the two shoulder tapers.
// This keeps the compressed gasket at the same depth in each drawing.
function railRim(b:Car,s:number,ridge:V[][]){
  const {t,mid,fine}=b
  const p=(x:number,y:number,z:number):V=>[s*x,y,z]
  const groove=(z:number)=>{
    const j=ridge.findIndex(r=>r[7][2]>=z)
    const [x0,y0,a]=ridge[j-1][7],[x1,y1,c]=ridge[j][7]
    const k=(z-a)/(c-a)
    return [s*(x0+k*(x1-x0)),y0+k*(y1-y0)]
  }
  // Sheet, elastomer and two pressed cheeks converge under the top
  // channel. The inside foot stays clear of the panel at all stations.
  const casting=(shape:number[][])=>{
    const rows=shape.filter((_,i)=>fine||!(mid?[1,5]:[1,2,5,6]).includes(i)).map(([z,h,w])=>{
      const [x,y]=groove(z),v=h-y
      const bed=(dx:number,dh:number)=>p(x+w*dx,y+dh,z)
      const wall=(dx:number,k:number)=>{
        const lean=Math.min(1,v/.063)*k
        return p(x+(.637-x)*lean+w*dx,y+.01+(v-.01)*k,z)
      }
      const a=bed(-.013,-.0023)
      return [a,bed(.013,-.0023),bed(.029,.0035),bed(.032,.009),
        wall(.033,.29),wall(.032,.394),wall(.026,.454),
        wall(.025,.765),wall(.031,.891),wall(.027,1),
        wall(-.021,1),wall(-.025,.812),bed(-.028,.01),a]
    })
    const short=rows.map(r=>mid?
      [r[0],r[1],r[3],r[5],r[6],r[8],r[10],r[12],r[13]]:
      [r[0],r[1],r[3],r[8],r[10],r[0]])
    if(fine){
      press(b,seal,rows,-s,0,3)
      press(b,b.ink,rows,-s,3,5)
      press(b,nickel,rows,-s,5,6)
      press(b,iron,rows,-s,6,7)
      press(b,b.ink,rows,-s,7,11)
      press(b,black,rows,-s,11,13)
    }else if(mid){
      press(b,seal,short,-s,0,2)
      press(b,b.ink,short,-s,2,3)
      press(b,nickel,short,-s,3,4)
      press(b,iron,short,-s,4,5)
      press(b,b.ink,short,-s,5,7)
      press(b,black,short,-s,7,8)
    }else {
      press(b,seal,short,-s,0,2)
      press(b,b.ink,short,-s,2)
    }
    // Terminate each forged shoe in-line with the canted groove.
    for(const i of [0,rows.length-1]){
      const r=fine?rows[i]:short[i],normal:V=[0,0,i?1:-1]
      if(fine){
        // Split across the two tucked edges. The bright return over
        // the waist is re-entrant and cannot share one centre fan.
        t.face([r[12],r[0],r[1],r[2],r[3]],seal,normal)
        t.face([r[6],r[3],r[4],r[5]],b.ink,normal)
        t.face([r[11],r[12],r[3],r[6]],iron,normal)
        t.face([r[11],r[6],r[7],r[8],r[9],r[10]],b.ink,normal)
      }else{
        const a=r[0],c=mid?r[5]:r[3]
        const centre:V=[(a[0]+c[0])*.5,(a[1]+c[1])*.5,a[2]]
        for(let j=1;j<r.length;j++)t.face([centre,r[j-1],r[j]],iron,normal)
      }
    }
  }
  casting([[-1.507,1.651,.46],[-1.485,1.678,.58],[-1.438,1.707,.93],[-1.36,1.729,1],
    [-1.271,1.731,1],[-1.243,1.705,.97],[-1.213,1.674,.78],[-1.178,1.663,.51]])
  casting([[-.312,1.664,.56],[-.277,1.679,.73],[-.257,1.705,.89],[-.241,1.737,.98],
    [-.176,1.737,.98],[-.156,1.702,.9],[-.14,1.679,.72],[-.099,1.665,.54]])
  casting([[.349,1.661,.46],[.386,1.677,.67],[.407,1.706,.82],[.43,1.733,1],
    [.494,1.733,1],[.547,1.707,.9],[.586,1.677,.69],[.614,1.659,.44]])

  // The anti-lift clamp is accessible from the street side, with a
  // captive cylinder behind the stainless ferrule on the centre stay.
  const pin=(d:number)=>p(.637+d,1.698,-.208)
  if(mid){
    t.pipe(black,pin(.013),pin(.031),.018,fine?11:9)
    t.pipe(nickel,pin(.029),pin(.035),.013,fine?11:9)
    if(fine){
      t.pipe(iron,pin(.034),pin(.036),.009,10)
      t.beam(black,p(.673,1.694,-.211),p(.673,1.702,-.205),.0025,.003)
    }
  }
}

// Load-bearing extrusion, with a sprung pressure strip inside its top
// channel. One straight rail, two slim folded ends. All accessory lands
// stay at the original 637 mm half-track and 1739 mm clamping datum.
function rails(b:Car,s:number,ridge:V[][]){
  const {mid,fine,t,theme}=b
  const dry=theme==='badlands',ice=theme==='ice'
  const foot=(x:number,y:number,z:number):V=>[s*x,y,z]
  railRim(b,s,ridge)
  // Z, transverse centre, undercut and upper edge, width ratio.
  const path=[
    [-1.491,.622,1.655,1.678,.61],[-1.47,.626,1.669,1.706,.75],
    [-1.423,.634,1.699,1.738,.94],[-1.375,.637,1.711,1.754,1],
    [-1.334,.637,1.714,1.758,1],[.487,.637,1.714,1.758,1],
    [.508,.637,1.711,1.754,1],[.545,.635,1.7,1.736,.97],
    [.585,.629,1.673,1.704,.73],[.602,.624,1.656,1.677,.54],
  ]
  const stations=path.filter((_,i)=>fine||!(mid?[1,8]:[1,3,6,8]).includes(i))
  const draws=stations.map(([z,x,y,h,w])=>{
    const p=(u:number,k:number)=>foot(x+u*w,y+(h-y)*k,z)
    const a=p(-.022,.074)
    return [a,p(.023,0),p(.033,.127),p(.035,.293),
      p(.035,.487),p(.032,.812),p(.027,.95),p(.014,1),
      p(.011,.823),p(-.012,.823),p(-.015,1),p(-.028,.93),
      p(-.034,.747),p(-.032,.215),a]
  })
  const profile=fine?draws:draws.map(r=>mid?
    [r[0],r[2],r[4],r[6],r[7],r[10],r[12],r[13],r[14]]:
    [r[0],r[3],r[6],r[11],r[13],r[0]])
  if(fine){
    press(b,black,draws,-s,0,3)
    press(b,warm,draws,-s,3,4)
    press(b,dry?warm:edge,draws,-s,4,5)
    press(b,nickel,draws,-s,5,7)
    press(b,seal,draws,-s,7,10)
    press(b,edge,draws,-s,10,13)
    press(b,iron,draws,-s,13)
  }else{
    const start=mid?2:1
    press(b,black,profile,-s,0,start)
    press(b,dry?warm:nickel,profile,-s,start,mid?4:3)
    press(b,iron,profile,-s,mid?4:3)
  }
  for(const i of [0,profile.length-1]){
    const r=profile[i],normal:V=[0,0,i?1:-1]
    if(fine){
      // Terminate each lip of the T groove separately. Keep the
      // insert exposed from the ends as well as from above.
      t.face([r[8],r[5],r[6],r[7]],nickel,normal)
      t.face([r[9],r[10],r[11],r[12]],edge,normal)
      t.face([...r.slice(0,6),r[8],r[9],r[12],r[13]],iron,normal)
    }else t.face(r.slice(0,-1),iron,normal)
  }
  // Central raised eye. A strap passes through the clear opening
  // between the two cheeks, without obstructing either load station.
  const ribs=[[-.082,1.746,1.735],[-.062,1.776,1.744],[-.034,1.806,1.78],
    [-.023,1.812,1.786],[.024,1.812,1.786],[.035,1.807,1.781],
    [.059,1.777,1.745],[.081,1.746,1.736]]
  const buckle=ribs.filter((_,k)=>fine||![2,5].includes(k)).map(([d,h,l])=>{
    const p=(x:number,y:number)=>foot(.637+x,y,-.208+d)
    const a=p(-.016,l)
    return [a,p(.016,l),p(.019,l+.004),p(.019,h-.004),
      p(.014,h),p(-.014,h),p(-.019,h-.004),p(-.019,l+.004),a]
  })
  const ring=fine?buckle:buckle.map(r=>[r[0],r[1],r[4],r[5],r[0]])
  press(b,iron,ring,-s,0,1)
  press(b,dry?warm:edge,ring,-s,1,fine?4:2)
  press(b,nickel,ring,-s,fine?4:2,fine?6:3)
  press(b,iron,ring,-s,fine?6:3)
  for(const i of [0,ring.length-1])t.face(ring[i].slice(0,-1),iron,[0,0,i?1:-1])
  const beamSeats=[-1.319,.466]
  const x=.637,y=1.739
  // Each accessory bears on the extrusion through a short rolled clip.
  // The lower tongue enters the slot. Forward and aft clips are sealed
  // by the same replaceable outer bead.
  const clip=(z:number,length:number,width:number,cap:number)=>{
    const wing=[-.5,.11,.5].map(k=>{
      const p=(u:number,h:number)=>foot(x+width*u,y+cap*h,z+k*length)
      const a=p(-.7,-.109)
      return [a,p(.652,-.109),p(1,.195),p(.962,.622),
        p(.591,k===.11?1:.86),p(-.664,k===.11?.964:.78),p(-.808,.224),a]
    })
    if(!mid){
      const simplified=[wing[0],wing[2]].map(r=>[r[0],r[2],r[4],r[5],r[0]])
      press(b,iron,simplified,-s)
      for(const i of [0,1])t.face(simplified[i].slice(0,-1),black,[0,0,i?1:-1])
      return
    }
    press(b,black,wing,-s,0,2)
    press(b,dry?warm:edge,wing,-s,2,3)
    press(b,dry?edge:nickel,wing,-s,3,4)
    press(b,iron,wing,-s,4,7)
    for(const i of [0,2])t.face(wing[i].slice(0,-1),black,[0,0,i?1:-1])
    // The crossbar release is on the outer cheek. The three shade
    // blades are synchronised and use only the leading pair of locks.
    if(!fine||dry&&z<-.47)return
    const key=(d:number)=>foot(x+width+d,y+cap*.435,z-.009)
    t.pipe(black,key(-.01),key(.0023),cap*.229,dry?8:10)
    t.pipe(warm,key(.001),key(.0038),cap*.16,dry?6:8)
    if(!dry){
      const pin=(v:number)=>foot(x+width+.0036,y+cap*(.435+v),z-.009-v*cap*.58)
      t.beam(black,pin(-.104),pin(.104),.002,.0022)
    }
  }
  // Retractable aerofoil cross carriers on Frost use the forward and
  // aft fittings. A rubber crown keeps salt from sitting on the lock.
  if(ice)for(const z of beamSeats){
    clip(z,.141,.049,.057)
    if(s<0)continue
    if(!mid){
      t.loft(steel,[[-x,.021,.047,0],[0,.023,.046,0,.019],[x,.021,.047,0]],
        [0,y+.031,z],[X,Y,Z])
      continue
    }
    t.loft(steel,[
      [-x,.024,.054,.015,0,0],[-x*.812,.023,.053,.016,.014,0],
      [0,.025,.052,.014,.019,0],[x*.812,.023,.053,.016,.014,0],
      [x,.024,.054,.015,0,0],
    ],[0,y+.031,z],[X,Y,Z])
    t.beam(rubber,foot(.572,y+.067,z),foot(-.572,y+.067,z),.013,.051)
  }else if(dry){
    // Replaceable dusty-silver louvres shelter the rear luggage glass.
    // Their axle bosses all sit in one outer track.
    for(const z of [-1.121,-.781,-.463]){
      clip(z,.088,.043,.035)
      if(s<0)continue
      const k=y+.025
      const section=(mid?[-x,-x*.63,0,x*.63,x]:[-x,0,x]).map(u=>{
        const h=k+.006*(1-(u/x)**2)
        return [[u,h-.022,z-.064],[u,h-.003,z+.024],[u,h,z+.047],[u,h-.007,z+.06]] as V[]
      })
      if(mid){
        press(b,warm,section,-1)
        press(b,iron,section.map(r=>[r[3],r[0]]),-1)
        t.beam(black,foot(-x,k-.0155,z-.06),foot(x,k-.0155,z-.06),.016,.026)
      }else press(b,warm,section.map(r=>[r[0],r[2],r[3],r[0]]),-1)
    }
  }else{
    for(const z of beamSeats){
      clip(z,.136,.037,.038)
      // One folded cleat. Keep daylight beneath the bridge for a tie,
      // with both legs secured inside the rolled shoe.
      const tie=[[-.058,.031,.02],[-.047,.047,.026],[-.031,.061,.047],
        [-.023,.064,.051],[.022,.064,.051],[.03,.062,.048],
        [.046,.047,.026],[.057,.031,.02]]
      const lug=tie.filter((_,i)=>fine||!(mid?[2,5]:[1,2,5,6]).includes(i)).map(([w,h,l])=>{
        const p=(u:number,j:number)=>foot(x+u,y+j,z+w)
        const a=p(-.01,l)
        return fine?[a,p(.01,l),p(.011,h-.003),p(.008,h),p(-.007,h),
          p(-.011,h-.003),a]:[a,p(.01,l),p(.01,h),p(-.01,h),a]
      })
      press(b,iron,lug,-s,0,1)
      press(b,nickel,lug,-s,1,fine?4:3)
      press(b,warm,lug,-s,fine?4:3)
      if(mid)for(const j of [0,lug.length-1])
        t.face(lug[j].slice(0,-1),black,[0,0,j?1:-1])
    }
  }
}

// Brushed contact faces on a dark stone guard. The leading tip carries
// the characteristic three-part weather membrane at the charge door.
export function estateHardware(b:Car){
  estateSocket(b)
  for(const s of sides){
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
