import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Yard, yard, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { type Coating, Y } from '../../vessel/geometry'
import { cast, lamp, pad } from '../fabric/armour'
import { type Lease, tenants } from '../tenants/leases'
import { frost, jade, shade } from './finishes'
import { executiveDeck, executivePad, type ExecutivePad } from './executiveSurvey'
import { boarding } from './executiveCore'

const ceramic=metal.stripe(0xe6dfc8)
const pitch=metal.asphalt(0x42494b)

// The touchdown marking is a set of pressed, seated inserts. The rubber
// and the brass are both below the 9 mm limit on the landing reference.
// No lamp, railing or shutter sweeps into the vertical approach prism.
function landing(d:Yard,site:ExecutivePad,lease:Lease) {
  const {box,t,mid,fine}=d
  const [x,y,z]=site.centre
  const {width,depth}=executiveDeck
  pad(d,x,z,width-.412,depth-.39,site.roof,y-.372,2.176,shade,.04)
  pad(d,x,z,width,depth,y-.498,y-.199,2.113,lease.trim,.057)
  pad(d,x,z,width-.137,depth-.116,y-.226,y,2.138,pitch,.054)
  const mark=(m:Coating,a:number,b:number,w:number,v:number)=>{
    if(mid)return box(m,x+a,y-.009,z+b,w,.033,v)
    // From the skyline only the top of an inlay is exposed. Keep the
    // same signal, material and height, including the touchdown letter.
    const l=x+a-w/2,r=l+w,u=z+b-v/2,f=u+v,h=y+.0075
    t.face([[l,h,u],[r,h,u],[r,h,f],[l,h,f]],m,Y)
  }
  mark(ceramic,0,0,.56,4.45)
  for(const s of sides){
    mark(ceramic,0,2.551*s,6.414,.593)
    mark(lease.edge,0,s*7.99,8.877,.152)
    for(const q of sides){
      mark(frost,q*7.691,s*7.99,4.898,.18)
      mark(frost,q*10.379,s*5.71,.179,3.82)
      mark(rib,q*4.62,s*3.673,1.474,.816)
      mark(lease.trim,q*5.57,s*3.678,.103,.772)
      mark(lease.trim,q*4.617,s*4.257,1.477,.089)
    }
    for(const a of [-9.3,-4.65,0,4.65,9.3]){
      const u=x+a,v=z+s*9.375
      if(mid)box(ink,u,y+.039,v,1.231,.143,.467)
      const m=a<0?jade:a>0?lamp:lease.signal
      box(m,u,y+.121,v,.953,.101,.332)
      if(a!==0)d.g.lamp([u,y+.189,v],m[0],.847,3.1+a*.016)
      if(mid)for(const q of sides)box(lease.metal,u+q*.527,y+.136,v,.079,.121,.399)
    }
    mark(lease.signal,s*10.868,0,.172,3.81)
    if(!mid)continue
    for(let i=-8;i<=8;i++){
      const p=i*1.207
      mark(cast,p,s*6.728,1.131,.494)
      if(fine)for(const q of sides)
        t.pipe(zinc,[x+p+q*.371,y-.023,z+s*6.728],[x+p+q*.371,y+.008,z+s*6.728],.061,6)
    }
    for(let i=-4;i<=4;i++){
      const u=x+i*2.141
      box(lease.base,u,y-.128,z+s*9.797,1.689,.134,.074)
      if(fine)box(lease.edge,u,y-.132,z+s*9.831,.817,.073,.032)
    }
  }
  for(let i=0;i<3;i++)mark(lease.signal,-7.412-i*.83,0,.296,1.186+i*.563)
}

// This is called by both roof builders after the level roof is complete.
// Their Works already carries the building and tenancy material mapping.
// No independent height is added to the surveyed address.
export function executive(g:Works,theme:PortTheme,detail:number,family:number,roof:number,crest?:number) {
  const site=executivePad(family),lease=tenants[family]
  if(!site||!lease)return false
  if(Math.abs(roof-site.roof)>.0001)throw new RangeError('Unexpected executive roof level at '+site.tower)
  const d=yard(g,theme,detail)
  landing(d,site,lease)
  boarding(d,site,lease,crest)
  return true
}
