import { type V, mul } from '../../../vessel/geometry'
import { type Car, iron, alloy, seal, sides, steel } from '../../../urban/fleet/schedule'
import { brake, diode } from '../../../motorpool/shop'
import { end, pin } from '../heavy/form'
import { sheet } from '../motor/die'
import { draw } from '../heavy/pintleKit'
import { coal, garnet } from './shop'
import { cast, flint, fog, orbit, silver } from './marqueShell'

type Rim=[x:number,y:number][]
function chamber(b:Car,s:number,q:number){
  const {fine,mid,t}=b
  const f=end(s),at=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const lens=s>0?orbit:garnet
  const point=(x:number,y:number)=>at(x,y,2.405)
  function tray(x:number,y:number,w:number,h:number,r:number){
    if(!mid){
      t.loft(lens,[[-.248,w/2,h/2,r*.68],[0,w/2,h/2,r*.68]],point(x,y),f)
      return
    }
    draw(b.rig,f,point(x,y),coal,[
      [-.247,w,h,r],[-.005,w,h,r],[.019,w-.022,h-.022,r-.011,cast],
      [.019,w-.038,h-.038,r-.019,fine?steel:seal],
      [0,w-.046,h-.046,r-.023,lens],
    ],fine?4:2)
  }

  // Each powered element lands on the actual highway spill plane.
  // The opaque returns follow the edge of the lens to its socket.
  function cell(rim:Rim,turn=false,inner=0){
    const a=rim.map(([u,v])=>at(u,v,2.445))
    b.rig.skin(turn?0xffaa34:s>0?0xd6efff:0xff3422,a,f[0],turn?9:s>0?diode:brake)
    const sign=Math.sign(rim.reduce((w,[x,y],i)=>w+x*rim[(i+1)%rim.length][1]-y*rim[(i+1)%rim.length][0],0))
    for(let j=0;j<a.length;j++){
      if((j===1&&(inner&1))||(j===3&&(inner&2)))continue
      const i=(j+1)%a.length,l=a[j],r=a[i]
      const back=(p:V):V=>[p[0],p[1],s*(mid?2.401:2.376)]
      const normal=mul([q*(r[1]-l[1]),q*(l[0]-r[0]),0],sign)
      t.face([l,r,back(r),back(l)],j===2?alloy:iron,normal)
    }
  }
  function strip(x:number,y:number,w:number,h:number,rise=0,turn=false){
    cell([[x,y],[x+w,y+rise],[x+w,y+h+rise],[x,y+h]],turn)
  }
  function optic(x:number,y:number,r:number){
    const n=fine?20:10
    t.turn(iron,point(x,y),[[-.062,0],[-.062,r],[.018,r],[.022,.918*r],[.022,0]],n,f)
    if(!mid)return
    t.turn(silver,point(x,y),[[.019,r*.897],[.032,r*.889],[.034,r*.785],
      [.026,r*.69]],n,f)
    t.pipe(fog,at(x,y,2.416),at(x,y,2.433),r*.696,n,r*.527)
    if(!fine)return
    // Blind between the direct projector and the road-side reflector.
    t.pipe(orbit,at(x,y,2.43),at(x,y,2.437),r*.436,18,r*.291)
    t.beam(alloy,at(x-r*.202,y+r*.301,2.431),at(x+r*.186,y+r*.347,2.435),.004,.004)
  }
  return {at,f,tray,cell,strip,optic}
}

// Paired horizontal light guides, slotted brass vanes and separate
// amber cells at the extremities. The rear blade climbs over the boot.
function coupe(b:Car,s:number,q:number){
  const {t,fine,mid}=b
  const {at,cell,strip,optic,f}=chamber(b,s,q)
  const y=s>0?.584:.642
  const lip:Rim=[[.243,y-.044],[.468,y-.076],[.792,y-.079],[.855,y-.03],
    [.855,y+.064],[.813,y+.103],[.291,y+.073],[.243,y+.044]]
  const make=(k:number,z:number)=>lip.map(([x,v])=>at(.557+k*(x-.557),y+k*(v-y),z))
  // Draw the leading edge into the surrounding skin. Its outer end
  // retreats around the wing. The optical tray stays on the same
  // mounting face as the highway beam without a projecting box.
  const fascia=lip.map(([x,h])=>at(.542+(x-.542)*1.085,y+1.29*(h-y),2.408-.128*x*x))
  const rolled=lip.map(([x,h])=>at(.542+(x-.542)*1.027,y+1.133*(h-y),2.438-.029*x*x))
  const face=make(1,mid?2.428:2.424)
  for(let j=0;j<face.length;j++){
    const u=(j+1)%face.length
    sheet(b,b.ink,fascia[j],fascia[u],rolled[u],rolled[j],f[0])
    sheet(b,mid?cast:b.ink,rolled[j],rolled[u],face[u],face[j],f[0])
  }
  let a=make(1,2.298)
  const courses=mid?[[1,2.428],[.978,2.448],[.913,2.448],[.877,2.412]]:[[1,2.424],[.916,2.425],[.873,2.415]]
  for(const [i,[k,z]] of courses.entries()){
    const p=make(k,z)
    for(let j=0;j<a.length;j++){
      const next=(j+1)%p.length
      const n:V=[q*(a[next][1]-a[j][1]),q*(a[j][0]-a[next][0]),0]
      t.face([a[j],a[next],p[next],p[j]],i===2?coal:i<2?b.ink:flint,i===2?f[0]:i===3?mul(n,-1):n)
    }
    a=p
  }
  t.face(a,s>0?orbit:garnet,f[0])
  cell([[.335,y+.006],[.721,y+.016],[.721,y+.043],[.361,y+.027]])
  strip(.742,y+.017,.054,.026,.002,true)
  if(s>0){
    for(const x of [.556,.65,.744])optic(x,y-.029,.028)
    strip(.355,y-.016,.132,.012,-.008)
  }else{
    cell([[.407,y-.022],[.782,y-.041],[.782,y-.013],[.443,y-.01]])
  }
  if(!fine)return
  for(let i=0;i<6;i++){
    const x=.339+i*.032
    t.beam(steel,at(x,y+.03,2.405),at(x+.011,y+.046,2.421),.006,.012)
  }
}

// Split-height Nami optics share a drain and a small beam adjuster.
// The aft unit wraps around the clamshell below the bottom defroster.
function hatch(b:Car,s:number,q:number){
  const {t,mid,fine}=b
  const {at,f,tray,cell,strip,optic}=chamber(b,s,q)
  if(s>0){
    // The outside edge turns around the wing. A folded return underneath
    // the lens and a single channel let water leave below the light guide.
    // Keep the projector down and inboard of the turn indicator.
    const n=fine?28:mid?18:12
    const courses=mid?[
      [1.327,2.279,.116],[1.19,2.395,.103],[1.066,2.431,.031],
      [1.013,2.438,.01],[.946,2.434,.006],[.88,2.405,0],
    ]:[[1.327,2.263,.11],[1.086,2.427,.033],[.922,2.405,0]]
    const castings=mid?[b.ink,b.ink,cast,steel,seal]:[b.ink,seal]
    const sections=courses.map(([r,d,tuck])=>Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n,x=Math.cos(a),v=Math.sin(a)
      return at(.596+r*(.178*x+.015*v),.58+r*(.124*v+.008*x),d-tuck*(x+1)*.5)
    }))
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],c=sections[i]
      for(let j=0;j<n;j++){
        const k=(j+1)%n
        sheet(b,castings[i-1],a[j],a[k],c[k],c[j],f[0])
      }
    }
    t.face(sections[sections.length-1],orbit,f[0])
    optic(.559,.556,.057)
    strip(.534,.614,.114,.021,.001)
    strip(.679,.542,.034,.07,0,true)
    if(mid){
      t.pipe(steel,at(.64,.538,2.398),at(.64,.538,2.421),.013,10)
      t.pipe(iron,at(.64,.538,2.415),at(.64,.538,2.429),.008,8)
    }
    if(fine)pin(b,at(.491,.584,2.407),f,.009)
  }else{
    // A single shoulder-height guide, returning into the side
    // reflector, with its reverse lamp on a lower shelf.
    tray(.526,.682,.568,.132,.054)
    cell([[.296,.666],[.73,.673],[.73,.7],[.337,.694]])
    strip(.733,.658,.035,.045,0,true)
    if(mid){
      t.beam(steel,at(.401,.645,2.411),at(.621,.648,2.416),.009,.017)
      t.beam(garnet,at(.331,.704,2.4),at(.643,.711,2.427),.012,.019)
      if(fine)for(let j=0;j<7;j++)t.beam(iron,at(.356+j*.049,.689,2.409),at(.361+j*.049,.711,2.422),.005,.009)
    }
  }
}

// D7 projectors have an annular guide with an unlit lower drainage
// break. The three red tail cells can be changed independently.
function trail(b:Car,s:number,q:number){
  const {t,fine,mid}=b
  const {at,f,tray,strip,cell,optic}=chamber(b,s,q)
  if(s>0){
    tray(.588,.613,.513,.352,.062)
    const n=fine?30:mid?16:9
    const atAngle=(i:number,r:number):[number,number]=>{
      const a=-1.091+5.323*i/n
      return [.526+r*Math.cos(a),.612+r*Math.sin(a)]
    }
    optic(.526,.612,.079)
    for(let i=0;i<n;i++)cell([atAngle(i,.114),atAngle(i+1,.114),
      atAngle(i+1,.091),atAngle(i,.091)],false,(i===n-1?0:1)+(i?2:0))
    strip(.711,.525,.055,.108,0,true)
    strip(.714,.663,.052,.024)
    if(mid)for(const k of sides)pin(b,at(.39,.611+k*.097,2.401),f,.017)
  }else{
    tray(.667,.673,.304,.445,.049)
    // Guard bars enter the frame at both ends. Independent, replaceable
    // round cells sit in the armoured pocket ahead of the rear hinges.
    for(let i=0;i<2;i++){
      const y=.565+i*.188
      const n=fine?14:mid?10:7
      const ring:Rim=Array.from({length:n},(_,k)=>[.634+.054*Math.cos(k*6.283185307/n),y+.054*Math.sin(k*6.283185307/n)])
      if(mid)t.turn(cast,at(.634,y,2.408),[[-.034,.079],[.015,.079],[.027,.072],[.027,.063],[.018,.056]],n,f)
      cell(ring)
      if(fine)for(const k of sides)pin(b,at(.743,y+k*.058,2.406),f,.011)
    }
    strip(.732,.594,.038,.118,0,true)
    t.beam(flint,at(.521,.662,2.397),at(.711,.662,2.43),.019,.028)
    if(mid)t.beam(steel,at(.525,.853,2.382),at(.79,.853,2.418),.012,.037)
  }
}
export function coachLamps(b:Car,id:number){
  const drawing=id===10?coupe:id===11?hatch:trail
  for(const s of sides)for(const q of sides)drawing(b,s,q)
}
