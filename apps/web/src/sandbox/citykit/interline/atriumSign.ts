import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { slab, weld } from '../fabric/armour'
import { routeLegend as legend } from './portalFixtures'
import { returnWall } from '../harbours/reveal'
import { arrow, cityCode, lineOne } from '../transfers/approachMarks'
import { frost, jade, shade, slip } from '../transfers/finishes'
import { boot, hands, ochre, rim, steel } from './section'

// The entire blade and its two truss chords clear the 16 m roadway
// aperture under the crosshead. The receiving lanes occupy local +U
// on the sign, corresponding to the negative-Z side of the road.
export function blade(d:Yard){
  const {box,t,mid,fine,dry,ice}=d
  const shell=dry?d.hull:ice?d.spine:d.service
  const y=ice?26.433:dry?22.944:24.353
  // Carry Frost's pressure case on the outside edge of the collector.
  // The roof drip ends at x=62.385, y=32.922. Put the cap faces at
  // x=60.9–61.3, beneath it but in sight of elevated inbound traffic.
  const seat=ice?59.137:49.137
  const front=returnWall(d,seat,0)
  if(ice) {
    slab(front,[0,y,58.148,13.633,[2.226,2.226,3.358,3.358]],-12.419,.68,d.hull,.364,d.lip)
    box(d.lip,43.962,y+6.584,0,15.164,2.547,61.363,.389)
    for(let j=-2;j<=2;j++)box(j%2?steel:d.spine,43.727,y+8.177,j*9.636,13.622,1.386,5.566,.244)
  } else if(dry) {
    slab(front,[0,y,64.767,11.832,[4.116,4.116,1.734,1.734]],-14.746,.938,d.hull,.913,d.lip)
    for(const q of hands) {
      box(d.service,42.337,y+4.193,q*10.718,16.183,5.191,18.142,.537)
      box(steel,44.142,y+6.911,q*10.696,16.57,1.489,18.764,.414)
      if(mid)for(let i=-2;i<=2;i++)box(rib,44.441+i*2.833,y+7.885,q*10.696,1.243,.691,16.396)
    }
  } else {
    for(const q of hands)box(d.service,43.162,y+q*5.676,0,7.317,2.153,63.379,.339)
    for(let i=-2;i<=2;i++){
      const a=i*11.352
      t.beam(weld,[43.225,y-5.676,a-5.676],[43.225,y+5.676,a+5.676],1.428,2.617,.187)
      if(mid)box(steel,43.189,y,a-3.979,3.083,11.842,1.26,.257)
    }
    for(const q of hands)box(d.hull,46.376,y,q*21.477,5.884,12.377,3.727,.389)
  }
  // Matched letter plane, independent pressure cases. In Polar the
  // vertical shoes retain a replaceable face. Copper's three shallow
  // shades protect the panels below the existing inspection lights.
  // The two Polar collectors reach |Z|=19.0585 at the top of the
  // housing. Keep both grips, the lane indications and all five lamps
  // between the cheeks. The insulated beam carries on into the piers.
  const badge=ice?-14.117:-17.319
  if(ice){
    front.box(shade,0,y-.083,.25,37.102,9.637,2.974,.189)
    for(const s of hands)front.box(weld,s*18.456,y-.083,.31,.671,9.722,2.647,.157)
    if(mid)front.t.pipe(steel,[-17.799,y-4.592,1.741],[17.799,y-4.592,1.741],.132,fine?12:8)
    front.box(shell,badge,y-.085,1.783,7.558,8.103,.46,.136)
  }else if(dry){
    front.box(shade,0,y+.214,.25,47.613,9.31,2.974)
    front.box(steel,0,y-4.71,1.144,43.423,.639,1.312)
    if(mid)for(const j of [-1,0,1])
      front.box(weld,j*15.051,y+4.132,1.881,14.991,.108,.663)
    front.box(shell,-17.319,y-.085,1.783,10.592,8.103,.46)
  }else{
    slab(front,[0,y-.083,47.865,9.911,[.171,2.853,.171,.171]],-1.237,1.737,shade,.233,weld)
    slab(front,[-17.319,y-.085,10.592,8.103,[.204,.204,.204,1.416]],1.553,2.013,shell,.102)
  }
  legend(front,'A1',badge,y-.021,2.03,ice?6.768:7.12,6.131,frost,.117)
  legend(front,cityCode(d),ice?-3.878:-4.819,y+.106,1.757,ice?10.298:11.664,4.693,frost)
  for(const lane of [4.5,9.9])arrow(front,lane,y-.547,1.737,2.881,0,jade)
  arrow(front,ice?14.781:17.623,y-.081,1.737,ice?4.616:5.462,1,d.light)
  legend(front,'LIFTS',7.212,y+2.689,1.757,8.763,1.419,frost)
  if(!mid)return
  const pitch=ice?7.262:8.297,grip=ice?18.155:22.651
  for(let j=-2;j<=2;j++){
    front.box(ink,j*pitch,y+4.658,1.673,6.473,.64,.853)
    front.box(j===1?jade:d.light,j*pitch,y+4.527,2.096,4.934,.247,.368)
    if(fine)for(const q of hands)front.t.pipe(zinc,[j*pitch+q*2.912,y+4.659,2.003],
      [j*pitch+q*2.912,y+4.659,2.318],.157,6)
  }
  for(const q of hands) {
    front.box(steel,q*grip,y+.879,1.767,.367,4.374,.588)
    front.box(ochre,q*(grip-.016),y+.917,2.146,.291,2.772,.296)
    // The two powered service lamps live in the hoods, facing down.
    d.g.lamp([seat+2.096,y+4.408,q*2*pitch],d.light[0],1.547,-1)
  }
}

// Every control sits above the live road or outside the lift guides.
// The optical curtain crosses the incoming pair. A staffed booth on
// either return controls access from the passenger gallery.
export function checkIn(d:Yard){
  const {box,mid,fine,t}=d
  const entry=returnWall(d,17.696,0)
  box(weld,16.782,7.283,0,1.617,1.754,32.861,.211)
  for(const u of [4.5,9.9,-4.5,-9.9]){
    const enter=u>0
    slab(entry,[u,6.589,4.507,1.674,.236],-.784,.319,shade,.086)
    arrow(entry,u-.072,6.541,.319,1.113,enter?0:2,enter?jade:d.light)
    if(!mid) continue
    for(const s of hands){
      entry.box(enter?jade:ochre,u+s*1.678,6.718,.383,.533,.667,.283)
      entry.box(rib,u+s*1.676,7.082,.511,.68,.222,.597)
      if(fine)entry.t.pipe(rim,[u+s*1.677,6.029,.227],[u+s*1.677,6.029,.49],.114,6)
    }
  }
  box(boot,15.636,6.345,-7.183,1.028,1.326,10.784,.119)
  box(jade,15.622,5.677,-7.173,.774,.191,9.937)
  for(const s of hands) {
    const z=s*20.683
    box(steel,-23.661,5.931,z,.982,.867,3.871,.157)
    for(const q of hands)box(weld,-23.637,3.183,z+q*1.881,.638,6.856,.469,.09)
    const gate=returnWall(d,-23.99,z,-1)
    slab(gate,[0,4.974,4.509,1.713,.276],-.115,.472,d.service,.14)
    lineOne(gate,-1.228,4.985,.472,.964,jade)
    legend(gate,'LINK',.674,4.979,.492,1.619,.507,frost)
    if(!mid)continue
    box(slip,-23.69,.007,z,1.667,.043,2.972)
    for(const q of hands) {
      const a=z+q*1.662
      box(d.service,-23.49,.615,a,1.549,1.254,.614,.103)
      box(ink,-23.505,1.263,a,1.375,.238,.542,.051)
      box(jade,-23.946,1.391,a,.387,.143,.341)
      if(fine)t.pipe(rim,[-24.211,.874,a],[-24.439,.874,a],.142,8)
    }
  }
}
