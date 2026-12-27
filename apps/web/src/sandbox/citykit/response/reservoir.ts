import { type Coating,type V,Y,sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Unit } from './work'
import { casing,folded,sides,iron,seal,charcoal,cast,zinc,steel,copper,caution } from '../crown/shop'
import { hatch } from '../crown/service'
import { fins,flue } from '../crown/machine'

const center=-6.894
const back=-2.817
const pool=metal.glass(0x28494c)
const sky=metal.glass(0x36585b)
const shadow=metal.glass(0x21393e)

function grate(a:Unit,x:number,y:number,z:number,length:number,width:number,m:Coating) {
  a.block(iron,x,y+.113,z,length,.226,width)
  if(!a.near)return
  for(const s of sides)a.block(m,x,y+.226,z+s*(width*.5-.073),length-.073,.121,.143)
  const n=Math.round(length/.316)
  for(let i=0;i<n;i++)a.block(i%5?cast:zinc,x+length*((i+.5)/n-.5),y+.245,z,.136,.058,width-.273)
}

export function rail(a:Unit,x:number,y:number,z:number,l:number,along:boolean){
  if(!a.lod)return
  const point=(u:number,h:number):V=>along?[x,y+h,z+u]:[x+u,y+h,z]
  const n=a.near?Math.max(2,Math.round(l/2.25)):2
  for(let i=0;i<=n;i++){
    const q=l*(i/n-.5)
    const p=point(q,.564)
    a.block(i===0||i===n?caution:zinc,...p,.107,1.134,.113)
    if(a.near){
      const v=point(q,.073)
      a.block(steel,...v,.211,.139,.193)
    }
  }
  a.bar(a.band,point(-l*.5,1.113),point(l*.5,1.113),.11,.121)
  if(a.near)a.bar(steel,point(-l*.5,.611),point(l*.5,.611),.064,.083)
}

// The return of the tank is exposed above the liquid. The water is a
// closed field of low, irregular facets. Its edge is registered to the
// inside wall and never crosses the upper drip ring.
function basin(a:Unit){
  const { at,g,lod,near,block }=a
  const x=center,z=back,l=18.694,d=20.718,c=1.926,h=5.926,level=5.042
  casing(a,x,z,[[0,l,d,c,iron],[.816,l,d,c,a.seam],
    [h-.773,l-.206,d-.206,c-.06,a.paint],[h-.244,l+.169,d+.169,c+.049,zinc],
    [h,l,d,c,steel]])
  const ring=(u:number,v:number,k:number,y:number)=>[
    at(x-u+k,y,z-v),at(x+u-k,y,z-v),at(x+u,y,z-v+k),at(x+u,y,z+v-k),
    at(x+u-k,y,z+v),at(x-u+k,y,z+v),at(x-u,y,z+v-k),at(x-u,y,z-v+k)]
  const w=l*.5-.808,r=d*.5-.808,k=c-.473
  const A=ring(l*.5,d*.5,c,h),B=ring(w,r,k,h),C=ring(w,r,k,level)
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    const [u,,v]=sub(B[j],B[i])
    g.face([A[i],A[j],B[j],B[i]],i%2?zinc:a.insulator,Y)
    g.face([B[i],B[j],C[j],C[i]],seal,[-v,0,u])
  }
  if(!lod){
    g.face(C,pool,Y)
    block(a.paint,x,h+.13,z+.337,l,.275,1.581)
    return
  }
  const m=near?16:6,n=near?18:7
  // Preserve the corner break precisely, even when the inner grid changes.
  const P:V[][]=[]
  for(let i=0;i<=n;i++){
    const f=i===0?-r:i===n?r:((i-1)/(n-2)-.5)*2*(r-k)
    const half=i===0||i===n?w-k:w
    const row:V[]=[]
    for(let j=0;j<=m;j++){
      const u=half*(2*j/m-1)
      const dy=i&&i<n&&j&&j<m?.043*Math.sin(i*2.4+j*.86)*Math.cos(i*.42+j*5.54):0
      row.push(at(x+u,level+dy,z+f))
    }
    P.push(row)
  }
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++){
    const p=P[i-1],q=P[i]
    const color=(i+j*3)%11===1?sky:i%6===1?shadow:pool
    g.face([p[j-1],p[j],q[j]],color,Y)
    g.face([q[j],q[j-1],p[j-1]],color,Y)
  }
  grate(a,x,h,z+.417,l-.418,1.831,a.paint)
  rail(a,x,h+.207,z+.978,l-1.114,false)
  for(const s of sides){
    const u=x+s*8.984
    rail(a,u,h,z,d-4.661,true)
    if(near)for(let j=0;j<5;j++){
      const q=z+3.372*(j-2)
      const X=x+s*9.345
      block(iron,X,2.849,q,.257,5.358,.673,.034)
      block(a.paint,X+s*.166,2.942,q,.133,4.752,.49)
      block(a.band,X+s*.233,2.658,q,.038,.669,.34)
    }
  }
  const front=z+d*.5
  for(const s of sides){
    const U=x+s*4.822
    block(iron,U,2.937,front,2.967,3.174,.173)
    block(a.seam,U,2.934,front+.099,2.681,2.867,.129)
    a.g.pipe(zinc,at(U,3.181,front+.137),at(U,3.181,front+.491),.682,near?24:12)
    if(near)for(const j of [-1,1]){
      block(steel,U+j*1.174,2.985,front+.177,.093,2.778,.151)
    }
  }
  block(iron,x,3.147,front,1.786,3.708,.217)
  block(steel,x-.337,3.154,front+.073,.439,3.349,.181)
  if(near)for(let j=0;j<=12;j++)block(j<6?a.band:zinc,x+.227,1.664+j*.257,front+.123,j%3?.329:.569,.066,.096)
  const q=x-4.815
  block(iron,q,h+.482,z+.411,2.677,.586,1.511)
  block(a.paint,q,h+1.106,z+.411,2.173,.736,1.319,.065)
  block(a.band,q,h+1.444,z+.413,2.364,.144,1.446)
  if(!near)return
  for(const s of sides){
    const u=x+5.048*s
    const V=z+(s>0?5.91:-5.162)
    // Floating bar screens support two submerged pickup legs.
    block(charcoal,u,level+.079,V,2.419,.287,4.416)
    block(a.band,u,level+.224,V,2.163,.184,4.161)
    for(let k=0;k<12;k++)block(steel,u,level+.312,V+(k-5.5)*.291,1.773,.074,.069)
    for(const dir of sides){
      const t=V+dir*1.251
      a.tube(dir===1?copper:zinc,[[u+s*.64,level+.289,t],[u+s*.64,h+.131,t],
        [u+s*1.057,h+.548,t],[u+s*3.192,h+.548,t],[u+s*3.698,h+.042,t],
        [u+s*3.698,h-.153,t]],.101,.157)
    }
  }
}

// Frost keeps the reservoirs covered and independently heated, so one
// vessel can be isolated and thawed while the other stays in service.
function heated(a:Unit){
  const {block,lod,near}=a
  const z=back
  for(const s of sides){
    const x=center+s*4.921,h=s<0?8.926:7.242,l=9.08,d=s<0?20.318:18.753
    casing(a,x,z,[[0,l,d,1.281,iron],[.683,l,d,1.281,a.paint],[h-1.363,l,d,1.281,
      a.seam],[h-.841,l-1.044,d-1.044,.975,a.insulator],[h,l-2.726,d-2.726,.482,zinc]],cast)
    if(!lod)continue
    const q=z+d*.5
    block(a.seam,x,h*.441,q,4.991,h*.619,.32)
    block(a.insulator,x,h*.456,q+.15,4.365,h*.568,.174)
    block(iron,x+1.294,h*.446,q+.234,.468,h*.462,.138)
    block(a.light,x+1.294,h*.382,q+.316,.149,h*.289,.055)
    hatch(a,x,z+2.972,h,5.817,7.583,a.insulator,.514)
    flue(a,x-1.213,h,z-4.571,1.434,s===1?2.262:1.427,a.seam)
    block(a.band,x+1.488,h+.259,z-4.316,1.818,.518,5.08,.087)
    if(!near)continue
    const X=x+s*l*.5
    for(let j=0;j<5;j++){
      const v=z+(j-2)*3.021
      block(a.seam,X,h*.427,v,.237,h*.617,2.814)
      block(a.paint,X+s*.119,h*.418,v,.139,h*.543,2.617)
      block(copper,X+s*.202,h*.48,v-.611,.073,h*.394,.13)
    }
    for(const k of [-1,1]){
      const u=x+k*2.714
      a.tube(k===-1?copper:zinc,[[u,h-.219,z-6.972],[u,h+.417,z-6.972],
        [u,h+.817,z-6.572],[u,h+.817,z+6.324],
        [u,h+.413,z+6.728],[u,h-.132,z+6.728]],.105,.171)
    }
  }
  if(lod)for(const q of [-2,1,4]){
    a.g.pipe(steel,a.at(center-1.269,3.817,q),a.at(center+1.269,3.817,q),.412,12)
    block(a.band,center,3.817,q,.33,1.027,1.104)
  }
}

// A pair of pitched condensation banks sheds grit off the sealed return.
// Each fin fits entirely inside the collector skirt. Cold-side headers
// exit at the 45-degree mitres and enter the closed settling tank.
function condensers(a:Unit){
  const { block,bar,lod,near }=a
  const x=center,z=back,h=4.76,l=18.792,d=20.576
  casing(a,x,z,[[0,l,d,1.783,iron],[.614,l,d,1.783,a.paint],
    [h-.801,l,d,1.783,a.seam],[h,l-1.602,d-1.602,1.314,iron]],cast)
  block(iron,x,h+.463,z,1.278,.966,d-1.433)
  for(const s of sides){
    const u=x+4.471*s
    const n=s>0?3:2
    const pitch=(d-4.133)/n
    const H=s===1?8.383:9.581
    for(let j=0;j<n;j++){
      const q=z+pitch*(j+.5-n*.5)
      const b=q-pitch*.5+.174,f=q+pitch*.5-.174
      // Outer skin, folded intake and discharge lip share the end plate.
      folded(a,u-3.617,u+3.617,[[b,h,iron],[b,H-.47,a.band],[b+.47,H,a.seam],
        [b+.948,H,a.paint],[f,h+1.653,iron],[f,h,iron]],a.seam)
      if(!lod)continue
      const rise=H-h-1.653,span=f-b-.948
      const norm=Math.hypot(span,rise),sy=span/norm,sz=rise/norm
      const count=near?12:5
      for(let k=0;k<count;k++){
        const V=q+.474+span*((k+.5)/count-.5)
        const y=H-(V-b-.948)*rise/span
        a.g.box(k===0?copper:k%4?charcoal:zinc,a.at(u,y+.057*sy,V+.057*sz),
          [6.811,.166,norm*.583/count],0,[[1,0,0],[0,sy,sz],[0,-sz,sy]])
      }
      block(a.band,u,h+.857,f,6.362,.436,.196)
      if(near)bar(steel,[u-3.112,H-.014,b+.503],[u+3.112,H-.014,b+.503],.132)
    }
    if(!lod)continue
    fins(a,u,1.543,z+d*.5,5.176,1.319,1,a.seam,7)
    const X=x+s*8.433
    a.tube(copper,[[X,h-.171,z-6.976],[X,h+1.344,z-6.976],[X,h+2.003,z-6.317],
      [X,h+2.003,z+6.317],[X,h+1.344,z+6.976],[X,h-.171,z+6.976]],.201,.31,near?12:8)
    if(!near)continue
    for(const j of [-1,0,1]){
      const v=z+j*5.521
      block(iron,X,h+1.996,v,.574,.582,.293)
      block(a.band,X,h+.926,v,.271,1.906,.216)
    }
  }
}

export function reservoir(a:Unit){
  if(a.cold)heated(a)
  else if(a.hot)condensers(a)
  else basin(a)
}
