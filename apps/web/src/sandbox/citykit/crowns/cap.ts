import { type V, type Coating, Y, sub, add, mul, dot, unit } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { folded, seal, charcoal, zinc, cast, copper, steel } from '../crown/shop'
import { hatch } from '../crown/service'
import { type Yard, seat, traverse } from './bench'

// These fields sit below the two obstruction lamps, not on their datum.
// Slopes in the flashing drain into the low centre of each tray. The
// straight maintenance road crosses between the two banks on solid deck.
function wet(a:Yard,x:number,y:number,z:number,w:number,d:number,sign:number){
  const {block,lod,near}=a
  const h=y+.456
  seat(a,seal,x,y,z,w,d,.456)
  const channels=a.site.id===0?3:2
  const n=lod?channels:1,step=(d-1.13)/n
  const pond=metal.enamel(0x28484e)
  for(let k=0;k<n;k++){
    const u=z+(k+.5-n*.5)*step
    block(k===1?cast:pond,x,h+.049,u,w-1.29,.155,step-.541)
    if(!lod)continue
    block(zinc,x,h+.116,u-sign*step*.5,w-.716,.397,.391)
    if(near){
      const bays=Math.ceil(w/11.73)
      for(let j=1;j<bays;j++)
        block(charcoal,x+w*(j/bays-.5),h+.118,u,.175,.168,step-.758)
    }
  }
  if(!lod)return
  const q=x-sign*(w*.5-1.07)
  block(a.paint,q,h+.213,z,1.083,.642,d-1.96)
  if(near)for(const s of [-1,1])
    block(copper,q+s*.301,h+.536,z,.191,.113,d-2.817)
}

function cold(a:Yard,x:number,y:number,z:number,w:number,d:number,sign:number){
  const {block,lod,near,site:b}=a
  const m=w*.5
  // The insulated skin lands beyond the return duct. Meltwater can
  // leave the lowered seam through the heated gap at the end of the run.
  folded(a,x-m,x+m,[
    [z-d*.5,y-.072,b.frame],[z-d*.5,y+.59,b.rib],
    [z-d*.5+.52,y+1.11,b.shell],[z+d*.5-.63,y+1.11,b.rib],
    [z+d*.5,y+.48,b.dark],[z+d*.5,y-.072,b.frame],
  ],b.frame)
  if(!lod)return
  block(b.frame,x,y+1.127,z+sign*d*.32,w-.61,.228,.944)
  block(zinc,x,y+1.116,z-sign*d*.24,w-.87,.335,1.024)
  const bays=Math.ceil(w/(near?7.61:13.9))
  for(let j=1;j<bays;j++){
    const u=x+w*(j/bays-.5)
    block(j%4?b.rib:b.flank,u,y+1.135,z,j%4?.29:.613,.178,d-1.581)
    if(near&&!(j%3))block(b.trim,u,y+1.222,z+sign*d*.233,.961,.149,1.277)
  }
}

function dry(a:Yard,x:number,y:number,z:number,w:number,d:number,sign:number){
  const {block,lod,near,site:b}=a
  // Cool-roof panels on standoffs leave a dark, through-vented gap at
  // both eaves. The sacrificial outside noses key into full-height clips.
  seat(a,b.dark,x,y,z,w-2.71,d-2.432,.696)
  const n=lod?Math.max(2,Math.floor(w/13.92)):1
  const step=w/n
  for(let j=0;j<n;j++){
    const u=x+(j+.5-n*.5)*step
    block(j%4===3?a.paint:b.shell,u,y+.729,z,step-.597,.327,d)
    if(!lod)continue
    block(b.frame,u,y+.875,z+sign*(d*.5-.54),step-.881,.31,.782)
    if(near)for(const q of [-1,1]){
      block(zinc,u+q*step*.318,y+.912,z,.32,.162,d-3.19)
      block(b.trim,u+q*step*.318,y+.883,z-sign*(d*.5-.643),1.466,.193,.874)
    }
  }
}

// Adjacent returns meet at their bisectors. There is no doubly drawn
// patch at the inside of a 45 degree turn, even on the large corner.
function curb(a:Yard,points:V[],w:number,h:number,shift:number,m:Coating){
  const n=points.map((v,i):V=>{
    const [x,,z]=sub(points[(i+1)%8],v)
    return unit([z,0,-x])
  })
  const ring=points.map((p,i)=>{
    const u=n[i],v=n[(i+7)%8],d=mul(add(u,v),w*.5/(1+dot(u,v)))
    const b=add(p,[0,shift-h*.5,0]),t=add(p,[0,shift+h*.5,0])
    return [add(b,d),add(t,d),sub(t,d),sub(b,d)]
  })
  for(let i=0;i<8;i++){
    const l=ring[i],r=ring[(i+1)%8]
    a.g.face([l[0],l[1],r[1],r[0]],m,n[i])
    a.g.face([l[1],l[2],r[2],r[1]],i%2?zinc:m,Y)
    a.g.face([l[2],l[3],r[3],r[2]],m,mul(n[i],-1))
  }
}

// All dimensions are copied from the surveyed top ring of core() or
// gallery(). Leave a clear aisle along the line of the two projector
// posts. Only their existing lenses reach the published height.
export function cap(a:Yard,x:number,z:number,w:number,d:number,k:number,post:number){
  const {site:b,block,lod,near}=a
  const y=a.h-2,h=y+.271
  const u=w-1.84,v=d-1.84
  const ends:V[]=[
    [x-u+k,h,z-v],[x+u-k,h,z-v],[x+u,h,z-v+k],[x+u,h,z+v-k],
    [x+u-k,h,z+v],[x-u+k,h,z+v],[x-u,h,z+v-k],[x-u,h,z-v+k],
  ]
  curb(a,ends,1.14,.725,0,b.flank)
  if(lod)curb(a,ends,.741,.177,.393,b.dark)
  traverse(a,x,y,z+4.52,2*(w-7),4.286)
  const field=a.cold?cold:a.hot?dry:wet
  const reach=w-k-5.366
  const joint=b.id===0?-14:b.id===5?24.71:9.39
  for(const s of [-1,1]){
    // The large dock is a double-bay shop. Its roof lid lifts in four
    // pieces from the main hoist. The exchange has separate wet banks.
    const part=b.id===5?4:s===1?2:3
    const left=x-reach,right=x+reach
    const inner=s===1?10:6,outer=d-5.71
    for(let i=0;i<part;i++){
      const a0=i===0?left:i===part/2?x+joint:left+(right-left)*i/part
      const a1=i===part-1?right:i+1===part/2?x+joint:left+(right-left)*(i+1)/part
      field(a,(a0+a1)*.5,y,z+s*(inner+outer)*.5,a1-a0-2.214,outer-inner,s)
    }
    if(!lod)continue
    // The beacon feeder stops at the covered curb, leaving the
    // projector's origin and optical datum clear at every LOD.
    const q=x+s*post
    seat(a,b.dark,q,y,z+1.895,2.04,1.004,.171)
    block(b.trim,q,y+.167,z+1.896,.673,.14,.811)
    if(near){
      const count=Math.ceil(reach/18)
      for(let j=0;j<count;j++){
        const xp=x+s*reach*(j+.48)/count
        block(charcoal,xp,y+.671,z+v,1.147,.292,1.02)
        block(steel,xp,y+.826,z+v,.136,.091,.73)
      }
    }
  }
  if(lod){
    hatch(a,x+joint,z+.409,y-.041,6.279,2.725,b.flank,.511)
    if(near){
      const end=x+joint+4.941
      block(a.paint,end,y+.28,z+.677,2.133,.786,2.762)
      block(seal,end,y+.669,z+.677,1.841,.235,2.436)
      for(const i of [-1,0,1])block(steel,end,y+.803,z+.677+i*.784,1.731,.252,.217)
    }
  }
}
