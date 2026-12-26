// The continuous members are cut from long stock. The expansion joints,
// station collars and light heads are fixed-size parts, regardless of span.
// A single street sector can instance these drawings across all crossings.
import type { PortTheme } from '../../berths/reserve'
import type { Pose,Yard } from '../../port/fabrication'
import type { Works } from '../../port/kit'
import { metal, formedTube, gland, milled } from '../../port/metalwork'
import { label, legend } from '../../port/legends'
import { type Coating,type V,X,Y,Z } from '../../vessel/geometry'
import { limbs,brass,cool,warm,zinc,seam,loom,skin } from '../section'
import { bridgeFrame,skybridgeBounds,type Point } from './survey'

const apron=metal.grit(0x73777a)
const chalk=metal.grit(0xe2d8bd)
const outward:V=[0,0,-1]
const length=80
const a=length*.5

// Extruded section in the leveled plane of the carriageway.
type XY=[x:number,y:number]
function run(g:Works,m:Coating,xy:XY[],start=-a,end=a){
  const t=g.g
  const u=xy.map(([x,y]):V=>[x,y,start])
  const v=xy.map(([x,y]):V=>[x,y,end])
  const cx=xy.reduce((s,p)=>s+p[0],0)/xy.length
  const cy=xy.reduce((s,p)=>s+p[1],0)/xy.length
  t.face(u,m,outward)
  t.face(v,m,Z)
  for(let j=0;j<xy.length;j++){
    const k=(j+1)%xy.length
    t.face([u[j],u[k],v[k],v[j]],m,[xy[j][0]-cx,xy[j][1]-cy,0])
  }
}

// A hollow bending member is drawn along a continuous cheek. Each
// section shares its two exposed edges with the adjacent panel.
function arch(g:Works,s:number,close:boolean){
  const t=g.g, {white,dark}=skin.alpine
  const n=close?36:12
  let prev:V[]=[]
  for(let i=0;i<=n;i++){
    const v=i/n, z=(v-.5)*79.6
    const ratio=4*v*(1-v)
    const x=s*(4.222-.923*ratio)
    const y=-.937+10.966*ratio
    const upper=y+.421
    const lower=y-.837+.38*ratio
    const ring:V[]=[[x-.357,upper,z],[x+.357,upper,z],[x+.357,lower,z],[x-.357,lower,z]]
    if(!i)t.face(ring,white,outward)
    if(i===n)t.face(ring,white,Z)
    if(i){
      const normals:V[]=[Y,X,[0,-1,0],[-1,0,0]]
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        t.face([prev[j],ring[j],ring[k],prev[k]],j===2?dark:white,normals[j])
      }
      if(close) {
        const j=s>0?1:0
        const inset=([u,h,v]:V):V=>[u+s*.017,h-.186,v]
        t.beam(zinc,inset(prev[j]),inset(ring[j]),.097,.041)
      }
      if(i%n!==0&&i%(n/12)===0){
        const r=close?.092:.126
        const start:V=[x,y,z],end:V=[s*3.956,-.482,z]
        t.pipe(dark,start,end,r,close?9:3)
        if(close){
          t.box(zinc,[x,y-.33,z],[.467,.641,.6],.067)
          t.box(loom,[s*3.956,-.442,z],[.71,.86,.65],.078)
        }
      }
    }
    prev=ring
  }
}

function bearer(g:Works,theme:PortTheme,close:boolean){
  const t=g.g, {dark,white,accent}=skin[theme]
  const ice=theme==='ice',dry=theme==='badlands'
  const lower=ice?-3.38:dry?-1.86:-2.58
  const reach=ice?4.54:dry?4.34:4.319
  run(g,dark,[[-2.19,lower],[2.19,lower],[reach,-.816],[reach,-.106],[-reach,-.106],[-reach,-.816]])
  // Partition the walking surface instead of layering markings. The
  // tactile strips and gutters are solid from either viewing direction.
  t.box(loom,[0,-.058,0],[2*reach,.108,length])
  const center=dry?2.37:2.51
  t.face([[-center,0,-a],[center,0,-a],[center,0,a],[-center,0,a]],apron,Y)
  for(const s of limbs){
    const bands:[number,Coating][]=[[center+.184,chalk],[center+.493,loom],[reach,dark]]
    let prior=center
    for(const [r,m] of bands){
      t.face([[s*prior,0,-a],[s*r,0,-a],[s*r,0,a],[s*prior,0,a]],m,Y)
      prior=r
    }
    t.box(white,[s*reach,-.229,0],[.232,.453,length])
    t.box(accent,[s*reach,-.617,0],[.147,.292,length])
    if(theme==='alpine')arch(g,s,close)
    else if(ice){
      const contour:XY[]=[[3.08*s,-.08],[4.32*s,-.08],[4.555*s,.728],[4.018*s,1.284],[3.08*s,1.137]]
      run(g,white,contour)
      run(g,white,[[s*3.08,2.625],[s*4.079,2.671],[s*4.576,3.787],[s*2.411,5.126],[s*2.124,4.161]])
      t.box(loom,[3.31*s,3.73,0],[.814,.36,length])
      t.box(accent,[3.868*s,2.722,0],[.744,.171,length])
      if(close)t.pipe(zinc,[s*4.06,.911,-a],[s*4.06,.911,a],.123,10)
    } else {
      // A paired lower truss carries the main load. The web deepens
      // toward midspan, where the service pipes change level.
      const p=(v:number):V=>[s*3.327,-2.051-3.136*(1-v*v/(a*a)),v]
      const n=close?16:8
      for(let j=0;j<n;j++){
        const v=-a+j*length/n,w=v+length/n
        const b=p(v),e=p(w)
        // Sheared ends keep the lower chord flush with the abutment.
        const corners=(q:V):V[]=>[[-.236,-.293],[.236,-.293],[.236,.293],[-.236,.293]].map(([x,y])=>[q[0]+x,q[1]+y,q[2]])
        const l=corners(b),r=corners(e)
        for(let k=0;k<4;k++){
          const next=(k+1)%4
          t.face([l[k],r[k],r[next],l[next]],accent,[l[k][0]-b[0],l[k][1]-b[1],0])
        }
        if(j===0)t.face(l,accent,outward)
        if(j===n-1)t.face(r,accent,Z)
        if(j>0){
          const direction:V=[s*3.498,-.672,v+(j<n/2?1:-1)*length/n*.87]
          t.beam(zinc,b,direction,.284,.38)
        }
      }
      for(const z of [-34,34]){
        const peak:V=[s*3.818,8.713,z]
        t.beam(white,[s*4.136,-1.077,z],peak,.691,.731)
        for(let k=1;k<=3;k++)
          t.pipe(brass,peak,[s*4.147,-.42,z*(1-.324*k)],.089,close?10:3)
      }
    }
    if(close){
      t.box(seam,[s*2.842,-.048,0],[.181,.089,length])
      for(const x of [2.331,2.369,2.409])t.box(zinc,[x*s,.011,0],[.017,.022,length])
      t.pipe(loom,[3.014*s,.874,-a],[3.014*s,.874,a],.067,8)
      t.pipe(zinc,[3.014*s,1.061,-a],[3.014*s,1.061,a],.047,10)
      t.box(ice?warm:cool,[s*2.511,3.494,0],[.124,.067,length])
      for(let k=0;k<2;k++)t.pipe(k===0?zinc:brass,[s*(1.143+.601*k),lower+.154,-a],[s*(1.143+.601*k),lower+.154,a],.146,10)
    }
  }
  if(ice){
    run(g,dark,[[-2.671,3.922],[2.671,3.922],[2.345,5.68],[-2.345,5.68]])
    run(g,accent,[[-1.241,5.527],[1.241,5.527],[.775,6.28],[-.775,6.28]])
  }else if(dry){
    run(g,white,[[-3.647,3.476],[3.498,3.74],[3.681,4.148],[-3.492,3.944]])
    t.box(accent,[3.613,4.08,0],[.281,.42,length])
  }else{
    run(g,white,[[-3.389,3.526],[3.389,3.526],[2.563,4.095],[-2.563,4.095]])
    t.box(loom,[0,4.128,0],[1.629,.141,length])
  }
}

// Optical glazing is a separate mesh, so the deck, seats, handrails,
// backdrop and frame all write depth before the window surface.
function panes(g:Works,theme:PortTheme,close:boolean){
  const t=g.g
  const ice=theme==='ice',dry=theme==='badlands'
  const m=close?metal.clear():metal.glass(ice?0x283e50:0x294550)
  for(const s of limbs){
    const x=ice?3.69:3.341
    const h=dry?1.073:ice?2.728:3.62
    const y=ice?1.073:.054
    t.face([[s*x,y,-a],[s*x,h,-a],[s*x,h,a],[s*x,y,a]],m,[s,0,0])
  }
}

function frame(g:Works,theme:PortTheme,close:boolean) {
  const t=g.g,{dark,white,accent}=skin[theme]
  const ice=theme==='ice',dry=theme==='badlands'
  for(const s of limbs){
    const x=ice?3.844:3.382
    if(ice){
      run(g,accent,[[s*4.16,-.47],[s*4.94,.43],[s*4.94,3.856],[s*4.394,4.158],[s*3.511,3.551],[s*3.511,.25]],-.354,.354)
      t.beam(white,[s*4.68,3.861,0],[s*2.06,5.45,0],.77,.589)
    }else if(dry){
      t.beam(accent,[3.917*s,-1.09,0],[3.503*s,4.12,0],.421,.491)
      t.beam(dark,[s*3.839,2.153,0],[s*2.156,3.744,0],.263,.36)
    }else{
      t.box(white,[x*s,1.803,0],[.252,3.74,.349])
      t.beam(dark,[x*s,2.817,0],[s*2.626,3.74,0],.308,.218)
    }
    if(!close)continue
    t.box(zinc,[s*3.015,.561,0],[.094,1.128,.128])
    t.beam(zinc,[s*3.016,.196,0],[s*x,.178,0],.086,.159)
    t.box(loom,[s*2.996,.16,0],[.228,.32,.262],.036)
    for(const n of limbs)t.pipe(zinc,[s*3.181,.26,n*.073],[s*3.181,.354,n*.073],.032,6)
    const head:V=[s*(ice?4.489:3.641),.467,0]
    milled(t,dark,head,.551,.661,.821,.112,.039)
    for(const n of limbs){
      gland(t,[head[0],head[1],n*.413],[0,0,n],.193,8)
      t.box(ice?warm:cool,[head[0],.673,n*.422],[.268,.061,.041])
    }
    if(dry){
      t.pipe(loom,[s*3.562,1.274,-.29],[s*3.562,3.734,-.29],.084,8)
      t.box(white,[s*3.41,2.938,0],[.247,.491,.78],.053)
    }
  }
  if(close){
    t.box(loom,[0,3.662,0],[5.691,.22,.463],.047)
    t.box(warm,[0,3.548,0],[2.814,.053,.184])
  }
}

function abutment(g:Works,theme:PortTheme,close:boolean){
  const t=g.g,{white,accent,dark}=skin[theme]
  const ice=theme==='ice',dry=theme==='badlands'
  const w=ice?4.831:dry?4.588:4.89
  const h=ice?5.283:4.486
  const light=ice?warm:cool
  for(const s of limbs){
    run(g,dark,[[s*2.446,-.82],[w*s,-.82],[w*s,2.83],[(w-.86)*s,h],[s*2.446,h]],-1.21,1.21)
    t.box(white,[s*3.481,1.927,1.246],[1.882,3.843,.129])
    t.box(accent,[s*3.77,.37,1.356],[1.311,.581,.112])
    t.box(light,[s*2.617,1.696,1.346],[.102,2.937,.101])
    g.lamp([s*2.62,2.96,1.539],ice?0xffc176:0xc3ecf7,1.43,-1)
    if(!close)continue
    milled(t,loom,[s*3.52,2.245,1.323],1.321,1.784,.126,.176,.041)
    for(let k=0;k<13;k++)t.box(zinc,[s*3.52,1.713+k*.092,1.396],[.871,.041,.089],.014)
    formedTube(t,zinc,[[s*3.18,.071,1.396],[s*3.18,1.391,1.676],[s*3.96,1.391,1.676],[s*3.96,.079,1.396]],.058,.145,9)
    legend(t,label.identity,[s*3.52,2.958,1.403],1.096,.268,.48,X,Y)
  }
  t.box(white,[0,h-.589,0],[5.611,1.178,2.344])
  t.box(loom,[0,3.187,1.231],[4.113,.866,.424])
  legend(t,ice?label.door:label.transit,[0,3.183,1.451],3.077,.737,.53)
  if(close){
    t.box(light,[0,2.746,1.084],[2.77,.044,.149])
    for(const z of [-.831,-.591,.761,.998])t.box(zinc,[0,.017,z],[4.838,.031,.073])
  }
}

export function skybridge(yard:Yard,start:Point,end:Point,theme:PortTheme,close:boolean){
  const info=skybridgeBounds(start,end,theme)
  const {x,y,z,c,s,turn,grade,span,length:runLength}=bridgeFrame(start,end,theme)
  const key='Civic • '+theme+(close?' • gallery ':' • outline ')
  const pose=(t:number,sz=1,reverse=false):Pose=>[
    x+s*span*t,y+(end[1]-y)*t,z+c*span*t,turn+(reverse?2:0),1,1,sz,0,reverse?-grade:grade
  ]
  const stock=pose(.5,runLength/length)
  yard.order(key+'carrier',g=>bearer(g,theme,close),stock)
  yard.order(key+'glass',g=>panes(g,theme,close),stock)
  const frames:Pose[]=[]
  const n=Math.max(3,Math.round((runLength-5.28)/(theme==='ice'?12.8:9.88)))
  for(let i=1;i<n;i++)frames.push(pose((2.64+(runLength-5.28)*i/n)/runLength))
  yard.order(key+'diaphragms',g=>frame(g,theme,close),...frames)
  const inset=1.21/runLength
  yard.order(key+'joins',g=>abutment(g,theme,close),pose(inset),pose(1-inset,1,true))
  return info
}
