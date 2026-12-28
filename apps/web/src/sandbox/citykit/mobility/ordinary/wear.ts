import { roll } from '../abrasion/places'
import { resurface } from '../abrasion/course'
import { type Coating, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { first,pitch } from '../../../urban/motorways/timetable'
import { type Shop, amber, boot, edge, mill, tape, white, zinc } from './steel'

const tar=metal.asphalt(0x383d40)
const path=metal.wheelpath(0x34393c)
const newTar=metal.asphalt(0x2d3134)
const coal=metal.elastic(0x26292a)
const straw=metal.stripe(0xc99438)
const bone=metal.stripe(0xe3ded1)
const grate=metal.grate(0x434742)

// A raised ceramic lens, flanked by two tapered snowplough skids.
// The lens is passive retroreflective stock. Daylight never switches
// on the roadside electric circuits to illuminate lane paint.
function stud(a:Shop,x:number,z:number,centre=false){
  const {t,s,side,fine,ice}=a
  const y=ice?.013:.019
  const shell=ice?zinc:mill
  const p=(u:number,h:number,v:number):V=>side(x+s*u,h,z+v)
  const r=.058
  t.loft(shell,[
    [-.097,.004,r,.002,0],[-.059,y,r,.006,y-.004],
    [.059,y,r,.006,y-.004],[.097,.004,r,.002,0],
  ],side(x,0,z))
  const d=-.071
  t.box(centre?amber:white,p(d,y,.001),[.023,.019,.071])
  if(!fine)return
  for(const q of [-1,1])t.box(edge,p(0,y-.001,q*.046),[.149,2*y+.004,.014])
}

// Flush inlays share every edge with the wearing course. Complete
// transverse thermal joints align when a chord is stretched or sheared.
export function wearing(a:Shop,merge:boolean,repair:boolean){
  const {t,s,mid,fine,ice,dry,side}=a
  let edge=.44
  const field=(to:number,paint:Coating)=>{
    a.line(paint,edge,0,to,0)
    edge=to
  }
  type Put=(u:number,m:Coating)=>void
  const pieces=(to:number,draw:(put:Put)=>void)=>{
    let l=-18
    draw((r,m)=>{
      a.inlay(m,l,r,edge,to)
      l=r
    })
    edge=to
  }
  // A split joint crossing the wheel paths runs through the asphalt
  // only. Paint and drain covers remain on their own material sheet.
  const road=(to:number,m:Coating=tar)=>{
    if(!fine)return field(to,m)
    pieces(to,put=>{
      put(-17.926,m)
      put(-17.887,mill)
      put(-17.813,coal)
      put(-17.779,zinc)
      if(repair&&edge>10.1){
        put(-7.77,m)
        put(7.89,newTar)
      }
      put(18,m)
    })
  }
  road(.597)
  field(.763,straw)
  const event=a.event
  const worn=event?(event.damage==='dent'?2:Math.floor(roll(event.seed,8)*3)):-1
  for(let k=0;k<3;k++){
    const center=first+k*pitch
    if(event&&k===worn){
      const next=k===2?11.749:center+.5*pitch-.074
      // Keep the steel bridge joint continuous across the repaired lane.
      if(fine){
        a.inlay(tar,-18,-17.926,edge,next)
        a.inlay(mill,-17.926,-17.887,edge,next)
        a.inlay(coal,-17.887,-17.813,edge,next)
        a.inlay(zinc,-17.813,-17.779,edge,next)
      }
      resurface(t,event,fine,center,fine?-17.779:-18,18,edge,next,tar,path,.84,.235,dry,a.curve)
      edge=next
    }else if(fine)for(const d of [-.84,.84]){
      road(center+d-.235)
      road(center+d+.235,path)
    }
    if(k===2)continue
    const line=center+.5*pitch
    if(k!==worn)road(line-.074)
    pieces(line+.074,put=>{
      for(const x of [-12,0,12]){
        put(x-1.82,tar)
        put(x+1.82,bone)
        if(mid)stud(a,x+s*2.211,line)
      }
      put(18,tar)
    })
  }
  if(merge){
    road(12.4)
    return
  }
  if(worn!==2)road(11.749)
  field(11.931,bone)
  if(mid){
    pieces(12.071,put=>{
      for(let x=-15;x<=15;x+=3){
        put(x-.23,tar)
        put(x+.23,repair?amber:dry?coal:newTar)
      }
      put(18,tar)
    })
    // A recessed collection channel, with climate-specific intervals
    // between heated drains, open basket slots or bonded dust traps.
    pieces(12.301,put=>{
      const n=fine?(ice?2:dry?4:7):1
      const span=ice?1.42:dry?.876:1.12
      for(const x of [-16,-8,0,8,16]){
        const lo=x-span*.5,step=span/n
        put(lo,coal)
        for(let i=0;i<n;i++){
          put(lo+step*(i+.173),zinc)
          put(lo+step*(i+.826),ice?grate:boot)
          put(lo+step*(i+1),mill)
        }
      }
      put(18,coal)
    })
    if(fine)for(const x of [-12,0,12]){
      stud(a,x,.519,true)
      t.box(tape,side(x,.004,11.984),[.178,.016,.092])
    }
  }
  field(12.38,tar)
}
