import { type Yard, ink } from '../../urban/admiralty/works'
import { cast, pad, slab, up } from '../fabric/armour'
import { inland } from '../harbours/reveal'
import { chalk, seal, slate, watch } from './headworksStock'
import { hands, steel } from './section'

const axis=4.772, face=6.553

// The dry stair in each blade discharges onto a different side of
// the viaduct. A protected waiting room occupies one end of the deck.
// The longer, uncovered end leaves room for a winch evacuation.
function refuge(d:Yard,y:number){
  const {t,box,mid,fine}=d
  pad(d,2.067,9.492,18.794,6.728,y-.976,y+.026,1.132,slate)
  pad(d,-4.403,7.971,5.312,3.652,y-.213,y+3.524,.61,chalk)
  pad(d,.428,8.436,15.419,4.913,y+3.297,y+3.951,.715,seal)
  for(const s of hands)
    t.beam(slate,[s*axis,y-5.241,6.145],[s*axis,y-.655,10.731],.967,1.056)
  box(d.service,2.064,y+.447,12.55,16.455,1.073,.361)
  box(chalk,6.912,y+1.644,9.581,.518,3.716,.612)
  if(!mid)return
  watch(d,-4.413,y+1.972,9.797,4.283,1.608,3)
  slab(d,[axis,y+1.44,2.538,3.028,.316],face-.367,face+.183,cast,.146)
  for(const s of hands){
    box(steel,axis+s*.517,y+1.337,6.773,.964,2.547,.203)
    box(d.light,axis+s*.469,y+2.811,6.763,.748,.127,.134)
    const x=2.067+s*9.048
    box(seal,x,y+.446,9.469,.342,1.131,4.681)
    box(d.light,x,y+.976,10.891,.371,.176,.87)
    const u=2.067+s*8.618
    t.beam(d.lip,[u-s*.58,y+.485,12.55],[x,y+.485,11.798],1.126,.342)
  }
  box(steel,2.081,y+.986,12.561,16.541,.173,.47)
  box(d.light,2.056,y+3.271,10.614,9.671,.171,.224)
  if(!fine)return
  box(ink,2.142,y+3.826,10.821,9.726,.285,.196)
  box(steel,-1.514,y+1.541,9.326,.193,3.638,.22)
  for(const s of hands){
    box(d.fire,-4.426+s*1.193,y+.523,9.801,1.247,.137,.109)
    box(d.lip,axis+s*.208,y+1.272,6.883,.085,.531,.084)
    box(d.lip,s*axis,y-.612,12.851,2.083,.399,.248)
    box(d.fire,s*axis,y-.596,12.997,1.212,.142,.094)
  }
}

export function cliffPier(d:Yard,lo:number,hi:number){
  const {t,box,mid,fine}=d,h=hi-lo,m=(hi+lo)*.5
  const a=Math.min(3.137,h*.153)
  for(const s of hands){
    // The haunches engage the outer breast of both shoes. The long
    // daylight slot runs along the thinner faces of the concrete.
    t.loft(chalk,[
      [lo,9.24,3.461,1.217,0,-s*.398],
      [lo+a,9.24,3.461,1.217,0,-s*.398],
      [lo+2*a,face,1.884,.863],
      [hi-2.11*a,face,1.884,.863],
      [hi-a,9.035,3.069,1.184,0,-s*.739],
      [hi,9.035,3.069,1.184,0,-s*.739],
    ],[s*axis,0,0],up)
    if(!mid||h<8)continue
    // A recessed lift return on the lee face with a stainless guide
    // pair that disappears inside both flared end blocks.
    box(seal,-s*axis,m,s*6.672,2.164,h-.854,.766)
    box(ink,-s*axis,m,s*7.074,1.382,h-1.076,.19)
    for(const k of hands)box(steel,-s*axis+k*.627,m,s*7.165,.193,h-1.382,.243)
    box(slate,s*6.602,m,-s*1.157,.515,h-1.425,1.869)
    if(fine)box(d.lip,s*6.892,m,-s*1.163,.233,h-1.792,.412)
  }
  const stages=h<30?[]:h<81?[m]:[lo+.296*h,hi-.293*h]
  for(const [i,y] of stages.entries())refuge(i?inland(d,0,0):d,y)
  // Slender ties between the occupied levels, never a band round
  // the outside of the shaft. Extra height adds only these ties.
  const n=Math.round(h/68)
  for(let j=1;j<n;j++){
    const y=lo+j*h/n
    if(stages.some(v=>Math.abs(v-y)<10))continue
    box(slate,0,y,0,7.72,2.707,9.637)
    if(!mid)continue
    for(const s of hands){
      box(steel,0,y+.981,s*4.798,7.423,.741,.623)
      if(fine)box(seal,0,y+.954,s*5.123,5.867,.244,.113)
    }
  }
}
