import { type Car,seal,sides,steel,iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { mix, mirror, black } from '../motor/die'
import { flank, insert, pin } from '../heavy/form'
import { coal, nickel, scrub } from './shop'
import { silver, cast, flint, orbit } from './marqueShell'
import { consulRails } from './consulPlan'

// The forward-opening back doors meet the front locks under the B
// post. The polished bail bridges its finger recess on two short feet,
// leaving daylight behind the metal, with a thumb release at the pivot.
function pair(b:Car,s:number){
  const plane=flank(s)
  for(const d of sides){
    const z=.144+d*.192
    const p=(a:number,h:number,x:number):V=>[s*x,.785+h,z+d*a]
    insert(b,black,p(0,0,1.043),plane,.258,.075,.031,.053,.006)
    insert(b,seal,p(0,0,1.046),plane,.236,.06,.028,.021,.008)
    const bar=[[-.108,1.044,.01],[-.099,1.063,.013],[-.083,1.071,.014],
      [.052,1.069,.014],[.081,1.063,.013],[.092,1.044,.011]].map(([u,x,r])=>{
      const at=(k:number,y:number)=>p(u,.009+y,x+k)
      const a=at(-.014,-r+.004)
      return [a,at(-.009,-r),at(.001,-r+.001),at(.004,-r+.006),
        at(.003,r-.005),at(-.002,r),at(-.012,r-.002),a]
    })
    press(b,cast,bar,-d*s,0,2)
    press(b,nickel,bar,-d*s,2,6)
    press(b,flint,bar,-d*s,6,7)
    if(!b.fine)continue
    insert(b,steel,p(.104,.01,1.055),plane,.026,.029,.006,.013,.002)
    pin(b,p(.105,.011,1.055),plane,.007,orbit)
    b.t.beam(flint,p(-.082,-.024,1.044),p(.061,-.024,1.045),.005,.009)
  }
}

// Double return under the door with an undercut polished edge and an
// independent scuff rail. The first and last stations tuck into the
// fender feet. No projected running board under the passenger cabin.
function rocker(b:Car,s:number){
  const {mid,fine,t}=b
  const stations=mid?[
    [-1.392,.987,.028],[-1.336,1.003,.029],[-1.213,1.024,.018],
    [-1.071,1.033,.003],[-.589,1.035,-.004],[.144,1.035,-.006],
    [.838,1.034,-.002],[1.082,1.032,.002],[1.217,1.023,.014],
    [1.34,1.004,.025],[1.391,.986,.026],
  ]:[[-1.389,.989,.023],[-1.101,1.033,.003],[.091,1.035,-.006],[1.079,1.033,.002],[1.389,.989,.024]]
  const rows=stations.map(([z,x,v])=>{
    const p=(u:number,h:number):V=>[s*(x+u),h+v,z]
    const first=p(-.122,.349)
    if(!mid)return [first,p(.016,.343),p(.032,.274),p(.032,.244),p(.012,.199),p(-.121,.188),first]
    return [first,p(-.027,.359),p(-.006,.356),p(.016,.343),p(.029,.316),p(.03,.299),
      p(.018,.286),p(.018,.271),p(.033,.263),p(.033,.25),p(.03,.245),p(.035,.22),
      p(.036,.198),p(-.011,.184),p(-.088,.181),p(-.139,.205),first]
  })
  if(mid){
    press(b,b.ink,rows,s,0,5)
    press(b,seal,rows,s,5,7)
    press(b,b.accent,rows,s,7,9)
    press(b,cast,rows,s,9,11)
    press(b,coal,rows,s,11,16)
  }else{
    press(b,b.ink,rows,s,0,2)
    press(b,b.accent,rows,s,2,3)
    press(b,coal,rows,s,3,6)
  }
  for(const j of [0,rows.length-1]){
    const a=rows[j],p=mix(a[0],a.at(-3)!,.54)
    p[0]=s*(stations[j][1]-.044)
    for(let i=1;i<a.length;i++)t.face([p,a[i-1],a[i]],cast,[0,0,j?1:-1])
  }
  if(!fine)return
  for(const d of sides){
    const z=d*.974
    const p=(x:number,h:number,u=0):V=>[s*x,h,z+u]
    insert(b,seal,p(1.071,.224),flank(s),.159,.034,.009,.022,.003)
    insert(b,flint,p(1.073,.224),flank(s),.145,.028,.007,.011,.002)
    b.t.beam(iron,p(1.072,.223,-.022),p(1.072,.223,.022),.006,.005)
    scrub(b,p(1.073,.232),flank(s),.134,.007,53+s+7*d)
  }
}

// A full folded sash set on the actual toe and head of each aperture.
// Stainless edge on the outer post, gloss dark centres at the divides.
// The deeper C-post carries its own pressed quarter and cabin seal.
function reveals(b:Car,s:number){
  const {mid,fine,t}=b
  const lower=consulRails.map(([z,y,x])=>{
    const p=(u:number,v:number):V=>[s*(x+u),y+v,z]
    if(!mid)return [p(-.021,.012),p(.028,.016),p(.029,-.002),p(-.017,-.024)]
    return [p(-.021,.018),p(.009,.027),p(.019,.024),p(.023,.018),p(.031,.014),
      p(.033,.005),p(.031,.001),p(.014,-.014),p(-.016,-.018)]
  })
  if(mid){
    press(b,black,lower,s,0,3)
    press(b,silver,lower,s,3,6)
    press(b,iron,lower,s,6,8)
    for(const j of [0,lower.length-1]){
      const a=lower[j],root=mix(a[0],a.at(-1)!,.54)
      for(let i=1;i<a.length;i++)t.face([root,a[i-1],a[i]],iron,[0,0,j?1:-1])
    }
  }else{
    press(b,b.accent,lower,s,0,2)
    press(b,black,lower,s,2,3)
  }
  if(mid)for(const [i,[z,y,x,q,h,w]] of consulRails.entries()){
    const divider=i===2||i===3
    const post=(v:number,d:number,u:number):V=>[s*(x+(w-x)*v+d),y+(h-y)*v,z+(q-z)*v+u]
    const far=fine&&i>0&&i<4?.041:.026
    const ring=(v:number,shoulder:number)=>{
      const p=(a:number,k:number)=>post(v,k+shoulder,a)
      return [p(-.026,-.05),p(-.022,-.006),p(-.017,0),p(-.01,.002),
        p(.013,.002),p(.021,-.003),p(.024,-.049)]
    }
    const rows=[ring(.024,far-.004),ring(.127,far),ring(.881,far),ring(.998,far-.007)]
    press(b,black,rows,s,0,1)
    press(b,divider?flint:b.accent,rows,s,1,3)
    press(b,divider?orbit:b.ink,rows,s,3,6)
    for(const j of [0,rows.length-1])t.face(rows[j],iron,[0,j?1:-1,0])
    if(fine&&divider)insert(b,black,post(.068,far+.005,0),flank(s),.029,.033,.004,.025,.002)
  }
  const root:V=[s*.903,.996,1.153]
  t.beam(coal,[s*.914,.941,1.193],root,.055,.077,mid?.012:0)
  mirror(b,s,root,.128)
}

export function consulTrim(b:Car,s:number){
  rocker(b,s)
  reveals(b,s)
  if(b.mid)pair(b,s)
}
