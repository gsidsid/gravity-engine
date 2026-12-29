import { type Car, sides, steel, iron, seal } from '../../../urban/fleet/schedule'
import type { V, Coating } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { press } from './pressingDie'
import { diode } from '../../../motorpool/shop'
import { black, lens, obsidian, orange, red, sheet } from './die'
import { rivaSignal } from './rivaSignal'

const trim=metal.turned(0xbab1a0),warm=metal.satin(0x746356)
const mask=metal.carbon(0x1c2226),dome=metal.glass(0x301c1f)
const quartz=metal.glass(0xb6b7ac)
type Point=(x:number,y:number,d:number)=>V

// The cast carrier follows four constant tool heights until it reaches
// the turn of the wing. The smoked back lies 31 mm behind the guides.
// Only the saddle around the eye in the centre needs a deeper back.
function glassBand(b:Car,s:number){
  const head=s>0
  const x=[
    [0,.064,0],[.087,.064,0],[.105,.053,0],[.132,.037,0],[.219,.036,0],
    [.697,.036,0],[.764,.036,0],[.773,.037,.001],[.784,.043,.002],
    [.792,.053,.006],[.798,.068,.009],[.801,.094,.011],[.8,.135,.013],
  ]
  const half=x.filter((_,i)=>b.fine||!(b.mid?[2,4,5]:[2,3,5,7,9,11]).includes(i))
  const course=([w,d,c]:number[],q:number)=>{
    const lo=(head?.544:.558)+c,hi=(head?.695:.711)-c
    const p=(h:number,k:number):V=>[q*w,h,s*(b.nose-k)]
    const end=Math.max(0,(d-.036)*.44)
    const D=d+Math.max(.029,.098-d*.35)
    return [p(lo-.004,D),p(lo,d+.016),p(lo+.004,d),
      p(lo+.009,d-.008),p(lo+.014,d-.008),p(lo+.018,d-.002),
      p(lo+.021,d),p(hi-.017,d),p(hi-.015,d-.016+end*.24),
      p(hi-.011,d-.018+end*.24),p(hi-.006,d-.018+end*.24),
      p(hi+.002,d-.012+end*.24),p(hi+.004,d+.017),
      p(hi+.005,D)]
  }
  const rows=[...half.slice(1).reverse().map(r=>course(r,-1)),...half.map(r=>course(r,1))]
  if(!b.mid){
    const section=rows.map(r=>[r[0],r[3],r[9],r[13]])
    press(b,black,section,s)
    return
  }
  press(b,black,rows,s,0,3)
  press(b,b.fine?warm:iron,rows,s,3,4)
  press(b,mask,rows,s,4,6)
  press(b,head?obsidian:dome,rows,s,6,7)
  press(b,black,rows,s,7,9)
  press(b,trim,rows,s,9,10)
  press(b,seal,rows,s,10,13)
}

// A formed recessed bezel. A corner land and a rolled edge are cast
// continuously around each pair of projectors or fluted reversing glass.
function binnacle(b:Car,p:Point,x:number,y:number,w:number,h:number,hand:number){
  const frame=(d:number,u:number,k:number)=>{
    const a=w-u,l=h-u
    const r=[p(x-a+k,y-l,d),p(x+a-k,y-l,d),p(x+a,y-l+k,d),
      p(x+a,y+l-k,d),p(x+a-k,y+l,d),p(x-a+k,y+l,d),
      p(x-a,y+l-k,d),p(x-a,y-l+k,d)]
    r.push(r[0])
    return r
  }
  const rings=[frame(.058,0,.011),frame(.019,0,.011),frame(.013,.003,.011),
    frame(.013,.006,.009),frame(.017,.009,.008),frame(.031,.01,.007)]
  press(b,black,rings.slice(0,3),-hand)
  press(b,warm,rings.slice(2,4),-hand)
  press(b,mask,rings.slice(3),-hand)
}

function projector(b:Car,p:Point,s:number,q:number){
  const {t,fine,mid}=b
  const tube=(m:Coating,x:number,y:number,a:number,c:number,r:number,n:number,r2=r)=>
    t.pipe(m,p(x,y,a),p(x,y,c),r,n,r2)
  if(mid)binnacle(b,p,.502,.587,.153,.033,s*q)
  for(const x of [.432,.572]){
    const y=.587
    if(mid){
      const n=fine?16:9
      tube(black,x,y,.052,.026,.026,n)
      tube(trim,x,y,.029,.012,.024,n,.022)
      tube(lens,x,y,.021,.009,.019,n,.017)
      if(fine){
        tube(obsidian,x,y,.013,.007,.012,n,.011)
        tube(quartz,x-.007,y+.008,.011,.006,.0034,8)
        // Both splitter fins key into the same black backplate as
        // the optical barrel, just behind the smoked cover.
        t.box(black,p(x,y,.046),[.108,.017,.015])
        for(const sign of [-1,1]){
          const a=x+sign*.041
          t.beam(iron,p(a-.006,.569,.034),p(a+.006,.604,.034),.022,.017)
        }
      }
    }
    // The arc source is under the horizontal cutoff, behind the upper
    // guide. Both sides share the same replaceable two-lamp unit.
    const w=mid?.01:.039
    const aperture=(d:number)=>[p(x-w,y-.004,d),p(x+w,y-.004,d),
      p(x+w,y+.004,d),p(x-w,y+.004,d)]
    const front=aperture(.005),back=aperture(mid?.017:.028)
    b.rig.skin(0xe5eff9,front,[0,0,1],diode)
    const wall:V[]=[[0,-1,0],[q,0,0],[0,1,0],[-q,0,0]]
    for(let j=0;j<4;j++){
      const k=(j+1)%4
      sheet(b,lens,front[j],front[k],back[k],back[j],wall[j])
    }
    if(!mid)t.beam(lens,p(x-w-.004,y,.023),p(x+w+.004,y,.023),.038,.024)
  }
  if(!mid)return
  // Two short cooling slots beside the centre camera. The rear edges
  // key into an open fold in the aluminium frame.
  for(let j=0;j<2;j++){
    const y=.588+j*.035
    t.beam(black,p(.126,y,.034),p(.237,y,.034),.02,.041,.004)
    t.beam(warm,p(.126,y+.009,.013),p(.237,y+.009,.013),.004,.007)
  }
}

function reversing(b:Car,p:Point,s:number,q:number){
  const {t,fine,mid}=b
  if(!mid)return
  binnacle(b,p,.275,.617,.102,.034,s*q)
  t.beam(quartz,p(.181,.617,.029),p(.369,.617,.029),.044,.023,.004)
  if(!fine)return
  for(let i=0;i<7;i++){
    const x=.192+i*.027
    t.beam(lens,p(x,.597,.022),p(x,.637,.022),.015,.005)
  }
  // Alternating optical pitches break up a single dark red reflector.
  // The seal is continuous between the bright upper and lower returns.
  for(let i=0;i<6;i++){
    const x=.42+i*.038
    t.beam(i%2?red:dome,p(x,.635,.028),p(x+.027,.661,.028),.021,.012,.003)
  }
}

// The front of the car ends in a painted return, not in the body
// of the lamp. The smaller lateral repeater has a separate recessed
// seal and wear lip. Its curvature follows the shoulder in plan.
function sideLens(b:Car,s:number,q:number,y:number){
  const stations=[
    [.866,.138,.007],[.908,.165,.016],[.925,.174,.021],
    [.94,.213,.022],[.946,.26,.022],[.946,.287,.021],
    [.942,.307,.017],[.932,.315,.011],[.897,.333,.006],
  ]
  const rows=stations.filter((_,i)=>b.fine||![1,3,5].includes(i)).map(([x,d,h])=>{
    const p=(w:number,k:number):V=>[q*(x+w),y+h*k,s*(b.nose-d)]
    return [p(-.061,-1),p(-.001,-1),p(.003,-.75),
      p(.001,-.49),p(.004,-.39),p(.007,-.27),p(.007,.27),p(.003,.51),
      p(.001,.58),p(.004,.81),p(0,1),p(-.059,1)]
  })
  press(b,seal,rows,s*q,0,3)
  press(b,obsidian,rows,s*q,3,4)
  press(b,s>0?orange:red,rows,s*q,4,7)
  press(b,black,rows,s*q,7,8)
  press(b,warm,rows,s*q,8,9)
  press(b,seal,rows,s*q,9,11)
}

export function lampBank(b:Car,s:number){
  const {mid,fine,t,nose}=b
  const front=s>0
  glassBand(b,s)
  for(const q of sides){
    const p:Point=(x,y,d)=>[q*x,y,s*(nose-d)]
    rivaSignal(b,s,q)
    if(front)projector(b,p,s,q)
    else reversing(b,p,s,q)
    if(!mid)continue
    // Short side marker on a recessed socket directly over the kerb
    // shoe. The amber guide still faces the oncoming carriageway.
    const y=front?.612:.639
    sideLens(b,s,q,y)
    if(!fine)continue
    for(const x of [.255,.775]){
      const h=x>.7?y:front?.652:.571
      const d=x>.7?.037:.019
      t.pipe(iron,p(x,h,d+.038),p(x,h,d),.009,10)
      t.pipe(steel,p(x,h,d+.003),p(x,h,d-.002),.005,8)
    }
  }
  if(!mid||!front)return
  const center=(z:number):V=>[0,.61,nose-z]
  t.pipe(black,center(.094),center(.034),.05,fine?24:12)
  t.pipe(warm,center(.038),center(.026),.041,fine?20:12)
  t.pipe(obsidian,center(.029),center(.014),.037,fine?20:12,.033)
  if(fine)t.pipe(lens,center(.018),center(.01),.022,16,.019)
}
