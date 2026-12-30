import { type Coating, type V, Y } from '../../vessel/geometry'
import { coat } from '../../port/kit'
import { metal } from '../../port/metalwork'
import {
  type Metro, boot, brushed, coal, hands, nickel, safety, steel,
} from '../../urban/fleet/metroStock'
import { drivingU, saloonU } from './expressGlassShader'

const seal=metal.elastic(0x11191d)
const rail=metal.satin(0x596b72)
const busbar=metal.turned(0x987850)

// A pressure window has three seats. The inboard seal stays behind the
// conductive strip, the pressure shoe bears on it and an exposed retaining
// ring protects the drier and the washer line. Only the latter two move
// out to the plug-door envelope. All dimensions are in the rail shop frame.
export function windowWell(m: Metro, center: V, right: V, width: number, height: number,
  lip: number, cab=false, door=false) {
  const { t, mid, fine, ice, dry }=m
  const [x,y,z]=center
  const n:V=[-right[2],0,right[0]]
  const windscreen=right[2]!==0
  const at=(u:number,h:number,d:number):V=>
    [x+right[0]*u+n[0]*d,y+h,z+right[2]*u+n[2]*d]
  const reach=door?.086:windscreen?.227:ice?.221:dry?.216:.188
  const w=door?.065:windscreen?.111:ice?.122:.103
  const seat=door?.012:windscreen?.056:.044
  const a=width*.5,b=height*.5
  // Offset a 45 degree cut along its true normal. The diagonal land
  // then has the same width as the straight runs.
  function loop(add:number,d:number) {
    const u=a+add,h=b+add,c=lip+(2-Math.SQRT2)*add
    return [
      at(-u+c,h,d),at(u-c,h,d),at(u,h-c,d),at(u,-h+c,d),
      at(u-c,-h,d),at(-u+c,-h,d),at(-u,-h+c,d),at(-u,h-c,d),
    ]
  }
  let last=loop(w,-.037)
  function strip(add:number,d:number,finish:Coating,slope:number) {
    const rim=loop(add,d)
    for(let j=0;j<8;j++) {
      const k=(j+1)%8
      const dx=(last[j][0]+last[k][0]-2*x)*right[0]+(last[j][2]+last[k][2]-2*z)*right[2]
      const dy=last[j][1]+last[k][1]-2*y
      const out:V=slope?[right[0]*dx*slope,dy*slope,right[2]*dx*slope]:n
      t.face([last[j],last[k],rim[k],rim[j]],finish,out)
    }
    last=rim
  }
  strip(w,reach-.018,m.beamCoat,1)
  if(mid||cab)strip(w-.018,reach,windscreen?brushed:nickel,1)
  strip(w*.44,reach,door?rail:windscreen?coal:ice?m.stripe:steel,0)
  if(fine)strip(w*.31,reach-.012,boot,-1)
  if(mid||cab)strip(w*.22,seat+.022,ice?rail:coal,-1)
  strip(0,seat,seal,-1)
  // These are individual, continuous optical polygons. Unlike a sheet
  // atlas, metre-space projection must survive a 90 degree stock rotation.
  const [start,span]=cab?drivingU:saloonU
  const paint=coat(dry?0x273435:0x172830)
  const base=t.pos.length/3
  for(let j=0;j<8;j++){
    const p=last[j]
    const u=.5+((p[0]-x)*right[0]+(p[2]-z)*right[2])/width
    const v=.5+(p[1]-y)/height
    t.vertex(p,n,paint,(cab?1:-1)*(start+span*u),-10-v)
    if(j>1)t.idx.push(base,base+j-1,base+j)
  }

  const trim=(c:Coating,u:number,h:number,d:number,l:number,v:number,r:number)=>
    t.box(c,at(u,h,d),[l,v,r],0,[right,Y,n])
  // The top rail carries a shade on the driver and saloon windows.
  // A plug door instead has a much thinner top-mounted dry-air line.
  if(!door) {
    trim(boot,0,b-.077,seat+.019,width+.013,.064,.044)
    if(cab||mid)trim(rail,0,b-.072,seat+.043,width-.083,.016,.017)
    if(ice||cab)trim(busbar,0,-b+.053,seat+.009,width-.061,.016,.023)
  }
  if(!mid)return
  for(const s of hands) {
    const u=s*(a+.686*w)
    const edge=s*(a-lip-.059)
    // A pair of replaceable clamps along the load-bearing edge.
    trim(cab?m.trim:nickel,edge,b+.697*w,reach-.005,.091,.039,.033)
    if(cab||ice)trim(steel,u,-.416*b,reach-.011,.043,.144,.039)
    if(!fine)continue
    trim(door?brushed:boot,edge,-b-.688*w,reach-.013,.086,.029,.046)
    if(ice)trim(busbar,s*(a-.022),0,seat+.006,.011,height-2*lip+.026,.016)
    if(!door) {
      const h=b-.231
      t.pipe(brushed,at(u,h,reach-.018),at(u,h,reach+.011),.018,8)
      if(cab)trim(s===1?brushed:safety,u,-.416*b,reach+.011,.026,.042,.018)
    }
  }
}
