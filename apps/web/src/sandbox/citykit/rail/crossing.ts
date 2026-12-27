// Two reverse curves of equal radius bring the siding back parallel to
// the main. Calculate the rails from radii, not a constant offset in x.
// The wheel flanges need clear grooves on both routes through the frog.
import { type V, Y } from '../../vessel/geometry'
import { type Yard, pair } from '../mobility/coachwork.ts'
import { cast, gun, nickel, steel, top } from '../mobility/machining.ts'
import { railX, railY, running, seatRail, sleeper, siding, turnout, type Station,
  dog, darkRust, bright } from './track.ts'

const lead=3.85, R=(4*lead*lead+siding*siding)/(4*siding)
const sine=lead/R, half=turnout*.5
const crossZ=2*Math.sqrt(R*railX)-lead
const grade=(crossZ+lead)/(R-railX)
const skew=Math.hypot(1,grade)
const before=crossZ-.405,after=crossZ+.407

function route(z:number,d:number) {
  if(z<=-lead)return d
  if(z>=lead)return siding+d
  if(z<-sine*d)return R-Math.sqrt((R-d)**2-(z+lead)**2)
  return siding-R+Math.sqrt((R+d)**2-(lead-z)**2)
}
const tangent=(z:number)=>railX+grade*(z-crossZ)
function section(z:number,d:number):Station{
  const x=route(z,d)
  const yaw=z<=-lead||z>=lead?0:
    z<-sine*d?Math.asin((z+lead)/(R-d)):Math.asin((lead-z)/(R+d))
  return [x,z,yaw]
}

type P=[x:number,z:number]
type Plane=(x:number,z:number)=>number

// Intersect a convex head with one face of a flange groove. Use the
// resulting vertices verbatim for the hard corners of the crossing nose.
function trim(path:P[],plane:Plane):P[]{
  const out:P[]=[]
  for(let i=0;i<path.length;i++){
    const p=path[i],q=path[(i+1)%path.length],d=plane(...p),e=plane(...q)
    if(d>=0)out.push(p)
    if((d<0)!==(e<0))out.push([p[0]+(q[0]-p[0])*d/(d-e),p[1]+(q[1]-p[1])*d/(d-e)])
  }
  return out
}
function insert(a:Yard,path:P[]) {
  const {g}=a
  const points=(h:number)=>path.map(([x,z]):V=>[x,h,z])
  const upper=points(railY),lower=points(.138)
  g.face(upper,bright,Y)
  g.face(lower,gun,[0,-1,0])
  for(let i=0;i<path.length;i++) {
    const j=(i+1)%path.length
    const dx=path[j][0]-path[i][0],dz=path[j][1]-path[i][1]
    g.face([upper[i],lower[i],lower[j],upper[j]],steel,[dz,0,-dx])
  }
}
function crossing(a:Yard) {
  const {g,fine}=a
  const track:P[]=[[.3,before],[.342,before],[.342,after],[.3,after]]
  const angled:P[]=[[tangent(before)-.021*skew,before],[tangent(before)+.021*skew,before],
    [tangent(after)+.021*skew,after],[tangent(after)-.021*skew,after]]
  // 37 mm clear flangeways against the gauge faces. The main inserts
  // own the common bearing patch. The side inserts abut that material.
  insert(a,trim(track,(x,z)=>tangent(z)+.021*skew-x))
  insert(a,trim(track,(x,z)=>x-tangent(z)-.058*skew))
  insert(a,trim(angled,x=>.263-x))
  insert(a,trim(angled,x=>x-.342))
  g.box(gun,[.32,.112,crossZ],[.457,.064,.807],.006)
  if(!fine)return
  for(const s of pair)for(const t of pair) {
    const x=.321+s*.195,z=crossZ+t*.168
    g.box(cast,[x,.142,z],[.039,.022,.209],.004)
    dog(a,[x,.153,z],top,.012)
  }
}

export function switchTrack(a:Yard) {
  const {g,fine}=a
  for(let j=0;j<18;j++){
    const z=(j-8.5)*turnout/18
    const reach=route(z,railX)+.259
    sleeper(a,(reach-.58)/2,z,reach+.58,1384+j)
    seatRail(a,-railX,z)
    if(Math.abs(z-crossZ)>.56)seatRail(a,railX,z)
    for(const s of pair) {
      if(z< -1.84||s<0&&Math.abs(z-crossZ)<.62)continue
      const [x,,yaw]=section(z,railX*s)
      if(Math.abs(x-railX)>.232)seatRail(a,x,z,yaw)
    }
    if(z< -1.79&&z> -3.52){
      for(const k of pair)
        g.box(cast,[.233+k*.32,.086,z],[.233,.02,.116],.002)
    }
  }
  running(a,[[-railX,-half],[-railX,half]])
  running(a,[[railX,-half],[railX,before]])
  running(a,[[railX,after],[railX,half]])
  const sample=(s:number,lo:number,hi:number,n:number)=>{
    const count=fine?n:Math.max(3,Math.ceil(n*.5))
    return Array.from({length:count+1},(_,j)=>section(lo+(hi-lo)*j/count,s*railX))
  }
  // Locked for the main. The left blade stands clear of the flange.
  // The right stock continues outward as the diverging route.
  running(a,[[.377,-2.939,0,.13],[.394,-2.747,.114,.437],
    ...sample(1,-2.494,lead,27),[siding+railX,half]])
  running(a,[[-.235,-3.389,0,.103],[-.226,-3.09,.055,.31],[-.217,-2.689,.094,.74],
    ...sample(-1,-2.359,before-.284,7),[tangent(before),before,0,skew]])
  running(a,[[tangent(after),after,0,skew],...sample(-1,after+.268,lead,18),[siding-railX,half]])
  crossing(a)
  // Check rails shepherd the opposite wheel through the crossing grooves.
  running(a,[[-.203,crossZ-.734,0,.36],[-.238,crossZ-.538,0,.53],
    [-.238,crossZ+.539,0,.53],[-.202,crossZ+.744,0,.36]],.122,.188)
  const second=sample(1,crossZ-.744,crossZ+.49,7).map(([x,z,t],i,list):Station=>
    [x-(i===0||i+1===list.length?.13:.086),z,t,.54])
  running(a,second,.121,.188)
  for(const s of pair) {
    const z=s<0?-turnout/12:-turnout/36
    g.box(cast,[-.238,.103,z],[.059,.054,.078],.004)
    g.box(cast,[route(z,railX)-.094,.101,z],[.117,.057,.091],.004)
    if(fine)dog(a,[-.215,.128,z],top,.009)
  }
  // A sleeper-height tie bar passes *under* both running webs. Pinned
  // links rise only on the field side of the moving tongue.
  const link=-2.933
  g.box(darkRust,[-.419,.049,link],[1.686,.068,.113],.007)
  for(const x of [-.202,.399]){
    g.box(cast,[x,.094,link],[.043,.086,.079],.006)
    g.box(nickel,[x,.129,link],[.061,.03,.05],.003)
    if(fine)dog(a,[x,.143,link],top,.009)
  }
  g.pipe(nickel,[-1.426,.086,link],[-.582,.086,link],.026,fine?14:8)
  g.box(gun,[-.683,.078,link],[.192,.104,.136],.008)
  if(fine){
    g.box(steel,[-.714,.125,link],[.09,.024,.108],.004)
    dog(a,[-.714,.137,link],top,.011)
  }
}

