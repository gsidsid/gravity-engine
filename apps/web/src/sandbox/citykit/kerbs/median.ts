import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, Y } from '../../vessel/geometry'
import type { Lines } from '../../urban/pavement/lines'
import { hands, mix, palette, type Paint } from '../../urban/pavement/surface'
import { course } from '../../urban/pavement/finish'

export const shoes=[13.283,17.395] as const
const half=.247,rim=.144

// Through paint returns to the exact 66–200 mm bridge stripes. A white
// stop does not touch an amber divider. The 45° nose protects a pair of
// embedded reflectors rather than pinching the vehicle turning pocket.
export function median(d:Lines,p:Paint,edge:number,detail:boolean) {
  const dust=p===palette('badlands'),ice=p===palette('ice')
  const amber=mix(p.trim,p.paint,ice?.263:dust?.12:.193)
  if(edge<20.31){
    for(const s of hands)d.stroke([12.533,s*.133],[edge,s*.133],.134,p.trim)
    return
  }
  const a=12.461,b=17.971,c=20.31
  d.cut([[a,-.157],[a+.346,-.503],[b,-.503],[c,-.2],
    [c,.2],[b,.503],[a+.346,.503],[a,.157]],amber)
  d.cut([[a+.16,-.111],[a+.408,-.359],[b-.027,-.359],[c,-.066],
    [c,.066],[b-.027,.359],[a+.408,.359],[a+.16,.111]],mix(p.asphalt,p.seam,.62),course.traffic)
  for(const s of hands)d.stroke([c,s*.133],[edge,s*.133],.134,p.trim)
  for(const x of [14.232,15.317,16.402]){
    const paint=x===15.317?amber:mix(amber,p.asphalt,.196)
    // Breaks in the chevron drain melt and grit in opposite directions.
    if(ice)d.stroke([x,-.048],[x+.453,-.048],.062,p.walk)
    for(const s of hands){
      const v=ice?.114:dust?.079:.039
      d.cut([[x,s*v],[x+.193,s*v],[x+.488-v,s*.295],[x+.295-v,s*.295]],paint)
    }
  }
  if(!detail)return
  // Concrete replacement seams break up the straight runs at the same
  // stations as the central markers. No road stud intrudes into the bus
  // bay or the widening leading into a transfer platen.
  const step=ice?12.8:dust?16.48:14.36
  for(let x=26.478;x<edge-6;x+=step){
    d.stroke([x,0],[x+.279,0],.103,mix(p.paint,p.trim,.27))
    for(const s of hands)d.stroke([x-.24,s*.132],[x-.184,s*.132],.127,mix(amber,p.asphalt,.67))
  }
}

// Passive, bidirectional cat's eye. Recess two inclined return windows
// into the die. A black centre fin and raised side rails absorb the
// transverse glare. Every visible point stays on the top skin. There
// is no flat face over the pocket, nor any powered lamp in the inserts.
export function reflectors(g:Works,d:Lines,p:Paint,dir:number) {
  const ice=p===palette('ice'),dust=p===palette('badlands')
  const h=ice?.032:dust?.05:.042
  const lip=ice?.034:dust?.022:.016
  const guard=ice?metal.satin(0x798992):dust?metal.enamel(0x78563c):metal.satin(0x677370)
  const lens=ice?metal.amber(0xe9a146):dust?metal.ceramic(0xd6c49b):metal.amber(0xddac60)
  const baffle=metal.carbon(0x222a2c),pad=metal.elastic(p.seam)
  // Heights are fractions of the service crown. Winter blades take a
  // lower, shallower approach. Sand service has a deeper sacrificial nose.
  const profile=[
    [half,0,0],[.19,.319,.223],[.135,.811,.303],[.135-lip,1,.879],[.056,.92,.686],
  ]
  const width=ice?.091:dust?.076:.097
  const track=[-rim,-.117,-width,-.018,0,.018,width,.117,rim]
  for(const x of shoes){
    d.cut([[x-half,-rim],[x+half,-rim],[x+half,rim],[x-half,rim]],null)
    const row=(i:number,s:number)=>track.map((z,k):V=>{
      const [u,high,low]=profile[i]
      const level=k===0||k===8?0:k===1||k===4||k===7?high:low
      return [(x+s*u)*dir,level*h,dir*z]
    })
    for(const s of hands){
      let prev=row(0,s)
      for(let i=1;i<profile.length;i++){
        const next=row(i,s)
        for(let j=0;j+1<track.length;j++){
          const optic=j===2||j===5
          const coat=i===1?pad:optic&&i===3?lens:optic||j===3||j===4?baffle:guard
          const a=prev[j],b=next[j],c=next[j+1],e=prev[j+1]
          if(a[1]-e[1]===b[1]-c[1])g.g.face([a,b,c,e],coat,Y)
          else {
            g.g.face([a,b,c],coat,Y)
            g.g.face([a,c,e],coat,Y)
          }
        }
        prev=next
      }
    }
    const a=row(4,-1),b=row(4,1)
    for(let j=0;j+1<track.length;j++)
      g.g.face([a[j],b[j],b[j+1],a[j+1]],j===3||j===4?baffle:guard,Y)
  }
}
