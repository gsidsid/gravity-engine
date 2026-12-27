import { type Capital } from './operations'
import { X, Y, Z } from '../vessel/geometry'
import { type Works, coat, steel, carbon, aluminium, cream, tile, night } from '../port/kit'
import { type Motion, type Yard, course, slab } from '../port/fabrication'
import { type Paint, ink, number } from './markings'
import { captive, metal, milled } from '../port/metalwork'

const sides=[-1,1]
export const tread=.022
const ice=0x90d6f1
function line(g:Works,a:number,b:number,x:number,z:number,h:number,col:number,y=tread+.021) {
  const w=h*.5/Math.hypot(x-a,z-b),u=(x-a)*w,v=(z-b)*w
  g.g.face([[a-v,y,b+u],[x-v,y,z+u],[x+v,y,z-u],[a+v,y,b-u]],coat(col),Y)
}

// Insets use an angled bezel, a ribbed thermal bed and two independently
// sealed lenses. The lamp top is flush to within the wear layer.
function socket(g:Works,amber:boolean,fine:boolean) {
  const tint=amber?tile.orange:tile.ice
  if(fine){
    const start=g.g.pos.length
    milled(g.g,metal.satin(),[0,0,.0033],.72,1.66,.023,.109,.008)
    milled(g.g,metal.elastic(),[0,0,.015],.544,1.49,.021,.084,.006)
    for(const a of sides){
      milled(g.g,metal.turned(),[0,.349*a,.027],.437,.598,.019,.057,.006)
      for(const b of sides)captive(g.g,[a*.277,b*.694,.0148],.026)
    }
    for(const q of [g.g.pos,g.g.norm])for(let i=start;i<q.length;i+=3){
      const y=q[i+1]
      q[i+1]=q[i+2]
      q[i+2]=-y
    }
  }else{
    slab(g,steel,[0,.008,0],[.72,.021,1.66],.108)
    slab(g,night,[0,.02,0],[.546,.012,1.49],.08)
  }
  for(const s of sides)g.roof(tint,0,.037,s*.35,.367,.493)
}

// A capital table is set out from three survey references. A standard
// centreline recovery spot remains available when a large vessel is absent.
// No raised clamps or fittings intrude into the shared landing envelope.
function elevator(g:Works,c:Capital,p:Paint){
  const a=c.u-48, b=c.v-66, polar=c.leaves===3
  const hot=polar?0xe19a53:0xebad63
  course(g,carbon,[0,0,0],[-57,a-38,b-38,61],[-27,a-3,b-3,62],[-8,a-3,b-3,58])
  slab(g,p.inset,[0,-8.1,0],[a*2,8.74,b*2],58)
  slab(g,night,[0,-3.63,0],[a*2-6,2.9,b*2-6],58)
  course(g,polar?0x676e70:0x685e55,[0,0,0],[-2.85,a,b,58],[-.62,a,b,58],[tread,a-.8,b-.8,58])
  const stripe=polar?0xa6b1b1:0xb7ab9e
  for(const s of sides){
    // Energy rail below the edge of the platen, and impact bearing races.
    for(let k=-2;k<=2;k++){
      const z=k*.376*b
      g.box(steel,[s*(a-14),-26,z],[43,24,68],4)
      g.box(p.stripe,[s*(a+6),-24,z],[4,21,58],1)
      for(const u of [-16,16]){
        g.pipe(aluminium,[s*(a-27),-174,z+u],[s*(a-27),-27,z+u],12.4,20)
        g.pipe(steel,[s*(a-27),-49,z+u],[s*(a-27),-24,z+u],14,20)
      }
    }
    for(const r of [11,16]){
      const d=r===11?3.2:1.18
      line(g,s*(a-r),-b+72,s*(a-r),b-72,d,stripe)
      line(g,-a+72,s*(b-r),a-72,s*(b-r),d,stripe)
      for(const t of sides)line(g,s*(a-r),t*(b-72),s*(a-72),t*(b-r),d,stripe)
    }
    for(let u=-4;u<=4;u++){
      const z=(b-106)*u/4
      for(const n of [-1,1]){
        const x=s*(a-80)
        line(g,x,z+n*36,x-s*44,z+n*36,3.37,cream)
        line(g,x-s*44,z+n*36,x-s*73,z+n*22,3.37,cream)
      }
      ink(g,[s*(a-45),.067,z],X,Z,29,103,carbon)
      number(g,u+5,[s*(a-45),.092,z],Z,[-1,0,0],14.3,hot)
    }
    // Converging taxi strokes. Discontinuous near the pit lights and
    // extraction lines. Horizontal clearance is common to all decks.
    for(let i=0;i<14;i++){
      const z=(b-152)*i/14+96
      ink(g,[0,.054,z*s],X,Z,1.32,(b-152)/24,stripe)
      for(const t of sides){
        const r=i%5===0
        ink(g,[t*(32.5-(r?3:0)),.039,s*z],X,Z,r?15:8.7,1.13,cream)
      }
    }
    number(g,4,[0,.066,s*61.2],X,Z,21,cream)
    for(const t of sides){
      const u=t*36.5, v=s*42.5
      line(g,u,11*s,u,s*33.5,1.76,cream)
      line(g,16*t,v,27.5*t,v,1.76,cream)
      line(g,u,s*33.32,27.32*t,v,1.76,cream)
      line(g,31*t,s*26.5,31*t,31*s,.91,hot)
      line(g,31*t,31*s,26.5*t,31*s,.91,hot)
      line(g,22.5*t,s*4,22.5*t,s*12,.67,stripe)
      line(g,10*t,s*22.5,17*t,s*22.5,.67,stripe)
      line(g,17*t,s*22.5,22.5*t,s*17,.67,stripe)
      for(let k=0;k<3;k++)line(g,t*5.3,s*(29.1+k*2.28),t*.47,s*(31.07+k*2.28),1.17,hot)
      for(let i=0;i<7;i++)line(g,u+t*9.1,s*(7+4.52*i),u+t*13.6,s*(9+4.52*i),.94,hot)
      line(g,t*65,s*11,t*65,s*(b-86),1.4,hot)
    }
    for(const k of [-2,-1,0,1,2]){
      ink(g,[s*32,.057,k*1.6],X,Z,8,.56,stripe)
    }
    ink(g,[0,.058,s*18.4],X,Z,1.074,8.3,hot)
  }
}

export function transport(yard:Yard,name:string,c:Capital,p:Paint,lift:Motion) {
  yard.motion(name+'recovery table',g=>g.heatedFloor(()=>elevator(g,c,p)),lift)
  const spots:Motion[]=[],runners:Motion[]=[]
  for(const s of sides) {
    for(let k=-9;k<=9;k++) {
      const at=(dx:number,dz:number):Motion=>time=>[c.x+dx,lift(time)[1]+tread,c.z+dz]
      spots.push(at(s*41.5,19*k))
      runners.push(at(s*69,47*k),at(s*(c.u-78),54*k))
    }
  }
  for(const amber of [false,true]) {
    const id=name+(amber?'utility':'lead-in')
    yard.motion(id,g=>{
      g.heatedFloor(()=>socket(g,amber,false))
      g.lamp([0,.051,0],amber?0xff9845:ice,amber?.61:.74)
    },...(amber?runners:spots))
    yard.detail(id,g=>g.heatedFloor(()=>socket(g,amber,true)),97)
  }
}
