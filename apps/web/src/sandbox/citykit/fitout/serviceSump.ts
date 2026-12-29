import type { Site } from '../../urban/fronts/site'
import { metal } from '../../port/metalwork'
import { type Coating, type V, Y } from '../../vessel/geometry'

const tar=metal.elastic(0x272724),shadow=metal.carbon(0x282827)
const tin=metal.turned(0xa8a591),pad=metal.elastic(0x424848)
const cheek=metal.enamel(0x664838),copper=metal.turned(0x957142)
const blade=metal.satin(0x4a4e4d),step=metal.satin(0x837353)
const grip=metal.satin(0x6a797e),clay=metal.ceramic(0xa44f36)
const bisque=metal.ceramic(0xca9864),floor=4.132

// Fill the cut with load-bearing trestles and open V drains. The tops,
// valleys and flashings jointly replace one floor tile, with no hidden
// face behind the slits. Along X, distance increases towards the wall.
export function serviceSump(b:Site,start:number,near:number,far:number,stock:Coating){
  const {t,ice}=b
  const kiln=b.id===9
  const level=kiln?.02:.019
  const at=(x:number,z:number,h=level):V=>[-x,h,z]
  const flat=(m:Coating,p:V,q:V,r:V,s:V)=>t.face([p,q,r,s],m,Y)
  const bank=(x:number,u:number,a:number,c:number)=>
    flat(stock,at(x,a),at(u,a),at(u,c),at(x,c))
  let l=ice?3.397:3.246,r=ice?3.941:4.031
  let a=near+(ice?.237:.082),c=far-(ice?.237:.091),h=level
  bank(start,l,near,far)
  bank(r,floor,near,far)
  bank(l,r,near,a)
  bank(l,r,c,far)
  function ring(m:Coating,width:number,y:number){
    const u=l+width,v=r-width,d=a+width,e=c-width
    flat(m,at(l,a,h),at(r,a,h),at(v,d,y),at(u,d,y))
    flat(m,at(r,a,h),at(r,c,h),at(v,e,y),at(v,d,y))
    flat(m,at(r,c,h),at(l,c,h),at(u,e,y),at(v,e,y))
    flat(m,at(l,c,h),at(l,a,h),at(u,d,y),at(u,e,y))
    a=d;c=e;l=u;r=v;h=y
  }
  ring(tar,.014,.011)
  ring(ice?grip:tin,.009,level-.0004)
  ring(ice?pad:kiln?cheek:copper,.047,level-.0007)
  ring(shadow,.013,.009)
  ring(ice?tin:kiln?blade:step,.011,level-.001)
  const pitch=(c-a)/(ice?7:kiln?6:5)
  const deck=ice?grip:kiln?blade:step
  const g=ice?.013:kiln?.019:.016
  const depth=ice?.011:.006
  // Only the workshop strainers catch broken glaze. Shards occupy the
  // channel rather than hovering above it or sticking through a shoe.
  function chips(z:number){
    const ridge=(x:number,y:number)=>at(x,z,y)
    const p=[l,l+.147,l+.192,l+.216,l+.258,r]
    const heights=[depth,depth,h-.002,h-.004,depth,depth]
    for(let i=0;i+1<p.length;i++)for(const k of [-1,1]){
      const A=at(p[i],z+k*g,h),B=at(p[i+1],z+k*g,h)
      const C=ridge(p[i+1],heights[i+1]),D=ridge(p[i],heights[i])
      const material=i===0||i===4?k===1?shadow:tar:i===2?bisque:clay
      t.face([A,B,C],material,Y)
      t.face([A,C,D],i===2?clay:material,Y)
    }
  }
  function throat(x:number,xx:number,z:number,zz:number){
    flat(shadow,at(x,z-g,h),at(xx,zz-g,h),at(xx,zz,depth),at(x,z,depth))
    flat(ice?tin:kiln?tar:copper,at(x,z,depth),at(xx,zz,depth),at(xx,zz+g,h),at(x,z+g,h))
  }
  // A two-sided bronze fishbone ferrule seats the condensate return.
  // The workshop screen is flat across the rail. In Frost narrow,
  // insulated contacts carry melt water to the heated central throat.
  const bend=ice||kiln?0:.183,x=(l+r)*.5
  let rear=a,crest=a
  for(let i=1;i<=(ice?7:kiln?6:5);i++){
    const last=i===(ice?7:kiln?6:5)
    const z=last?c:a+pitch*i
    const face=last?z:z-g
    if(bend){
      const tip=last?face:face+bend
      flat(deck,at(l,rear,h),at(x,crest,h),at(x,tip,h),at(l,face,h))
      flat(deck,at(x,crest,h),at(r,rear,h),at(r,face,h),at(x,tip,h))
      if(!last){
        throat(l,x,z,z+bend)
        throat(x,r,z+bend,z)
      }
    }else{
      flat(deck,at(l,rear,h),at(r,rear,h),at(r,face,h),at(l,face,h))
      if(!last){
        if(kiln&&!ice&&i===2)chips(z)
        else throat(l,r,z,z)
      }
    }
    if(last)break
    for(const v of [l,r])t.face([at(v,z-g,h),at(v,z,depth),at(v,z+g,h)],shadow,[v===l?-1:1,0,0])
    rear=z+g
    crest=rear+bend
  }
}
