import { castText } from '../letterpress/cast'
import { Z, type Coating, type V } from '../../vessel/geometry'
import { type Bench, milk, led } from './craft.ts'

export function letters({g,theme}:Bench, text:string,[x,y,z]:V,cap:number,tint:Coating=milk){
  const span=Math.max(.755, text.length*.8875-.13)*cap
  castText(g,theme,text,span,cap,tint,Z,(u,v,w)=>[x+u,y+v,z+w],Math.max(.0035,.041*cap))
}

// Counter terminal with a contactless reader and status legend. All
// controls stand proud of the cover plate, with a gasket behind the lens.
export function terminal(b:Bench,[x,y,z]:V,width:number,action:string){
  const {g,m,fine}=b
  const at=(a:number,c:number,d:number):V=>[x+a*width,y+c*width,z+d*width]
  const size=(a:number,c:number,d:number):V=>[a*width,c*width,d*width]
  g.box(m.frame,at(0,0,.102),size(1,1.352,.231),width*(fine?.092:.034))
  g.box(m.glass,at(0,.148,.221),size(.856,.865,.042),width*.019)
  g.box(m.inlay,at(0,-.443,.213),size(.811,.23,.067),width*.021)
  g.box(m.signal,at(-.212,-.447,.249),size(.224,.037,.013))
  letters(b,action,at(0,.369,.247),width*.161,m.signal)
  for(let i=0;i<3;i++)
    g.box(i===1?m.glow:led,at(-.2+i*.2,-.057,.245),size(.13,i===1?.235:.117,.016))
  if(fine){
    g.box(m.trim,at(.194,-.447,.247),size(.222,.106,.017),.003)
    for(let j=0;j<3;j++)g.box(m.seam,at(.139+.056*j,-.447,.255),size(.019,.064,.01))
    for(let j=0;j<4;j++)g.box(milk,at(-.275+.181*j,.172,.244),size(.135,.018,.009))
  }
}
