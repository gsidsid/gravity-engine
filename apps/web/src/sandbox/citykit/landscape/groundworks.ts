import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { cell, type Pass } from './earth'
import { coppice } from './coppice'
import { gallery } from './gallery'
import { verge } from './verge'

// Keep the crown behind the retaining edge, including on the corners.
// The largest walk separates entire root fields. Smaller plots have just
// one shared root system with no centre joint.
export function groundworks(w:Works,theme:PortTheme,width:number,depth:number,
                            plan:number,level:Pass) {
  const ice=theme==='ice',dry=theme==='badlands',L=width*.5
  const wide=plan===0||plan===2||plan===9||ice&&depth>=39||dry&&plan===10
  const span=wide?(depth-6)/2:depth
  const rows=wide?2:1
  if(wide){
    const offset=plan%2?-.112:.109
    const length=Math.floor(width*(ice?.879:dry?.51:.736))
    // The winter passage runs both ways right through the windbreak.
    const run=()=>gallery(w,theme,level,ice?0:width*offset,length,plan)
    if(ice)w.heatedFloor(run)
    else run()
  }
  for(let j=0;j<rows;j++){
    const z=wide?(j-.5)*(span+6):0
    const key=13+plan*153+j*73
    const split=width>=50&&(plan===0&&j===0||plan===3||plan===9&&j===1||plan===1)
    const centre=width*([.063,-.118,.027,.074,-.097][plan]??-.096)*(j?-1:1)
    const intervals=split?[[-L,centre-2.45],[centre+2.45,L]]:[[-L,L]]
    for(const [i,[a,b]] of intervals.entries()){
      const seed=key+71*i,extent=b-a
      const {point,soil}=cell(w,theme,level,(a+b)/2,z,extent,span,seed)
      const effort=level===2&&width*depth>2800&&wide&&j===1?1:level
      verge(w,theme,effort,seed,extent,span,point)
      const count=ice?Math.max(2,Math.round(extent/26)):
        dry?(seed%8===1?0:extent>50?2:1):Math.ceil(extent/25)
      for(let t=0;t<count;t++){
        const jitter=Math.sin(seed*19+t*1031)
        const f=.5+((t+.5+.19*jitter)/count-.5)*(1-12/extent)
        const [X,,rawZ]=point(f,span<=16?2.08:2.074+.791*Math.sin(seed*7.5+87.27*t))
        const Z=z+Math.max(4.68-span/2,Math.min(span/2-4.68,rawZ-z))
        const h=soil(X,Z)
        const detail=effort===2&&(t>0||i+j>0)?1:effort
        const tree=()=>coppice(w,theme,detail,X,h,Z,seed*7+29*t,soil)
        // Needles shed snow rather than presenting a solid roof to the
        // accumulation pass. Keep a real dusting on selected windward trees.
        if(ice&&(seed+t)%3!==1)w.heatedFloor(tree)
        else tree()
      }
    }
  }
}
