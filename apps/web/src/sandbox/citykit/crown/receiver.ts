import { type Shop, casing, sides, zinc, steel, copper, charcoal, cast, iron, seal, caution } from './shop'
import { type Frame } from './racks'

// End service pocket. The manifold can be swapped from outside the rack.
// Alpine service air goes through a horizontal mesh separator. Ice uses a
// deep insulated jacket with a return bypass to the heated scraper rail.
export function recovery(a:Shop, x:number, z:number, l:number, d:number) {
  const { at, h, g, block, cold, lod, near, seam, paint, band }=a
  const level=h*(cold?.624:.411), b=Math.min(l,d)*.184
  if(!lod) {
    block(seam,x,level*.5,z,l,level,d)
    return
  }
  const filter=level*.867
  casing(a,x,z,[[0,l*.971,d*.977,b,iron],[level*.28,l,d,b,paint],
    [level*.68,l,d,b,band],[filter,l*.918,d*.914,b*.812,cast]],seal)
  const n=near?12:4
  const depth=d*.816/n
  for(let i=0;i<n;i++){
    const v=z+depth*(i+.5-.5*n)
    block(i===0?band:cold?paint:zinc,x,(filter+level)*.5,v,l*.579,level-filter,depth*.634)
  }
  for(const k of sides) {
    const u=x+k*l*.379
    block(cold?band:cast,u,level*.91,z,l*.138,level*.12,d*.703)
    if(!near)continue
    block(zinc,u,level*.967,z,l*.049,.068,d*.426)
    const edge=x+k*l*.491
    block(iron,edge,level*.473,z,.084,level*.269,d*.475)
    for(const t of [-1,0,1]) block(cast,edge+.043*k,level*(.476+.071*t),z,.046,.021,d*.403)
  }
  if(!near)return
  const q=Math.min(.083,l*.039)
  const j=x+.117*l, rest=z+d*.5
  const u=j+.219*l
  a.tube(copper,[[j,level*.458,rest-.196],[j,level*.458,rest+.116],
    [u,level*.458,rest+.116],[u,level*.458,rest-.291]],q,Math.min(.104,.096*l))
  g.pipe(steel,at(j,level*.458,rest-.037),at(j,level*.458,rest+.053),q*1.442,10)
  block(caution,x-l*.221,level*.489,rest,.227,.137,.061,.016)
  block(iron,x-l*.23,level*.49,rest+.029,.103,.036,.011)
}

// The heating blade traverses two guide rails. The service position is
// deliberately off-centre so the drive stays above a pair of supports.
export function scraper(f:Frame,index:number) {
  const {a,x,length,first,pitch,spans,d,plank}=f
  const {cold,near,paint,band}=a
  const q=first+Math.max(.52,Math.floor(spans*(index%2?.74:.23)))*pitch
  const b=Math.min(.486,pitch*.244)
  for(const k of sides){
    const v=d*(k>0?.927:.073)
    plank(iron,x,v,.118,length-.146,.111,.11)
    plank(cold?band:cast,q,v,.203,.792,.362,.171, .023)
    if(!near)continue
    plank(zinc,x,v,.168,length-.233,.079,.046)
    plank(charcoal,q+.12,v,.274,.316,.341,.097,.014)
    plank(caution,q+.21,v,.318,.042,.287,.05)
  }
  plank(iron,q,d*.5,.234,b,d*.862,.083)
  plank(cold?paint:copper,q-.053,d*.5,.287,b*.56,d*.679,.098,.021)
  if(!near)return
  plank(cold?band:seal,q-.117,d*.5,.326,b*.195,d*.664,.043)
  for(const k of sides)plank(steel,q-.037,d*(.5+k*.231),.314,b*.783,.086,.113)
}
