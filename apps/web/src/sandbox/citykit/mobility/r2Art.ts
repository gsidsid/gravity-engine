import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { legend, weld } from '../fabric/armour'
import { commandYard } from '../fabric/command'
import { returnWall } from '../harbours/reveal'
import { paint } from '../harbours/sill'
import { alloy, guide } from '../interline/bayframe'
import { boot, hands, ochre, steel } from '../interline/section'
import { arrow } from '../transfers/approachMarks'
import { frost, jade, shade, slip } from '../transfers/finishes'
import { coachCentres, doorway, platform } from './r2.ts'

const {first,last,edge,back,aisle,level}=platform
const half=(last-first)/2
export const galleryCentre=first+half

// Across the gallery, never across the running line. These two-sided
// boards are hung from the same bearing roof as the existing lights.
function board(d:Yard,x:number,z:number,id:number){
  const {box,mid,fine}=d
  const y=-8.184
  for(const k of hands){
    const a=z+.832*k
    box(rib,x,-7.085,a,.128,1.259,.139)
    if(mid)box(zinc,x,-7.519,a,.192,.307,.254)
  }
  box(d.ice?d.lip:d.dry?d.hull:d.feature,x,y,z,.331,1.137,2.492,.126)
  for(const k of hands){
    const a=returnWall(d,x,z,k)
    a.box(shade,0,y,.168,2.319,.938,.108,.053)
    if(k>0){
      legend(a,'LIFTS',-.264,y,.227,1.419,.468,jade)
      arrow(a,.782,y,.222,.457,2,jade)
    }else legend(a,'BAY '+id,0,y,.227,1.869,.453,frost)
    if(fine)for(const s of hands)
      a.t.pipe(weld,[.953*s,y+.392,.187],[.953*s,y+.392,.249],.037,6)
  }
}

// The platform sits on the exposed strip of ballast behind the outboard
// wheel rail. The columns, glazing, handrails and weather vents remain on
// their original stations. The end rail closes the last 340 mm.
function walk(d:Yard,s:-1|1){
  const {box,mid,fine}=d
  const z=s*aisle
  d.g.heatedFloor(()=>{
    box(alloy,0,-13.6,z,2*half,1.9,back-edge)
    // A 16 mm rub strip sits directly on the concrete. Its end caps
    // meet the deck at the datum, leaving the two visible ends clean.
    box(ochre,0,level+.008,s*11.059,2*half,.016,.277)
    paint(d,slip,-.247,level+.009,s*13.312,62.991,.358)
    for(let i=1;i<coachCentres.length;i++){
      const x=coachCentres[i]-galleryCentre
      for(const k of hands){
        const u=x+k*doorway
        box(boot,u,level-.013,s*11.513,2.102,.073,.337)
        box(guide,u,level+.023,s*11.511,1.942,.027,.144)
        if(!mid)continue
        for(const a of hands)paint(d,frost,u+a*.997,level+.018,s*11.966,.059,.488)
        if(fine)for(let j=-4;j<=4;j++)
          paint(d,ink,u+j*.211,level+.021,s*12.359,.08,.234)
      }
    }
    if(mid)for(let j=0;j<16;j++){
      const x=-30+j*4
      paint(d,ink,x,level+.014,s*12.436,.057,1.313)
      if(fine)for(let i=-3;i<=3;i++)
        paint(d,zinc,x+i*.453,level+.019,s*13.311,.088,.294)
    }
  })
  const a=half-.171
  box(rib,a,level+.174,z,.279,.416,2.742,.052)
  for(const k of hands){
    box(steel,a,level+.765,z+1.194*k,.137,1.217,.194,.028)
    if(mid)box(d.fire,a-.062,level+.946,z+1.194*k,.094,.505,.103)
  }
  for(const h of [.768,1.311])
    d.t.pipe(h>1?ochre:zinc,[a,level+h,z-1.267],[a,level+h,z+1.267],.068,fine?12:6)
  for(let i=1;i<coachCentres.length;i++)board(d,coachCentres[i]-galleryCentre,z,i+1)
}

export function r2Platform(g:Works,theme:PortTheme,detail:number){
  const d=commandYard(g,theme,detail)
  for(const s of hands)walk(d,s)
}
