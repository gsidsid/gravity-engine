import type { PortTheme } from '../../berths/reserve'
import { metal } from '../../port/metalwork'
import type { V, Axes } from '../../vessel/geometry'
import { handoffShelf, pressureKitchen } from './thermal'
import { flatTop, dryBins } from './solar'
import { type Bay, shelf } from '../tenants/returnsJoinery'
import { urns } from '../tenants/returnsTrade'
import { linen, pair, seal, soot, zinc } from '../tenants/workbench'
import { merchant } from './shops'
import { signature } from './lettering'
import { finishes } from './paint'
import { specials } from './specials'

const n:V=[0,0,-1]
const clay=metal.grit(0xb65f37),tea=metal.ceramic(0x397872)
const ream=metal.grit(0xd6c5a7),brush=metal.grit(0x372922)

// Small printed paper slips behind the warmed serving glass. The
// appliance below still owns the drawer and its access clearances.
// No words or advertising treatment on the pickup mechanism itself.
function menu(b:Bay,theme:PortTheme){
  const {x,box,depth,top,fine,at,lod,dry,ice}=b
  const maker=merchant(theme,'BROTH')
  const {field,bead,wall}=finishes(maker)
  const z=depth-.069,y=top-.364
  const w=dry?.653:ice?.712:.68
  box(field,x,y,z*.5-.026,w+.05,.452,z-.015)
  if(ice){
    // The condenser is too wet for paper slips. Two enameled metal
    // cassettes slide independently into a sealed, backlit recess.
    box(wall,x,y,z-.029,w+.009,.41,.032)
    for(const [i,name] of specials[theme].entries()){
      const u=x-.018,v=y+.097-.194*i
      box(soot,u,v,z-.01,w-.023,.163,.033)
      box(seal,u-.007,v,z+.008,w-.072,.133,.018)
      box(i===0?b.lamp:zinc,u+.316,v,z+.014,.017,.084,.019)
      box(bead,u,v+.078,z+.008,w-.093,.015,.024)
      if(lod)signature(b.g,{...maker,name},at(u-.014,v,z+.022),w-.134,.074,.006,lod,'name',n,
        i===0?metal.optic(0xb3c8b8):linen)
    }
    if(fine)for(const s of pair){
      const u=x+s*.354
      box(zinc,u,y,z-.014,.029,.446,.072)
      for(const a of pair)b.bolt(u,y+.177*a,z+.022,.007)
    }
  }else if(dry){
    // Visible margins of a torn order book clamped on the kitchen
    // spindle, including small punched stubs left by previous issues.
    box(tea,x+.023,y+.003,z-.033,w+.018,.408,.029)
    box(clay,x-.012,y-.005,z-.015,w-.011,.39,.038)
    box(ream,x+.007,y-.016,z+.007,w-.037,.358,.014)
    const tab=x-w*.5+.074
    box(brush,tab,y,z+.014,.027,.342,.009)
    box(bead,tab,y+.174,z+.01,.102,.078,.042)
    b.bolt(tab,y+.183,z+.031,.011)
    if(fine){
      for(let i=0;i<6;i++)box(ream,tab,y+.103-i*.047,z+.018,.014,.016,.008)
      b.wear(x+.043,y+.128,z+.014,w-.211,.016,9,5.414)
      b.wear(x,y-.165,z+.014,w-.158,.022,12,7.371)
    }
    for(const [i,name] of specials[theme].entries())if(lod){
      const u=x+.052+(i?.011:-.003),v=y+.057-i*.134
      signature(b.g,{...maker,name},at(u,v,z+.019),w-.205,.082,.006,lod,'name',n,i?brush:clay)
    }
  }else{
    box(wall,x,y,z-.026,w+.032,.418,.042)
    box(ream,x,y,z-.008,w,.382,.018)
    if(fine){
      box(linen,x,y+.193,z,w+.066,.039,.029)
      for(const s of pair){
        const u=x+s*w*.363
        box(bead,u,y+.169,z+.015,.041,.062,.024)
        b.bolt(u,y+.186,z+.027,.007)
      }
    }
    if(!lod)return
    for(const [i,name] of specials[theme].entries())
      signature(b.g,{...maker,name},at(x,y+.067-i*.137,z+.004),w-.084,.081,.004,lod,'name',n,brush)
    box(brush,x,y-.004,z+.001,w-.13,.004,.002)
  }
}

// Range bowls nest on open stainless draining rods. Two dishes in a
// stack share a foot ring. Darkened rims reveal an empty, glazed bore.
function scullery(b:Bay){
  const {x,base,box,t,at,fine,lod,w,top}=b
  const axes:Axes=[[0,1,0],[1,0,0],[0,0,-1]]
  const depth=.133
  for(const s of pair)box(zinc,x+s*(w*.5-.047),(top+base)*.5,.019,.048,top-base,.064)
  const rows=[base+.192,base+.624,top-1.137]
  for(const [k,y] of rows.entries()){
    shelf(b,y)
    for(let i=0;i<4;i++){
      const u=x+w*(i-1.5)*.23,lit=(i+k)%2
      const count=lod?(i*2+k)%3+1:1
      for(let j=0;j<count;j++){
        const v=y+.031*j
        t.turn(lit?tea:linen,at(u,v,depth),
          [[-.004,0],[-.004,.046],[.012,.05],[.031,.086],[.083,.118],
           [.088,.116],[.086,.104],[.034,.069],[.027,0]],fine?18:lod?12:8,axes)
        if(j===count-1&&lod)t.turn(clay,at(u,v,depth),
          [[.077,.114],[.078,.119],[.084,.118],[.084,.113]],16,axes)
      }
    }
  }
  const y=top-.402
  box(soot,x,y,.066,w-.032,.544,.159)
  box(b.trim,x,y+.204,.134,w-.079,.068,.071)
  for(let i=0;i<5;i++){
    const a=x+(i-2)*(w-.087)/5
    box(i%2?tea:clay,a,y,.157,.167,.242,.064)
    box(linen,a,y+.024,.195,.119,.083,.019)
    if(lod)box(seal,a,y-.048,.192,.066,.019,.015)
  }
}

export function larder(b:Bay[],theme:PortTheme){
  menu(b[1],theme)
  if(theme==='ice'){
    handoffShelf(b[0])
    pressureKitchen(b[2])
  }else if(theme==='badlands'){
    flatTop(b[0])
    dryBins(b[2])
  }else{
    urns(b[0])
    scullery(b[2])
  }
}
