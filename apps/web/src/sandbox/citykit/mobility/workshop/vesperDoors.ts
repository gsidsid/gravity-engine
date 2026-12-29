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
  if(!mid){
    const rails=skin.map(r=>[r[0],r[2],r[5],r[8],r[10],r[13],r[15],r[17]])
    press(b,iron,rails,-s,0,1)
    press(b,b.ink,rails,-s,1)
    return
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
    const shoulder=(run:number,d:number)=>r.map(([x,y,z],i):V=>
      [x-s*d*(i>13?.018:i<7?.041:.05),y,z+h*(.009+run*(i>13?.044:.064))])
    draw(lane([v,shoulder(.42,.094),shoulder(.773,.447),shoulder(1,1)]))
  }
}

// A narrow inlet integral to the leading edge of each hind wing. The
// cowl stands proud of the recessed louvers. The louvers drain down
// through the black rail on top of the rocker, clear of the door cut.
function quarter(b:Car,s:number){
  const {mid,fine,t}=b
  const step=[
    [-1.061,.872,.317,.653],[-1.021,.902,.34,.671],
    [-.956,.924,.362,.687],[-.804,.938,.398,.682],
    [-.775,.937,.423,.675],[-.757,.919,.443,.645],
  ].filter((_,i)=>mid||![1,4].includes(i)).map(([z,x,y,h])=>{
    const p=(u:number,v:number):V=>[s*(x+u),y+(h-y)*v,z]
    return [p(-.1,-.13),p(-.003,-.051),p(.009,.021),p(.01,.093),p(0,.144),
      p(-.018,.196),p(-.021,.755),p(-.003,.835),p(.013,.889),p(.008,.955),
      p(-.008,1.01),p(-.047,1.086)]
  })
  press(b,b.ink,step,-s,0,4)
  press(b,coal,step,-s,4,7)
  press(b,b.ink,step,-s,7,11)
  if(!mid)return
  for(let i=0;i<3;i++){
    const y=.444+i*.046
    const a:V=[s*.886,y-.03,-1.003],c:V=[s*.927,y,-.779]
    t.beam(i?cast:flint,a,c,.013,.034,.003)
    if(fine)t.beam(steel,[s*.912,y-.019,-.96],[s*.944,y+.003,-.816],.005,.006)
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
  pressing(b,f,s)
  rocker(b,s)
  quarter(b,s)
}
