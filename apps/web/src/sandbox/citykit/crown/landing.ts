import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'
import { type Shop, zinc, cast, steel, iron, seal, charcoal, copper } from './shop'

export type Landing = {
  medical: boolean
  x: number
  z: number
  width: number
  depth: number
  cut: number
  field: number
  gate: number
  track: number
}

const treads=[
  metal.grit(0x535958),metal.grit(0x575955),metal.grit(0x666861),metal.grit(0x565957),
  metal.grit(0x514f4c),metal.grit(0x5c605e),metal.grit(0x4e5152),
]
const salt=metal.grit(0x8c908c)
const clay=metal.grit(0x766454)
const peat=metal.grit(0x434949)
const hazard=metal.stripe(0xc3944f)
const wash=metal.stripe(0xb6b6a3)
const mica=metal.ceramic(0x778289)

// Ground service equipment uses the same flat datum as the touchdown
// field. Build the inlaid wear strips from faces sharing an edge. Adding
// another sheet on top would flicker at approach distance and raise the
// surveyed deck height.
export function paving(a:Shop,d:Landing) {
  const { g, at, h }=a
  return (m:Coating,l:number,r:number,b:number,f:number)=>{
    const x=d.x,z=d.z
    g.face([at(l+x,h,b+z),at(r+x,h,b+z),at(r+x,h,f+z),at(l+x,h,f+z)],m,Y)
  }
}

function apron(a:Shop,d:Landing) {
  const { g, at, h, near, cold, hot }=a
  const { x, z, width, depth, cut, field:k, medical }=d
  const danger=medical?wash:hazard
  function ring(inset:number){
    const u=width*.5-inset,v=depth*.5-inset,c=cut-(2-Math.SQRT2)*inset
    return [at(x+u,h,z+v-c),at(x+u-c,h,z+v),at(x-u+c,h,z+v),at(x-u,h,z+v-c),
      at(x-u,h,z-v+c),at(x-u+c,h,z-v),at(x+u-c,h,z-v),at(x+u,h,z-v+c)]
  }
  // Each sector has one removable grate, one recessed handling stripe
  // and an outer steel return. The corner sectors are cut at 45 degrees.
  const rim=medical?1.124:.743
  const bands:[number,Coating][] = near ?
    [[.074,steel],[.132,iron],[.333,hot?clay:cold?mica:cast],[.415,seal],[.768,danger],
      [.843,iron],[1,cold?mica:zinc]] : [[.322,iron],[.763,danger],[1,cast]]
  const mix=(p:V,q:V,t:number):V=>[p[0]+(q[0]-p[0])*t,h,p[2]+(q[2]-p[2])*t]
  let outer=ring(0)
  for(const [pos,base] of bands){
    const inner=ring(pos*rim)
    for(let i=0;i<8;i++){
      const j=(i+1)%8, corner=i%2===0
      const l=outer[i],r=outer[j],u=inner[i],v=inner[j]
      const len=Math.hypot(l[0]-r[0],l[2]-r[2])
      const stripe=base===danger, drain=pos===.333
      const count=drain?Math.ceil(len/1.08):stripe?(corner&&near?7:corner?3:near?19:7):1
      // The left return meets the cargo table. Leave its gate open.
      let first=l,last=u
      for(let t=0;t<count;t++){
        const step=(t+1)/count, end=Math.abs(t+.5-count*.5)/count
        const p=t===count-1?r:mix(l,r,step)
        const q=t===count-1?v:mix(u,v,step+(stripe&&near?.208/count:0))
        let m=base
        if(stripe){
          if(i===3&&end*len<d.gate*.55)m=iron
          else if(corner)m=t%2?charcoal:danger
          else if(end<.334)m=t%4===2?danger:cold?mica:hot?clay:peat
        }
        if(drain)m=t%5===0?metal.grate():t%4===2?charcoal:base
        g.face([first,p,q,last],m,Y)
        first=p
        last=q
      }
    }
    outer=inner
  }
  const plate=[at(x+k,h,z+k),at(x-k,h,z+k),at(x-k,h,z-k),at(x+k,h,z-k)]
  for(let i=0;i<4;i++) {
    const j=(i+1)%4,l=2*i,r=l+1
    const angle=medical?a.seam:i%2?cast:peat
    g.face([outer[l],outer[r],plate[i]],angle,Y)
    g.face([outer[r],outer[(r+1)%8],plate[j],plate[i]],hot?clay:iron,Y)
  }
}

// Replaceable plates have opposite clipped corners to key against a
// neighbouring plate. Retention sockets on the two long edges are flush.
function shield(a:Shop,d:Landing,tile:ReturnType<typeof paving>,m:Coating,
  l:number,r:number,b:number,f:number,tag:number,active:boolean) {
  const { x,z }=d
  const w=r-l,depth=f-b
  const c=Math.min(a.cold?.27:a.hot?.419:.333,depth*.29,w*.21)
  const p=(u:number,v:number)=>a.at(x+u,a.h,z+v)
  const detail=tag%4===2
  const dog=tag%3===1?zinc:iron
  a.g.face([p(l,b),p(l+c,b),p(l,b+c)],dog,Y)
  a.g.face([p(r,f),p(r-c,f),p(r,f-c)],detail?a.band:charcoal,Y)
  a.g.face([p(l,b+c),p(l+c,b),p(l+c,f),p(l,f)],m,Y)
  a.g.face([p(r,b),p(r,f-c),p(r-c,f),p(r-c,b)],m,Y)
  l+=c
  r-=c
  if(!active){
    tile(m,l,r,b,f)
    return
  }
  const y=b+depth*(d.medical?.621:.365),h=Math.min(.239,.153*depth)
  tile(m,l,r,b,y-h)
  tile(m,l,r,y+h,f)
  tile(iron,l,r,y-h,y-.57*h)
  tile(iron,l,r,y+.57*h,y+h)
  const count=d.medical?3:6
  const line=a.cold?copper:a.hot?iron:cast
  const cap=a.cold?mica:a.hot?hazard:wash
  for(let j=0;j<count;j++){
    const c=l+(r-l)*j/count,e=l+(r-l)*(j+1)/count
    tile(j%2?line:detail?a.band:zinc,c,e-(e-c)*.21,y-.57*h,y+.57*h)
    tile(j===0||j===count-1?cap:iron,e-(e-c)*.21,e,y-.57*h,y+.57*h)
  }
}

// The two wheel paths terminate together at the freight door. They are
// reusable strips, unlike the replaceable heat shields between them.
export function landing(a: Shop,d: Landing) {
  apron(a,d)
  const { medical, field:k, track }=d
  const { cold, hot, near }=a
  const tile=paving(a,d)
  const lane=medical?.174:.212, seam=.036
  const n=near?(medical?6:4):medical?4:3
  const shields=near?(medical?5:4):3
  function strip(b:number,f:number,seed:number,panels:number) {
    const pitch=(f-b)/panels
    for(let j=0;j<panels;j++){
      const z=b+j*pitch, high=z+pitch
      const row=j+seed
      const count=near&&row%4===2&&hot?n+1:n
      const length=2*k/count
      for(let i=0;i<count;i++){
        const x=-k+i*length
        const m=((row+1)*11+i*23+i*row+a.index)%43
        const zone=hot?i===0||i===count-1:cold?j===0||j===panels-1:j%3===1
        const coat=zone?cold?mica:hot?clay:peat:m%13===5?hot?clay:cold?salt:peat:treads[m%7]
        if(near)shield(a,d,tile,coat,x,x+length-seam,z,high-seam,m,
          medical?cold?(j===1||j===panels-2)&&panels>2:zone:i===1||i===count-2)
        else tile(coat,x,x+length-seam,z,high-seam)
        tile(m%5===2?zinc:charcoal,x+length-seam,x+length,z,high-seam)
      }
      tile(row%5===1?zinc:charcoal,-k,k,high-seam,high)
    }
  }
  strip(-k,-track-lane,0,shields)
  strip(-track+lane,track-lane,shields,near?2:1)
  strip(track+lane,k,shields+1,shields)
  for(const s of [-1,1]){
    const z=s*track,last=k*.327
    tile(medical?mica:hazard,-k,last,z-lane,z-lane*.55)
    tile(medical?a.band:iron,-k,last,z+lane*.55,z+lane)
    tile(peat,last,k,z-lane,z+lane)
    const count=near?(medical?17:13):3,run=(last+k)/count
    for(let i=0;i<count;i++){
      const u=-k+i*run
      const m=i===count-1?hazard:i%5===1?cast:cold?mica:zinc
      tile(m,u,u+run*.89,z-lane*.55,z+lane*.55)
      tile(seal,u+run*.89,u+run,z-lane*.55,z+lane*.55)
    }
  }
}
