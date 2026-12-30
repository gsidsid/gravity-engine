import { type V, type Coating, Y, sub, cross, mul, unit, add } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { type Yard, ink, rib, zinc, blade, shift, lift, distance } from '../../urban/admiralty/works'
import { arcade } from './transom.ts'

// Concourse ends. The 45-degree freight face points down the apron so
// an arriving carrier sees its clear door while still on the turn.
type Plan = [x:number,z:number]
const contour:Plan[] = [
  [138,-84],[165,-111],[217,-111],[261,-67],
  [261,63],[209,115],[152,115],[138,101],
]
const normals = contour.map(([x,z],i):V=>{
  const [a,b]=contour[(i+1)%contour.length]
  return unit([b-z,0,x-a])
})

// A folded, clipped weathering plate. Angled rebates around the shadow
// break, alternating capped castings, and a floor-level bearing shoe.
type Pin = (x:number,y:number,d?:number)=>V
function knee(d:Yard,p:Pin,n:V,x:number,w:number,h:number) {
  const s=Math.min(w*.29,.71),rise=Math.min(5.4,w*.79)
  const V=(a:number,z:number)=>[
    p(x-w+s,a,z),p(x+w-s,a,z),p(x+w,a,z-s),p(x+w,a,-.085),
    p(x-w,a,-.085),p(x-w,a,z-s),
  ]
  const pad=V(0,2.91),sole=V(2.24,2.91),neck=V(2.24+rise*.4,2.91-rise*.4),
    shoulder=V(h-2.6,2.91-rise*.4),crown=V(h,2.91)
  const axis=unit(sub(p(x+1,0),p(x,0)))
  const normals=[n,n,axis,mul(n,-1),mul(axis,-1),n]
  let prev=pad
  for(const [j,next] of [sole,neck,shoulder,crown].entries()){
    for(let i=0;i<6;i++){
      if(i===3)continue
      const k=(i+1)%6
      const m=j===0?d.p.frame:j===1?d.lip:i===0?d.spine:i===1||i===5?d.lip:d.service
      d.t.face([prev[i],prev[k],next[k],next[i]],m,normals[i])
    }
    prev=next
  }
  d.t.face(crown,d.lip,Y)
  if(!d.mid)return
  const depth=2.91-rise*.4
  const a=3+rise*.4,b=h-3.14
  blade(d,ink,p(x,a,depth-.06),p(x,b,depth-.06),n,w*.86,.157)
  const span=b-a
  for(const side of [-1,1]){
    const u=x+w*.347*side
    blade(d,rib,p(u,a+.069,depth+.026),p(u,b-.061,depth+.026),n,.154,.27)
  }
  if(d.fine) for(let y=a+.55; y<b-.31; y+=4.69){
    blade(d,d.lip,p(x-w*.424,y,depth+.049),p(x+w*.424,y,depth+.049),n,.311,.312)
  }
  const low=a+span*.11
  blade(d,d.feature,p(x,low,depth+.087),p(x,low+1.26,depth+.087),n,w*.41,.12)
}

function shutter(d:Yard,p:Pin,n:V,left:number,right:number,height:number,bay:number) {
  const {mid,fine,g,p:stock,t,feature,lip}=d
  const w=right-left, q=(left+right)*.5
  const P=(u:number,h:number,a=0)=>p(left+u*w,h,a)
  const face=(m:Coating,s:number,v:number,l:number,h:number,z:number)=>{
    t.face([P(s,h,z),P(v,h,z),P(v,l,z),P(s,l,z)],m,n)
  }
  const head=15.7
  // The shutter closes against the concrete end wall. Steel throat and
  // the flush wicket have their own faces, excluding any emissive trim.
  face(ink,.124,.876,.023,head,.06)
  for(const u of [.142,.858])blade(d,rib,P(u,.023,-.103),P(u,head,-.103),n,w*.043,.374)
  g.sheet(tile.shutter,d.dry?0x776c60:0x78858a,
    [P(.161,head-.66,.144),P(.839,head-.66,.144),P(.839,.245,.144),P(.161,.245,.144)],n)
  const bearing=Math.min(2.74,w*.113)
  knee(d,p,n,left+bearing+.33,bearing,height)
  blade(d,stock.frame,P(.099,head,-.13),P(.934,head,-.13),n,1.531,3.74)
  const ceiling=height-head-2.37
  if(ceiling>4.4){
    const v=height-1.31
    face(d.service,.253,.817,head+1.39,v,.159)
    for(const u of [.258,.811])blade(d,rib,P(u,head+1.094,-.116),P(u,v,-.116),n,.217,.472)
    // Return air slots running directly above the freight motor.
    const steps=Math.min(d.mid ? 13 : 6,Math.ceil(ceiling/1.79))
    const pitch=ceiling/steps
    for(let j=0;j<steps;j++){
      const y=v-(j+.37)*pitch
      t.face([P(.273,y,.104),P(.801,y,.104),P(.801,y-.346,.801),P(.273,y-.346,.801)],j%4?d.spine:lip,n)
      if(fine) blade(d,lip,P(.272,y-.337,.727),P(.802,y-.337,.727),n,.118,.171)
    }
    if(mid){
      blade(d,d.hull,P(.84,head+.76,-.073),P(.84,v+.113,-.073),n,.771,1.252)
      for(const i of [.241,.473,.681,.812])blade(d,rib,P(i,head+.79,-.089),P(i,v+.17,-.089),n,.291,1.152)
    }
  }
  if(!mid)return
  blade(d,ink,P(.229,head-.749,1.76),P(.763,head-.749,1.76),n,.319,1.101)
  blade(d,d.light,P(.387,head-.891,2.305),P(.619,head-.891,2.305),n,.207,.428)
  for(const u of [.149,.851]) {
    const post=P(u,.08,1.51)
    t.beam(rib,P(u,.03,.133),P(u,head-.142,.133),.761,.862,.126)
    t.beam(stock.frame,post,lift(post,1.833),.66,.66,.134)
    t.beam(feature,lift(post,1.14),lift(post,1.384),.669,.669,.14)
  }
  if(!fine)return
  for(let j=-2;j<=2;j++){
    const x=q+j*w*.102
    blade(d,rib,p(x-w*.042,6.61,.118),p(x+w*.042,6.61,.118),n,1.06,.354)
    blade(d,d.sheen,p(x-w*.037,6.664,.46),p(x+w*.037,6.664,.46),n,.651,.082)
  }
  for(let j=0;j<4;j++){
    const x=right-w*.113
    const y=3.611+j*2.552
    blade(d,zinc,p(x,y-.368,.311),p(x,y+.368,.311),n,.384,.309)
    t.beam(bay%2?lip:d.hull,p(x-.052,y,-.01),p(x-.54,y,.561),.182,.158,.037)
  }
}
export function exchange(d:Yard,s:number) {
  const {t,p,mid,fine,lip,alum,feature,service,spine,hull}=d
  const cap=s<0?58:d.dry?115:65
  const bottom=cap*(d.ice?.541:.574),top=cap*.798
  const point=(j:number,y:number,a=0):V=>{
    const [x,z]=contour[j]
    const n=normals[j],m=normals[(j+normals.length-1)%normals.length]
    const offset=mul(add(n,m),a/(1+n[0]*m[0]+n[2]*m[2]))
    return [s*(x-offset[0]),y,z-offset[2]]
  }
  // The survey is a clipped octagon. An inward mitre on each edge closes
  // the top; the two adjoining faces therefore share a single vertex.
  t.face(contour.map((_,j)=>point(j,cap,3.86)),p.frame,Y)
  for(let j=0;j<contour.length;j++) {
    const k=(j+1)%contour.length
    const A=point(j,0), B=point(k,0)
    const n=unit(mul(cross(Y,sub(B,A)),s))
    const w=distance(A,B),across=unit(sub(B,A))
    const pos:Pin=(x,y,z=0)=>shift(lift(shift(A,across,x),y),n,z)
    const plain=j===7||j===0||j===6
    const layers:[number,number,Coating][]=[
      [0,0,j<3?service:d.spine], [bottom-2.37,0,lip],[bottom-1.29,1.08,ink],
      [bottom,1.08,p.frame],[top,1.08,p.frame],[top+1.08,0,p.frame],
      [top+1.84,0,d.dry?spine:alum],[cap-4.57,0,d.service],
      [cap-3.86,0,lip],[cap,3.86,hull],
    ]
    for(let r=1;r<layers.length;r++){
      const [lo,a,m]=layers[r-1], [hi,b]=layers[r]
      const l=point(j,lo,a),q=point(k,lo,a),u=point(k,hi,b),v=point(j,hi,b)
      if(r===4&&!plain)arcade(d,l,q,u,v,n,j+3*s,d.dry&&j===3?'hangar':'operations')
      else d.quad(m,l,q,u,v,n)
    }
    if(plain)continue
    const bays=Math.max(1,Math.round(w/(d.ice?26:32)))
    for(let i=0;i<bays;i++){
      const start=w*i/bays, end=w*(i+1)/bays
      const left=start+1.1,right=end-1.1
      shutter(d,pos,n,start,end,bottom-2.43,j+i)
      const y=top+1.84, h=cap-4.57-y
      if(h<1.56)continue
      const depth=d.ice?1.18:d.dry?.749:.519
      // Thickened armour at the dispatch gallery. Fold the lower corner
      // up around a protected cable recess with a real maintenance cover.
      const margin=Math.min(h*.22,(right-left)*.067,1.637)
      const fold=(x:number,z:number):V[]=>[
        pos(left+x,y+h-x,z),pos(right-x-margin,y+h-x,z),
        pos(right-x,y+h-x-margin,z),pos(right-x,y+x,z),
        pos(left+x+margin,y+x,z),pos(left+x,y+x+margin,z),
      ]
      const outer=fold(.017,-.116), inner=fold(.17,depth)
      t.face(inner,(j+i)%3===0?hull:spine,n)
      for(let a=0;a<6;a++){
        const b=(a+1)%6
        const normal=mul(cross(sub(outer[b],outer[a]),n),s)
        t.face([outer[a],outer[b],inner[b],inner[a]],a===3?ink:lip,normal)
      }
      if(!mid)continue
      const a=left+margin+.41,b=right-margin-.41
      const x=(q:number)=>a+(b-a)*q
      const row=(u:number,v:number,f:number,color:Coating,height:number,z:number)=>
        blade(d,color,pos(x(u),y+h*f,depth-.043),pos(x(v),y+h*f,depth-.043),n,height,z)
      row(0,.657,.56,p.dark,h*.226,.158)
      row(.018,.537,.56,lip,h*.067,.216)
      row(.615,.779,.71,feature,h*.1,.144)
      if(!fine)continue
      for(let l=0;l<5;l++) {
        const u=.712+l*.051
        row(u,u+.019,.37,service,h*.297,.133)
      }
    }
  }
}
