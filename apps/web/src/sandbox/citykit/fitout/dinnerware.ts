import { metal } from '../../port/metalwork'
import { add, dot, unit, type Coating, type V } from '../../vessel/geometry'
import type { Bay } from './courtBay'
import { hands, nickel, steel } from './supportsKit'
import { trayTop, drawBand } from './trolley'

const bisque=metal.ceramic(0x786044),celadon=metal.ceramic(0x779890)
const tea=metal.enamel(0x263e41),porcelain=metal.ceramic(0xc6c6a8)
const bone=metal.ceramic(0xd6cfb7),wash=metal.enamel(0x9caeb0)
const navy=metal.enamel(0x204263),milk=metal.enamel(0xc1c6b8)
const clay=metal.ceramic(0x924e35),umber=metal.ceramic(0x502e21)
const salt=metal.ceramic(0xc39b6b),broth=metal.enamel(0x6b4222)
const spun=metal.turned(0xa4a39a),cut=metal.turned(0xd3cdb9)
const ink=metal.satin(0x3d4245),brass=metal.satin(0x987047)
const pulp=metal.cord(0xbab396),linen=metal.cord(0x948166)

// Radius and height in millimetres, finish from this knot to the next.
// Both ends meet the axis. The foot and the internal floor are formed
// separately. A material boundary duplicates its ring but keeps the
// tangent of the profile, including the turn over the drinking edge.
type Die=[number,number,Coating]
function form(r:Bay,x:number,y:number,z:number,n:number,die:Die[]){
  const {t,at}=r
  const slopes=die.slice(1).map(([w,h],i)=>unit([h-die[i][1],die[i][0]-w,0]))
  const angles=Array.from({length:n},(_,i)=>i*2*Math.PI/n)
  const rim=(j:number,k:number,m:Coating)=>{
    const [w,h]=die[j],p=y+h*.001
    if(!w)return [t.vertex(at(x,p,z),[0,j?1:-1,0],m)]
    const l=slopes[j-1],u=slopes[j]
    const [a,b]=dot(l,u)>.06?unit(add(l,u)):slopes[k]
    return angles.map(j=>{
      const s=Math.sin(j),c=Math.cos(j)
      return t.vertex(at(x+w*.001*s,p,z+w*.001*c),[a*s,b,a*c],m)
    })
  }
  let prev:number[]=[]
  for(let i=0;i<slopes.length;i++){
    const m=die[i][2]
    const a=i&&die[i-1][2]===m&&dot(slopes[i-1],slopes[i])>.06?prev:rim(i,i,m)
    const b=rim(i+1,i,m)
    for(let j=0;j<n;j++){
      const k=(j+1)%n
      if(a.length>1)t.idx.push(a[j],b[k]??b[0],a[k])
      if(b.length>1)t.idx.push(a[j]??a[0],b[j],b[k])
    }
    prev=b
  }
}

// Celadon soup bowl. A narrow underglaze band below the rolled rim
// stops short of the pale inside glaze. The small pool is the bottom
// of the profile itself, with a raised meniscus against the wall.
function soup(r:Bay,x:number,z:number){
  form(r,x,trayTop,z,40,[
    [0,3,bisque],[67,3,bisque],[74,-.17,bisque],[77,1.5,tea],
    [80,8,tea],[82,11,celadon],[101,19,celadon],[122,40,celadon],
    [136,62,celadon],[150,94,tea],[152.3,100,celadon],[156.5,111,tea],
    [157,115,tea],[155,118,porcelain],[152,119,porcelain],
    [149,116,porcelain],[143,95,porcelain],[128,63,porcelain],
    [115,43,porcelain],[98,29,porcelain],[89,26,broth],[86,24.8,broth],[0,24.8,broth],
  ])
}

// The grip is cast as a continuous, flattened loop. Its two roots
// key into the wall at the two full thickness bands below the rim.
function grip(r:Bay,x:number,y:number,z:number){
  const path=[
    [57,102,10],[69,103,10],[83,107,9],[94,107,8.5],[102,104,8.4],
    [107,97,8.4],[108,87,8],[106,71,7.6],[99,56,7.6],[88,44,7.4],
    [75,37,7.3],[63,33,7.6],[52,31,8.7],
  ]
  const rows=path.map(([u,v,w],i)=>{
    const a=path[Math.max(i-1,0)],c=path[Math.min(i+1,path.length-1)]
    const [dx,dy]=unit([a[0]-c[0],c[1]-a[1],0])
    return Array.from({length:10},(_,j)=>{
      const angle=j*Math.PI/5,h=w*.001*Math.cos(angle)
      return r.at(x-u*.001+dy*h,y+v*.001-dx*h,z+1.4*w*.001*Math.sin(angle))
    })
  })
  drawBand(r,bone,rows,1,true)
}

function cup(r:Bay,x:number,z:number){
  // Enamel service saucer with a level socket, 9 mm above the tray.
  form(r,x,trayTop,z,28,[
    [0,3,ink],[76,3,ink],[84,-.17,ink],[91,1,wash],[105,9,wash],
    [114,18,navy],[113,22,navy],[107,21,milk],[88,14,milk],
    [66,9,milk],[0,9,milk],
  ])
  const y=trayTop+.009
  form(r,x,y,z,32,[
    [0,4,bisque],[39,4,bisque],[45,-.17,bisque],[50,2,navy],
    [54,10,navy],[58,26,bone],[61,69,bone],[63,98,navy],
    [63.5,103,bone],[64,111,bone],[66.5,116,navy],[67,121,navy],
    [65,125,navy],[62,127,milk],[59,126,milk],[56.5,121,milk],
    [55,94,milk],[51,45,milk],[46,20,milk],[38,14,broth],[0,14,broth],
  ])
  grip(r,x,y,z)
}

function plate(r:Bay,x:number,z:number){
  form(r,x,trayTop,z,40,[
    [0,3,bisque],[71,3,bisque],[78,-.17,umber],[83,1,umber],
    [88,8,clay],[107,17,clay],[146,57,clay],[163,71,umber],
    [166,76,umber],[166,82,umber],[163,86,salt],[159,87,salt],
    [154,83,salt],[146,70,clay],[143,67,salt],[126,48,salt],
    [102,29,salt],[86,24,broth],[83,22.8,broth],[0,22.8,broth],
  ])
}

function ramekin(r:Bay,x:number,z:number){
  form(r,x,trayTop,z,22,[
    [0,2,ink],[32,2,ink],[39,-.16,ink],[44,4,steel],[48,24,steel],
    [51,48,spun],[55,51,spun],[55,55,cut],[52,58,cut],[49,56,spun],
    [42,21,spun],[36,9,ink],[0,9,ink],
  ])
}

// Shape both faces of a steel spoon. The broad oval has a sunken
// heel; the shank rises clear of the rack then bears on its own tip.
// Tumble the upper edge of the handle into a shallow transverse crown.
function spoon(r:Bay,x:number,z:number){
  const {b}=r
  const pattern=[
    [-36,2,14.9,.1],[-34,9.7,12.56,2.44],[-28,17,8,7],[-18,22,3,12],
    [-6,24,.3,14.5],[0,23.5,-.15,14.9],[10,22,1.5,13.8],
    [21,18,6,10],[31,12,13,4.3],[38,7,17,1.7],[51,5.7,19,-.3],
    [83,6,16,-.6],[144,7.4,7,-1],[187,10,1.2,-.5],
    [207,12,-.12,.4],[217,10,.6,.2],[222,6,1,.1],[223,2,1.4,.1],
  ]
  const rows=pattern.map(([u,w,h,s],i)=>{
    const t=i<10?1.7:3.9
    const p=(k:number,top:boolean)=>{
      const v=k*w
      const y=h+k*k*s+(top?t*(1-(i<10?.06:.34)*k*k):0)
      return r.at(x+.0006*u+.0008*v,trayTop+y*.001,z+.0008*u-.0006*v)
    }
    return {top:[-1,-.62,0,.62,1].map(k=>p(k,true)),base:[-1,-.62,0,.62,1].map(k=>p(k,false))}
  })
  const a=rows.map(u=>u.top),c=rows.map(u=>u.base)
  const handle=b.dry?brass:b.ice?steel:spun
  drawBand(r,cut,a.slice(0,11))
  drawBand(r,handle,a.slice(10))
  drawBand(r,spun,c,-1)
  for(const s of hands)drawBand(r,nickel,rows.map(({top,base})=>
    s>0?[top[4],base[4]]:[top[0],base[0]]),s)
  for(const s of hands){
    const {top,base}=s<0?rows[0]:rows.at(-1)!
    for(let i=0;i<4;i++)
      r.t.face([base[i],top[i],top[i+1],base[i+1]],spun,[s*.6,0,s*.8])
  }
}

function sticks(r:Bay,x:number,z:number){
  const h=unit([.1,0,.266])
  const rings=[[0,.003],[.039,.0035],[.712,.005],[.821,.0055],
    [.856,.0055],[.875,.0055],[.979,.006],[1,.005]]
  const rows=rings.map(([u,w])=>Array.from({length:6},(_,j)=>{
    const angle=j*Math.PI/3,k=w*Math.sin(angle)
    return r.at(x+.1*u+h[2]*k,trayTop-.00012+w*(1-Math.cos(angle)),z+.266*u-h[0]*k)
  }))
  drawBand(r,tea,rows.slice(0,4),-1,true)
  drawBand(r,brass,rows.slice(3,5),-1,true)
  drawBand(r,tea,rows.slice(4),-1,true)
  r.t.face(rows[0],tea,[-h[0],0,-h[2]])
  r.t.face(rows.at(-1)!,tea,h)
}

// A folded cotton square on the dry line. The insulated counter uses
// the same spot for a little pleated paper packet with crimped ends.
function folded(r:Bay,x:number,z:number){
  const dry=r.b.dry,w=dry?.067:.073,d=dry?.047:.034
  const cloth=dry?linen:pulp
  const form=dry?
    [[-1,.48],[-.945,.84],[-.771,.93],[-.273,1],[.21,.92],[.88,.95],[.98,.82],[1,.69]]:
    [[-1,.19],[-.917,.23],[-.794,.218],[-.622,.84],[0,1],[.59,.91],[.805,.3],[.911,.28],[1,.18]]
  const rows=form.map(([u,g])=>{
    const h=g*(dry?.022:.013)
    const shift=d*.04*u
    const p=(k:number,v:number)=>r.at(x+w*u,trayTop+h*v-.00013,z+shift+d*k)
    return [p(-.94,0),p(-1,.39),p(-.98,.76),p(-.83,.961),
      p(-.09,1),p(.81,.94),p(.96,.69),p(1,.433),p(.93,.023)]
  })
  // Along the packet is +X, across it is +Z.
  if(dry)drawBand(r,cloth,rows,-1)
  else{
    // Blue ink is registered to the two crimped ends of the wrapper.
    drawBand(r,cloth,rows.slice(0,2),-1)
    drawBand(r,navy,rows.slice(1,3),-1)
    drawBand(r,cloth,rows.slice(2,-2),-1)
    drawBand(r,navy,rows.slice(-3,-1),-1)
    drawBand(r,cloth,rows.slice(-2),-1)
  }
  drawBand(r,cloth,rows.map(p=>[p[0],p[8]]))
  for(const s of hands){
    const p=s<0?rows[0]:rows.at(-1)!
    r.t.face(p,cloth,[s,0,0])
  }
  if(dry){
    const flap=rows.slice(1,-1).map(row=>{
      const [u,h,v]=row[5]
      return [[u,h-.002,v-.029],[u,h+.0021,v-.017],
        [u,h+.0004,v-.013],[u,h-.004,v-.009]] as V[]
    })
    drawBand(r,pulp,flap,-1)
  }
}

export function service(r:Bay,a:number,z:number){
  const x=a-.129,d=z-.018
  if(r.b.ice){
    cup(r,x,d)
    folded(r,a+.264,z-.121)
  }else if(r.b.dry){
    plate(r,x,d)
    ramekin(r,a+.092,z+.128)
    folded(r,a+.255,z-.13)
  }else{
    soup(r,x,d)
    for(const u of [.2,.24])sticks(r,a+u,z-.155)
  }
  spoon(r,a+.104,z-.123)
}
