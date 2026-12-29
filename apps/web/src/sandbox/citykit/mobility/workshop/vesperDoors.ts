import { type Car, sides, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { type Frame, rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { flank, pin } from '../heavy/form'
import { cast, silver, flint } from './marqueShell'
import { dish, edge, scrub, coal } from './shop'

// The door cut follows the heel of the quarter-light at the back
// and the base of the screen pillar in front. Both flanges turn into
// the wing in lacquer with just a narrow rubber seam between them.
function pressing(b:Car,f:Frame,s:number){
  const {mid,fine}=b
  const build=(k:number)=>{
    const heel=-.697+1.676*k,head=-.661+1.779*k
    const [,,,x,y,w,h]=rib(f,head)
    const bow=4*k*(1-k),front=Math.max(0,(k-.835)/.165)
    const p=(x:number,y:number,u=0):V=>[s*x,y,heel+u*(head-heel)]
    const vent=.049*(1-k)*(1-k),toe=.917-.011*k+.009*bow-.025*front
    const waist=.919+.007*bow+.016*front
    return [
      p(toe-.072,.259),p(toe-.01,.266),p(toe,.283),
      p(toe+.002,.304),p(toe-.001,.319),p(toe-.009,.328),
      p(.908+.008*bow-.014*front,.35),
      p(.913+.009*bow-.015*front,.387+vent*.13,.041),
      p(.902+.018*bow-.01*front,.427+vent*.47,.077),
      p(.907+.013*bow-vent*.485,.461+vent,.151),
      p(.912+.008*bow-vent*.414,.53+vent*1.13,.217),
      p(waist-.008,.633+vent*.459,.424),
      p(waist,.682+vent*.406,.672),p(waist-.001,y-.039,.941),
      p(x+.008,y-.012,1),p(x+.004,y+.003,1),
      p(x-.012,y+.022,1),p(w+.005,h+.003,1),p(w-.018,h-.004,1),
    ]
  }
  const stations=fine?[0,.028,.08,.136,.217,.31,.438,.58,.713,.835,.902,.969,1]:
    mid?[0,.073,.185,.437,.684,.835,.922,1]:[0,.233,.635,.835,1]
  const skin=stations.map(build)
  let shut=skin[0]
  if(!mid){
    const rails=skin.map(r=>[r[0],r[2],r[5],r[7],r[8],r[9],r[10],r[11],r[13],r[15],r[17]])
    press(b,iron,rails,-s,0,1)
    press(b,b.ink,rails,-s,1)
    return shut
  }
  const draw=(rows:V[][])=>{
    press(b,coal,rows,-s,0,2)
    press(b,b.ink,rows,-s,2,5)
    press(b,b.ink,rows,-s,5,8)
    press(b,b.ink,rows,-s,8,11)
    press(b,b.ink,rows,-s,11,14)
    press(b,b.ink,rows,-s,14,16)
    press(b,b.ink,rows,-s,16,17)
    press(b,seal,rows,-s,17,18)
  }
  draw(skin)
  for(const h of sides){
    const r=h<0?skin[0]:skin.at(-1)!
    const arris=(d:number,k:number)=>r.map(([x,y,z]):V=>[x-s*k,y,z+h*d])
    const lane=(rows:V[][])=>h<0?rows.reverse():rows
    const p=arris(.002,.0017),q=arris(.007,.0017),v=arris(.009,0)
    draw(lane([r,arris(.0013,.0004),p]))
    press(b,seal,lane([p,arris(.0027,.0034),arris(.0063,.0034),q]),-s)
    draw(lane([q,arris(.0077,.0004),v]))
    if(h<0){shut=v;continue}
    const shoulder=(run:number,d:number)=>r.map(([x,y,z],i):V=>
      [x-s*d*(i>13?.018:i<7?.041:.05),y,z+h*(.009+run*(i>13?.044:.064))])
    draw(lane([v,shoulder(.42,.094),shoulder(.773,.447),shoulder(1,1)]))
  }
  return shut
}

// The cooling cheek runs from the actual door return into the first
// rib of the rear wheel arch. The outlet is an opening in the cheek,
// with a dark collector, a lip and three replaceable deflectors.
function quarter(b:Car,s:number,shut:V[]){
  const {mid,fine,t}=b
  // Width and height at the hidden wing tie. Third coordinate is the
  // maximum width of the shallow blister between the wing and shut.
  const tie=[
    [.812,.257,.837],[.822,.269,.903],[.827,.288,.916],
    [.832,.311,.922],[.836,.325,.925],[.84,.334,.926],
    [.842,.348,.925],[.846,.372,.933],[.853,.419,.939],
    [.86,.471,.941],[.873,.554,.941],[.883,.603,.942],
    [.892,.687,.937],[.907,.793,.927],[.911,.827,.923],
    [.912,.842,.921],[.899,.864,.908],[.811,.883,.81],
    [.785,.887,.787],
  ]
  const intervals=mid?[0,.087,.183,.29,.432,.572,.72,.832,.926,1]:
    [0,.183,.457,.832,1]
  const shell=intervals.map(u=>{
    if(u===1)return shut
    return shut.map(([x,y,z],i):V=>{
      const [root,base,crest]=tie[i]
      // A shoulder rolled towards the fore edge. Keep the door tip
      // clean as it meets the unbroken edge of the complete aperture.
      const aft=Math.max(0,1-u/.291),fore=Math.max(0,(u-.614)/.386)
      const w=crest+(root-crest)*aft*aft+(x*s-crest)*fore*fore
      return [w*s,base+(y-base)*u,-1.112+(z+1.112)*u]
    })
  })
  const left=mid?2:1,right=mid?7:3
  const underside=7,top=11
  const span=(rows:V[][],cut:boolean)=>{
    if(mid){
      press(b,coal,rows,-s,0,2)
      press(b,b.ink,rows,-s,2,5)
      press(b,b.ink,rows,-s,5,underside)
      press(b,b.ink,rows,-s,top,14)
      press(b,b.ink,rows,-s,14,17)
      press(b,seal,rows,-s,17,18)
    }else{
      press(b,b.ink,rows.map(r=>[r[0],r[2],r[5],r[7]]),-s)
      press(b,b.ink,rows.map(r=>[r[11],r[13],r[15],r[17]]),-s)
    }
    if(!cut)press(b,b.ink,rows,-s,underside,top)
  }
  span(shell.slice(0,left+1),false)
  span(shell.slice(left,right+1),true)
  span(shell.slice(right),false)

  const perimeter=shell[left].slice(underside,top+1)
  for(let i=left+1;i<=right;i++)perimeter.push(shell[i][top])
  for(let j=top-1;j>=underside;j--)perimeter.push(shell[right][j])
  for(let i=right-1;i>left;i--)perimeter.push(shell[i][underside])
  const ring=(scale:number,offset:number)=>{
    const row=perimeter.map(([x,y,z]):V=>{
      const u=(z+.905)/.133,v=(y-.513)/.122
      // Shear the upper edge into the high shoulder, with a clipped
      // heel to preserve a drainage land at the back. The short rim
      // tapers out of the stream along the underside.
      const chamfer=Math.max(0,Math.abs(u)+Math.abs(v)-1.54)
      const inset=scale-chamfer*(1-scale)*.676
      return [s*(x*s+offset),.513+(y-.513)*inset,-.905+(z+.905)*inset]
    })
    row.push(row[0])
    return row
  }
  const well=ring(.752,-.026),rim=perimeter.concat([perimeter[0]])
  if(mid){
    press(b,coal,[well,ring(.797,-.012),ring(.846,.001)],s)
    press(b,flint,[ring(.846,.001),ring(.877,.004)],s)
    press(b,b.ink,[ring(.877,.004),ring(.949,.004),rim],s)
  }else press(b,coal,[well,rim],s)
  const centre:V=[s*.895,.511,-.904]
  for(let i=1;i<well.length;i++)t.face([centre,well[i-1],well[i]],coal,[s,0,0])
  if(!mid)return

  // Every blade turns down into the collector at both ends. The inner
  // edge extends into the backing and the exposed land catches light.
  const stations=fine?[-1.003,-.981,-.923,-.838,-.802]:[-.998,-.914,-.807]
  for(let j=0;j<3;j++){
    const rows=stations.map((z,i)=>{
      const tip=!i||i===stations.length-1
      const h=.461+j*.044+(z+.904)*.185
      const x=.928-(tip?.016:0)-.002*j
      const p=(u:number,v:number):V=>[s*(x+u),h+v,z]
      return [p(-.038,.004),p(-.008,-.008),p(0,-.006),
        p(.002,0),p(-.005,.006),p(-.038,.015)]
    })
    press(b,cast,rows,-s,0,2)
    press(b,j===2?steel:flint,rows,-s,2,4)
    press(b,coal,rows,-s,4,5)
    for(const i of [0,rows.length-1])t.face(rows[i],cast,[0,0,i?1:-1])
  }
}

function rocker(b:Car,s:number){
  const {mid,fine}=b
  const rail=[
    [-1.091,.875,.211,.356],[-1.028,.912,.193,.345],[-.935,.94,.18,.325],
    [-.745,.942,.173,.312],[-.486,.941,.171,.306],[-.031,.934,.17,.302],
    [.563,.927,.172,.293],[.873,.917,.181,.29],[1.008,.89,.196,.307],
    [1.062,.854,.214,.317],
  ].filter((_,i)=>mid||![1,3,5,7].includes(i)).map(([z,x,y,h])=>{
    const p=(u:number,v:number):V=>[s*(x-u),y+(h-y)*v,z]
    return [p(.109,.037),p(.023,0),p(.004,.066),p(0,.162),p(.001,.254),
      p(.007,.317),p(.018,.401),p(.027,.751),p(.056,1),p(.115,.977)]
  })
  press(b,coal,rail,-s,0,3)
  press(b,mid?flint:iron,rail,-s,3,5)
  press(b,b.ink,rail,-s,5,8)
  press(b,seal,rail,-s,8)
  for(const j of [0,rail.length-1])b.t.face(rail[j],cast,[0,0,j?1:-1])
  if(!mid)return
  const f=flank(s)
  // Form a sunk handle with separate finger clearance and thumb release.
  dish(b,[s*.933,.714,-.479],f,iron,.242,.046,.061,.008,seal,.009)
  edge(b,[s*.936,.716,-.476],f,silver,.192,.021,.014,.005)
  if(fine){
    pin(b,[s*.938,.716,-.404],f,.005)
    edge(b,[s*.947,.219,-.735],f,cast,.158,.032,.044,.007)
    scrub(b,[s*.947,.22,-.735],f,.127,.014,171+s)
  }
}

export function vesperDoors(b:Car,f:Frame,s:number){
  const shut=pressing(b,f,s)
  rocker(b,s)
  quarter(b,s,shut)
}
