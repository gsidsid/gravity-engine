import { type Car, iron, seal, steel } from '../../../urban/fleet/schedule'
import { type V } from '../../../vessel/geometry'
import { type Frame, rib } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { mix, sheet } from '../motor/die'
import { flank, pin } from '../heavy/form'
import { cast, flint, silver } from './marqueShell'
import { coal, scrub } from './shop'

// Start inside the painted wing, leaving the steering cylinder free.
// Fold the edge over a slim black seal, turn a bead into the shoulder
// and tuck back in. At the spring line the broad shoulders turn into
// vertical returns, one above the mudguard and one into the sill.
export function micaArch(b:Car,f:Frame,s:number,z:number){
  const {fine,mid,r}=b
  if(!mid)return
  const n=fine?36:18
  const rows:V[][]=[]
  for(let j=-1;j<=n+1;j++){
    const phi=Math.PI*Math.max(0,Math.min(n,j))/n
    const u=-Math.cos(phi),v=Math.sin(phi),lift=v*v
    const [,low,heel,w,h]=rib(f,z+.502*u)
    const atFoot=j<0||j>n
    const p=(span:number,d:number,step=0):V=>{
      const range=span+(.011-.005*lift)*Math.max(0,(span-.469)/.05)
      const y=atFoot?low+step:r+range*v
      const x=heel+(w-heel)*Math.max(0,(y-r)/(h-r))+(z>0?.026:.023)*lift
      return [s*(x+d),y,z+u*range]
    }
    rows.push([
      p(.457,-.105,.017),p(.457,-.012,.014),p(.459,.011,.007),
      p(.462,.02,.005),p(.469,.025,.003),p(.476,.026,.001),
      p(.479,.025,.001),p(.483,.023,.001),p(.49,.027,.002),
      p(.499-.003*lift,.03,.004),p(.506-.005*lift,.029,.004),p(.511-.007*lift,.024,.006),
      p(.516-.009*lift,.007,.009),p(.519-.008*lift,-.016,.021),
    ])
  }
  if(fine){
    press(b,seal,rows,-s,0,3)
    press(b,coal,rows,-s,3,6)
    press(b,flint,rows,-s,6,7)
    press(b,b.ink,rows,-s,7,13)
  }else{
    const rim=rows.map(a=>[a[0],a[2],a[4],a[6],a[9],a[11],a[13]])
    press(b,seal,rim,-s,0,2)
    press(b,coal,rim,-s,2,3)
    press(b,b.ink,rim,-s,3,6)
  }
  for(const j of [0,rows.length-1]){
    const a=rows[j],edge=(v:V):V=>[v[0]-s*.122,v[1]+.011,v[2]]
    for(let i=1;i<a.length;i++){
      if(i===1)continue
      sheet(b,iron,a[i-1],a[i],edge(a[i]),edge(a[i-1]),[0,-1,0])
    }
  }
}

export function micaBelt(b:Car,f:Frame,s:number){
  if(!b.mid)return
  // Traverse the body in one pass with a different tangent on either
  // side of each weather strip. The rising line ends at the camera foot.
  const rows=f.ribs.slice(1,-1).map(([z,,,x,y,u,h])=>{
    const p=(d:number,k:number):V=>[s*(x+d),y+k,z]
    const end=Math.min(1,Math.max(0,(z+1.894)/.32),Math.max(0,(1.845-z)/.346))
    const out=.005+.012*end
    const fall=z>1.51?.024:.011
    const landing:V=[s*(u-.018),h-.016,z]
    return [
      p(-.036,-fall-.024),p(.003,-fall),p(out,-.002),
      p(out+.002,.009),p(out-.004,.016),p(out-.017,.018),
      p(out-.023,.024),p(out-.031,.027),landing,
    ]
  })
  press(b,b.ink,rows,-s,0,4)
  press(b,seal,rows,-s,4,5)
  press(b,flint,rows,-s,5,7)
  press(b,b.ink,rows,-s,7,8)
  for(const j of [0,rows.length-1]){
    const a=rows[j],pull=(p:V):V=>[p[0]-s*.059,p[1],p[2]]
    for(let i=1;i<8;i++)sheet(b,iron,a[i-1],a[i],pull(a[i]),pull(a[i-1]),[0,0,j?1:-1])
  }
}

// The front door is a single pressing: the dished centre dies away
// around the release and the lower fold runs into the hinge lands.
// Keep the two ends below the exposed surface at the vertical shut.
export function micaDoor(b:Car,f:Frame,s:number){
  const {fine}=b
  const stations=[
    [-.495,-.018,0],[-.474,.009,.13],[-.441,.015,.37],[-.373,.021,.721],
    [-.131,.028,1],[.187,.029,.974],[.364,.024,.858],[.484,.014,.44],
    [.529,.006,.174],[.549,-.019,0],
  ]
  const rows=stations.map(([z,d,k])=>{
    const [,,x,w,h,,,dip]=rib(f,z)
    const p=(y:number,draw:number):V=>{
      const a=(y-b.r)/(h-b.r)
      const skin=x+(w-x)*a-dip*Math.max(0,Math.min(a/.524,(1-a)/.476))
      return [s*(skin+d+draw*k),y,z]
    }
    const rise=.084*(z+.497)
    return [
      p(.387,-.049),p(.416,-.003),p(.439+rise*.76,.014),p(.462+rise*.88,.017),
      p(.483+rise,.009),p(.498+rise,-.003),p(.521+rise,-.009),
      p(.574+rise*.89,-.009),p(.674,-.002),p(.744,-.007),
      p(.794,.002),p(.824,.009),p(.84,.014),
      p(.852,.013),p(.867,.004),p(.881,-.036),
    ]
  })
  press(b,b.ink,rows,-s,0,4)
  press(b,b.ink,rows,-s,4,12)
  press(b,b.ink,rows,-s,12,15)
  // A flush, narrow replaceable rub strip, independent of the skirt.
  const guard=stations.slice(1,-1).map(([z,,k])=>{
    const x=.913+.024*k,y=.364+.024*z
    const p=(a:number,d:number):V=>[s*(x+d),y+a*(.022+.012*k),z]
    return [p(-1.01,-.049),p(-.913,-.006),p(-.617,.003),p(.589,.004),
      p(.852,.001),p(1,-.051)]
  })
  press(b,seal,guard,-s,0,2)
  press(b,cast,guard,-s,2,3)
  press(b,iron,guard,-s,3,5)
  for(const j of [0,guard.length-1])b.t.face(guard[j],iron,[0,0,j?1:-1])
  if(fine){
    pin(b,[s*.926,.355,-.437],flank(s),.008,steel)
    scrub(b,[s*.94,.369,-.078],flank(s),.159,.018,s>0?144:5)
    // Narrow brushed insert changes to a longer, sacrificial scuff
    // strip on the cargo door. The whole length seats in the rub rail.
    const insert=guard.slice(s>0?2:3,6).map(row=>{
      const p=(k:number,d:number)=>{
        const q=mix(row[2],row[3],k)
        q[0]+=s*d
        return q
      }
      return [p(.51,-.007),p(.54,.002),p(.769,.002),p(.807,-.006)]
    })
    press(b,silver,insert,-s)
    for(const i of [0,insert.length-1])b.t.face(insert[i],flint,[0,0,i?1:-1])
  }
}
