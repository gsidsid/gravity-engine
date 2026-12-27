import { type Coating, type V, Y } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { type Yard, ink, down, rib, zinc, sides, lift } from './works'

// The cross-section describes both the eaves and the cut-back machinery
// levels. A course is a finished surface. Nothing is laminated over glass.
type Section=[height:number,inset:number,material:Coating,opening?:number]
type Outline=(height:number,inset:number)=>V[]
function course(d:Yard, ring:Outline, levels:Section[], cap?:Coating, foot?:Coating){
  const {t,g,quad}=d
  let last:V[]=[]
  levels.forEach(([y,a,m,window],i)=>{
    const line=ring(y,a)
    if(!i&&foot)t.face(line,foot,down)
    for(let j=0;i&&j<line.length;j++){
      const k=(j+1)%line.length
      const p=last[j],q=last[k],u=line[k],v=line[j]
      const w=q[0]-p[0],l=q[2]-p[2]
      // Viewed from above, the perimeter runs from back left to back
      // right. The sloping soffit and vertical elevations share vertices.
      const h=y-p[1]
      const n:V=[l*h,-l*(v[0]-p[0])+w*(v[2]-p[2]),-w*h]
      if(window!==undefined&&Math.hypot(w,l)>9)g.sheet(window,0xefeeeb,[v,u,q,p],n)
      else quad(m,p,q,u,v,n)
    }
    last=line
  })
  if(cap)t.face(last,cap,Y)
}

function corners(cx:number,z:number,u:number,v:number,cut:number):Outline{
  return (h,a)=>{
    const x=u-a,b=v-a,k=Math.min(cut,x*.61,b*.61)
    return [[cx-x+k,h,z-b],[cx+x-k,h,z-b],[cx+x,h,z-b+k],[cx+x,h,z+b-k],
      [cx+x-k,h,z+b],[cx-x+k,h,z+b],[cx-x,h,z+b-k],[cx-x,h,z-b+k]]
  }
}

function pier(d:Yard,x:number,base:number,z:number,r:number,head:number,transfer:boolean){
  const {t,p,hull,lip,box,dry,ice,spine,light,feature,mid,fine,g}=d
  const y=base-.44,top=head+.85
  const foot=y+(ice?21:14), neck=top-Math.min(78,(top-y)*.28)
  const service=transfer?d.service:spine
  const slab=corners(x,z,r,r,r*.264)
  const inset=r*.28
  // An observation gallery wraps the public lift above the lower city.
  const levels:Section[]=[
    [y,0,rib],[foot-3,0,spine],[foot,1.1,lip],[foot+13,r*.196,p.frame],
    [foot+16,r*.196,service],[foot+18,inset,ink],
    [neck-15,inset,hull],[neck-14,inset-.8,zinc],
    [neck-10,inset-.8,service],[neck-9,inset+.9,ink],
    [neck+2,inset+.9,d.glass,tile.glazing],[neck+3,inset-1.48,lip],
    [neck+8,inset-1.48,hull],[neck+15,inset,rib],
    [top-15,r*.102,service],[top-9,r*.05,feature],[top,0,spine],
  ]
  course(d,slab,levels)
  const low=foot+18,high=neck-15
  const w=r-inset
  for(const s of sides){
    // Passenger lifts have a continuous ribbon, with the machinery on
    // the flanks. Exposed ducts turn back into the structure at both ends.
    const way=.335*w, z0=z+(w+.223)*s
    const at=(u:number,h:number,l:number):V=>[x+s*u,h,z+s*(w+l)]
    const n:V=[0,0,s]
    g.sheet(transfer?tile.ribbon:tile.rib,transfer?0xbad3d1:0x81878a,[
      at(-way,high,.264),at(way,high,.264),at(way,low,.264),at(-way,low,.264)
    ],n)
    const bands=Math.max(3,Math.round((high-low)/(transfer?33:51)))
    for(const side of sides){
      const a=at(side*(way+.657),low,.61),b=lift(a,high-low)
      t.beam(p.frame,a,b,1.663,1.424)
      const flue=(h:number,v:number):V=>[x+(w+v)*s,h,z+side*w*.275]
      const r0=r*(dry?.047:.037)
      const body=side<0?feature:rib
      t.pipe(body,flue(low-2,1.15),flue(high+2,1.15),r0,mid?12:6)
      if(!mid)continue
      for(const [height,q] of [[low,-1],[high,1]]){
        t.pipe(body,flue(height,1.15),flue(height+q*6,-4.5),r0,10)
      }
      for(let j=0;j<bands;j++){
        const h=low+(high-low)*(j+.43)/bands
        t.pipe(zinc,flue(h-.52,1.15),flue(h+.52,1.15),r0+.216,fine?16:8)
        box(ink,x+s*(w+.38),h,z+side*w*.275,1.04,1.14,2*r0+.28)
      }
    }
    for(let j=1;j<bands;j++){
      const h=low+(high-low)*j/bands
      const bright=transfer&&j%3===1
      box(p.frame,x,h,z0+s*.503,r*1.027,2.716,1.53)
      if(mid)box(bright?light:lip,x,h+.366,z0+s*1.32,way*1.73,.416,.102)
      if(!fine)continue
      for(const h1 of [-.894,.923])box(zinc,x,h+h1,z0+s*1.325,way*2.65,.086,.093)
      for(const b of sides)box(p.rib,x+way*1.58*b,h,z0+s*1.379,.672,2.544,.196)
    }
    if(!mid)continue
    const w0=r*.546
    const doorH=transfer?7.2:6.4
    const face=z+s*(r+.112)
    const lane=transfer?tile.glazing:tile.service
    g.sheet(lane,0xdfebe8,[[x-w0*s,y+doorH,face],[x+w0*s,y+doorH,face],[x+w0*s,y+.485,face],[x-w0*s,y+.485,face]],n)
    const lintel=y+doorH+.81
    box(service,x,lintel,face+s*.42,w0*2.3,1.55,2.1,.173)
    box(light,x,lintel-.77,face+s*.987,w0*1.94,.088,.354)
    if(fine){
      legend(t,transfer?label.lift:label.cargo,[x,lintel,face+s*1.476],5.45,1.36,.46,[s,0,0])
      for(const q of sides){
        box(ink,x+q*(w0+.524),y+doorH*.5,face+s*.19,.989,doorH,1.039)
        for(const h of [1.16,1.65,2.14])box(feature,x+q*(w0+.524),y+h,face+s*.79,.897,.251,.212)
      }
    }
  }
}

export function supports(d:Yard, feet:number[][],height:number){
  for(const [x,z,r,ground] of feet){
    const wing=Math.abs(x)>336
    pier(d,x,ground-height,z,r,wing?-115:z>189?-98:-94,!wing)
  }
}

// Corners alongside the arrival terrace must stay square where the
// adjoining cantilever is cast into the frame. It has its own nose.
function shoulder(d:Yard){
  const {quad,t,lip,spine,hull,feature,glass}=d
  const ring:Outline=(y,a)=>{
    const l=336-a,b=-218+a,k=22
    return [[-l+k,y,b],[l-k,y,b],[l,y,b+k],[l,y,160],[-l,y,160],[-l,y,b+k]]
  }
  course(d,ring,[[-48,10.47,spine],[-37,14,rib],[-22,14,spine,tile.rib],
    [-19,4,hull],[-17,3.6,feature],[-15,4,lip],[-14,9.6,ink],
    [-6,9.6,glass,tile.ribbon],[-4,1.27,rib],[-2,1.27,hull],[0,0,lip]])
  // Continuous top. It abuts the inlaid surface of the flight terrace.
  t.face(ring(0,0),d.alum,Y)
  // The complete plate is supported by a folded two-deck abutment.
  const bottom:Section[]=[[-132,63,spine],[-119,59,spine],[-112,54,rib],[-109,53,lip],
    [-103,58,ink],[-89,58,glass,tile.ribbon],[-87,43,d.p.frame],[-78,35,hull],
    [-74,34,d.service],[-70,26,rib],[-58,18,d.p.frame],[-48,10.47,spine]]
  course(d,corners(0,160,336,378,16),bottom,spine,ink)
  // End returns into the large free soffit below departures.
  for(const s of sides){
    for(const u of [146,42]){
      const v=67+u*.34
      const toe:V=[s*(u+8),-128,453],knee:V=[s*(u+2),-161,295],heel:V=[s*u,-131,v]
      t.beam(rib,toe,knee,18,18)
      t.beam(d.p.frame,knee,heel,18,18)
      if(!d.mid)continue
      const path=[heel,knee,toe]
      for(let i=0;i<2;i++){
        const a=path[i],b=path[i+1]
        const key=(p:V,h:number):V=>[p[0]+s*9.11,p[1]+h,p[2]]
        quad(i?d.lip:d.feature,key(a,3),key(b,3),key(b,-3),key(a,-3),[s,0,0])
      }
    }
  }
}

export function foundation(d:Yard, wings:number[][]){
  shoulder(d)
  for(const [x,z,u,v,y] of wings){
    const k=Math.sign(x)
    // A lower through-station. The inner end of the hall is borne by
    // the original terminal, the outer end lands on surveyed feet.
    const slab=corners(x,z,u,v,4.98)
    course(d,slab,[[-148,38,rib],[-129,35,d.spine],[-122,32,rib],[-118,28,d.hull],
      [y-48,21,d.p.frame],[y-42,11,d.lip],[y-36,10,d.service],[y-34,17,ink],
      [y-19,17,d.glass,tile.windows],[y-16,9,d.lip],[y-14,5,rib],
      [y-7,5,d.hull],[y-5,1.4,d.feature],[y-1,1.4,d.lip],[y,0,d.hull]],d.alum,ink)
    d.box(d.p.frame,k*331,y-55,z,90,37,74,1.73)
    d.box(d.service,k*331.2,y+19,z,16,28.5,46.1,1.195)
    if(d.mid)for(const q of sides){
      d.box(d.fire,k*337.72,y+19,z+q*21.12,.362,23,.714)
    }
  }
}
