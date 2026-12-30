import { metal } from '../../port/metalwork'
import { both, iron, nickel, seal, type Drawing } from './stock.ts'
import type { Seat, Side } from './outworksSeat.ts'

// Three real members over the occupied building below. The apron bears
// on the transfer slab at z 53.86. The rolled lower lip is visible from
// the street. The centre service chase lines up with the 34.56 m return.
export function apron(d:Drawing,end:Side) {
  const {box,h,mid,fine,coat,face,rim,ice,sand}=d
  const f=h.floor
  box(iron,0,f-4.17,end*54.69,205.8,6.1,2.73,.17)
  box(ice?coat:rim,0,f-.82,end*55.3,208.1,.89,3.38,.091)
  box(sand?coat:face,0,f-7.58,end*55,207.6,.92,3.28,.098)
  box(seal,0,f-4.14,end*56.08,30.4,4.91,.55,.134)
  for(const s of both){
    const x=7.48*s
    box(ice?coat:face,x,f-4.06,end*56.57,14.35,4.26,.72,.17)
    box(rim,x,f-2.54,end*56.96,13.48,.29,.25)
    if(mid) {
      box(iron,x-5.56*s,f-4.45,end*57.12,.46,1.36,.86,.072)
      box(metal.optic(0xb6a678),x+5.96*s,f-3.49,end*56.97,.86,.21,.11)
    }
    if(fine)for(const n of [-1,0,1]){
      box(nickel,x+6.78*s,f-4.07+n*1.26,end*56.95,.27,.49,.34,.049)
    }
  }
}

// One end of the service apron. Structural stops and splice plates occur
// at the recessed shaft and wing bearings, never in a domestic window.
export function returnAir(q:Seat) {
  const {h,ice,sand,mid,fine,wall,lip,rib,pad,block,pier,lock}=q
  const f=h.floor
  for(const x of [17.28,62.98,99.68]) {
    const w=x>90?7.65:3.28
    block(rib,x,f-4.09,56.56,w,7.19,1.56,.14)
    block(wall,x,f-4.02,57.42,w-.46,5.94,.55,.126)
    if(mid)block(lip,x,f-1.49,57.7,w-.93,.261,.47)
    for(const b of both)for(const a of both)
      lock(x+b*(w*.5-.74),f-4.04+a*1.92,57.69)
  }
  for(const [x,w] of [[40.12,41.25],[79.68,29.27]]){
    const y=f-4.17
    if(ice) {
      // Insulated access drawers end above a heated condensate trough.
      const n=x>60?3:4
      for(let j=0;j<n;j++) {
        const a=x+w*((j+.5)/n-.5)
        block(wall,a,y+.24,56.46,w/n-.26,4.25,1.14,.19)
        if(mid)block(rib,a+1.54,y-.78,57.17,w/n-.56-3.08,.29,.36,.057)
      }
      block(lip,x,y-2.19,56.69,w-.12,.52,1.78,.084)
    } else if(sand) {
      // The screen is a dark recirculation opening. The dust
      // hoods terminate in short, replaceable rectangular cassettes.
      block(pad,x,y,56.19,w,4.23,.54,.081)
      for(const a of both)block(lip,x,y+a*1.89,56.88,w-.14,.38,1.55,.042)
      if(mid)for(let j=0;j<8;j++) {
        const a=x+w*((j+.5)/8-.5)
        pier(rib,a,56.92,y-1.77,y+1.78,.34,1.12)
        if(fine)block(wall,a,y-.86,57.52,.57,1.37,.27,.058)
      }
    } else {
      block(pad,x,y,56.16,w,4.15,.56)
      for(const a of both)block(lip,x,y+a*1.31,56.71,w-.25,.37,1.06,.049)
      for(const a of both)block(rib,x+a*w*.245,y,56.98,.91,4.7,1.94,.112)
      if(mid)block(wall,x,y-.12,56.52,w-.22,.62,.49,.082)
    }
    if(mid){
      // Lower bearing caps overhang the edge enough to read from below.
      block(rib,x,f-7.46,56.45,w-.23,.93,2.56,.077)
      block(lip,x,f-7.93,56.67,w-.92,.28,1.44,.052)
      if(fine)for(let j=0;j<4;j++)block(iron,x+w*((j+.5)*.25-.5),f-7.96,56.47,.45,.43,2.24,.063)
    }
  }
}

// The sign stays fixed to the original faience. These stops surround the
// 48 x 6 m lettering recess, and clear the narrow light below it.
export function bezel(d:Drawing,end:Side){
  const {h,box,face,rim,mid,fine}=d
  const low=h.soffit
  box(rim,0,low+8.49,end*53.03,52.38,.44,.84,.088)
  box(iron,0,low+1.4,end*53.07,51.36,.401,1.08,.07)
  for(const s of both){
    box(face,s*25.77,low+4.96,end*53.21,1.31,7.51,1.29,.135)
    box(rim,s*25.44,low+4.94,end*53.91,.39,6.71,.34,.06)
    if(mid)for(const b of both){
      box(seal,s*25.86,low+4.96+b*2.83,end*53.97,1.17,.72,.53,.076)
      if(fine)box(nickel,s*25.91,low+4.96+b*2.83,end*54.27,.4,.39,.16,.041)
    }
  }
}
