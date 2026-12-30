import { type Yard, sides, rib, ink, zinc } from '../../urban/admiralty/works'
import { label } from '../../port/legends'
import { lamp, cast, pad, slab, legend } from '../fabric/armour'
import { returnWall } from '../harbours/reveal'
import type { Lease } from '../tenants/leases'
import type { ExecutivePad } from './executiveSurvey'
import { frost, glass, shade, sign, slip } from './finishes'

// The stair is on the protected side, clear of the crossing from the
// lift. Three 170 mm steps and the deck itself complete the 680 mm rise.
function stair(d:Yard,x:number,y:number,z:number,lease:Lease) {
  const {box,t,mid,fine}=d
  for(let i=0;i<3;i++){
    const a=z+.1875+i*.375, height=.51-.17*i
    box(slip,x,y+height*.5,a,3.326,height,.375)
    box(frost,x,y+height-.019,a+.164,3.164,.045,.037)
  }
  for(const s of sides){
    const p=x+s*1.582
    box(lease.base,p,y+1.172,z-.188,.109,1.112,.136)
    box(lease.base,p,y+.676,z+.942,.117,1.171,.133)
    t.pipe(lease.metal,[p,y+1.724,z-.246],[p,y+1.124,z+1.176],.056,mid?12:6)
    if(!mid)continue
    box(rib,p,y+.918,z+.566,.088,1.233,.091)
    t.pipe(lease.trim,[p,y+1.211,z-.213],[p,y+.647,z+1.121],.036,8)
    if(fine)box(lease.signal,p,y+1.141,z+1.13,.132,.086,.142)
  }
}

// Coordinates in this room look west towards the touchdown centre.
// The rear wall holds a cable drum, the charger, and a roll-out service
// trolley. Its side hatch is separate from the public lift's pocket.
function service(d:Yard,y:number,lease:Lease) {
  const {t,box,mid,fine}=d
  box(ink,-4.43,y+1.684,.035,5.792,3.05,.206)
  box(lease.base,-4.43,y+2.714,.131,5.38,.591,.226)
  legend(d,'SERVICE',-4.43,y+2.714,.267,2.589,.314,lease.signal)
  const x=-6.03,m=y+1.496
  t.pipe(lease.metal,[x,m,.104],[x,m,.817],.828,mid?20:9)
  t.pipe(rib,[x,m,.704],[x,m,1.044],.722,mid?20:9)
  t.pipe(lease.edge,[x,m,1.019],[x,m,1.166],.839,mid?20:9)
  t.pipe(zinc,[x,m,1.142],[x,m,1.264],.302,mid?16:8)
  box(lease.trim,-3.063,y+1.315,.411,1.923,2.27,.934)
  box(cast,-3.065,y+1.711,.879,1.617,.841,.16)
  box(lease.signal,-3.065,y+1.89,.953,1.384,.09,.083)
  // Rolled halfway in on its four wheels. Their lower tangents just
  // enter the plinth so the castors still bear at the lowest detail.
  box(lease.base,-4.36,y+.374,2.854,2.648,.325,1.622,mid?.069:0)
  box(lease.edge,-4.36,y+.654,2.861,2.328,.396,1.294,mid?.075:0)
  for(const s of sides)for(const q of sides){
    const p=-4.36+s*1.038,b=2.864+q*.641
    t.pipe(rib,[p,y+.172,b-.112],[p,y+.172,b+.112],.193,mid?12:6)
    if(fine)t.pipe(zinc,[p,y+.172,b+.091],[p,y+.172,b+.147],.084,8)
  }
  if(!mid)return
  box(shade,-4.36,y+.861,2.86,1.895,.187,1.168)
  for(let i=-3;i<=3;i++)box(lease.metal,-4.36+.245*i,y+.966,2.851,.086,.126,.937)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,p=x+.588*Math.cos(a),b=m+.588*Math.sin(a)
    t.pipe(ink,[p,b,1.129],[p,b,1.184],.136,8)
    if(fine)t.pipe(zinc,[p,b,1.176],[p,b,1.207],.057,6)
  }
}

export function boarding(d:Yard,site:ExecutivePad,lease:Lease,crest?:number) {
  const {box,mid,fine}=d
  const [x,y,z]=site.centre
  const q=x+15.54,a=z-.94
  pad(d,x+15.653,a,6.134,14.96,site.roof,y-.158,.594,lease.base,.083)
  // The first edge is on the flat of the pressed landing plate at
  // x+12.3775. Only the bevel below that edge laps the second plate.
  pad(d,q,a,6.325,14.96,y-.228,y,.476,slip)
  box(lease.base,x+18,y+1.873,z-.826,1.13,3.954,14.065)
  for(const b of [-7.746,-.781]){
    box(lease.trim,x+15.448,y+1.868,z+b,5.872,3.991,.588)
    box(rib,x+12.528,y+1.691,z+b,.247,3.244,.649)
    box(lease.signal,x+12.398,y+1.463,z+b,.072,2.188,.172)
  }
  box(lease.metal,x+12.668,y+1.876,z+5.798,.49,3.842,.537)
  box(lease.trim,x+16.949,y+1.859,z+5.93,1.414,3.81,.317)
  box(lease.edge,x+15.483,y+3.354,z+6.092,6.006,.827,.261)
  box(lamp,x+15.31,y+3.258,z+6.218,3.479,.183,.102)
  pad(d,x+15.56,z-.867,6.331,15.759,y+3.628,y+4.041,.797,lease.base,.062)
  pad(d,x+15.491,z-.865,6.513,15.769,y+3.982,y+4.197,.831,lease.trim,.042)
  // The head of the estate lift reaches the signed roof height. It is on
  // the service core, beyond the clear approach and over the lift doors.
  if(crest!==undefined)box(lease.base,x+16.453,(y+4.156+crest)*.5,z+2.531,2.849,crest-y-4.156,3.783)
  if(!mid)return
  for(let i=-4;i<=4;i++)box(d.lip,x+15.499,y+4.191,z-.823+1.535*i,5.232,.074,.241)
  const east=returnWall(d,x+17.435,z,-1)
  service(east,y,lease)
  slab(east,[2.531,y+1.42,3.74,2.814,.183],-.134,.143,shade,.051)
  for(const s of sides){
    const p=2.531+s*.695
    east.box(lease.metal,p,y+1.285,.126,1.369,2.579,.164)
    east.box(glass,p,y+1.671,.221,1.178,1.249,.117)
    if(mid)east.box(lease.edge,p,y+.512,.207,1.316,.132,.069)
  }
  sign(east,2.531,y+3.256,0,2.526,label.lift)
  sign(east,5.31,y+1.625,0,1.129,label.stairs)
  east.box(lease.base,.886,y+1.395,.168,.253,.653,.136)
  east.box(lease.signal,.887,y+1.482,.236,.178,.146,.049)
  box(lamp,x+15.067,y+3.632,z+2.201,3.691,.109,.293)
  if(fine)for(let i=-2;i<=2;i++)box(zinc,x+15.072,y+3.579,z-4.126+i*1.198,3.843,.227,.079)
  stair(d,x+14.56,site.roof,z+6.54,lease)
}
