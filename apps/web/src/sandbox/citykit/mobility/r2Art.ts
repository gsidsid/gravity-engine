import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { type Yard, ink, rib, zinc } from '../../urban/admiralty/works'
import { weld } from '../fabric/armour'
import { routeLegend as legend } from '../interline/portalFixtures'
import { opal } from '../roadlights/lightbox'
import { commandYard } from '../fabric/command'
import { returnWall } from '../harbours/reveal'
import type { Coating, V } from '../../vessel/geometry'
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
  // Cross-track hangs from the two identical bearing points. The
  // collector, filter and gutter are wholly inside the 2.492 m width.
  if(d.ice){
    box(d.lip,x,y+.031,z,.311,1.075,2.367,.046)
    for(const k of hands){
      box(d.hull,x,y,z+k*1.185,.331,.961,.122,.028)
      if(mid&&k>0)d.t.pipe(zinc,[x,y-.512,z-1.163],[x,y-.512,z+1.163],.052,fine?10:6)
    }
  }else if(d.dry){
    box(d.hull,x,y-.035,z,.284,1.063,2.418)
    box(weld,x,y+.471,z,.331,.195,2.492)
    if(mid)for(const k of hands){
      box(rib,x,y-.021,z+k*1.197,.301,.723,.059)
      if(fine)for(let i=-2;i<=2;i++)box(steel,x,y+i*.119,z+k*1.232,.317,.053,.025)
    }
  }else{
    box(d.service,x,y,z,.279,1.031,2.489)
    box(d.feature,x,y+.487,z,.327,.163,2.472)
    box(alloy,x,y-.511,z,.331,.111,2.318)
    if(mid)for(const k of hands)box(weld,x,y+.449,z+k*.832,.287,.217,.316)
  }
  for(const k of hands){
    const a=returnWall(d,x,z,k)
    a.box(shade,0,y,.168,2.319,.938,.108)
    if(k>0){
      legend(a,'LIFTS',-.264,y,.227,1.419,.468,jade)
      arrow(a,.782,y,.222,.457,2,jade)
    }else legend(a,'BAY '+id,0,y,.227,1.869,.453,opal)
    if(mid){
      // Bay-dependent physical locator bars let a passenger match both
      // faces to one carriage even where the text is seen edge-on.
      for(let i=0;i<id;i++)a.box(guide,(i-.5*(id-1))*.162,y-.391,.218,.119,.041,.036)
    }
    if(fine)for(const s of hands)
      a.t.pipe(weld,[.953*s,y+.392,.187],[.953*s,y+.392,.249],.037,6)
  }
}

// Passenger grip ribs are shallow crowned inlays, with two lands in
// contact along their whole length. The outer row is seated on the
// carrier mat. No detached paint or extra buried lids at the datum.
function grip({t}:Yard,m:Coating,x:number,z:number,w:number,l:number,rise:number,base=level){
  const a:V=[x,base+rise,z-l*.5],b:V=[x,base+rise,z+l*.5]
  for(const k of hands){
    const u=x+k*w*.5
    t.face([[u,base,a[2]],[u,base,b[2]],b,a],m,[0,1,0])
  }
  for(const p of [a,b]){
    const v=p[2]
    t.face([[x-w*.5,base,v],p,[x+w*.5,base,v]],m,[0,0,v-z])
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
    // Leave a 35 mm margin beyond the final 31.403 m cleat. The
    // carrier still terminates ahead of the stop rail at 31.6895.
    box(slip,-.152,level,s*13.312,63.181,.006,.358)
    for(let i=1;i<coachCentres.length;i++){
      const x=coachCentres[i]-galleryCentre
      for(const k of hands){
        const u=x+k*doorway
        box(boot,u,level-.013,s*11.513,2.102,.073,.337)
        box(guide,u,level+.023,s*11.511,1.942,.027,.144)
        if(!mid)continue
        for(const a of hands)grip(d,frost,u+a*.997,s*11.966,.059,.488,.005)
        if(fine)for(let j=-4;j<=4;j++)
          grip(d,ink,u+j*.211,s*12.359,.069,.234,.006)
      }
    }
    if(mid)for(let j=0;j<16;j++){
      const x=-30+j*4
      grip(d,ink,x,s*12.436,.053,1.313,.0025)
      if(fine)for(let i=-3;i<=3;i++)
        grip(d,zinc,x+i*.453,s*13.311,.088,.294,.004,level+.003)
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
