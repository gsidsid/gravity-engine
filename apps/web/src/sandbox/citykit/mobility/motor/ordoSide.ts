import type { Frame, Rib } from './monocoque'
import type { V } from '../../../vessel/geometry'
import { type Car, down, seal, iron } from '../../../urban/fleet/schedule'
import { sheet, rubber, panel, lining, black } from './die'
import { press } from './pressingDie'
import { bonnetRail, wingJoint } from './ordoPress'

// The side of the Ordo is formed between the two arch dies. Each row
// below the belt intersects the circular stone guard at both ends of the
// car. The four quarter panels and two door leaves share these ordinates;
// there is no second, unbroken body showing through the shut lines.
//
// [outer door, wing, aft door cut] at 5.625 degree intervals around the
// wheel. The last few stations form the undercut beneath the shoulder.
type Gauge = [door:number,wing:number,cut:number]
const sections:Gauge[]=[
  [.898,.866,-.952],[.924,.877,-.952],[.936,.884,-.952],
  [.939,.892,-.954],[.926,.899,-.961],[.913,.905,-.971],
  [.906,.911,-.986],[.905,.916,-1.007],[.909,.921,-1.032],
  [.917,.925,-1.061],[.926,.929,-1.094],[.934,.933,-1.132],
  [.936,.937,-1.168],[.933,.939,-1.201],[.930,.941,-1.224],
  [.929,.9418,-1.234],[.9285,.942,-1.237],
]
// The upper swage rolls out from the handle pocket, takes light on
// its crown and turns over to the exact door glass and bonnet land.
// [door,wing,cut] followed by rise (fraction of the distance to the
// roll or fraction of the distance from there to the inner rail).
const upper:[...Gauge,number][]=[
  [.9255,.943,-1.249,.19],[.923,.944,-1.256,.421],
  [.924,.945,-1.258,.687],[.927,.946,-1.258,.908],
  [.9275,.946,-1.258,1],[.926,.944,-1.258,1.084],
  [.921,.939,-1.258,1.166],[.910,.928,-1.258,1.263],
  [.89,.904,-1.258,1.42],[.862,.875,-1.258,1.79],
  [.846,.85,-1.258,1.946],[.837,.837,-1.258,2],
]

const lerp=(a:number,b:number,x:number)=>a+(b-a)*x
function ease(a:number,b:number,x:number){
  const p=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return p*p*(3-2*p)
}
type Slice={index:number,y:number,shrinking:number,shoulder:number,door:number,wing:number,cut:number,span:number}

// Both door pulls occupy the same hand height and sit a handspan
// forward of their latch stile. Centre the recess with the hardware.
export const ordoLatch={front:.073,rear:-1.035,height:.81}

// Separate the glass from the drawn sheet and wheel rim only once.
// The longitudinal channels are swept into both leaves before painting.
export function ordoSide(b:Car,f:Frame,s:number,section:(f:Frame,z:number)=>Rib){
  const {t,fine,mid,r,axles}=b,[rear,fore]=axles
  const at=(x:number,y:number,z:number):V=>[s*x,y,z]
  const wall=b.track-b.halfTyre-.53*r
  const n=fine?16:mid?8:5
  const radius=f.arch+f.welt
  const toe=f.ribs[0][0],nose=f.ribs.at(-1)![0]
  const rows:Slice[]=[]
  for(let i=0;i<=n;i++){
    const q=16*i/n,k=Math.min(15,Math.floor(q)),turn=Math.PI*.5*i/n
    const sample=(j:number)=>lerp(sections[k][j],sections[k+1][j],q-k)
    rows.push({index:q,y:r+radius*Math.sin(turn),shrinking:i===n?0:radius*Math.cos(turn),
      shoulder:0,door:sample(0),wing:sample(1),cut:sample(2),span:1})
  }
  for(const [i,[door,wing,cut,shoulder]] of upper.entries()){
    if(!fine&&!(mid?[0,1,3,4,5,7,9,10,11]:[1,4,7,10,11]).includes(i))continue
    rows.push({index:17+i,y:r+radius+Math.min(1,shoulder)*.071+
      .1*Math.max(0,shoulder-1),shrinking:0,shoulder,door,wing,cut,span:1})
  }
  // True shut width through the back curve, including the point where
  // the C post becomes plumb. Both edges use the same local tangent.
  for(let j=1;j<rows.length-1;j++){
    const a=rows[j-1],c=rows[j+1]
    rows[j].span=Math.hypot(1,(c.cut-a.cut)/(c.y-a.y))
  }
  const skin=(q:Slice,z:number,hem=0):V=>{
    const {door,wing,shoulder,y}=q
    const swell=ease(.62,1.12,Math.abs(z))
    // Fullness over the wheel, drawn in again to the rear light
    // cassette and the leading side of the lamp bucket.
    const aft=ease(-1.586,-2.177,z),front=ease(1.92,nose,z)
    const low=ease(.64,.34,y)
    let x=lerp(door,wing,swell)+.004*ease(.38,.97,Math.abs(z))*(1-swell)
    x-=aft*(.019+.017*(1-low)*aft)+front*(.008+.006*low)+ease(2.13,nose,z)*.043
    const base=r+radius-.063*front
    let h=y-.063*front*(y-r)/radius
    if(shoulder>0){
      const [,,,,high,w,l]=section(f,z)
      const roll=Math.max(high,base+.037)
      h=shoulder<=1?lerp(base,roll,shoulder):lerp(roll,l,shoulder-1)
      if(q.index>=25){
        const land=q.index===25?.56:q.index===26?.837:q.index===27?.954:1
        const pressLine=lerp(.9275,.946,swell)-.036*aft-.008*front-.043*ease(2.13,nose,z)
        x=lerp(pressLine,w,land)
      }
    }
    // Draw the pocket from the finished ordinate. The rear shoulder
    // rises over its wheel, while both grips share a hand height.
    // The bottom of the cup sits just below the milled edge.
    const socket=Math.min(Math.abs(z-ordoLatch.rear),Math.abs(z-ordoLatch.front))
    x-=.012*ease(.16,.062,socket)*ease(.061,.014,Math.abs(h-ordoLatch.height+.006))
    const angle=ease(1,1.67,shoulder)
    return at(x-hem*(1-angle),h-hem*angle,z)
  }
  const stations=(station:(q:Slice)=>number,depth=0)=>rows.map(q=>skin(q,station(q),depth))
  const fixed=(z:number)=>stations(()=>z)
  const A=(q:Slice)=>q.cut,B=()=>-.149,C=()=>.949
  const ends=[A,B,C]
  const fold=(k:number,d:number,h:number)=>stations(q=>ends[k](q)+d*(k?1:q.span),h)
  const seam=(k:number,dir:number)=>{
    if(!mid)return [fold(k,0,0)]
    const edge=fold(k,dir*.00257,.00082),lip=fold(k,dir*.0054,0)
    return dir>0?[edge,lip]:[lip,edge]
  }
  const paint=(grid:V[][])=>press(b,b.ink,grid,-s)
  // A folded end cuts back behind each weather seal. The skin meets
  // the rubber on the actual exposed edge, not on a floating trim.
  const folds:V[][][]=[]
  if(mid)for(let j=0;j<3;j++){
    const groove=[fold(j,-.00257,.00082)]
    if(fine)groove.push(fold(j,-.00149,.003),fold(j,.00149,.003))
    groove.push(fold(j,.00257,.00082))
    press(b,seal,groove,-s)
    folds.push(groove.slice(1,-1))
  }
  const arch=(axle:number,dir:number)=>stations(q=>axle+dir*q.shrinking)
  const left=arch(rear,-1),aft=arch(rear,1),forward=arch(fore,-1),right=arch(fore,1)
  const divide=(p:(q:Slice)=>number,q:(q:Slice)=>number,t:number)=>stations(r=>lerp(p(r),q(r),t))
  const pick=(high:number[],medium:number[],low:number[])=>fine?high:mid?medium:low
  const tail=[fixed(toe),fixed(f.rear),...pick([-2.03,-1.967],[-1.967],[-2.02]).map(fixed)]
  if(mid)tail.push(divide(()=>-1.967,q=>rear-q.shrinking,.58))
  tail.push(left)
  paint(tail)
  const rearJamb=[aft,...pick([.29,.564,.817],[.45,.79],[.52])
    .map(k=>divide(q=>rear+q.shrinking,A,k)),...seam(0,-1)]
  // The rear latch sits above the wheel return. Let the steel under
  // the socket follow the rising jamb, fading that bend out before
  // the centre post. The station order holds all the way to the toe.
  const tucked=(z:number)=>stations(q=>z+Math.max(0,q.cut+1.237)*ease(-.318,-1.237,z))
  const rearDoor=[...seam(0,1),...pick(
    [-1.196,-1.156,-1.112,-1.07,-1.004,-.958,-.913,-.862,-.633,-.335],
    [-1.174,-1.046,-.921,-.78,-.522],[-1.064,-.603]).map(tucked),...seam(1,-1)]
  const frontDoor=[...seam(1,1),...pick(
    [-.114,-.053,.007,.077,.15,.207,.274,.44,.667,.801,.921],
    [-.102,.063,.22,.551,.816],[.24,.67]).map(fixed),...seam(2,-1)]
  const hinge=1.385
  const frontJamb=[...seam(2,1),...pick([.146,.355,.584],[.314,.58],[.413])
    .map(k=>divide(C,q=>fore-q.shrinking,k)),divide(C,q=>fore-q.shrinking,(hinge-C())/(fore-C()))]
  const sill=[...rearJamb]
  paint(rearJamb)
  for(const [j,leaf] of [rearDoor,frontDoor,frontJamb].entries()){
    paint(leaf)
    if(mid)sill.push(...folds[j],...leaf)
    else sill.push(...leaf.slice(1))
  }
  sill.push(forward)
  // Guide the wing through both changes of slope in the deck rail.
  // These ordinates converge near the hub line but stay separated
  // so the low rolled edge keeps a continuous tangent field.
  const bonnet=bonnetRail(b,f,hinge)
  const turn=bonnet.findIndex(z=>z>1.779)
  const face=[right,...[...pick([1.574,1.691],[1.632],[]),bonnet[turn-1],bonnet[turn],fore+radius]
    .map(z=>divide(q=>fore+q.shrinking,()=>1.939,(z-fore)/(1.939-fore))),
    ...pick([1.939,2.064],[1.939,2.064],[2.064]).map(fixed)]
  const root=frontJamb.at(-1)!,chamfer=rows.length-2
  // Complete the tool over the last 114 mm, carrying the wing all
  // the way to the inside face of the light. The service cut stops at
  // the upper swage. Keep the original guard, tray and optical stops.
  const from=face.at(-1)!,landing=wingJoint(b)
  const run=(z:number,depth=0)=>{
    const f=(z-2.064)/(nose-2.064)
    const w=f*f*(3-2*f)
    face.push(from.map(([x,y],i)=>{
      const [a,c]=landing[i]
      const h=lerp(y,c,f)
      return at(lerp(s*x,a,w)-depth*ease(.765,.728,h),h,z)
    }))
  }
  if(mid){
    run(2.132)
    if(fine)run(2.158)
    run(2.17)
    if(fine)run(2.1728,.00172)
  }
  run(nose)
  press(b,b.ink,[root,forward],-s,0,chamfer)
  if(mid){
    const slot=face.length-(fine?3:2),high=fine?19:11
    press(b,b.ink,face.slice(0,slot+1),-s,0,chamfer)
    const fold=face.slice(slot)
    press(b,seal,fold,-s,0,high)
    press(b,b.ink,fold,-s,high,chamfer)
  }else press(b,b.ink,face,-s,0,chamfer)
  // Bridge the final five millimetres of the roll to the actual bonnet.
  // The two station counts need not agree. Always take the shorter
  // longitudinal diagonal as the strips converge towards the nose.
  const cheek=[root,...face].map(p=>p[chamfer])
  const edge=bonnet.map(z=>{
    const [,,,,,w,y]=section(f,z)
    return at(w,y,z)
  })
  const outward:V=[s,1,0]
  let i=0,j=0
  while(i+1<cheek.length||j+1<edge.length){
    const a=cheek[i],c=edge[j]
    if(j+1===edge.length||i+1<cheek.length&&Math.abs(cheek[i+1][2]-c[2])<Math.abs(edge[j+1][2]-a[2]))
      t.face([a,c,cheek[++i]],b.ink,outward)
    else t.face([a,c,edge[++j]],b.ink,outward)
  }

  // Fold the lower edges into a full-depth liner. Even at the end
  // stops the rolled guard maintains the steering and spin envelope.
  for(const [axle,a,c] of [[rear,left,aft],[fore,forward,right]] as const){
    const lip:V[][]=[]
    for(let i=-1;i<=2*n+1;i++){
      const j=Math.max(0,Math.min(n,Math.min(i,2*n-i)))
      const dir=i<n?-1:1,foot=i<0||i>2*n
      const outer=(dir<0?a:c)[j]
      const [z,h]=section(f,outer[2])
      const cap=foot?at(s*outer[0]-.006,h,z):outer
      const alpha=j*Math.PI*.5/n
      const toe=(x:number,offset:number)=>{
        const radius=f.arch+offset
        return at(x,foot?h:r+radius*Math.sin(alpha),axle+dir*radius*Math.cos(alpha))
      }
      if(axle===fore){
        // A drawn-in lip at both ends of the front opening. Its first
        // crease sits over the sidewall rather than proud of the wing.
        // The detachable felt barrel keeps its 375 mm radius concentric
        // at full lock. The back of the barrel lands on the old tub.
        const rim=s*cap[0]-.032-.021*Math.sin(alpha)
        const fold=[toe(wall,0)]
        if(mid)fold.push(toe(.581,-.013))
        fold.push(toe(.738,-.016))
        if(fine)fold.push(toe(.764,-.016),toe(.772,-.013))
        fold.push(toe(rim-.023,-.011),toe(rim,0))
        if(mid)fold.push(toe(rim+.006,.006))
        if(fine)fold.push(toe(rim+.008,.009))
        fold.push(cap)
        lip.push(fold)
      }else{
        const raised=(d:number)=>Math.min(b.half-.003,s*cap[0]+d)
        // The rear tub is wider than the steering tub. Give the inner
        // shell its own concentric sprung-felt sleeve so the 48 mm
        // service opening does not read as an empty tunnel to the axle.
        const fold=[toe(wall,0)]
        if(fine)fold.push(toe(.612,-.012),toe(.691,-.018),
          toe(.702,-.018+.004*Math.sin(alpha)),toe(.713,-.018))
        fold.push(toe(.741,-.021))
        if(fine)fold.push(toe(.769,-.021),toe(.788,-.015))
        if(mid)fold.push(toe(.803,-.012))
        fold.push(toe(raised(-.013),0))
        // Bring the doubled edge back into the stone guard at the
        // spring line. Retain full width over the wheel's crown.
        const draw=fine?.01*Math.cos(alpha)**2:0
        if(fine)fold.push(toe(raised(.002-draw),0),toe(raised(.01-.75*draw),f.welt*.083))
        if(mid)fold.push(toe(raised(.012-.38*draw),f.welt*.245),toe(raised(.01-.16*draw),f.welt*.581))
        fold.push(cap)
        lip.push(fold)
      }
    }
    if(axle===fore){
      // A recessed bead retains the liner. The colour return brings
      // light down to it, stopping at the replaceable abrasion strip.
      const seat=fine?3:mid?2:1,land=fine?5:mid?3:2
      press(b,lining,lip,-s,0,seat)
      press(b,black,lip,-s,seat,land)
      press(b,rubber,lip,-s,land,land+1)
      if(mid)press(b,panel,lip,-s,land+1,land+2)
      if(fine)press(b,iron,lip,-s,land+2,land+3)
      press(b,b.ink,lip,-s,lip[0].length-2)
    }else{
      const felt=fine?6:1,edge=fine?9:mid?3:2
      press(b,lining,lip,-s,0,felt)
      if(fine)press(b,black,lip,-s,felt,felt+1)
      press(b,seal,lip,-s,fine?felt+1:felt,edge)
      if(fine)press(b,iron,lip,-s,edge,edge+2)
      press(b,panel,lip,-s,fine?edge+2:edge)
    }
    for(const edge of [lip[0],lip.at(-1)!]){
      const p=at(wall,edge[0][1],edge.at(-1)![2])
      for(let j=1;j<edge.length;j++)t.face([p,edge[j-1],edge[j]],iron,down)
    }
  }
  splitter(b,s,fore)
  // Each edge of the painted leaf and groove has its own backing edge.
  // Keep even the folded corner of the seal on the same lower station.
  const foot=([x,,z]:V)=>{
    const [,h]=section(f,z)
    return [at(x*s-.006,h,z),at(x*s-.006*(1-.027/(r-h)),h+.027,z)]
  }
  for(const sectionRows of [tail,sill,face]){
    const heel=sectionRows.map(([p])=>[...foot(p),p])
    press(b,rubber,heel,-s,0,1)
    press(b,panel,heel,-s,1,2)
    for(let j=1;j<heel.length;j++){
      const a=heel[j-1][0],c=heel[j][0]
      sheet(b,iron,a,c,at(wall,c[1],c[2]),at(wall,a[1],a[2]),down)
    }
  }
  for(const row of [tail[0],face.at(-1)!]){
    const front=row[0][2]>0
    const profile=[...foot(row[0]),...row]
    for(let j=1;j<profile.length;j++){
      const a=profile[j-1],c=profile[j]
      t.face([a,c,[0,c[1],c[2]],[0,a[1],a[2]]],front?b.ink:seal,[0,0,front?1:-1])
    }
  }
}

// Pre-wheel air dam. Fold the heel towards the tyre to shed spray.
// Both end closures land in the underside of the liner and wing. The
// sliding edge stays higher than the sill with the suspension loaded.
function splitter(b:Car,s:number,axle:number){
  const die=[
    [.564,.218,.394],[.592,.188,.396],[.652,.179,.397],
    [.754,.179,.394],[.801,.188,.392],[.823,.203,.392],
  ]
  const rows=die.filter((_,i)=>b.mid||i!==1&&i!==3).map(([x,heel,d])=>{
    const p=(y:number,z:number):V=>[s*x,y,axle+d+z]
    const lip=[p(.281,-.006),p(heel+.006,-.013),p(heel,.001),
      p(heel+.006,.007),p(.248,.017),p(.281,.013)]
    return b.mid?lip:[lip[0],lip[1],lip[3],lip[5]]
  })
  press(b,rubber,rows,s,0,b.mid?4:3)
  if(b.mid)press(b,black,rows,s,4,5)
  for(const end of [0,rows.length-1]){
    const p=rows[end]
    const outward:V=[s*(end?1:-1),0,0]
    for(let j=1;j+1<p.length;j++)b.t.face([p[0],p[j],p[j+1]],rubber,outward)
  }
}
