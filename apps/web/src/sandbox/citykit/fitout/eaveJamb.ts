import type { District, Room } from '../../urban/estates/returns'
import { type V, Z } from '../../vessel/geometry'
import { station, mesh } from './ballastKit'
import { brass, gun, iron, seal, steel } from './supportsKit'

// The approaching customer sees the same shoe, spring line and service
// edge as the close elevation in supportsFlank. Omit the individual
// fixings, switches and internal shafts while retaining a real reveal.
export function eaveJamb(d:District,x:number,w:number,corner:boolean) {
  const {box,t,h,dry,ice,cladding}=d
  const hand=(x>0?1:-1)*d.side
  const post=-hand*w*.084
  const start=ice?.756:dry?.628:.583
  const cap=h-(ice?.614:dry?.311:.432)
  const width=w*(ice?.712:dry?.371:.52)
  const q=station(t,[x,0,0],Z)
  q.fold(d.deep,0,w*(corner?.887:.818),[[.018,-.022],[.043,.151],[start-.078,.151],[start+.011,-.024]],true)
  box(cladding,x+post,(start+cap)*.5,.038,width,cap-start+.137,.173)
  q.fold(d.stone,0,w*.917,[[cap,-.021],[cap+.024,.155],[h-.043,.155],[h-.008,-.013]],true)
  if(ice){
    box(iron,x+hand*w*.228,1.852,.107,w*.187,1.852,.162)
    if(corner)box(gun,x+post,1.769,.132,w*.298,1.473,.077)
  }else if(corner){
    box(dry?brass:steel,x+hand*w*(dry?.269:.293),(cap+start)*.5,.074,
      dry?.121:w*.128,cap-start+.095,.198)
  }
}

// Provide pressure relief and protection on the broad flared cheeks of
// the entrance. The signed sill, heating strip, upper beam and directory
// all retain their original dimensions. The extra 128 mm stays behind
// the tangent to the door jamb, including beside the dock shutter.
export function eaveCheek(b:Room,s:number,end:number,inner:number){
  const {d,z,hot}=b
  const {t,fine,ice,dry}=d
  const dx=inner-end,w=Math.hypot(dx,z)
  const out:V=[s*z/w,0,Math.abs(dx)/w]
  // Both fillets are measured along the actual splayed face. The
  // loading gate has a shallower bevel and deeper guides at the back.
  const P:V=[end+dx*.426,0,z*.426]
  const {fold,block,nut}=station(t,P,out)
  const width=w*(hot?.369:.588)
  const base=hot?.297:ice?.303:.242
  fold(hot?iron:d.floor,0,width,[[.053,-.014],[.087,.061],[base-.036,.066],[base,-.013]],true)
  if(s!==d.side||b.stair)return
  const band=ice?steel:dry?brass:d.liner
  if(hot){
    // Freight skids run along one replaceable rub rail. The rebate
    // takes the inner face so even grazing contact reads as metal.
    fold(iron,0,width+.061,[[.887,-.022],[.914,.099],[1.044,.099],[1.091,-.014]],true)
    if(fine)for(const k of [-1,1])nut(band,k*width*.373,.992,.099,.039)
    return
  }
  const at=s*width*.267
  if(ice){
    // Low-level return to the warm vestibule. The discharge is on the
    // sheltered face of the baffle, above the meltwater kick.
    block(mesh,0,width-.194,.351,.826,-.016,.035)
    fold(steel,0,width-.132,[[.754,-.018],[.779,.1],[.837,.107],[.884,-.017]],true)
    if(fine){
      for(const y of [.412,.523,.634])fold(d.cladding,0,width-.269,[[y,.029],[y+.014,.083],[y+.071,.016]])
      for(const k of [-1,1])block(d.deep,k*(width*.5-.106),.063,.393,.778,.014,.088)
    }
  }else{
    fold(dry?d.cladding:d.deep,0,width-.036,[[.953,-.019],[.964,.069],[1.067,.077],[1.085,-.015]],true)
    if(fine)for(const k of [-1,1])nut(band,k*width*.417,1.013,.076,.024)
  }
  // A panel break on the streetward edge finishes short of the
  // projecting sign. Vary the latch with the public duty of the room.
  if(!(b.words||b.market||b.publicHall))return
  block(d.cladding,at,.221,1.118,3.053,-.024,.058)
  block(b.publicHall?band:seal,at,.113,1.397,2.377,.049,.096)
  if(fine){
    block(band,at,.151,1.529,1.689,.083,.118)
    nut(iron,at,1.636,.118,.032)
  }
}
