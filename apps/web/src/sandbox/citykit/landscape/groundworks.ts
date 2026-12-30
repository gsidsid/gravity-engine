import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { cell, type Pass } from './earth'
import { coppice } from './coppice'

// Never plant a full height crown across an alley. Large troughs are
// divided at the walk itself, including coping and the planted rise.
export function groundworks(w:Works,theme:PortTheme,width:number,depth:number,
                            plan:number,level:Pass) {
  const wide=depth>30
  const span=wide?(depth-6)/2:depth
  const rows=wide?2:1
  for(let j=0;j<rows;j++){
    const z=wide?(j-.5)*(span+6):0
    const key=13+plan*153+j*73
    const split=width>=50&&(plan!==1||j===0)
    const L=width/2
    const centre=width*([.063,-.118,.027,.074,-.097][plan]??0)*(j?-1:1)
    const intervals=split?[[-L,centre-2.45],[centre+2.45,L]]:[[-L,L]]
    for(const [i,[a,b]] of intervals.entries()){
      const seed=key+71*i
      const {point,soil}=cell(w,theme,level,(a+b)/2,z,b-a,span,seed)
      const count=theme==='alpine'&&b-a>=34&&seed%5!==1?2:1
      if(theme==='ice'&&i===1&&key%3===0||theme==='badlands'&&i===0&&key%4===0)continue
      for(let t=0;t<count;t++){
        const f=count===2?.266+t*.45:.414+.155*Math.sin(seed)
        const [X,h,Z]=point(f,2)
        coppice(w,theme,level,X,h,Z,seed*7+29*t,soil)
      }
    }
  }
}
