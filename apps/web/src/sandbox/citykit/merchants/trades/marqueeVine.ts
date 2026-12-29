import { metal } from '../../../port/metalwork'
import { type Rig, bronze, gun, nickel, oak, pair, steel, zinc } from './kit'
import { applied, birch, black, butter, channel, copper, oilskin, seal, survey, verdigris } from './marqueeCast'

const peat=metal.grit(0x473124),spruce=metal.enamel(0x244234),linen=metal.cord(0xc9b27f)
const amber=metal.optic(0xcd9147),frost=metal.optic(0x8fa882),algae=metal.glass(0x2a5747)

// A drainer and two upper trellis rails attach to the weather posts at
// the greenhouse. Plants stay inside the glass below. Very little solid
// area at the sign permits the high vents to draw through the grille.
export function trellis(b:Rig){
  const q=survey(b),{x,u,y,d,z,dir:s,variant,run}=q
  const {box,rod,p,at,t,fine,ice,dry,mid,span,bolt}=b
  const m=ice?nickel:dry?copper:verdigris
  const x0=p.left+.104,x1=p.right-.104,rail=d-.323
  const foot=3.616,top=ice?4.359:4.309
  for(const side of pair){
    const a=mid+side*(span*.5-.166)
    box(steel,a,3.903,rail-.046,.093,1.087,.127)
    t.beam(ice?steel:dry?peat:oak,at(a,top,rail-.068),at(a,3.432,.411),.065,.083)
    box(m,a,3.533,rail-.018,.163,.182,.176)
    if(fine)bolt(a,3.561,rail+.07)
  }
  rod(m,[x0,top,rail],[x1,top,rail],.039,10)
  rod(gun,[x0,foot,rail],[x1,foot,rail],.044,11)
  if(ice){
    // Frost's closed return and trace loop. Carry the word in open
    // shadow between the two plumbing runs. Twin isolation collars
    // interrupt the raised side, leaving the collection bay clear.
    rod(steel,[x0,4.448,rail-.043],[x1,4.448,rail-.043],.035,10)
    const a=x1-.058
    box(nickel,a,4.308,rail-.026,.182,.387,.186)
    for(const side of pair){
      const v=x+side*(run*.5+.147)
      box(zinc,v,4.294,d-.174,.145,.073,.352)
      box(nickel,v,4.392,rail-.019,.108,.168,.131)
      if(fine)bolt(v,4.307,d-.005)
    }
    box(verdigris,x,4.296,d-.081,run+.481,.079,.106)
    channel(b,q,frost,4.296,d-.081)
  }else if(dry){
    // Heat shield of overlapping canvas battens, attached to one end
    // of the transfer rail. Lettering is painted onto three slats and
    // continues across the narrow seams.
    const w=run+.558
    for(const e of pair){
      const a=x+e*(w*.5-.084)
      box(oilskin,a,3.951,d-.169,.069,.793,.327)
      box(copper,a,4.272,d-.076,.112,.074,.313)
    }
    for(let j=-1;j<=1;j++){
      const a=x+j*.052*s
      const h=y+j*.239
      box(linen,a,h,d-.034,w-.119*Math.abs(j),.235,.101)
      if(fine)for(const e of pair)bolt(a+e*(w*.5-.113),h,d+.016,.009)
    }
    applied(b,q,peat,.048)
    box(copper,x+s*.058,4.355,d-.096,w+.122,.121,.332)
    box(peat,x+s*.029,4.342,d+.049,w+.273,.053,.077)
    const a=u-s*.327
    t.beam(gun,at(a,top,rail),at(x,4.337,d-.164),.053,.035)
  }else{
    // Stencilled letters on a single stained horticultural light. Two
    // clips at each end bridge back to the brass support rods.
    const w=run+.45
    box(algae,x,y,z-.042,w,.684,.046)
    for(const e of pair){
      const a=x+e*(w*.5-.039)
      const h=e<0?foot:top
      box(verdigris,a,y,d-.084,.076,.704,.179)
      rod(bronze,[x-w*.5-.039,h,d-.04],[x+w*.5+.039,h,d-.04],.031,11)
      for(const v of [foot,top]){
        box(steel,a,v,d-.143,.099,.093,.415)
        if(fine)bolt(a,v,d+.064,.011)
      }
    }
    applied(b,q,butter)
  }

  // Leaf punches register against a separate ventilated end hanging.
  // The stock changes with environment. The raised seal is the same
  // press cut as the brand signed at the indoor specimen bench.
  for(const e of pair){
    const a=u+e*.311
    box(m,a,4.113,d-.189,.064,.529,.317)
    if(fine)bolt(a,4.316,d-.032)
  }
  const v=3.963
  box(ice?steel:dry?copper:oak,u,v,d-.071,.834,.826,.119)
  box(ice?birch:dry?peat:spruce,u,v,d-.003,.771,.781,.049)
  seal(b,q,v,d+.049,ice?black:dry?amber:birch)
  const spare=mid+s*(span*.5-.487)
  // Short irrigator returns on the otherwise open tail of the rail.
  const n=1+variant
  for(let j=0;j<n;j++){
    const a=spare-s*j*.116
    const high=top-.104-j*.087
    const low=foot+.081
    if(Math.abs(a-x)<run*.5+.365)break
    rod(m,[a,foot,rail+.031],[a,high,rail+.031],.024,7)
    rod(steel,[a,low,rail+.031],[a,low+.052,rail+.031],.037,8)
    rod(m,[a,high-.008,rail+.031],[a,high+.058,rail+.099],.031,8,.022)
  }
}
