import { type Car, iron, seal, sides, steel } from '../../../urban/fleet/schedule'
import { type V, type Coating, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { end, flank, front, insert, pin, top } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { cast, flint, paint, silver } from './marqueShell'
import { chalk, coal, type } from './shop'

// Axial coordinates are also vehicle Z. The cartridge's two machined
// trunnions, not the compressor skin, carry the lateral mounting pins.
// Keep the bore open all the way to the head stop.
const shaft:V=[0,1.989,0]
const nickel=metal.turned(0xb4b7b1),foil=metal.satin(0x969e9f)
const oxide=metal.satin(0x9e8a76)
const paintCase=paint(0x707a7c,.437),shield=paint(0xaab6b1,.489)
const steelHot=metal.satin(0x71584a),carbon=metal.grit(0x444648)
const brass=metal.turned(0x997448),mark=paint(0xab7835,.42)
const at=(a:number,r:number,z:number):V=>[r*Math.cos(a),shaft[1]+r*Math.sin(a),z]
type Rim=[number,number][]

// Wide airfoils twist from the root to the casing. No paper fan or
// front cap. The lip and suction surface return behind the pressure
// surface. Both ends penetrate their respective retaining rings.
function stator(b:Car){
  const {fine,mid}=b
  const n=b.theme==='ice'?11:b.theme==='alpine'?13:9
  const sweep=tau/n
  for(let i=0;i<n;i++){
    const a=i*sweep+.11
    const hand=b.theme==='badlands'?-1:1
    const piece=(r:number,t:number)=>{
      const c=a+hand*sweep*(t*.63-.22*t*t)
      const p=(u:number,d:number)=>at(c+hand*sweep*u,r,-2.853+d-.047*t)
      const w=.425-.122*t
      const side=[p(-w,.076),p(-w*.831,.035),p(.043,-.017),p(.916*w,-.024),p(w,-.019),
        p(w*.941,-.006),p(.118,.014),p(-w*.76,.068)]
      if(!fine)return mid?[side[0],side[2],side[4],side[6]]:[side[0],side[2],side[4]]
      return side
    }
    const rows=[piece(.209,0)]
    if(fine)rows.push(piece(.302,.22))
    if(mid)rows.push(piece(.42,.515))
    if(fine)rows.push(piece(.557,.834))
    rows.push(piece(.629,1))
    // Burnished leading edge on the pressure face. Keep a tangent break
    // at the last bend instead of extending dull case paint onto the lip.
    const split=fine?4:2
    const skin=b.theme==='badlands'?oxide:foil
    if(fine){
      press(b,skin,rows,-hand,0,3)
      press(b,nickel,rows,-hand,3,split)
    }else press(b,skin,rows,-hand,0,split)
    if(mid){
      for(const row of rows)row.push(row[0])
      press(b,cast,rows,-hand,split,rows[0].length-1)
    }
  }
}

// Radial fasteners go through the lug and the facing flange, never
// through the unsupported centre of a blade.
function inlet(b:Car,n:number){
  const {t,mid,fine,theme}=b
  const f=end(-1)
  const cold=theme==='ice',copper=theme==='badlands'
  const turn=(m:Coating,path:Rim)=>t.turn(m,shaft,path,n,front)
  turn(iron,[[-2.629,.61],[-2.904,.607],[-2.959,.619]])
  turn(copper?oxide:foil,[[-2.959,.619],[-2.981,.657],[-2.972,.692]])
  turn(flint,[[-2.972,.692],[-2.924,.759],[-2.69,.73]])
  turn(copper?steelHot:flint,[[-2.949,.686],[-2.943,.733],[-2.898,.784],
    [-2.831,.787],[-2.794,.757],[-2.611,.73]])
  turn(carbon,[[.291,.174],[-2.338,.168],[-2.687,.166],[-2.798,.182]])
  turn(steel,[[-2.739,.175],[-2.824,.173],[-2.971,.174],[-2.996,.181]])
  turn(nickel,[[-2.996,.181],[-2.993,.202],[-2.961,.222]])
  turn(flint,[[-2.961,.222],[-2.882,.238],[-2.719,.237]])
  turn(coal,[[-2.778,.222],[-2.68,.244],[.303,.195],[.314,.169]])
  stator(b)
  if(!mid)return
  turn(nickel,[[-2.974,.635],[-2.987,.646],[-2.985,.658],[-2.968,.67]])
  turn(cold?shield:copper?brass:cast,[[-2.944,.196],[-2.949,.232],[-2.879,.246],
    [-2.824,.246],[-2.814,.224]])
  turn(coal,[[-2.888,.773],[-2.874,.797],[-2.836,.797],[-2.828,.773]])
  for(let i=0;i<8;i++){
    const a=tau*(i+.5)/8
    const p=at(a,.714,-2.977)
    t.pipe(flint,at(a,.714,-2.854),p,.036,fine?12:6)
    t.pipe(iron,at(a,.714,-2.967),at(a,.714,-2.986),.028,6)
    if(fine){
      pin(b,at(a,.714,-2.986),f,.017,nickel)
      t.turn(steel,p,[[-.022,.037],[-.006,.047],[.003,.045],[.004,.032]],14,f)
      t.pipe(flint,at(a,.201,-2.954),at(a,.201,-3.003),.012,6)
    }
  }
  // Index marks on the split retainers are confined to their actual
  // mounting sectors. Their return lips disappear inside the flange.
  for(const i of [0,2,4,6]){
    const a=i*tau/8
    t.turn(cold?shield:copper?brass:mark,shaft,[[-2.916,.699],[-2.964,.704],
      [-2.951,.748],[-2.894,.763]],fine?4:2,front,a-.091,a+.091)
    if(fine){
      t.pipe(iron,at(a,.729,-2.921),at(a,.729,-2.968),.018,10)
      pin(b,at(a,.729,-2.968),f,.011,steel)
    }
  }
}

// Convert a trunnion band into a stepped rolled section. Each one
// carries two collars on the outside and the pins sit in their shadow.
function yoke(b:Car,z:number,n:number){
  const {t,mid,fine}=b
  const d=(m:Coating,points:Rim)=>t.turn(m,[0,shaft[1],z],points,n,front)
  d(iron,[[-.14,.686],[-.112,.777],[-.079,.809],[.071,.809],[.113,.761],[.14,.688]])
  if(mid){
    d(steel,[[-.039,.794],[-.035,.828],[.03,.828],[.034,.793]])
    if(fine)d(b.theme==='badlands'?oxide:nickel,[[-.071,.802],[-.067,.817],[-.053,.817],[-.048,.802]])
    for(const s of sides){
      const x=s*.756
      t.box(cast,[x,1.762,z],[.144,.284,.266],.024)
      t.pipe(flint,[x,1.741,z],[s*.889,1.741,z],.111,fine?14:9)
      if(fine)for(const u of [-.083,.083])pin(b,[s*.828,1.867,z+u],flank(s),.014,silver)
    }
  }
}

// Distinct exchange units. Range hauls an open-stage fan, Frost uses
// a split vacuum quilt and Copper returns a heat-discoloured reducer
// with its clamp bands and cooling tubes still fitted.
function housing(b:Car,n:number){
  const {mid,fine,t,theme}=b
  const cold=theme==='ice',hot=theme==='badlands'
  const finish=cold?shield:hot?steelHot:paintCase
  const turn=(m:Coating,path:Rim)=>t.turn(m,shaft,path,n,front)
  turn(carbon,[[-2.577,.536],[-2.669,.594],[-2.765,.606],[-2.756,.695],
    [-2.674,.728],[-2.216,.716],[-1.951,.654],[-.592,.667],[-.478,.707],
    [.283,.718],[.411,.643],[.46,.526],[.46,.342],[.359,.203],[.213,.18]])
  // The air passage returns from the delivery cone to the fan lip.
  // These faces are inward winding. At a quarter view they are visible
  // between the rotor tips, where the outer casing is back-face culled.
  turn(coal,[[.312,.178],[.274,.236],[.231,.353],[.137,.414],
    [-1.856,.474],[-2.274,.502],[-2.558,.521],[-2.681,.621]])
  if(mid){
    turn(cast,[[-2.101,.514],[-2.119,.479],[-2.206,.478],[-2.244,.503]])
    turn(carbon,[[-2.463,.542],[-2.538,.502],[-2.562,.51],[-2.57,.551]])
    for(let i=0;i<12;i++){
      const a=(i+.5)*tau/12
      t.beam(iron,at(a,.217,-2.231),at(a+.191,.524,-2.193),.049,.041)
    }
  }
  turn(iron,[[-2.77,.722],[-2.752,.789],[-2.643,.79],[-2.616,.701]])
  turn(flint,[[.19,.708],[.203,.767],[.284,.767],[.326,.682]])
  if(cold){
    turn(finish,[[-2.196,.705],[-2.139,.76],[-1.981,.785],[-.751,.785],
      [-.603,.762],[-.402,.691]])
    turn(coal,[[-1.452,.739],[-1.437,.803],[-1.376,.803],[-1.364,.749]])
    if(mid){
      for(const z of [-1.98,-1.012,-.699])
        turn(flint,[[z-.018,.749],[z-.012,.795],[z+.012,.795],[z+.017,.74]])
      for(const s of sides){
        t.beam(cast,[s*.652,2.364,-2.09],[s*.654,2.377,-.612],.077,.165)
        t.pipe(steel,[s*.726,2.401,-2.079],[s*.722,2.408,-.634],.034,fine?16:9)
        for(const z of [-1.933,-.884])
          t.box(iron,[s*.72,2.382,z],[.116,.103,.081],.009)
      }
    }
  }else if(hot){
    turn(finish,[[-2.216,.706],[-2.15,.767],[-1.95,.766],[-1.808,.689],
      [-.823,.618],[-.628,.694],[-.607,.643]])
    for(const z of [-1.722,-1.337,-.938])
      turn(cast,[[z-.04,.642],[z-.022,.747],[z+.021,.747],[z+.043,.636]])
    if(mid){
      for(let j=0;j<12;j++){
        const a=(j+.5)*tau/12
        t.pipe(j%2?steelHot:brass,at(a,.72,-1.939),at(a,.706,-.662),.024,fine?10:6)
      }
    }
  }else{
    turn(finish,[[-2.156,.671],[-2.151,.742],[-2.069,.751],[-1.817,.711],
      [-1.739,.692],[-.77,.703],[-.607,.758],[-.489,.759],[-.443,.677]])
    if(mid)for(let i=0;i<10;i++){
      const a=(i+.5)*tau/10
      t.beam(i%3===0?steel:iron,at(a,.713,-1.869),at(a,.701,-.698),.069,.061)
    }
  }
  for(const z of [-2.373,-.236])yoke(b,z,n)
  // The ring at the service end keys into the last cone. Radial spokes
  // carry a single smaller bearing without closing the centre bore.
  for(let i=0;i<(mid?9:5);i++){
    const a=.23+i*tau/(mid?9:5)
    t.beam(cast,at(a,.198,-2.625),at(a,.633,-2.524),.065,.073)
  }
  if(!mid)return
  turn(iron,[[-2.573,.692],[-2.566,.764],[-2.535,.765],[-2.518,.705]])
  turn(cast,[[-.128,.7],[-.074,.74],[.028,.743],[.047,.693]])
  for(const s of sides){
    const f=flank(s),x=s*(cold?.811:.779)
    insert(b,coal,[x,2.054,-1.389],f,.791,.185,.025,.185,.006)
    insert(b,b.ink,[x+s*.015,2.054,-1.392],f,.714,.151,.009,.042,.004)
    type(b,[x+s*.015,2.054,-1.392],f,cold?'VACUUM':hot?'RETURN':'STATOR',.578,.07,chalk)
    if(fine){
      for(const u of [-.317,.317])pin(b,[x+s*.015,2.053,-1.392+u],f,.011,silver)
      const p=(z:number):V=>[s*.582,2.422,z]
      for(const z of [-2.112,-.594])t.pipe(brass,p(z-.058),p(z+.049),.047,12)
    }
  }
}

export function cartridge(b:Car){
  const {t,mid,fine}=b
  const n=fine?40:mid?24:12
  inlet(b,n)
  housing(b,n)
  // Capped top spine and insulated quick disconnects. Stowed handles
  // stay underneath the surveyed 2.89 m cold-freight overpass gauge.
  t.beam(cast,[0,2.759,-2.481],[0,2.759,-.166],.084,.276)
  for(const z of [-2.373,-.236])
    t.box(mark,[0,2.801,z],[.391,.112,.167],mid?.015:0)
  if(!mid)return
  t.beam(iron,[0,2.791,-2.088],[0,2.791,-.508],.073,.234)
  for(const z of [-1.883,-1.417,-.927]){
    insert(b,seal,[0,2.838,z],top,.179,.218,.023,.067,.006)
    if(fine)for(const s of sides)pin(b,[.058*s,2.838,z],top,.013,steel)
  }
}
