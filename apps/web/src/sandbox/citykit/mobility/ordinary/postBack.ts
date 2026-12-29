import { metal } from '../../../port/metalwork'
import { type V, X, Y } from '../../../vessel/geometry'
import { type Shop, boot, edge, mill, zinc } from './steel'
import { gutter } from './drainSeat'

const rolled=metal.satin(0x4e5b60), dust=metal.grit(0x665346)
const scoria=metal.enamel(0x754738), copper=metal.turned(0xa87c53)
const wear=metal.satin(0x9d9d8c), felt=metal.elastic(0x282829)
const old=metal.carbon(0x293539), marine=metal.enamel(0x47595f)
const hand=[-1,1] as const

// A hooked bearing plate sits around the post socket and folds down
// the exterior of the girder. Both buried ends are inside the kerb,
// the front land carries the stanchion and the downstand captures
// the tapered back. The fitted channels still run clear on each side.
function saddle(a:Shop,x:number,heel:number){
  const {fine,dry,ice,t,side,s}=a
  const sole=dry?old:ice?rolled:marine
  const edgeBar=dry?copper:ice?edge:wear
  const b=dry?.194:ice?.182:.171,top=ice?.026:dry?.034:.029
  const row:[z:number,dy:number,m:typeof sole][]=fine?[
    [12.516,-.009,sole],[12.537,top-.008,sole],[12.571,top,edgeBar],
    [13.052,top,rolled],[13.099,.012,edgeBar],[13.099,-.051,sole],
    [13.074,-.071,rolled],[13.019,-.073,old],
  ]:[
    [12.53,-.009,sole],[12.571,top,sole],[13.099,top,rolled],
    [13.099,-.071,sole],[13.019,-.073,old],
  ]
  const rim=(u:number)=>row.map(([z,h])=>side(x+u,heel+h,z))
  const l=rim(-b),r=rim(b)
  for(let j=1;j<row.length;j++){
    const [z,h,m]=row[j],[v,q]=row[j-1]
    t.face([l[j-1],l[j],r[j],r[j-1]],m,[0,z-v,s*(q-h)])
  }
  t.face(l,sole,[-1,0,0])
  t.face(r,sole,[1,0,0])
  if(fine){
    // The flush tie below the upper nut locks this foot to the web.
    // The higher polar kerb leaves a shorter land under the taper.
    a.captive(dry?copper:edge,x,heel-(ice?.024:.018),13.089,13.112,.019)
    if(x%8===0)t.box(felt,side(x,heel+top+.004,12.717),[b*1.641,.023,.286])
  }
}

// Rear web seen from the neighbouring carriageway. A formed channel
// carries the beam into the embedded post. The top saddle clamps the
// handrail, while the broad lower washer carries the through bolt.
export function postBack(a:Shop,x:number,heel:number){
  const {t,side,out,mid,fine,p,ice,dry}=a
  const skin=ice?p.flank:dry?scoria:marine
  const stock=dry?dust:ice?zinc:mill
  const cap=dry?copper:edge
  const at=(y:number,z:number)=>side(x,y,z)
  if(!mid)return
  saddle(a,x,heel)
  if(!fine){
    t.loft(skin,[[heel-.056,.108,.087,0],[1.181,.089,.061,0]],at(0,13),[Y,X,out])
    return
  }
  t.loft(stock,[[heel-.058,.101,.074,0],[1.002,.086,.067,0],
    [1.182,.074,.033,0]],at(0,12.999),[Y,X,out])
  t.box(dry?mill:rolled,at(1.115,13.036),[.229,.106,.076])
  // A folded protector seated inside both the upper saddle and lower
  // keeper. Its inner legs terminate within the I-web. The exposed
  // burnished side catches a single highlight beside the painted face.
  const bend=(u:number,z:number,v:number,h:number,m:typeof stock)=>{
    const top=(d:number)=>d>13.07?13.073:d
    t.face([side(x+u,.612,z),side(x+v,.612,h),
      side(x+v,1.074,top(h)),side(x+u,1.074,top(z))],m,[z-h,0,(v-u)*a.s])
  }
  bend(-.066,13.037,-.047,13.087,old)
  bend(-.047,13.087,.026,13.087,skin)
  bend(.026,13.087,.045,13.078,cap)
  bend(.045,13.078,.061,13.036,dry?rolled:old)
  t.loft(rolled,[[.019,.128,.129,0],[.119,.116,.117,0]],
    at(.52,12.993),[out,X,Y])
  a.captive(felt,x,.52,13.108,13.123,.064)
  a.captive(cap,x,.52,13.12,13.148,.043)
  t.box(boot,at(heel+.022,13.018),[.292,.082,.123])
}

// An inset shim and the pressed steel keeper on the traffic side.
// The anchor pair seats in a full-depth, replaceable backing shoe.
export function striker({t,side,inside}:Shop,x:number){
  t.loft(felt,[[-.135,.097,.204,0],[0,.074,.181,0]],
    side(x,.664,12.434),[inside,X,Y])
  t.loft(edge,[[-.026,.059,.156,0],[0,.053,.145,0]],
    side(x,.664,12.42),[inside,X,Y])
}

// Two opposing folds shed water outboard. The lower fold is a
// gutter, the raised one a wind baffle. Keep a real air gap behind
// the impact rail for wind pressure relief and hose access.
export function rainShield(a:Shop){
  const {t,mid,fine,side,out,p}=a
  if(!mid)return
  for(const x of [-14,-10,-6,-2,2,6,10,14]){
    const high=Math.abs(x)===6||Math.abs(x)===14
    const h=high?1.128:.952,lip=high?.801:.728
    const at=side(x,0,12.908)
    const web=high?p.frame:marine
    t.loft(web,[[.404,1.947,.044,0],[lip-.037,1.947,.051,0,0,.013],
      [lip,1.939,.041,0,0,.031]],at,[Y,X,out])
    t.loft(p.flank,[[lip+.063,1.954,.054,0,0,.018],[h,1.954,.039,0,0,-.015]],
      at,[Y,X,out])
    if(!fine)continue
    t.box(rolled,side(x,.437,12.949),[3.848,.065,.048])
    t.box(wear,side(x,lip-.018,12.98),[3.736,.019,.026])
    t.box(felt,side(x,lip+.073,12.978),[3.745,.018,.034])
    for(const q of hand){
      const u=x+1.691*q
      t.loft(mill,[[lip-.117,.083,.032,0],[lip+.111,.063,.029,0]],
        side(u,0,12.987),[Y,X,out])
      a.bolt(u,lip-.067,13.017,.026,true)
    }
  }
}

// Removable trace-heating cover. The broad upper fold runs behind
// the fasteners, leaving the dry lower edge clear of ice and slush.
export function polarShield(a:Shop,x:number){
  const {t,side,p,fine,out,bolt}=a
  t.loft(p.frame,[[.467,1.242,.029,0,0,-.012],[.551,1.303,.047,0],
    [.729,1.303,.047,0],[.814,1.338,.027,0,0,-.016]],
    side(x,0,13.016),[Y,X,out])
  t.box(rolled,side(x,.547,13.048),[2.535,.044,.061])
  if(!fine)return
  for(const q of hand){
    const u=x+1.147*q
    t.box(p.trim,side(u,.656,13.063),[.082,.168,.026])
    bolt(u,.692,13.075,.033,true)
  }
}

// Replace the plugs in the dust screens with through-punched windows.
// Indexing the inner contour from the lower left partitions both skins
// into convex trapezoids. The return edges are the cut sheet thickness.
function punch(a:Shop,x:number,w:number,lo:number,hi:number,c:number){
  const {t,side,out,inside,s}=a
  const k=.029,half=w*.5
  const path=(u:number,l:number,h:number,d:number):V[]=>[
    side(x-u+k,l,d),side(x+u-k,l,d),side(x+u,l+k,d),side(x+u,h-k,d),
    side(x+u-k,h,d),side(x-u+k,h,d),side(x-u,h-k,d),side(x-u,l+k,d),
  ]
  const outer=(d:number):V[]=>[
    side(x-half+k,lo,d),side(x+half-k,lo,d),side(x+half,lo,d),side(x+half,hi,d),
    side(x+half-k,hi,d),side(x-half+k,hi,d),side(x-half,hi,d),side(x-half,lo,d),
  ]
  const face=outer(12.982),back=outer(12.926)
  const mouth=path(c,.507,.623,12.982),land=path(c-.018,.525,.605,12.926)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    t.face([face[i],face[j],mouth[j],mouth[i]],dust,out)
    t.face([back[j],back[i],land[i],land[j]],old,inside)
    const r=mouth[i],v=mouth[j]
    t.face([r,v,land[j],land[i]],i===0?wear:i===4?felt:rolled,[r[1]-v[1],v[0]-r[0],s*.004])
  }
}

export function gravel(a:Shop){
  const {t,mid,fine,side}=a
  if(!mid)return
  for(const x of [-14,-6,6,14]){
    const w=1.911
    if(!fine){
      t.box(scoria,side(x,.593,12.94),[2*w,.466,.08])
      t.box(rolled,side(x,.555,12.979),[2*w-.041,.106,.026])
      continue
    }
    const lo=.367,hi=.805,from=x-w,to=x+w
    for(const q of [-3,-1,1,3])
      punch(a,x+q*w/4,w*.5,lo,hi,Math.abs(q)===1?.316:.269)
    for(const [height,dir] of [[lo,-1],[hi,1]]){
      t.face([side(from,height,12.926),side(from,height,12.982),
        side(to,height,12.982),side(to,height,12.926)],dir<0?felt:wear,[0,dir,0])
    }
    for(const u of [from,to]){
      t.face([side(u,lo,12.926),side(u,hi,12.926),side(u,hi,12.982),
        side(u,lo,12.982)],old,[u===from?-1:1,0,0])
    }
    // Two channel returns hold the screen rigid between the posts.
    t.box(scoria,side(x,.783,12.969),[3.847,.098,.094])
    t.box(rolled,side(x,.393,12.973),[3.858,.079,.066])
    t.box(wear,side(x,.804,13.017),[3.716,.011,.009])
    for(const q of hand){
      const u=x+q*1.731
      t.box(old,side(u,.787,13.006),[.182,.117,.046])
      a.bolt(u,.786,13.03,.026,true)
    }
    const j=x+(x>0?.857:-.636)
    t.box(a.p.trim,side(j,.758,13.018),[.417,.03,.012])
  }
}

// Expansion ferrules straddle the cap joint from the outboard side.
// The plate folds beneath the rail so no points rise above the coping.
export function returns(a:Shop){
  const {t,dry,ice,side,fine}=a
  if(!fine)return
  const joints=[-12.61,-5.17,5.36,13.28]
  gutter(a,joints)
  for(const x of joints){
    const w=dry?.372:ice?.478:.394
    t.loft(old,[[1.163,w*.5+.021,.076,0,0,-.011],[1.322,w*.5+.043,.038,0]],
      side(x,0,13.024),[Y,X,a.out])
    t.box(dry?scoria:ice?zinc:rolled,side(x,1.253,13.059),[w,.142,.038])
    for(const q of hand)a.bolt(x+q*w*.317,1.269,13.079,.024,true)
  }
}
