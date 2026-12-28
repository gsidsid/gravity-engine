import { Inlay, type Plan } from '../../frontage/inlay'
import { metal } from '../../port/metalwork'
import { type District, install, signs, zinc, oak, seal, milk } from '../../urban/commons/district'
import { type V,X,Y,Z } from '../../vessel/geometry'

// The public recreation court belongs to the archive forecourt. The
// lane to the theatre and the forum stays open beyond its east edge.
// These dimensions include the dead-ball area behind each stanchion.
const half=9.164,end=16.772,top=.117
const box=(u:number,v:number,z=0):Plan[]=>[[-u,z-v],[u,z-v],[u,z+v],[-u,z+v]]
const rim=metal.enamel(0xa94f32)
const mesh=metal.cord(0xaeaa94)
const beam=metal.carbon(0x394349)

function field(d:District){
  const {t,ice,dry,mid,fine}=d
  const palette=[
    metal.asphalt(ice?0x414955:dry?0x564637:0x414642),
    metal.elastic(ice?0x3c5559:dry?0x72483c:0x405651),
    metal.stripe(ice?0xe2e7db:dry?0xe6cb96:0xe1dfc9),
    metal.elastic(ice?0x43506c:dry?0x513b38:0x354448),
    metal.grate(0x343a38),
    metal.elastic(ice?0x688084:dry?0x9f7965:0x74847b),
    metal.elastic(ice?0x344d50:dry?0x69382d:0x334542),
    metal.asphalt(ice?0x505962:dry?0x705946:0x53564f),
    metal.grit(ice?0x737c82:dry?0x8a735f:0x666b62),
  ]
  const p=new Inlay(box(half,end),0)
  // A faded earlier paint pass brackets the line at grazing angles.
  // The broad edge takes over as the thinner centre turns subpixel.
  const k=fine?.09:mid?.117:.168
  const band=k+(fine?.082:.102)
  p.cut(box(7.5+band,14+band),5)
  p.cut(box(7.5+k,14+k),2)
  p.cut(box(7.5,14),1)
  if(mid)for(const s of signs){
    // 6.75 m perimeter arc. Vertical returns meet the baseline 0.9 m
    // inside each sideline. All of the paint is inlaid, not a decal.
    const arc=(inset:number)=>{
      const h=6.6-inset,r=6.75-inset,a=Math.asin(h/r)
      const points:Plan[]=[[-h,14*s]]
      const count=fine?34:16
      for(let j=0;j<=count;j++){
        const b=(2*j/count-1)*a
        points.push([Math.sin(b)*r,s*(12.425-Math.cos(b)*r)])
      }
      points.push([h,14*s])
      return points
    }
    p.cut(arc(-.035),5)
    p.cut(arc(0),2)
    p.cut(arc(k),1)
    const crown=(size:number)=>{
      const a:Plan[]=[],count=fine?20:10
      for(let j=0;j<=count;j++){
        const b=Math.PI*j/count
        a.push([-size*Math.cos(b),s*(8.2-size*Math.sin(b))])
      }
      return a
    }
    p.cut(crown(1.875),5)
    p.cut(crown(1.8),2)
    p.cut(crown(1.8-k),1)
    p.cut(box(2.517,2.934,s*11.066),5)
    p.cut(box(2.45,2.9,s*11.1),2)
    p.cut(box(2.45-k,2.9-k*.5,s*(11.1+k*.5)),3)
    if(fine)for(const z of [9.6,10.44,11.31,12.23]){
      for(const side of signs)p.stroke([side*2.45,s*z],[side*2.781,s*z],k,2)
    }
    // Modular rebound surfacing, heel scuffs and grating interruptions
    // are cuts in the mat. No double faces at the edge of a patch.
    if(fine){
      for(const hand of signs){
        p.stroke([7.871*hand,14.68*s],[7.871*hand,15.73*s],.13,7)
        p.stroke([7.482*hand,15.207*s],[8.283*hand,15.207*s],.072,7)
        p.stroke([7.821*hand,4.013*s],[8.645*hand,4.013*s],.037,8)
      }
      for(let i=0;i<7;i++){
        const x=s*(.4+(i*1.63)%2.3),z=s*(2.537+(i*.856)%2.41)
        p.stroke([x,z],[x-.123+i*.004,z+.14],.028,6)
      }
    }
    p.stroke([s*8.922,-end+.219],[s*8.922,end-.219],.176,4)
  }
  if(mid){
    const ring=(r:number)=>{
      const a:Plan[]=[],n=fine?32:16
      for(let j=0;j<n;j++)a.push([r*Math.sin(j*Math.PI*2/n),r*Math.cos(j*Math.PI*2/n)])
      return a
    }
    p.cut(ring(1.912),5)
    p.cut(ring(1.8),2)
    p.cut(ring(1.8-k),3)
  }
  p.stroke([-7.5,0],[7.5,0],band,5)
  p.stroke([-7.5,0],[7.5,0],k,2)
  for(const c of p.cells)t.face(c.points.map(([x,z]):V=>[x,top,z]),palette[c.color],Y)
  for(const s of signs){
    t.face([[-half,top,s*end],[half,top,s*end],[half,.03,s*end],[-half,.03,s*end]],seal,[0,0,s])
    t.face([[s*half,top,-end],[s*half,top,end],[s*half,.03,end],[s*half,.03,-end]],seal,[s,0,0])
  }
}

function basket(d:District,s:number){
  const {p,t,box,fine,mid}=d
  const back=s*12.843,post=s*16.352
  const y=top+3.425
  if(!mid){
    // One structural return and a backed board survive the aerial shot.
    const face:V[]=[[-.9,y-.525,back],[.9,y-.525,back],[.9,y+.525,back],[-.9,y+.525,back]]
    for(const i of signs)t.face(face,p.shell,[0,0,i])
    const x=.141*s
    t.face([[x,top,post-.171],[x,top,post+.171],[x,y-.171,post+.171],[x,y-.171,post-.171]],beam,[s,0,0])
    t.face([[x,y-.171,back],[x,y+.171,back],[x,y+.171,post],[x,y-.171,post]],beam,[s,0,0])
    return
  }
  box(d.concrete,0,top+.117,post,.744,.253,.692,.065)
  box(beam,0,top+1.841,post,.373,3.348,.297,.034)
  box(seal,0,top+1.145,post-s*.137,.492,1.891,.292,.043)
  box(beam,0,y,s*14.611,.262,.266,3.584,.027)
  t.beam(p.rib,[0,top+2.302,post],[0,y,post-s*1.123],.184,.158)
  for(const k of signs)
    t.beam(zinc,[k*.714,y+.217,back+s*.061],[0,y,s*13.842],.094,.084)
  box(p.frame,0,y,back,1.803,1.054,.114,.029)
  box(d.ice?d.p.trim:milk,0,y,back-s*.057,1.733,.978,.023)
  for(const k of signs){
    box(beam,k*.272,y-.143,back-s*.072,.041,.414,.014)
    box(beam,0,y-.143+k*.184,back-s*.073,.503,.046,.017)
  }
  const z=s*12.425,h=top+3.04
  box(rim,0,h-.021,z+s*.311,.126,.087,.216)
  t.turn(rim,[0,h,z],[[0,.245],[.01,.242],[.01,.227],[0,.224],[-.01,.227],[-.01,.242],[0,.245]],
    fine?32:16,[Y,Z,X])
  // The return visible from the street has a bolted frame, a trunnion
  // for folding the board, and a routed power lead for the timing beam.
  for(const k of signs){
    box(zinc,k*.753,y,back+s*.083,.109,.887,.077,.013)
    box(p.rib,0,y+k*.423,back+s*.081,1.398,.082,.064,.012)
    box(beam,k*.681,y+.204,back+s*.109,.208,.148,.102,.014)
  }
  box(p.rib,0,y,back+s*.081,.341,.742,.087,.018)
  box(beam,0,y-.11,back+s*.179,.432,.538,.188,.028)
  box(seal,0,y-.11,back+s*.269,.378,.49,.027,.011)
  box(zinc,0,y-.127,back+s*.288,.292,.323,.02,.008)
  box(d.ice?zinc:d.accent,0,top+3.327,post,.449,.391,.351,.022)
  t.pipe(seal,[-.267,y-.061,post],[.267,y-.061,post],.138,fine?20:12)
  box(p.rib,0,top+.268,post,.581,.082,.472,.031)
  box(seal,0,top+1.146,post+s*.147,.278,1.708,.057,.02)
  if(!fine)return
  for(const k of signs){
    for(const dy of [-.331,.339]){
      const a:V=[k*.752,y+dy,back+s*.117]
      t.pipe(beam,a,[a[0],a[1],back+s*.134],.031,12)
      t.pipe(zinc,[a[0],a[1],back+s*.128],[a[0],a[1],back+s*.145],.019,6)
    }
    for(let i=0;i<4;i++){
      const h=top+.431+i*.43
      if(k===1)box(beam,0,h,post+s*.182,.242,.121,.025,.01)
      if(k===1)box(zinc,0,h,post+s*.199,.131,.037,.017)
      t.pipe(zinc,[.168*k,h,post+s*.132],[.168*k,h,post+s*.158],.017,6)
    }
    t.pipe(zinc,[k*.249,y-.061,post],[k*.288,y-.061,post],.104,14)
    t.pipe(beam,[k*.28,y-.061,post],[k*.309,y-.061,post],.06,6)
    box(beam,k*.096,y+.282,back+s*.383,.048,.049,.62)
    box(zinc,k*.657,y+.359,back+s*.092,.051,.113,.059)
    box(p.rib,k*.174,top+2.521,post,.088,.356,.237,.019)
    for(const dy of [-.11,.11]){
      t.pipe(zinc,[.211*k,top+2.521+dy,post],[.24*k,top+2.521+dy,post],.039,8)
    }
    // The stepped stop positions the arm after a service lift.
    t.beam(seal,[k*.137,y-.111,post-s*.066],[k*.137,y-.111,s*13.463],.034,.041)
    for(const a of [13.51,14.38,15.25,16.083])
      box(zinc,k*.135,y-.094,s*a,.061,.131,.072)
  }
  for(let j=0;j<4;j++)box(beam,0,y-.186+.041*j,back+s*.302,.223,.018,.014)
  for(const k of signs){
    t.pipe(zinc,[k*.258,top+.231,post],[k*.258,top+.284,post],.044,6)
    box(d.accent,0,top+1.116+k*.712,post-s*.271,.448,.061,.046)
  }
  const cord=(i:number,level:number):V=>{
    const angle=i*Math.PI/5
    const r=[.234,.183,.143][level]
    return [r*Math.sin(angle),h-[.005,.184,.407][level],z+r*Math.cos(angle)]
  }
  for(let j=0;j<10;j++)for(const k of signs){
    const neck=cord(j+k*.5,1)
    t.beam(mesh,cord(j,0),neck,.008,.009)
    t.beam(mesh,neck,cord(j+k,2),.009,.008)
  }
}

// A low bench faces the playing surface from outside the sideline.
// The west wing backs the seats. Leave the gap behind them passable.
function bench(d:District,z:number){
  const x=-9.785
  const {box,t,dry}=d
  for(const k of signs){
    const v=z+k*1.358
    box(d.concrete,x,.282,v,.653,.503,.278,.034)
    if(d.fine)t.beam(zinc,[x-.257,.451,v],[x-.347,.965,v],.104,.116)
  }
  for(let k=-1;k<=1;k++)box(dry?d.deck:oak,x+k*.181,.568,z,.147,.091,3.435)
  if(d.fine){
    for(let k=0;k<2;k++)box(dry?d.p.rib:oak,x-.291-k*.026,.718+k*.154,z,.091,.117,3.424)
    for(const k of signs){
      const end=z+1.358*k
      box(beam,x,.513,end,.624,.052,.164,.014)
      box(seal,x,.078,end,.688,.092,.308,.016)
      for(let i=-1;i<=1;i++)t.pipe(zinc,[x+i*.181,.607,end],[x+i*.181,.621,end],.017,10)
    }
  }
}

export function recreation(d:District){
  if(d.role!==7||d.edition!==3)return
  install(d,-16.48,34.27,1,0,()=>{
    if(d.ice)d.g.heatedFloor(()=>field(d))
    else field(d)
    for(const side of signs){
      basket(d,side)
      if(d.mid)bench(d,side*3.244)
    }
  })
}
