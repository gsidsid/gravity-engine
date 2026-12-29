import type { Car } from '../../../urban/fleet/schedule'
import { iron,seal,steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from '../motor/pressingDie'
import { sheet, mix, black } from '../motor/die'
import { cast, silver, orbit, paint } from './marqueShell'
import { consulRails,consulHeight } from './consulPlan'

const smoked=metal.glass(0x1c2e36),lining=metal.cord(0x403731)
const sun=paint(0x8c867b,.378),ceramic=paint(0x575d60,.312)

// Z, roof crown height. The upper land leaves the end posts in a
// short tight return, then flattens above the seats. The lower edge
// must meet the *straight* lintel, even where the stamping curves.
const stations=[
  [-1.537,1.527],[-1.514,1.548],[-1.478,1.566],
  [-1.419,1.592],[-1.298,1.612],[-1.201,1.618],
  [-1.132,1.62],[-1.108,1.621],[-1.018,1.625],
  [-.573,1.633],[-.309,consulHeight],[.144,1.633],
  [.303,1.627],[.331,1.625],[.517,1.609],[.604,1.592],
  [.674,1.563],[.719,1.537],[.734,1.517],
]
const first=6,last=13

function cant(z:number){
  let i=1
  while(i<consulRails.length-1&&z>consulRails[i][3])i++
  const a=consulRails[i-1],b=consulRails[i]
  const t=(z-a[3])/(b[3]-a[3])
  const x=a[5]+t*(b[5]-a[5]), y=a[4]+t*(b[4]-a[4])
  const over=Math.max(0,consulRails[0][3]-z,z-consulRails.at(-1)![3])
  return {x:x-.326*over,y:y+.225*over}
}

// Three real installations in the same joggle. The wet city gets a
// flush panoramic roof, Frost a sealed radiant cassette, Copper two
// external heat shields above recessed cross-vehicle extraction slots.
export function consulRoof(b:Car,s:number){
  const {theme,t,mid,fine}=b
  const cold=theme==='ice',dry=theme==='badlands'
  const roof=dry?sun:cold?ceramic:smoked
  // The cross-car headers seat inside the two cant rails. Stopping
  // each beam at the inner flange keeps the A- and C-post corners
  // sealed without leaving square end blocks through the chrome.
  const [,,,end,h,w]=s>0?consulRails.at(-1)!:consulRails[0]
  const jamb=(k:number):V=>[k*(w-.068),h+.009,end-s*.019]
  t.beam(black,jamb(-1),jamb(1),.038,.052)
  const rows=stations.map(([z,h],i)=>{
    const {x,y}=cant(z)
    const inner=(i>first&&i<last)
    const p=(w:number,a:number):V=>[s*w,a,z]
    // The pelmet folds below the crown. Its visible edge stays parallel
    // to the sill even at the two windscreen corners.
    const rail=(d:number,v:number)=>p(x-d,y+Math.min(.097,h-y)*v)
    const sink=inner?(dry?.026:.011):0
    return [
      rail(.004,-.07),rail(-.011,.084),rail(-.007,.237),rail(.014,.327),
      rail(.047,.4),rail(.057,.322),rail(.071,.396),rail(.09,.609),
      rail(.122,.783),rail(.157,.866),
      p(.556,h-.009),p(.535,h-.005),p(.517,h-.006-sink),
      p(.062,h-sink),p(.037,h),p(0,h),
    ]
  })
  if(!mid){
    // Preserve the lip, rebate and upper silhouette in the distant
    // traffic batch. No hidden lining or separate louvre backs here.
    const keys=[0,2,4,6,8,10,11,13,15,16,18]
    const cap=keys.map(i=>[0,2,4,8,10,12,15].map(k=>rows[i][k]))
    press(b,b.accent,cap,-s,0,2)
    press(b,b.ink,cap,-s,2,5)
    press(b,b.ink,cap.slice(0,4),-s,5,6)
    press(b,roof,cap.slice(3,8),-s,5,6)
    press(b,b.ink,cap.slice(7),-s,5,6)
    for(const [j,d] of [[0,-1],[cap.length-1,1]]){
      const a=cap[j]
      const base=(p:V):V=>[p[0],a[0][1]-.002,p[2]]
      t.face([base(a[2]),base(a[0]),a[0],a[1],a[2]],iron,[0,0,d])
      for(let k=3;k<a.length;k++)sheet(b,iron,a[k-1],a[k],base(a[k]),base(a[k-1]),[0,0,d])
    }
    return
  }
  const draw=(a:number,c:number,m=b.ink)=>press(b,m,rows,-s,a,c)
  draw(0,2,black)
  draw(2,4,b.accent)
  draw(4,6,seal)
  draw(6,10)
  draw(10,11,silver)
  draw(14,15)
  // Press the two end pieces and the rebate around the cassette in
  // separate passes, without drawing a second lid under the glass.
  const surface=(l:number,r:number,a:number,c:number,m=b.ink)=>
    press(b,m,rows.slice(l,r+1),-s,a,c)
  surface(0,first,11,14)
  surface(last,rows.length-1,11,14)
  surface(first,last,11,12,seal)
  surface(first,last,13,14,cast)
  surface(first,first+1,12,13,seal)
  surface(last-1,last,12,13,seal)
  surface(first+1,last-1,12,13,roof)
  // The inner return follows the header, without reaching into the
  // optical opening of the rear glass or the swept wiper envelope.
  const inner=(j:number,u:number):V=>{
    const p=rows[j][u]
    return [p[0],rows[j][0][1]-.003,p[2]]
  }
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],c=rows[j]
    sheet(b,lining,inner(j-1,0),inner(j,0),inner(j,15),inner(j-1,15),[0,-1,0])
    sheet(b,black,a[0],c[0],inner(j,0),inner(j-1,0),[s,0,0])
  }
  for(const j of [0,rows.length-1]){
    const q=rows[j],dir:V=[0,0,j?1:-1]
    t.face([q[0],q[1],q[2]],black,dir)
    t.face([q[0],q[2],q[3]],black,dir)
    sheet(b,iron,q[0],q[3],inner(j,3),inner(j,0),dir)
    for(let k=3;k<15;k++)sheet(b,b.ink,q[k],q[k+1],inner(j,k+1),inner(j,k),dir)
  }
  const seat=(z:number,u:number,d:number)=>{
    const i=stations.findIndex(([w])=>w>=z)
    const a=mix(rows[i-1][12],rows[i-1][13],u)
    const c=mix(rows[i][12],rows[i][13],u)
    const h=mix(a,c,(z-a[2])/(c[2]-a[2]))
    h[1]+=d
    return h
  }
  if(dry){
    for(const z of [-.993,-.884,-.775,-.666,-.557,-.448]){
      // Sheltered trailing cut. A cap points into the flow only on
      // the leading edge. The rear has a real open shadow underneath.
      const foil=[.055,.497,.93].map(u=>{
        const a=seat(z+.034,u,-.002)
        return [a,seat(z+.029,u,.011),seat(z-.035,u,.019),seat(z-.037,u,.012),a]
      })
      press(b,steel,foil,-s)
      for(const j of [0,2])t.face(foil[j].slice(0,-1),cast,[j?-s:s,0,0])
    }
  }else if(cold){
    for(const u of [.103,.343,.591,.832]){
      // A single copper bus in a pressed radiant channel follows the
      // actual crown. No overlapping tunnel sections at slope changes.
      const bus=rows.slice(first+1,last).map(a=>{
        const at=(d:number,rise:number)=>{
          const v=mix(a[12],a[13],u+d/.455)
          v[1]+=rise
          return v
        }
        return [at(-.018,-.003),at(-.018,.002),at(-.014,.006),
          at(.014,.006),at(.018,.002),at(.018,-.003)]
      })
      press(b,steel,bus,-s)
      for(const j of [0,bus.length-1])t.face(bus[j],cast,[0,0,j?1:-1])
    }
  }else{
    // Sliding joint just behind the centre door post.
    const a=seat(.048,.004,.001),c=seat(.048,.997,.001)
    t.beam(orbit,a,c,.006,.027)
    if(fine)t.beam(steel,seat(.062,.01,.002),seat(.062,.99,.002),.005,.006)
  }
}
