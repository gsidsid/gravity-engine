import { metal } from '../../../port/metalwork'
import { tile } from '../../../port/kit'
import { type Yard, inscription, plinth } from '../../../urban/admiralty/wing/framing'
import { type Station, station, guard, beacon } from '../../freightwing/station'
import { type Point, type Plane, type Finish, plate, rail, rect, offset } from '../../transfer/folds'
import { pocket } from '../../transfer/recess'

export { type Station, type Point, type Plane, type Finish, tile, metal,
  plate, rail, rect, offset, pocket, guard, beacon }
export const sides=[-1,1] as const

// Drawn from the bridge. The arrows on the removable warning panels are
// pressed into each leaf, so replacement panels keep their registration.
export function marking(d:Station,x:number,y:number,z:number,width:number,h:number,text:string){
  const {front:f,seal,leg,steel,edge,mid,fine,glow}=d
  const k=.169*h,l=x-width/2,r=x+width/2,b=y-h/2,t=y+h/2
  plate(f,rect(l,r,b,t,k),z-.19,z+.861,leg,seal,.256,steel)
  inscription(d.g,text,[x,y-h*.028,z+.883],width*.776,h*.669,glow,true,true)
  // A gate letter fills its own short plate. The end clips are only
  // present on long plaques with room outside the lettering.
  if(!mid||width<h*2.06)return
  for(const s of sides){
    const a=x+s*(width*.5-h*.58)
    rail(f,[[a-s*.131*h,y-.139*h],[a+s*.112*h,y+.104*h]],h*.137,z+.758,z+.974,edge,steel)
    if(!fine)continue
    for(let i=-1;i<=1;i+=2){
      const q=y+i*h*.388
      rail(f,[[a-h*.146,q],[a+h*.149,q]],.167,z+.733,z+1.131,seal,steel)
    }
  }
}

// Fixed screed with a centre sill. A full seam, steel side stops,
// sheltered lighting and weather receivers survive the flight profile.
function lock(d:Station,x:number,z:number,span:number,index:number){
  const {front:f,yard:y,ice,hull,steel,seal,dark,leg,mid,fine,glow,stripe}=d
  const h=ice?18.696:21.035,l=x-span,r=x+span
  const k=ice?6.07:3.584
  const opening:Point[]=[[l,0],[l,h-k],[l+k,h],[r-k,h],[r,h-k],[r,0]]
  rail(f,opening,3.166,z-.104,z+4.982,ice?hull:leg,dark)
  rail(f,offset(opening,-1.807),.539,z-.122,z+4.203,seal,steel)
  rail(f,[[l+k, h-2.136],[r-k,h-2.136]],.442,z+3.183,z+4.473,glow,seal)
  for(const s of sides){
    const q=x+s*(span-1.023)
    rail(f,[[q,1.37],[q,h-k-.47]],.494,z+4.79,z+5.187,stripe,dark)
  }
  if(ice) {
    const hinge=span*.685
    for (const s of sides) {
      const a=x+s*hinge
      const u=a-s*span*.271
      const v=x+s*(span-2.463)
      // The leaves sit behind the thick jamb, with an inspection
      // strip, sill and a separate lock housing on each moving half.
      plate(f,rect(a-1.177,a+1.177,.144,12.946,.814),z+.232,z+2.171,steel,seal,.383,hull)
      rail(f,[[a,1.388],[a,11.751]],.877,z+1.982,z+2.429,dark,leg)
      rail(f,[[a,8.441],[a,11.298]],.488,z+2.118,z+2.73,glow,seal)
      if (!mid) continue
      const w=span*.174
      pocket(d,f,u-w,u+w,7.454,12.652,z+.398,index%3===0?tile.vent:tile.ribbon,1.426,fine?4:2)
      rail(f,[[u-w,2.181],[u+w,2.181]],.519,z+.313,z+.759,steel,seal)
      for(let j=0;j<(fine?5:2);j++) {
        const c=2.678+j*(fine?1.32:5.28)
        rail(f,[[v-.481,c],[v+.478,c+.959]],.494,z+.209,z+1.751,j%2?d.band:hull,dark)
      }
    }
  }
  if(!mid){
    plate(f,rect(l+1.485,r-1.485,.083,h-1.746,k*.76),z-.106,z+.548,dark,seal)
    return
  }
  const centre=x+(index%2?-.126:.129)*span
  const top=h-2.162
  const leaf=(a:number,b:number)=>f.applique(tile.shutter,ice?0x627581:0x645045,a,b,.139,top,z+.398,.54)
  leaf(l+1.872,centre-.129);leaf(centre+.129,r-1.872)
  rail(f,[[centre,.033],[centre,top+.093]],.866,z-.184,z+1.147,steel,seal)
  for(const s of sides){
    const q=x+s*(span+.474)
    plate(f,rect(q-.966,q+.966,.028,6.472,.571),z+4.551,z+5.813,leg,seal,.232,steel)
    if(!fine)continue
    for(let j=0;j<3;j++){
      const b=1.014+j*1.624
      rail(f,[[q-.439,b],[q+.389,b+.828]],.41,z+5.733,z+5.949,j===2?glow:stripe,seal)
    }
    const a=ice ? x+s*span*.192 : centre+s*span*.291
    rail(f,[[a,.38],[a,top-.561]],.208,z+.207,z+.537,seal,dark)
  }
  if(fine)y.g.lamp([x,h-2.369,z+4.343],glow[0],3.2,-1)
}

// Original slab seats, transfer throat, passenger fingers and the west
// wheelways have fixed coordinates. Keep these setbacks at every level.
export function sill(yard:Yard,east:boolean){
  const d=station(yard)
  const {front:f,back,end,mid,fine,ice,hull,edge,leg,steel,dark,seal,glow}=d
  const deck=east?39.62:34,z=east?123:61,w=east?294:296,tail=east?145:161
  if(east)plinth(yard,yard.p.frame,0,-11,w,134,deck,19.53)
  else plinth(yard,yard.p.frame,0,-50,w,111,deck,14)
  // Side bands are clear of the ±22 m transfer joint.
  for(const s of sides){
    const side=end(s)
    for(const [a,b] of [[-tail+22,-28.6],[29.4,z-21.6]]){
      const l=s===1?-b:a,r=s===1?-a:b
      pocket(d,side,l,r,7.233,deck-7.326,w,s===1?tile.ribbon:tile.vent,4.674,mid?9:2)
    }
  }
  const step=east?125.93:76.169
  for(const [i,m] of (east?[-1.663,-.529,.529,1.663]:[-3,-2,-1,0,1,2,3]).entries()){
    const x=m*step,span=east?39.46:24.57
    lock(d,x,z,span,i)
    if(mid){
      const a=x-span-3.131,b=x+span+3.131
      pocket(d,f,a,b,ice?22.038:23.817,deck-2.913,z,i===1?tile.vent:tile.ribbon,3.576,fine?7:3)
    }
  }
  if(ice)d.g.heatedFloor(()=>{
    // Paired air knives share a common insulated return in the dead
    // space between doors. Leave the west label on its survey point.
    const gaps=east?[-137.94,0,137.94]:[-190.422,-114.253,-38.085,38.085,190.422]
    for(const [i,x] of gaps.entries()){
      const a=east?8.512:6.879
      const h=deck-(i%2?6.241:3.852)
      plate(f,rect(x-a,x+a,.061,h,2.346),z-.103,z+4.493,leg,dark,.984,hull)
      pocket(d,f,x-a+1.812,x+a-1.812,h-10.741,h-1.647,z+4.493,tile.vent,1.588,fine?3:1)
      const b=h-12.179
      for(const s of sides){
        const u=x+s*a*.412
        rail(f,[[u,1.522],[u,b]],2.228,z+4.286,z+5.134,steel,dark)
        if(mid){
          rail(f,[[u,2.361],[u,b-.712]],.611,z+5.016,z+5.482,seal,dark)
          for(const y of [3.667,b-1.413])
            rail(f,[[u-1.934,y],[u+1.938,y]],.694,z+4.221,z+5.862,edge,leg)
        }
      }
    }
    if(mid)for (const s of sides){
      const p=s*(east?265.771:271.91)
      marking(d,p,deck*.431,z,east?21.632:26.412,6.42,east?(s>0?'IN':'OUT'):(s<0?'SORT':'LIFT'))
    }
  })
  for(let i=-3;i<=3;i++){
    const x=i*75.237
    pocket(d,back,x-35.6,x+35.6,6.473,deck-5.366,tail,i%3?tile.vent:tile.offices,3.641,mid?6:1)
  }
  // Shielded approach lights never project onto the adjacent freight
  // tracks. The small holes between run ends are expansion couplings.
  for(const s of sides){
    const a=2.979*s,b=259.647*s
    rail(f,[[a,deck-1.218],[b,deck-1.218]],1.751,z-.183,z+5.443,ice?edge:steel,seal)
    rail(f,[[a+.419*s,deck-1.629],[b-.441*s,deck-1.629]],.322,z+5.413,z+5.691,glow,dark)
    if(mid)guard(d,f,Math.min(a,b)+.813,Math.max(a,b)-.813,deck-.358,z+4.736)
    if(!fine)continue
    for(let j=0;j<16;j++){
      const x=(8.71+j*16.336)*s
      rail(f,[[x,deck-2.173],[x,deck-.293]],.876,z+5.16,z+5.971,j%5?leg:hull,dark)
    }
  }
  return d
}
