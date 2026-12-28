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
    metal.stripe(ice?0xc2c6bd:dry?0xc9ad80:0xbabab0),
    metal.elastic(ice?0x43506c:dry?0x513b38:0x354448),
    metal.grate(0x343a38),
  ]
  const p=new Inlay(box(half,end),0)
  const k=fine?.052:mid?.082:.142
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
    p.cut(crown(1.8),2)
    p.cut(crown(1.8-k),1)
    p.cut(box(2.45,2.9,s*11.1),2)
    p.cut(box(2.45-k,2.9-k*.5,s*(11.1+k*.5)),3)
    if(fine)for(const z of [9.6,10.44,11.31,12.23]){
      for(const side of signs)p.stroke([side*2.45,s*z],[side*2.781,s*z],k,2)
    }
    p.stroke([s*8.922,-end+.219],[s*8.922,end-.219],.176,4)
  }
  if(mid){
    const ring=(r:number)=>{
      const a:Plan[]=[],n=fine?32:16
      for(let j=0;j<n;j++)a.push([r*Math.sin(j*Math.PI*2/n),r*Math.cos(j*Math.PI*2/n)])
      return a
    }
    p.cut(ring(1.8),2)
    p.cut(ring(1.8-k),3)
  }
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
  if(!fine)return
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
  if(d.fine)for(let k=0;k<2;k++)
    box(dry?d.p.rib:oak,x-.291-k*.026,.718+k*.154,z,.091,.117,3.424)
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
