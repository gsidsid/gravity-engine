import { type Yard, sides, ink, rib } from '../../urban/admiralty/works'
import { label } from '../../port/legends'
import { lamp, pad } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { call, doors, frost, glass, jade, lineboard, shade, sign } from './finishes'

// Heat exchangers for the hydraulic plant share a common kerb. Cold
// stations have a pair of snow breaks, Copper a filtered air collector,
// Range a narrow stepped vent over its left-hand service compartment.
function cap(d:Yard) {
  const {box,mid,fine}=d
  if(mid)pad(d,0,.028,9,3.244,3.833,4.176,.38,d.hull,.072)
  else box(d.hull,0,4.005,.028,9,.344,3.244)
  if(d.ice){
    for(const s of sides){
      box(frost,0,4.322,.961*s,8.23,.394,.492)
      if(mid)box(d.feature,0,4.547,.961*s,7.91,.087,.232)
    }
  }else{
    const x=d.dry?.071:-2.053, width=d.dry?7.137:3.997
    box(d.service,x,4.311,-.233,width,.446,1.884,mid?.116:0)
    box(d.alum,x,4.601,-.219,width-.369,.263,1.717,mid?.084:0)
    if(mid)for(let i=-4;i<=4;i++)box(shade,x+width*.094*i,4.362,.719,width*.068,.227,.119)
  }
  if(fine)for(let i=-3;i<=3;i++)box(ink,i*1.079,3.981,1.642,1,.036,.013)
}

// Three deep reveals and a protected door. Looking out of the car, the
// last 2.45 m are open street. There is no hidden floor across the exit.
export function street(d:Yard) {
  const {box,mid,fine}=d
  box(d.service,0,1.444,-1.347,2.7,2.888,.53)
  for(const s of sides){
    const x=s*2.854
    box(d.spine,x,1.442,-.312,3.144,2.884,2.616)
    box(d.alum,x+s*.928,1.42,.944,.962,2.84,.597)
    if(!mid)continue
    const end=returnWall(d,s*4.426,-.312,s<0?-1:1)
    end.box(rib,0,1.473,.012,1.899,2.145,.062)
    for(let i=-3;i<=3;i++)end.box(d.lip,0,1.476+.25*i,.044,1.808,.094,.05)
    box(d.service,x+s*.927,1.416,1.253,.603,2.418,.104)
    box(s<0?lamp:jade,x+s*.927,2.162,1.309,.251,.539,.041)
    if(fine)for(let j=0;j<7;j++)box(rib,x+s*.927,.442+j*.132,1.308,.531,.045,.067)
  }
  doors(d,0,-1.082)
  call(d,1.964,.996)
  sign(d,-2.367,1.587,.996,1.658,label.lift)
  box(d.feature,0,3.342,-.2,8.779,1.106,2.82)
  lineboard(d,0,3.331,1.21,'METRO')
  cap(d)
  if(!mid)return
  box(ink,0,2.781,.232,2.377,.174,1.622)
  box(lamp,0,2.7,.342,2.117,.062,.883)
  d.g.lamp([0,2.656,.362],lamp[0],.722,3.11)
  const rear=inland(d,0,-1.612)
  rear.box(shade,0,1.41,.011,2.155,2.568,.054)
  box(glass,-2.303,2.234,1.026,1.513,.348,.102)
  for(const s of sides){
    box(rib,s*2.877,1.418,-1.609,2.101,2.371,.072)
    box(d.service,s*2.877,1.418,-1.643,1.823,2.143,.009)
  }
}
