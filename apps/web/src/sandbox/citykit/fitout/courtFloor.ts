import { metal } from '../../port/metalwork'
import { type Coating, type Shell, type V, Y } from '../../vessel/geometry'
import { mix } from '../../urban/pavement/surface'
import type { Site } from '../../urban/fronts/site'
import { serviceSump } from './serviceSump'
import { hands } from './supportsKit'

// The original ward walk is continuous at Y=0. A brass-bound topping
// runs between its two pairs of hold bars. All joints and inlays replace
// their host stone, with no decal coplanar with the walking surface.
const rim=4.132,level=.019,shoe=.307
const slate=metal.grit(0x424440),mastic=metal.grit(0x595344)
const dark=metal.carbon(0x383834),old=metal.satin(0x826646)
const worn=metal.satin(0xb18e59),flash=metal.turned(0xd4ad70)
const cove=metal.elastic(0x35332d),runner=metal.carbon(0x696860)

function bed(b:Site){
  const t:Shell=Object.create(b.t)
  const track=b.ice?0x51575b:b.dry?0x665141:0x4d4b44
  const dirt=b.ice?0xbabeb9:b.dry?0xb4936c:0x846b4c
  const grit=b.ice?0x8a928d:b.dry?0xa68c6a:0x8d8170
  const top=b.ice?0xc2c0ad:b.dry?0xc3af8e:0xbfb198
  const floor=(j:number,id:number)=>metal.grit(mix(grit,top,.226+.173*Math.sin(13.047*j+2.593*id)))
  const brick=metal.grit(b.ice?0x5e727a:b.dry?0x995b42:0x87543b)
  const stone=metal.grit(b.ice?0x4a5661:b.dry?0x686259:0x52665b)
  // The darker path from the rear entrance pulls toward the pass then
  // turns into the outer door. Near the wall, grit catches in the lip.
  t.vertex=(p,n,m,u,v)=>{
    const [x,,z]=p
    const side=Math.abs(x)
    const flow=.239*Math.sin(.673*z)-.447*Math.sin(.308*z)
    const peel=Math.sin(7.029*z+13.124*x)*.171+.147*Math.cos(21.037*z-3.195*x)
    const mark=Math.abs(Math.abs(x-flow)-.986)
    const pivot=Math.abs(Math.hypot(z-11.837,side-3.394)-1.605)
    const rub=Math.max(0,1-1.17*mark,1-1.73*pivot)*(.68+peel)
    const scuff=Math.min(1,Math.max(0,(side-3.287)*.96))*(.51+peel)
    const color=mix(mix(m[0],track,.04+.217*rub+.106*peel),dirt,.347*scuff)
    const rough=m[1]-.235*rub+.09*scuff+.055*peel
    return b.t.vertex(p,n,[color,Math.max(.176,Math.min(.93,rough)),m[2]],u,v)
  }
  // The outer edge of each bond follows its bay. The two 45-degree
  // mitres only occur where a passenger would turn to a counter.
  const band=(m:Coating,s:number,z:number,d:number,l:number,r:number,ll=l,rr=r,h=level,k=h)=>{
    const quad:V[]=[[s*l,h,z],[s*r,h,z],[s*rr,k,d],[s*ll,k,d]]
    t.face(quad,m,Y)
  }
  return {b,t,band,stone,brick,floor}
}
type Bed=ReturnType<typeof bed>

function flank(r:Bed,s:number,z:number,d:number,a:number,u:number,row:number){
  const {band,floor,stone,brick}=r
  const threshold=s<0?brick:stone
  const run=(stock:Coating,l:number,h:number)=>band(stock,s,z,d,a+l,a+h,u+l,u+h)
  const chipped=(row*7+s)%13===4
  const stop=a!==u
  // A white-metal divider follows the inside of the bronze wearing
  // strip. Shorter splices are dark where they were silver soldered.
  run(slate,0,.038)
  run(stop?flash:old,.038,.065)
  run(chipped?dark:threshold,.065,.211)
  run(dark,.211,.225)
  run(chipped?old:worn,.225,.277)
  if(s<0&&row===12){
    band(floor(row,2+s),s,z,d,a+.277,3.225,u+.277,3.225)
    serviceSump(r.b,3.225,z,d,threshold)
    return
  }
  band(floor(row,2+s),s,z,d,a+.277,3.574,u+.277,3.574)
  band(mastic,s,z,d,3.574,3.592)
  band(threshold,s,z,d,3.592,3.881)
  if(row===5||row===11||row===17||row===23){
    // Flush gripper slots on the four accessible edges. Round-ended
    // stock is kept off the path. Their dark throat is open at the top.
    const l=z+(d-z)*.228,h=d-(d-z)*.228
    band(stone,s,z,l,3.881,rim)
    band(stone,s,h,d,3.881,rim)
    band(old,s,l,h,3.881,3.92)
    band(cove,s,l+.061,h-.061,3.92,4.086)
    band(old,s,l,h,4.086,rim)
    for(const end of hands){
      const e=end<0?l:h
      const p=e-end*.026
      const q=e-end*.061
      // The stepped pull is recessed into the throat, not painted on.
      const x=s*3.92,w=s*4.086
      r.t.face([[x,level,e],[w,level,e],[w,level-.005,p],[x,level-.005,p]],runner,Y)
      r.t.face([[x,level-.005,p],[w,level-.005,p],[w,level,q],[x,level,q]],worn,Y)
      for(const side of hands){
        const edge=side<0?x:w
        r.t.face([[edge,level,e],[edge,level-.005,p],[edge,level,q]],dark,[-s*side,0,0])
      }
    }
  }else{
    band(dark,s,z,d,3.881,3.906)
    band(row%5===2?stone:slate,s,z,d,3.906,rim)
  }
}

function run(bed:Bed,z:number,d:number,i:number,ends:number[],shift:number[]){
  const {band,floor}=bed
  const center=i%4===1?.323:i%4===2?-.306:.061
  for(const s of hands){
    const k=s<0?0:1
    const a=ends[k],u=a+shift[k]
    const split=1.168+.128*((i+6+s)%3)
    const l=center*s+.008
    const meal=floor(i,s),next=floor(i,s*2)
    band(meal,s,z,d,l,split)
    band(mastic,s,z,d,split,split+.018)
    if(i===6&&s<0||i===19&&s>0){
      // Lost corner dressed back to the nearest saw cut.
      const x=split+.018,h=z+(d-z)*.442
      const y=x+(a-x)*.58,p=a+(u-a)*.442
      band(next,s,z,h,x,a,x,p)
      band(next,s,h,d,x,p,y,u)
      bed.t.face([[s*x,level,h],[s*y,level,d],[s*x,level,d]],slate,Y)
    }else band(next,s,z,d,split+.018,a,split+.018,u)
    flank(bed,s,z,d,a,u,i)
    ends[k]=u
  }
  band(mastic,1,z,d,center-.008,center+.008)
}

export function courtFloor(b:Site){
  const bedrock=bed(b)
  const z=b.back+3.296,v=b.front-3.296
  const ends=[2.52,2.39]
  const turns=new Map<number,number[]>([
    [3,[.54,0]],[6,[0,.603]],[9,[-.54,0]],[10,[0,-.603]],
    [13,[.54,0]],[16,[0,.603]],[18,[-.54,0]],[20,[0,-.603]],
    [22,[.54,.54]],[25,[-.54,-.54]],
  ])
  let a=z
  let extra=0
  for(const [x,w] of turns.values())extra+=Math.max(Math.abs(x),Math.abs(w))
  const step=(v-z-25*.012-extra)/(26-turns.size)
  const {band,t}=bedrock
  for(let i=0;i<26;i++){
    const shift=turns.get(i)
    const end=a+(shift?Math.max(Math.abs(shift[0]),Math.abs(shift[1])):step)
    run(bedrock,a,end,i,ends,shift??[0,0])
    if(i<25){
      const next=end+.012
      band(i===11||i===21?old:mastic,1,end,next,-rim,rim)
      a=next
    }
  }
  for(const s of hands){
    const u=s<0?z:v
    band(dark,1,u,u+shoe*s,-rim,rim,-rim,rim,level,0)
    for(const k of hands)t.face([[k*rim,0,u],[k*rim,level,u],[k*rim,0,u+s*shoe]],dark,[k,0,0])
    t.face([[s*rim,0,z],[s*rim,level,z],[s*rim,level,v],[s*rim,0,v]],dark,[s,0,0])
  }
}
