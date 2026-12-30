import type { Bearing } from './supports'
import { brass, gun, hands, iron, nickel, porcelain, seal, shell, steel } from './supportsKit'
import { cheek, dim, ember, mica, pearl } from './pierSide'

// Frost. The two inspection cheeks are deliberately unequal. One has
// a hand-warming pocket with an insulated grab, the other the replaceable
// cassette and drain leg. The front duct still feeds its original vents.
export function warmer(a: Bearing, width: number, high: number) {
  const { fine, hand, corner, flip } = a
  const x=width*.5
  const z=-.036
  const stop=Math.min(high-.471,3.535)
  for(const sign of hands){
    const s=sign*hand
    const { block, cast, boss, point, slit, fold }=cheek(a,s)
    const publicSide = sign>0
    const socket=corner||!publicSide
    const lo=socket?1.024:.972
    const y=socket?2.194:1.788
    const tone=flip?porcelain:pearl
    // An armoured shoe and ceramic spine carry an offset metal cassette.
    // The shoe's side lies at x+56.5. The deeper return leaves ample
    // space for the rail and protects the rib on the front of the stem.
    block(dim,x-.004,(stop+lo)*.5,z,.667,stop-lo,.102)
    block(tone,x+.032,stop-.315,z,.696,.651,.089)
    block(gun,x+.043,y-.204,z,.594,.585,.065)
    if(publicSide){
      if(socket){
        block(steel,x+.119,2.117,z,.474,.07,.11)
        slit(ember,x+.074,x+.148,2.024,z,.414,.062)
      }else{
        block(iron,x+.082,y+.041,z,.692,.138,.195)
        slit(ember,x+.069,x+.155,y-.104,z,.498,.082)
      }
    }
    if(!fine)continue
    // A service closure and its accessible captive pivots. Make one
    // cheek broad and dark, the other a narrow folded pale shroud.
    for(const k of hands){
      const u=z+k*.347
      block(k<0?shell:steel,x+.01,(stop+lo)*.5,u,.086,stop-lo+.043,.097)
      block(tone,x+.057,1.387,u,.079,.704,.073)
    }
    block(mica,x+.074,stop-.574,z,.554,.047,.064)
    block(seal,x+.079,stop-.29,z,.442,.338,.047)
    if(socket){
      // No vents above the coupling. A dark stainless cover has
      // four blind punched louvres, each with its own lower reveal.
      for(let j=0;j<4;j++)fold(j===2?brass:steel,x+.097,x+.136,stop-.178-j*.077,z,.371,.05)
      cast(iron,x+.052,1.591,z-.066,.355,.851,.078,.06)
      block(tone,x+.097,1.563,z-.068,.267,.551,.049)
      block(seal,x+.119,1.683,z-.067,.119,.153,.032)
      block(brass,x+.134,1.682,z-.066,.093,.035,.042)
      // Two latch tongues at the edge of the access door.
      for(const k of hands)block(mica,x+.083,1.607+k*.231,z+.164,.146,.061,.069)
    }else{
      // Replaceable ceramic heaters sit behind a guard. Its warm
      // reveal faces down into the hand slot beneath the projecting lip.
      block(seal,x+.082,1.496,z,.512,.191,.039)
      block(mica,x+.052,1.173,z,.484,.183,.048)
      const centre=1.308
      a.t.pipe(brass,point(x+.16,centre,z-.212),point(x+.16,centre,z+.212),.032,10)
      for(const k of hands){
        block(shell,x+.119,centre-.019,z+k*.223,.073,.137,.148)
        boss(nickel,x+.168,x+.207,centre-.033,z+k*.219,.033,6)
      }
      for(let j=0;j<3;j++)fold(mica,x+.045,x+.083,2.297-.092*j,z,.384,.052)
      block(tone,x+.096,stop-.262,z,.363,.166,.04)
      block(brass,x+.113,stop-.251,z,.215,.055,.027)
    }
  }
}
