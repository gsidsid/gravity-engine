import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { Z,type V,sub,cross } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast'
import { setLine } from '../letterpress/measure'
import { datum } from './paint'

const alpine={field:metal.enamel(0x124335),ink:metal.optic(0xe8dbb1),
  trim:metal.turned(0xb78b45),casework:metal.satin(0x434c43)}
const ice={field:metal.enamel(0x22314f),ink:metal.optic(0x89ddd8),
  trim:metal.ceramic(0xc5d4cf),casework:metal.satin(0x506571)}
const badlands={field:metal.grit(0x772f1c),ink:metal.optic(0xf4b956),
  trim:metal.satin(0xb68442),casework:metal.satin(0x52483e)}

export function postalFinish(theme:PortTheme){
  return theme==='ice'?ice:theme==='badlands'?badlands:alpine
}

// Mount on the +Z plane of a painted case. Every cap keys five mm into
// the skin. Sign sizes refer to the clear aperture, including the seal.
export function cityPost(g:Works,theme:PortTheme,level:number,x:number,y:number,z:number,
                         width:number,height:number,mode:'full'|'seal'|'name'='full'){
  if(!(width>0&&height>0))return
  const {ink,trim}=postalFinish(theme)
  const raise=level?.016:.008
  const depth=raise+.005
  const word='CITY POST'
  const emblem=mode!=='name',text=mode!=='seal'
  const run=text?setLine(theme,word,100,1,true).width+.051:0
  const gap=emblem&&text?.29:0
  const h=Math.min(height,width/(run+gap+(emblem?1.264:0)))
  const length=h*(run+gap+(emblem?1.264:0))
  const center=x-length*.5
  if(emblem){
    const at=datum([center+.632*h,y,z+raise],Z)
    // The shoulder is a folded priority envelope. Split the two flaps
    // and fold the trailing wing back on itself as an open chevron.
    const wing=(...path:number[])=>{
      const front:V[]=[],back:V[]=[]
      for(let j=0;j<path.length;j+=2){
        front.push(at(path[j]*h,path[j+1]*h,0))
        back.push(at(path[j]*h,path[j+1]*h,-depth))
      }
      front.reverse()
      back.reverse()
      g.g.face(front,ink,Z,front.map(()=>Z))
      for(let j=0;j<front.length;j++){
        const k=(j+1)%front.length
        g.g.face([front[j],front[k],back[k],back[j]],trim,cross(sub(front[k],front[j]),Z))
      }
    }
    wing(-.584,.396,.095,.396,.279,.213,-.398,.213)
    wing(-.617,.134,-.347,.134,-.159,-.054,-.429,-.054)
    wing(-.263,.134,.238,.134,.047,-.061)
    wing(.109,-.114,.616,.365,.616,.087,.114,-.239)
    wing(-.33,-.115,-.116,-.115,.129,-.367,-.071,-.367)
    wing(.187,-.253,.616,.023,.616,-.367,.189,-.367)
  }
  if(text){
    const at=datum([center+length-h*run*.5,y,z+raise],Z)
    castText(g.g,theme,word,h*run,h,ink,Z,at,depth,trim,true)
  }
}
