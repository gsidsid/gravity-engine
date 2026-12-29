import { type Car, seal, sides, iron } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { castText } from '../../letterpress/cast'
import { end, insert, pin } from '../heavy/form'
import { press } from '../motor/pressingDie'
import { black } from '../motor/die'
import { cast, fog, orbit } from './marqueShell'
import { coal } from './shop'

const hard=metal.satin(0x354044),nickel=metal.turned(0x899493)
const zinc=metal.satin(0xadb4ac),plate=metal.enamel(0xb4b5a6)

// A full-width undertray rolls up into the crash beam. The exhaust
// between each pair of strakes rises clear of the road plane, reducing
// the exposed vertical face below the register and the rear shoulders.
function floor(b:Car,q:number){
  const {mid,fine,t}=b
  const sections=[
    [0,2.191,0,0,0],[.09,2.191,0,0,0],[.156,2.192,0,.09,.001],
    [.201,2.194,0,.44,.002],[.279,2.197,0,.826,.002],
    [.375,2.198,0,1,.001],[.476,2.198,0,.942,0],
    [.557,2.197,0,.53,0],[.606,2.196,0,.11,.001],[.665,2.195,0,0,.002],
  ]
  const arc=fine?7:mid?5:3
  for(let j=1;j<=arc;j++){
    const k=j/arc,a=k*Math.PI*.5
    sections.push([.665+.209*Math.sin(a),1.986+.209*Math.cos(a),a,0,.002+.028*k*k])
  }
  const rings=sections.filter((_,i)=>i>9||!(fine?[1,4]:mid?[1,4,6]:[1,3,4,6,7]).includes(i))
  const rows=rings.map(([x,d,a,r,dh])=>{
    const p=(h:number,s:number):V=>[q*(x-s*Math.sin(a)),h+dh,s*Math.cos(a)-d]
    return [p(.146,.159),p(.138,.094),p(.14,.062),p(.149+.031*r,.027),
      p(.16+.039*r,.008),p(.168+.041*r,.002),p(.176+.042*r,.004),
      p(.184+.041*r,.022),p(.199+.037*r,.043),p(.248+.026*r,.047),
      p(.278+.021*r,.032),p(.299+.015*r,.014),p(.309+.014*r,.012),
      p(.316+.015*r,.021),p(.333+.012*r,.085),p(.351+.011*r,.135)]
  })
  if(mid){
    press(b,black,rows,-q,0,4)
    press(b,hard,rows,-q,4,6)
    press(b,coal,rows,-q,6,8)
    press(b,black,rows,-q,8,10)
    press(b,cast,rows,-q,10,12)
    press(b,iron,rows,-q,12,13)
    press(b,b.ink,rows,-q,13,15)
  }else{
    const shape=rows.map(v=>[v[0],v[2],v[5],v[9],v[12],v[15]])
    press(b,black,shape,-q,0,2)
    press(b,coal,shape,-q,2,4)
    press(b,b.ink,shape,-q,4,5)
  }
  const p=rows.at(-1)!
  const pairs=mid?[[0,1,8],[0,8,15],[1,2,8],[2,3,8],[3,7,8],[3,4,7],[4,5,6],
    [4,6,7],[8,9,15],[9,14,15],[9,10,14],[10,13,14],[10,11,12],[10,12,13]]:
    [[0,2,9],[2,5,9],[0,9,15],[9,12,15]]
  for(const [i,j,k] of pairs)t.face([p[i],p[j],p[k]],coal,[0,0,1])
  // Broad roots enter the underside. Only the last 60 mm of the thin
  // rolled edge pierce the exit plane. No grille is cut into the floor.
  for(const outer of [false,true]){
    const rail=outer?.578:.166
    const points=[
      [.142,2.04],[.134,2.087],[.135,2.13],[.149,2.16],[.174,2.185],
      [.203,2.198],[.235,2.197],[.267,2.186],[.313,2.159],[.295,2.088],
    ]
    const ends=points.filter((_,i)=>mid?i!==1:![1,3,6,9].includes(i))
    const side=(r:number,inset:number)=>{
      const path=ends.map(([h,z]):V=>{
        const x=rail+(z-2.161)*(outer?.244:.102)+r
        return [q*x,.217+(h-.217)*inset,-2.124-(z-2.124)*inset]
      })
      path.push(path[0])
      return path
    }
    const v=mid?[side(-.006,.97),side(-.004,1),side(.004,1),side(.006,.97)]:
      [side(-.005,1),side(.005,1)]
    press(b,hard,v,-q)
    for(const i of [0,v.length-1]){
      const edge=v[i],norm:V=[i?q:-q,0,0]
      const center:V=[q*(rail-.037*(outer?.244:.102)+(i?.006:-.006)),.217,-2.124]
      for(let j=1;j<edge.length;j++)t.face([center,edge[j-1],edge[j]],coal,norm)
    }
  }
}

// The inverter returns through these outlets. A pair of leading foils
// protect the recessed matrix. Their feet key into the shadow side of
// the sill and upper heel, rather than hanging off individual grilles.
function outlet(b:Car,q:number){
  const {mid,fine,t}=b
  const n=fine?9:mid?7:4
  const at=(u:number,v:number,k:number):V=>{
    const f=u*u,h=.33+.014*u+.023*f,r=.176-.058*f
    return [q*(.234+.569*u+.018*v-.014*f*f),h+r*v,-2.164+.015*f+.027*f*f-k]
  }
  const span=Array.from({length:n+1},(_,j)=>j/n)
  const slots=span.map(u=>[
    at(u,-.126,-.057),at(u,-.053,.011),at(u,-.026,.021),
    at(u,.009,.023),at(u,.051,.015),at(u,.105,0),at(u,.934,0),
    at(u,.965,.017),at(u,.997,.026),at(u,1.029,.024),
    at(u,1.119,.006),at(u,1.324,-.071),
  ])
  if(mid){
    press(b,b.ink,slots,-q,0,3)
    press(b,iron,slots,-q,3,4)
    press(b,coal,slots,-q,4,5)
    press(b,seal,slots,-q,5,6)
    press(b,iron,slots,-q,6,8)
    press(b,hard,slots,-q,8,9)
    press(b,b.ink,slots,-q,9,11)
  }else{
    const low=slots.map(v=>[v[0],v[3],v[5],v[6],v[8],v[11]])
    press(b,b.ink,low,-q,0,1)
    press(b,coal,low,-q,1,4)
    press(b,b.ink,low,-q,4,5)
  }
  for(const i of [0,n]){
    const p=slots[i],side:V=[i?q:-q,0,0]
    const cap=mid?[[0,1,5],[1,2,5],[2,4,5],[2,3,4],[0,5,11],[5,6,11],
      [6,10,11],[6,7,10],[7,9,10],[7,8,9]]:
      [[0,3,5],[0,5,11],[5,6,11],[6,8,11]]
    for(const [a,c,d] of cap)t.face([p[a],p[c],p[d]],iron,side)
  }
  if(!mid)return
  for(const v of [.315,.646]){
    // Both foil ends are inset from the side webs. The rear heel
    // enters the plenum directly so the caps share no metal with it.
    const rows=span.map(f=>{
      const u=.016+.968*f,k=v+.018*(u-.5),r=.022-.006*u*u
      return [at(u,k-.083,-.01),at(u,k-.017,r),at(u,k+.007,r+.002),
        at(u,k+.027,r+.001),at(u,k+.063,-.008)]
    })
    press(b,coal,rows,-q,0,1)
    press(b,hard,rows,-q,1,3)
    press(b,iron,rows,-q,3,4)
    for(const i of [0,n])t.face(rows[i],iron,[i?q:-q,0,0])
  }
  const count=fine?13:7
  for(let j=1;j<=count;j++){
    const u=j/(count+1)
    const p=(v:number)=>[at(u-.012,v,-.005),at(u-.006,v,.009),at(u,v,.01),at(u+.008,v,-.004)]
    const rows=[p(.071),p(.952)]
    press(b,seal,rows,q,0,1)
    press(b,j%5?coal:iron,rows,q,1,2)
    press(b,seal,rows,q,2,3)
  }
}


// This fold carries the registration card below the rear camera. Its
// envelope tapers into the vent heels. The shadowed floor of the recess
// leaves the die line at z=-2.176 m clear for the two live fleet digits.
function recess(b:Car,q:number){
  const {t,mid}=b
  const corners=[
    [0,.351,.553,2.188],[.203,.352,.554,2.188],
    [.221,.357,.551,2.186],[.236,.367,.541,2.183],
    [.246,.385,.526,2.174],[.256,.394,.516,2.104],
  ]
  const form=corners.filter((_,i)=>mid||i!==2).map(([x,lo,hi,d])=>{
    const p=(y:number,k:number):V=>[q*x,y,k-d]
    return [p(lo-.036,.097),p(lo-.009,.007),p(lo,.001),
      p(lo+.007,.004),p(lo+.017,.021),p(hi-.017,.021),
      p(hi-.008,.007),p(hi,0),p(hi+.012,.009),p(hi+.042,.122)]
  })
  if(mid){
    press(b,b.ink,form,-q,0,2)
    press(b,hard,form,-q,2,4)
    press(b,seal,form,-q,4,5)
    press(b,iron,form,-q,5,7)
    press(b,b.ink,form,-q,7,9)
  }else{
    const die=form.map(p=>[p[0],p[2],p[4],p[5],p[7],p[9]])
    press(b,b.ink,die,-q,0,1)
    press(b,iron,die,-q,1,4)
    press(b,b.ink,die,-q,4,5)
  }
  const p=form.at(-1)!
  const cap=mid?[[0,1,4],[1,2,3],[1,3,4],[0,4,9],[4,5,9],[5,6,9],[6,8,9],[6,7,8]]:
    [[0,2,4],[0,4,9],[4,5,9],[5,7,9]]
  for(const [i,j,k] of cap)t.face([p[i],p[j],p[k]],iron,[q,0,0])
}

function register(b:Car){
  const {theme,mid,fine,t}=b
  const axis=end(-1)
  const at=(x:number,y:number,z:number):V=>[x,y,-z]
  insert(b,plate,at(0,.452,2.176),axis,.403,.133,.006,.027,mid?.002:0)
  if(!mid)return
  const range=theme==='alpine',frost=theme==='ice'
  const metalInk=metal.satin(range?0x1a4140:frost?0x23374e:0x54271b)
  for(const q of sides){
    // A separate jurisdiction stamp and use-class tab, with no ink
    // across the fleet counter. Both tabs use the local civic punches.
    const x=q*.133
    const field=q>0?metalInk:hard
    insert(b,field,at(x,.452,2.1794),axis,.119,.109,.003,.011)
    castText(t,theme,q>0?range?'RNG':frost?'FST':'COP':'GT',.106,.06,
      zinc,[0,0,-1],(u,v,h)=>[x-u,.452+v,-2.1819-h],.0033,hard,true)
    // The lamps are recessed into the underside of the equipment rail,
    // with a separate downward-facing optic and a concealed cable exit.
    insert(b,iron,at(q*.125,.541,2.191),axis,.073,.018,.004,.038)
    insert(b,fog,at(q*.125,.537,2.193),axis,.056,.007,.002,.011)
    if(fine)pin(b,at(q*.214,.452,2.167),axis,.0056,nickel)
  }
  insert(b,cast,at(0,.557,2.194),axis,.064,.031,.008,.067,fine?.003:0)
  t.pipe(orbit,at(0,.557,2.19),at(0,.557,2.2),.0103,fine?14:8,.008)
}

export function valance(b:Car,q:number){
  floor(b,q)
  outlet(b,q)
  recess(b,q)
  if(q>0)register(b)
}

