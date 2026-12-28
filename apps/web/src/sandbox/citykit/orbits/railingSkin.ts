import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import type { V, Coating } from '../../vessel/geometry'
import { roll } from '../mobility/abrasion/places'
import type { Fairing } from './fairing'

// A heat of steel turns up in more than one pressing. Keep the same
// finish across a section, including the lower drawings at distance.
const galvanised=[metal.satin(0x8d9897),metal.satin(0x7d8584),metal.satin(0x939a98)]
const fired=[metal.enamel(0xc2caca),metal.enamel(0xb2bbba),metal.ceramic(0xd5d8d4)]
const ferric=[metal.enamel(0x8b4833),metal.enamel(0x774130),metal.satin(0x825744)]
const zinc=metal.turned(0xb9bab0),rain=metal.grit(0x646d6c),rub=metal.carbon(0x3a3f41)
const frost=metal.grit(0xd8dcd6),brine=metal.grit(0x909c9f),rime=metal.ceramic(0xe9ebe4)
const sand=metal.satin(0xb29472),primer=metal.grit(0x603b2c),iron=metal.carbon(0x534d43)

export function finishRail(theme:PortTheme,seed:number):Coating{
  const k=roll(seed,822)
  return (theme==='badlands'?ferric:theme==='ice'?fired:galvanised)[k<.58?0:k<.88?1:2]
}

type Part=[number,number,Coating]
type Scar={start:number,end:number,field:[number,number][],base:Coating,edge:Coating}
function weather(theme:PortTheme,seed:number,start:number,end:number):Scar{
  const r=(i:number)=>roll(seed,i)
  const ice=theme==='ice',dry=theme==='badlands'
  // Wind-blown deposits collect on the upper lip of an ice shield.
  // Sand strips the exposed leading fold. On galvanised channel the
  // bright centre of an old rub fades first at each end of the streak.
  const size=(ice?.5:dry?.37:.23)*(.6+.73*r(24))
  const mid=ice?.79:dry?.284+.277*r(41):.392+.181*r(42)
  const field:[number,number][]=[.116,.626,1,.71,.127].map((d,i)=>{
    const centre=mid+.102*(r(i)-.5)+(ice?.11:dry?-.06:0)*(i-2)*.5
    return [Math.max(.012,centre-.5*d*size),Math.min(.988,centre+.5*d*size)]
  })
  return {start,end,field,
    base:ice?(r(2)<.75?brine:frost):dry?(r(2)<.6?primer:iron):(r(2)<.76?rain:rub),
    edge:ice?(r(5)<.59?frost:rime):dry?(r(5)<.74?sand:zinc):zinc}
}

// Recut the actual traffic face. A painted overlay would flicker at
// driver height and stand proud of the steel across a change of slope.
// Subdivide the installed strip at both the curved fairing cuts and
// the ends of each scuff, never projecting through the other folds.
export function weatherFace(kit:Works,work:Fairing,theme:PortTheme,key:number,
                            s:number,length:number,l:number,r:number,
                            begin:Part,end:Part,stock:Coating,hint:V){
  const w=s*begin[0],v=s*end[0],y=begin[1],h=end[1]
  const line=(a:number,b:number)=>work.face(stock,w,y,v,h,hint,a,b)
  const lengthHere=length*(r-l)
  if(lengthHere<3.65){line(l,r);return}
  const n=Math.ceil(lengthHere/10.9),dry=theme==='badlands'
  const rate=dry?.69:theme==='ice'?.53:.388
  const events:Scar[]=[]
  for(let i=0;i<n;i++){
    const seed=key^Math.imul(1+i+Math.round(l*length),0x1c4ba3d)
    if(roll(seed,31)>rate)continue
    const extent=Math.min(lengthHere/n*.63,(dry?1.29:.734)*(.46+1.23*roll(seed,32)))
    const f=l+i*(r-l)/n+(lengthHere/n-extent)*(.13+.74*roll(seed,33))/length
    events.push(weather(theme,seed,f,f+extent/length))
  }
  if(!events.length){line(l,r);return}
  let pen=l
  for(const {start,end,field,base,edge} of events){
    line(pen,start)
    pen=end
    const slice=(f:number,lower:number,upper:number)=>{
      const p=work.position(f,w,y),q=work.position(f,v,h)
      const at=(t:number):V=>[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1]),p[2]+t*(q[2]-p[2])]
      return [p,at(lower),at(.622*lower+.378*upper),at(upper),q]
    }
    const ink=[stock,base,edge,stock]
    for(let i=1;i<field.length;i++){
      const f=start+(end-start)*(i-1)/4,b=start+(end-start)*i/4
      const [low,high]=field[i-1],[lo,hi]=field[i]
      const row=(t:number)=>slice(t,low+(lo-low)*(t-f)/(b-f),high+(hi-high)*(t-f)/(b-f))
      work.intervals(f,b,(u,v)=>{
        const p=row(u),q=row(v)
        for(let k=0;k<4;k++)kit.g.face([p[k],q[k],q[k+1],p[k+1]],ink[k],hint)
      })
    }
  }
  line(pen,r)
}
