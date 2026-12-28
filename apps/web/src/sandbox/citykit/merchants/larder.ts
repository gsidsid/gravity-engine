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

const n:V=[0,0,-1]
const clay=metal.grit(0xb65f37),tea=metal.ceramic(0x397872)
const ream=metal.grit(0xd6c5a7),brush=metal.grit(0x372922)
const order:Record<PortTheme,string[]>={
  alpine:['Barley soup','Leek broth'],ice:['Hot stock','Root stew'],badlands:['Red lentil','Flatbread']
}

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
  box(wall,x,y,z-.026,w+.032,.418,.042)
  box(ice?seal:ream,x,y,z-.008,w,.382,.018)
  if(fine){
    box(dry?bead:linen,x,y+.193,z,w+.066,.039,.029)
    for(const s of pair){
      const u=x+s*w*.363
      box(bead,u,y+.169,z+.015,.041,.062,.024)
      b.bolt(u,y+.186,z+.027,.007)
    }
    if(dry)b.wear(x,y-.209,z-.0335,w-.062,.02,8,6)
  }
  if(!lod)return
  const ink=ice?linen:brush
  for(const [i,name] of order[theme].entries()){
    const line={...maker,name}
    signature(b.g,line,at(x,y+.067-i*.137,z+.004),w-.084,.081,.004,lod,'name',n,ink)
  }
  box(ink,x,y-.004,z+.001,w-.13,.004,.002)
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
