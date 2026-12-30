import { type V, mul } from '../../../vessel/geometry'
import { type Car, iron, alloy, seal, sides, steel } from '../../../urban/fleet/schedule'
import { projectorFace } from '../motor/lowOptic'
import { brake, diode } from '../../../motorpool/shop'
import { end, pin } from '../heavy/form'
import { sheet, mix } from '../motor/die'
import { press } from '../motor/pressingDie'
import { liftback } from './namiEnds'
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
  function cell(rim:Rim,turn=false,inner=0,wall?:typeof iron){
    const a=rim.map(([u,v])=>at(u,v,2.445))
    b.rig.skin(turn?0xffaa34:s>0?0xd6efff:0xff3422,a,f[0],turn?9:s>0?diode:brake)
    const sign=Math.sign(rim.reduce((w,[x,y],i)=>w+x*rim[(i+1)%rim.length][1]-y*rim[(i+1)%rim.length][0],0))
    for(let j=0;j<a.length;j++){
      if((j===1&&(inner&1))||(j===3&&(inner&2)))continue
      const i=(j+1)%a.length,l=a[j],r=a[i]
      const back=(p:V):V=>[p[0],p[1],s*(mid?2.401:2.376)]
      const normal=mul([q*(r[1]-l[1]),q*(l[0]-r[0]),0],sign)
      t.face([l,r,back(r),back(l)],wall??(j===2?alloy:iron),normal)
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


// Two pressure-sealed optics, split at the actual lid seam. The
// fluted reversing window sits in the inner cell. Adjacent to the
// wraparound guide an outsized oblique prism takes the turn signal.
function delivery(b:Car,s:number) {
  const course=liftback(b,s)
  const rows=course.map(({x,h,toe,lip,low,top,p,lamp})=>{
    const a=Math.min(1,Math.max(0,(x-.26)/.06))
    const k=.006+.005*a
    const pocket=h-k-lip
    const root=(n:number,d:number)=>p(low+n*(toe-low),d)
    const mid=(n:number,d:number)=>p(lip+n*pocket,d)
    const ridge=(n:number,d:number)=>p(h+k+(top-h-k)*n,d)
    return [root(.04,.019),root(.24,.014),root(.4,.009),root(.64,.009),
      root(.83,.004),lamp(toe),lamp(lip),mid(.06,.004),mid(.14,.01),
      mid(.23,.013),mid(.34,.006),mid(.53,.006),mid(.68,.011),
      mid(.79,.012),mid(.91,.003),lamp(h-k),lamp(h+k),
      ridge(.23,.003),ridge(.55,.008),ridge(.83,.008),ridge(.95,.021)]
  })
  const split=course.findIndex(cell=>cell.x===.612)
  const tile=(m:typeof coal,a:V[][],i:number,j:number)=>{
    if(split<0){press(b,m,a,-s,i,j);return}
    press(b,m,a.slice(0,split+1),-s,i,j)
    press(b,seal,a.slice(split,split+2),-s,i,j)
    press(b,m,a.slice(split+1),-s,i,j)
  }
  const coat=(m:typeof coal,i:number,j:number)=>tile(m,rows,i,j)
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i],c=rows[i+1]
    const x=course[i].x
    const active=(j:number,id:number)=>{
      if(i===split||!id){
        press(b,i===split?seal:orbit,[a,c],-s,j,j+1)
        return
      }
      const light:V=[s*(c[j][2]-a[j][2]),0,-s*(c[j][0]-a[j][0])]
      b.rig.skin(id===9?0xff9d34:0xff3528,[a[j],c[j],c[j+1],a[j+1]],light,id)
    }
    active(5,x<.312?0:x<.688?brake:x<.706?0:x<.778?9:0)
    active(15,x>=.294&&x<.88?brake:0)
  }
  if(!b.mid){
    const simple=rows.map(r=>[r[0],r[2],r[5],r[6],r[15],r[16],r[20]])
    tile(coal,simple,0,2);tile(orbit,simple,3,4)
    tile(garnet,simple,5,6)
    return
  }
  coat(seal,0,2);coat(flint,2,3);coat(orbit,3,4)
  coat(garnet,4,5);coat(garnet,6,7);coat(coal,7,9)
  coat(orbit,9,10)
  if(b.fine){
    // The three-sided returns are displaced inward at both margins
    // of the clear lens, so they cannot cut into the adjacent LED.
    for(let i=0;i+1<rows.length;i++){
      const x=course[i].x
      const a=rows[i],c=rows[i+1]
      if(x<.342||x>=.612){
        press(b,i===split?seal:orbit,[a,c],-s,10,11)
        continue
      }
      const chamber=x<.484
      const n=chamber?4:2
      const slat=(u:number,d:number)=>{
        const l=mix(a[10],c[10],u),r=mix(a[11],c[11],u)
        const p=mix(l,r,.11),q=mix(l,r,.86)
        p[2]+=d;q[2]+=d
        return [l,p,q,r]
      }
      for(let j=0;j<n;j++){
        const v=[slat(j/n,0),slat((j+.21)/n,.0024),
          slat((j+.51)/n,.0021),slat((j+.62)/n,-.002),
          slat((j+.73)/n,-.002),slat((j+1)/n,0)]
        for(const [k,m] of [orbit,chamber?fog:coal,chamber?flint:orbit,
            chamber?silver:garnet,orbit].entries())press(b,m,v.slice(k,k+2),-s)
      }
    }
  }else coat(fog,10,11)
  coat(orbit,11,13);coat(coal,13,14)
  coat(garnet,14,15);coat(garnet,16,18)
  coat(orbit,18,20)
}

function hatch(b:Car,s:number,q:number){
  if(s<0)return delivery(b,q)
  const {fine,mid,t}=b
  // A slim cassette slides in from the wheelhouse. Both guides stay
  // on the beam datum across the road face. Round the corner in plan
  // and leave a blind interval before the independent side repeater.
  const sweep=[
    [.302,2.392,0],[.319,2.424,0],[.334,2.438,0],[.347,2.445,0],
    [.413,2.445,0],[.479,2.445,0],[.506,2.445,0],[.693,2.445,0],
    [.714,2.445,0],[.769,2.445,0],[.792,2.443,.166],
    [.815,2.437,.353],[.838,2.425,.551],[.857,2.409,.743],
    [.871,2.39,.877],[.88,2.368,.961],[.884,2.344,.993],
    [.885,2.306,1],[.885,2.289,1],[.885,2.196,1],
    [.885,2.18,1],[.882,2.166,1],[.858,2.156,1],
  ].filter((_,i)=>fine||!(mid?[1,10,14,16,20]:[1,2,4,5,10,11,13,15,17,20,21]).includes(i))
  const rows=sweep.map(([x,z,u])=>{
    const v=Math.sqrt(1-u*u)
    // Compress the optics across the thinner side panel, leaving
    // the deep mounting webs at their original bearing depth. This
    // keeps a continuous dark lens over the repeater and its ends.
    const at=(h:number,d:number):V=>{
      const recess=d>.026?d:d*(1-.704*u*u)
      return [q*(x-u*recess),h,z-v*recess]
    }
    // Trim the inner aperture and sweep the lower flange up below
    // the repeater. Keep both light pipes exactly parallel.
    const inner=Math.max(0,.347-x),toe=inner*.49+.014*u
    const heel=.071-.041*u*u
    const port=x<.506?.018:0
    return [
      at(.535+toe,heel),at(.551+toe,.018),at(.556+toe,.011),
      at(.559+toe,.008),at(.563+toe,.009),at(.568+toe*.86,.016),
      at(.578+toe*.19,.016),at(.584,.007),at(.585,port),at(.604,port),
      at(.606,.007),at(.609,.015),at(.617,.019),at(.623,.011),
      at(.63,.008),at(.635,.012),at(.644,.012),at(.649,.003),
      at(.651,0),at(.667,0),at(.669,.004),at(.671,.01),
      at(.675,.009),at(.679,.006),at(.683,.007),at(.686,.013),
      at(.691,.026),at(.697,heel+.003),
    ]
  })
  // Short light pipes sit directly between the dark flutes of the
  // reflector. The same moulded lands close the non-luminous bays.
  for(let j=1;j<rows.length;j++){
    const [x,z]=sweep[j-1],a=rows[j-1],c=rows[j]
    const guide=(k:number,id:number)=>{
      if(!id){
        press(b,orbit,[a,c],q,k,k+1)
        return
      }
      if(k===8&&id===diode){
        projectorFace(b,[a[k],c[k],c[k+1],a[k+1]])
        return
      }
      const n:V=[q*(a[k][2]-c[k][2]),0,q*(c[k][0]-a[k][0])]
      b.rig.skin(id===9?0xffac37:0xd6efff,[a[k],c[k],c[k+1],a[k+1]],n,id)
    }
    guide(8,x===.506?diode:x===.714||z===2.289?9:0)
    guide(18,x>=.347&&x<.838&&z>2.4?diode:0)
  }
  if(!mid){
    const rough=rows.map(a=>[a[0],a[3],a[8],a[9],a[18],a[19],a[23],a[27]])
    press(b,seal,rough,q,0,2)
    press(b,orbit,rough,q,3,4)
    press(b,coal,rough,q,5,7)
    return
  }
  const coat=(m:typeof coal,i:number,j:number)=>press(b,m,rows,q,i,j)
  coat(b.ink,0,1);coat(seal,1,3);coat(flint,3,4)
  coat(orbit,4,7);coat(fog,7,8);coat(orbit,9,12)
  coat(cast,12,13);coat(silver,13,14)
  coat(orbit,14,17);coat(fog,17,18);coat(orbit,19,22)
  coat(flint,22,23);coat(coal,23,26);coat(b.ink,26,27)
  if(!fine)return
  // Saw-cut microprisms below the projector, aluminium tongues in the
  // upper shade. The first and last prism are recessed at the gasket.
  for(let i=0;i<8;i++){
    const x=.509+.0228*i
    const p=(u:number,y:number,z:number):V=>[q*(x+u),y,z]
    const ribs=[0,.016].map(u=>[
      p(u,.564,2.424),p(u,.571,2.435),p(u,.574,2.435),p(u,.577,2.427),
    ])
    press(b,fog,ribs,q,0,1)
    press(b,steel,ribs,q,1,2)
    press(b,orbit,ribs,q,2,3)
  }
  // Front and side are one glazing. Two unpowered condensers read as
  // lenses within the dark field rather than another row of emitters.
  for(const x of [.38,.446]){
    const a:V=[q*x,.594,2.438],f=end(1)
    t.turn(iron,a,[[-.022,.021],[.003,.021],[.004,.019],[.004,.015]],16,f)
    t.turn(fog,a,[[.003,.016],[.005,.014],[.006,.009],[.006,0]],16,f)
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
