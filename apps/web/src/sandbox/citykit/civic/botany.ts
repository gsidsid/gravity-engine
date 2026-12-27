import { metal } from '../../port/metalwork'
import { type Coating, type V, add, along, cross, mul, sub, tau, unit, Y, Z } from '../../vessel/geometry'
import { type Job, radial, signs, vertical } from './fabrication.ts'
import { tint } from './joinery.ts'
import { noise } from './wear.ts'

const bark=metal.grit(0x453932)
const cork=metal.grit(0x74604b)
const fibre=metal.grit(0x504337)
const young=metal.grit(0x455035)
const branch=metal.grit(0x3e422c)
const mulch=metal.grit(0x382f29)
const top=metal.grit(0x534033)
const bone=metal.grit(0x998665)
const chaff=metal.grit(0x8e7c53)
const bud=metal.grit(0x996747)
const umbra=metal.grit(0x212821)
const pollen=metal.grit(0xb99a5a)
const bloomStock={
  alpine:[0xbf8364,0xb86855,0xb9aa91,0x9a5c65,0xc7aa71].map(c=>metal.grit(c)),
  ice:[0xb7b8ac,0x7f8f8b,0x889998,0xac9e87,0x767786].map(c=>metal.grit(c)),
  badlands:[0xa64f32,0xb57338,0xb15d3d,0x9a5c34,0x9a703e].map(c=>metal.grit(c)),
}
const leaves={
  alpine:[0x243729,0x304b32,0x3c5639,0x4a623a,0x566d40,0x6f7f4b,0x869254].map(c=>metal.grit(c)),
  ice:[0x1f2f30,0x263937,0x344942,0x39524e,0x466053,0x587065,0x637769].map(c=>metal.grit(c)),
  badlands:[0x302f25,0x404533,0x4e513d,0x566041,0x636f49,0x7c7d52,0x8b885c].map(c=>metal.grit(c)),
}
const veins={
  alpine:metal.grit(0x637047),ice:metal.grit(0x526659),badlands:metal.grit(0x888456),
}
export const spiral=2.399963229728653
const lerp=(a:V,b:V,t:number)=>add(a,mul(sub(b,a),t))
const shift=(p:V,x:number,y:number,z:number)=>add(p,[x,y,z])

// Every blade has four distinct edges in cross section. The central vein
// lies above the two serrated lateral edges. A thinner, darker return
// forms the actual keel. Width, roll, arch and tip drying vary independently.
export function leaf({g}:Job,a:V,b:V,width:number,upper:Coating,lower:Coating,
  phase:number,bow:number,steps:number,rib=0,compact=false) {
  const chord=sub(b,a)
  const normal=unit(cross(chord,Math.abs(unit(chord)[1])<.999?Y:Z))
  const sky=unit(cross(normal,chord))
  const twist=.673*Math.sin(2.773*phase)
  const skew=width*(.36*Math.sin(3.1*phase)+.081)
  const crest=(t:number)=>{
    const u=Math.sin(Math.PI*t)
    return add(lerp(a,b,t),add([0,u*bow*(.877+.418*t),0],mul(normal,u*skew)))
  }
  const ring=(i:number)=>{
    const t=i/steps,s=Math.sin(Math.PI*t)
    const roll=twist*(.846*t+.173)+.181*Math.sin(5*t+phase)
    const dir=add(mul(normal,Math.cos(roll)),mul(sky,Math.sin(roll)))
    const n=unit(cross(dir,sub(crest(t+.013),crest(t-.013))))
    const mid=crest(t)
    const w=width*s**(.677+.175*Math.cos(phase*.673))*(1+.192*Math.sin(11.1*t+phase))
    const edge=w*(.12+.132*Math.sin(t*8.14+phase))
    const edgeL=add(mid,add(mul(dir,-w),mul(n,-edge)))
    const edgeR=add(mid,add(mul(dir,w*(.93+.119*Math.cos(phase))),mul(n,-edge*.632)))
    const spine=add(mid,mul(n,w*(.059+rib)))
    // On distant tree and vine shoots one return closes both edges.
    // Preserve the rolled shoulders and ridge that catch the skylight.
    const p=[edgeL,spine,edgeR]
    if(!compact)p.push(add(mid,mul(n,-w*(.231+rib))))
    return {p,n}
  }
  const back=tint(upper,.871)
  let last=ring(1)
  const sides=last.p.length
  for(let h=0;h<sides;h++)g.face([a,last.p[h],last.p[(h+1)%sides]],h===0?upper:h===1?back:lower,mul(last.n,h<2?1:-1))
  for(let i=2;i<steps;i++) {
    const next=ring(i)
    for(let h=0;h<sides;h++) {
      const k=(h+1)%sides
      const out=mul(add(last.n,next.n),h<2?1:-1)
      const m=h===0?upper:h===1?back:lower
      // The two triangular halves may twist in opposite directions in
      // the last third of a blade. Orient each half against its own hint.
      g.face([last.p[h],last.p[k],next.p[k]],m,out)
      g.face([last.p[h],next.p[k],next.p[h]],m,out)
    }
    last=next
  }
  for(let h=0;h<sides;h++)g.face([b,last.p[h],last.p[(h+1)%sides]],h<2?upper:lower,mul(last.n,h<2?1:-1))
}

// Irregular taper through a fork. A fixed shoulder orientation keeps
// the surface continuous over changes in diameter. The closing branch
// tip is hidden inside the leaf cluster, never left as an uncapped pipe.
export function stem(job:Job,at:V[],radii:number[],base:Coating,seed:number,sides:number,groove=.089) {
  const {g}=job
  if(job.fine&&radii[0]>.057&&at.length>2) {
    // Clamped, interpolating cubic centreline. Keep the fork points exactly
    // where their offshoots join the parent, smoothing the long stretches
    // between them while retaining the stronger irregularities of the bark.
    const m=at.length
    const points:V[]=[],widths:number[]=[]
    for(let j=0;j<m-1;j++) {
      const a=at[Math.max(0,j-1)],b=at[j],c=at[j+1],d=at[Math.min(m-1,j+2)]
      for(let k=0;k<3;k++) {
        const t=k/3
        const centre=lerp(b,c,t*t*(3-2*t))
        const slope=add(mul(sub(c,a),.39*t*(1-t)**2),mul(sub(d,b),-.39*t*t*(1-t)))
        points.push(add(centre,slope))
        widths.push(radii[j]*(1-t)+radii[j+1]*t)
      }
    }
    at=[...points,at[m-1]]
    radii=[...widths,radii[m-1]]
  }
  let lateral:V=Y
  const stations=at.map((v,i)=>{
    const tangent=unit(sub(at[Math.min(i+1,at.length-1)],at[Math.max(0,i-1)]))
    if(i===0&&Math.abs(tangent[1])>.967)lateral=Z
    const across=unit(cross(tangent,lateral))
    lateral=unit(cross(across,tangent))
    const rim=Array.from({length:sides},(_,j)=>{
      const a=tau*j/sides+.056*Math.sin(seed+i*2.09)
      const d=add(mul(lateral,Math.cos(a)),mul(across,Math.sin(a)))
      const f=1+groove*(Math.sin(seed+3.132*j)+.31*Math.cos(j*43.7+i*.814))
      return {p:add(v,mul(d,radii[i]*f)),d}
    })
    return {rim,tangent}
  })
  const sideStocks=Array.from({length:sides},(_,j)=>tint(base,.811+.349*noise(seed+j)))
  for(let i=1;i<at.length;i++) {
    const a=stations[i-1],b=stations[i]
    for(let j=0;j<sides;j++) {
      const k=(j+1)%sides
      const A=a.rim[j],B=a.rim[k],C=b.rim[k],D=b.rim[j]
      const face=sideStocks[j],normal=add(A.d,C.d)
      g.face([A.p,B.p,C.p],face,normal,[A.d,B.d,C.d])
      g.face([A.p,C.p,D.p],face,normal,[A.d,C.d,D.d])
    }
  }
  for(const i of [0,at.length-1]) {
    const ring=stations[i]
    for(let j=0;j<sides;j++)g.face([at[i],ring.rim[j].p,ring.rim[(j+1)%sides].p],
      base,mul(ring.tangent,i===0?-1:1))
  }
}

export function herb(job:Job,root:V,r:number,phase:number,count=11,up=1.21) {
  const {theme,fine,ice,dry}=job
  const greens=leaves[theme]
  const n=fine?count:Math.max(4,Math.ceil(count*.524))
  for(let i=0;i<n;i++) {
    const a=phase+i*spiral
    const f=(i+.48)/n
    const h=r*up*(1.136-.93*f)*(.93+.312*noise(a*8.1))
    const reach=r*(.19+.818*f)*(.884+.234*noise(19.17*a))
    const tip=add(root,radial(a,reach,h))
    const width=r*(fine?dry?.135:ice?.158:.209:.228)*(.744+.419*noise(a*12.2))
    const shade=Math.max(1,Math.min(6,Math.floor(5.4-3.971*f+1.72*noise(a+3.41))))
    const m=i===n-1&&noise(phase)>.644?chaff:greens[shade]
    leaf(job,root,tip,width,m,greens[Math.max(0,shade-2)],a,r*(dry?.123:.116+.301*f),fine?6:3,dry?.159:.027)
  }
}

export function reed(job:Job,root:V,h:number,phase:number,count=14,spread=.473) {
  const {theme,fine}=job
  const n=fine?count:Math.max(4,Math.ceil(count*.447))
  for(let i=0;i<n;i++) {
    const a=i*spiral+phase,e=noise(a*3.147)
    const reach=h*spread*(.261+.781*e)
    const rise=h*(.392+.724*noise(a+9.9))*(1-.591*e)
    const tip=add(root,radial(a,reach,rise))
    const width=h*(fine?.019+.022*noise(a*21.1):.057)
    const m=e>.85?chaff:leaves[theme][Math.floor(1.608+4.469*noise(a*.711))]
    leaf(job,root,tip,width,m,leaves[theme][1],a,.257*h,fine?5:3)
  }
}

export function stalk(job:Job,root:V,h:number,a:number,size:number,flowers=true) {
  const {g,fine,theme,dry,ice}=job
  const greens=leaves[theme]
  const paint=bloomStock[theme]
  const top=add(root,radial(a,.262*h,h))
  const mid=add(root,radial(a+.662,.089*h,h*.653))
  const bend=add(mid,radial(a-1.532,.103*h,.205*h))
  stem(job,[root,mid,bend,top],[.092,.059,.046,.033].map(f=>f*size),young,a,5)
  for(const s of signs) {
    const p=lerp(root,mid,.568+.129*s)
    const q=add(p,radial(a+s*.943,h*.236,h*(.174+s*.044)))
    leaf(job,p,q,size*.446,greens[4],greens[1],a+s*.814,h*.096,fine?4:2)
  }
  if(!flowers) {
    const end=add(top,radial(a,.082*h,h*.216))
    g.pipe(dry?bone:bud,top,end,size*.169,6,size*.104)
    if(fine)for(let i=0;i<6;i++) {
      const p=lerp(top,end,.062+i*.13)
      const t=a+i*spiral
      g.pipe(chaff,p,add(p,radial(t,size*.319,size*.669)),size*.079,5,size*.042)
    }
    return
  }
  const n=dry?6:ice?4:5
  const c=Math.floor(noise(a+.413)*5)
  if(!fine) {
    g.pipe(paint[c],shift(top,0,-size*.087,0),shift(top,0,size*.429,0),size*.188,6,size*.661)
    return
  }
  // The petal cup is asymmetric. Older flowers roll outwards beneath the
  // seed head and the underside of each petal carries a separate stock.
  const lift=.32+.38*Math.sin(2.811*a)
  for(let i=0;i<n;i++) {
    const t=a+i*tau/n
    const tip=add(top,radial(t,size*(.771+.298*noise(t)),size*(lift+.171*Math.cos(t))))
    leaf(job,top,tip,size*(ice?.532:.419),paint[(c+i%2)%5],paint[c],t,-.116*size,4)
  }
  g.pipe(pollen,top,shift(top,0,size*.34,0),.194*size,7,.231*size)
  for(let i=0;i<4;i++) {
    const t=a+i*tau/4
    const end=add(top,radial(t,.267*size,(.368+.093*noise(t))*size))
    g.pipe(bud,shift(top,0,size*.175,0),end,.056*size,5,.079*size)
  }
}

// A pinnate frond, curved under the weight of its own alternating pinnae.
export function fern(job:Job,at:V,reach:number,h:number,a:number) {
  const {g,fine,theme}=job
  const n=fine?10:5
  const p=(f:number)=>add(at,radial(a+.341*f,reach*f,h*f*(2.071-1.139*f)))
  const base=leaves[theme]
  for(let i=0;i<n;i++) {
    const t=i/n,b=p(t),c=p((i+1)/n)
    g.pipe(veins[theme],b,c,reach*(.017-.01*t),5,reach*(.015-.009*t))
    if(i===0)continue
    for(const s of signs) {
      const f=t+s*.196/n
      const len=reach*(.067+.206*Math.sin(Math.PI*f))
      const tip=add(lerp(b,c,.421+.196*s),radial(a+.281*t+s*1.18,len,h*.084))
      leaf(job,lerp(b,c,.421+.196*s),tip,reach*(fine?.038:.073),base[3+i%3],base[1],a+s*f,h*.024,fine?4:2)
    }
  }
  leaf(job,p(1),p(1.184),reach*.047,base[4],base[1],a,h*.052,4)
}

export function fruit(job:Job,p:V,size:number,a:number) {
  const {g,fine}=job
  const q=add(p,radial(a,size*.532,-1.444*size))
  g.pipe(young,p,q,.092*size,6)
  const c=tint(bud,.944+.191*Math.cos(a*4.11))
  g.turn(c,q,[[size*(-1.63),0],[size*(-1.707),size*.361],[size*(-1.421),size*.719],
    [-.71*size,size*.809],[-.12*size,.677*size],[.051*size,.378*size],[0,0]],fine?11:6,vertical)
}

// Leaf joints follow the same centreline at either scale. A triangular
// taper closes the distant shoot at its tip without a separate end ring.
function sprig({g,fine}:Job,coat:Coating,a:V,b:V,r:number,tip:number) {
  if(fine)g.pipe(coat,a,b,r,5,tip)
  else g.turn(coat,a,[[0,0],[0,r*1.38],[Math.hypot(...sub(b,a)),0]],3,along(a,b))
}

function orchard(job:Job,root:V,size:number,a:number) {
  const {g,fine}=job
  const stock=leaves.alpine
  const at=(u:number,y:number,z:number):V=>shift(root,u*size,y*size,z*size)
  const p=[at(0,-.089,0),at(.063,.33,-.004),at(-.04,.799,-.031),
    at(.043,1.199,.011),at(.119,1.526,.091),at(.048,1.933,.068),at(.174,2.29,.133),at(.137,2.581,.204)]
  stem(job,p,[.214,.146,.123,.096,.083,.051,.033,.011].map(r=>r*size),bark,a,fine?16:8,.116)
  // Real root flare. Bark ridges taper into a shallow layer of detritus.
  for(let i=0;i<(fine?9:4);i++) {
    const t=a+i*spiral
    const path=[p[1],add(root,radial(t,.172*size,.121*size)),
      add(root,radial(t+.214,.346*size,.05*size)),add(root,radial(t-.046,(.431+.221*noise(t))*size,-.074*size))]
    stem(job,path,[.08,.079,.057,.021].map(r=>r*size),i%2===0?bark:fibre,t,fine?8:5)
  }
  if(fine)for(let j=0;j<13;j++) {
    const t=a+j*tau/13
    const ridge=(i:number,r:number)=>add(p[i],radial(t,r*size))
    g.pipe(j%2===0?fibre:mulch,ridge(1,.126),ridge(2,.12),.021*size,5,.009*size)
    g.pipe(fibre,ridge(2,.121),ridge(3,.089),.012*size,5,.007*size)
  }
  // Main boughs fork at unequal distances. Small leaflets share petioles
  // along a shoot, with a few old leaves and fruit down in the shadow.
  for(let i=0;i<11;i++) {
    const t=a+i*spiral
    const level=2+Math.floor(i*.49)
    const start=p[level]
    const length=size*(1.171-.064*i)*(.791+.219*noise(t*.117))
    const high=level>=6?.191:.51
    const knot=add(start,radial(t,.341*length,(.158+.123*noise(t))*size))
    const elbow=add(start,radial(t-.091,.678*length,(high*.948+.118*noise(t))*size))
    const tip=add(start,radial(t+.18,length,(high*1.129+.166*noise(t*3.08))*size))
    stem(job,[start,knot,elbow,tip],[.082,.052,.035,.018].map(r=>r*size*(1-.041*i)),bark,t,fine?8:5)
    // These last two shoots carry the outside edge of the canopy. Preserve
    // the entire fork at distance and simplify each blade in place.
    for(let j=0;j<5;j++) {
      const b=t+spiral*j
      const leafRoot=j===0?knot:j<3?elbow:tip
      const tip2=add(leafRoot,radial(b,(.179+.118*noise(b))*size,(.192+.071*Math.cos(b))*size))
      const middle=add(lerp(leafRoot,tip2,.426),radial(b+.611,.055*size,.087*size))
      stem(job,[leafRoot,middle,tip2],[.022,.014,.0064].map(r=>r*size),branch,b,fine?6:3)
      for(const sign of signs) {
        const angle=b+sign*.87
        const stemTip=add(tip2,radial(angle,.187*size,(.028+.093*Math.sin(4*angle))*size))
        sprig(job,young,tip2,stemTip,.007*size,.003*size)
        for(let k=0;k<11;k++) {
          const v=k*spiral+angle
          const root=lerp(tip2,stemTip,.076+.912*k/11)
          const radius=(.148+.127*noise(v*4.177))*size
          const lift=size*(.039+.144*Math.cos(3.377*v))
          const end=add(root,radial(v,radius,lift))
          const w=radius*(fine?.337:.388)
          const grade=1+Math.min(5,Math.floor(2.89+2.12*Math.sin(v*.958)+.667*lift))
          const lower=stock[Math.max(0,grade-2)]
          leaf(job,root,end,w,stock[grade],lower,v,.086*size,fine?5:2,0,!fine)
        }
      }
      if(j===3&&i<8)fruit(job,middle,.067*size,b)
    }
  }
}

function spruce(job:Job,root:V,size:number,a:number) {
  const {g,fine}=job
  const c=leaves.ice
  const axis=(u:number)=>add(root,[size*.056*Math.sin(4.621*u),size*(2.863*u-.063),size*.097*u])
  const path=Array.from({length:8},(_,i)=>axis(i/7))
  stem(job,path,path.map((_,i)=>size*(.167-.01971*i)),fibre,a,fine?11:7)
  for(let j=0;j<10;j++) {
    const t=.209+.0791*j
    const n=j<6?7:5
    const base=axis(t)
    for(let k=0;k<n;k++) {
      const b=a+j*spiral+k*tau/n
      const len=size*(1.117-.091*j)*(.839+.289*noise(b+.102))
      const joint=add(base,radial(b,.487*len,-.139*len))
      const tip=add(base,radial(b+.065,len,-.281*len))
      stem(job,[base,joint,tip],[.039,.024,.008].map(v=>v*size),branch,b,5)
      // Keep the last spray at the tip. Broad distant needles stand in
      // for paired sprays on the interior of the bough.
      for(let i=0;i<6;i++) {
        if(!fine&&i%2===0)continue
        const u=(i+.388)/6
        const origin=u<.5?lerp(base,joint,2*u):lerp(joint,tip,2*u-1)
        for(const s of signs) {
          const dir=b+s*.871
          const reach=len*(.239-.161*u)
          const end=add(origin,radial(dir,reach,.108*len))
          sprig(job,c[2],origin,end,.017*size,.008*size)
          const pair=!fine&&i<5
          for(let l=0;l<4;l++) {
            if(pair&&l%2===0)continue
            const v=l*spiral+dir
            const start=lerp(origin,end,(l+.177)/4)
            const length=size*(.121+.136*(1-u))*(.821+.277*noise(v))
            const endL=add(start,radial(dir+.722*Math.cos(v),length,size*(.03+.074*Math.sin(2.377*v))))
            leaf(job,start,endL,length*(fine?.276:pair?.517:.319),c[1+(l+j+k)%5],c[0],v,.044*size,fine?3:2,0,!fine)
          }
        }
      }
      if(j<5&&k===1) {
        const bottom=shift(tip,0,-.121*size,0)
        g.pipe(cork,tip,bottom,.049*size,6,.021*size)
        if(fine)for(let v=0;v<3;v++) {
          const f=.241+.248*v
          g.pipe(fibre,lerp(tip,bottom,f),lerp(tip,bottom,f+.174),size*(.047-.017*f),7,size*(.059-.021*f))
        }
      }
    }
  }
  herb(job,path[7],.184*size,a,9,1.311)
}

function bottleTree(job:Job,root:V,size:number,a:number) {
  const {g,fine}=job
  const p=[root,shift(root,-.057*size,.274*size,.086*size),shift(root,.074*size,.87*size,.113*size),
    shift(root,-.11*size,1.27*size,.05*size),shift(root,.061*size,1.631*size,.058*size)]
  const radii=[.271,.313,.249,.165,.13]
  stem(job,p,radii.map(r=>r*size),cork,a,fine?18:9,.121)
  if(fine)for(let j=0;j<16;j++) {
    const t=a+j*tau/16
    const row=p.map((v,k)=>add(v,radial(t+.021*k,radii[k]*size*.967)))
    stem(job,row,[.033,.04,.026,.019,.011].map(f=>f*size),j%3===0?bark:fibre,t,5)
  }
  for(let j=0;j<7;j++) {
    const b=a+j*spiral
    const start=j<2?p[2]:j<4?p[3]:p[4]
    const reach=(.98-.081*j)*size
    const elbow=add(start,radial(b,reach*.641,.292*size))
    const knee=add(start,radial(b+.166,reach,.474*size))
    const end=add(knee,radial(b+.337,.068*size,(.247+.229*noise(b))*size))
    stem(job,[start,elbow,knee,end],[.141,.117,.081,.064].map(r=>r*size),cork,b,fine?11:6,.11)
    for(let i=0;i<31;i++) {
      const a=b+spiral*i
      const u=i/31
      const tip=add(end,radial(a,size*(.151+.384*u)*(.84+.227*noise(a)),size*(.556-.894*u)))
      leaf(job,end,tip,size*(fine?.049:.055),u>.784?chaff:leaves.badlands[i%5+1],fibre,a,.12*size,fine?6:3,.073,!fine)
    }
    if(fine)for(let k=0;k<7;k++) {
      const t=(k+.094)/7
      const p=lerp(knee,end,t)
      g.pipe(k%3===2?fibre:bark,p,lerp(knee,end,t+.088),(.099-.019*t)*size,9,(.087-.021*t)*size)
    }
    if(j===1||j===4)stalk(job,end,.539*size,b,.13*size,false)
  }
}

export function crown(job:Job,root:V,size:number,phase=0) {
  if(job.dry)bottleTree(job,root,size,phase)
  else if(job.ice)spruce(job,root,size,phase)
  else orchard(job,root,size,phase)
}

// Irregularly fractured stone. The shoulder and the crown are not coaxial,
// and the bottom chord intersects the fill even on a slight crossfall.
export function shard(job:Job,at:V,r:number,seed:number,stock:Coating,h=.71) {
  const {g,fine}=job
  const n=fine?7:5
  const rim=Array.from({length:n},(_,i)=>{
    const a=tau*i/n+seed
    const k=r*(.711+.369*noise(4.227*i+seed))
    const up=k*(.232+.391*noise(seed+i*1.177))*h
    return {low:add(at,radial(a,k,-r*h*.214)),p:add(at,radial(a+.117,k*.891,up)),a}
  })
  const peak=add(at,radial(seed+.743,r*.199,r*h*.921))
  const shadow=tint(stock,.772)
  for(let j=0;j<n;j++) {
    const a=rim[j],b=rim[(j+1)%n]
    g.face([a.low,b.low,b.p],shadow,radial(a.a+.35))
    g.face([a.low,b.p,a.p],stock,radial(a.a+.36))
    g.face([a.p,b.p,peak],stock,Y)
  }
}

const stones=[0x514641,0x6a6053,0x4c4539,0x737067,0x817162].map(c=>metal.grit(c))
export function scatter(job:Job,at:V,r:number,seed:number,count:number,shape=1) {
  const {fine,dry}=job
  const n=fine?count:Math.ceil(count*.303)
  for(let i=0;i<n;i++) {
    const a=i*spiral+seed
    const d=Math.sqrt(noise(.613*a))*r
    const p=add(at,[Math.cos(a)*d,0,Math.sin(a)*d*shape])
    const rad=r*(.021+.097*noise(i+4.893*seed)**3)
    const stock=noise(a)>.442?stones[Math.floor(5*noise(a+3.112))]:i%2===0?mulch:dry?fibre:top
    shard(job,p,rad,a,tint(stock,.843+.245*noise(seed+a)),.416+.213*noise(a+5))
  }
}
export const soil=mulch
export const loam=top
export const wetStone=umbra
